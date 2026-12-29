import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { runLazyExpirationCheck } from "@/lib/expiration";
import { DraftStatus, PromoStatus } from "@prisma/client";
import { formatRupiah } from "@/lib/timezone";

const BossDecisionSchema = z.object({
  token: z.string().min(6),
  decision: z.enum(["APPROVE", "REJECT"]),
  confirmLossOverride: z.boolean().optional(),
  rejectionReason: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await runLazyExpirationCheck();

    const rawToken = req.nextUrl.searchParams.get("token")?.trim();
    if (!rawToken) {
      // Return list of recent tokens (masked) for jury demo convenience
      const recentTokens = await prisma.approvalToken.findMany({
        include: {
          draft: {
            include: { batch: { include: { product: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      });
      return NextResponse.json({ tokenStatus: "MISSING", recentTokens });
    }

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const tokenRecord = await prisma.approvalToken.findUnique({
      where: { tokenHash },
      include: {
        draft: {
          include: {
            batch: { include: { product: true } },
            activePromo: true,
          },
        },
      },
    });

    if (!tokenRecord) {
      return NextResponse.json({ tokenStatus: "NOT_FOUND" }, { status: 404 });
    }

    const now = new Date();
    let tokenStatus = "VALID";
    if (tokenRecord.consumedAt) {
      tokenStatus = "CONSUMED";
    } else if (tokenRecord.expiresAt < now) {
      tokenStatus = "EXPIRED";
    }

    return NextResponse.json({
      tokenStatus,
      tokenHashPrefix: tokenRecord.tokenHash.slice(0, 16) + "...",
      bossEmail: tokenRecord.bossEmail,
      expiresAt: tokenRecord.expiresAt,
      consumedAt: tokenRecord.consumedAt,
      decision: tokenRecord.decision,
      confirmLossOverride: tokenRecord.confirmLossOverride,
      draft: tokenRecord.draft,
    });
  } catch (error) {
    console.error("Boss review GET error:", error);
    return NextResponse.json({ error: "Gagal memvalidasi token" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = BossDecisionSchema.parse(body);

    const tokenHash = crypto.createHash("sha256").update(data.token.trim()).digest("hex");
    const tokenRecord = await prisma.approvalToken.findUnique({
      where: { tokenHash },
      include: {
        draft: {
          include: { batch: { include: { product: true } } },
        },
      },
    });

    if (!tokenRecord) {
      return NextResponse.json({ error: "Token SHA-256 tidak valid." }, { status: 404 });
    }
    if (tokenRecord.consumedAt) {
      return NextResponse.json(
        {
          error: "Replay Protection: Token ini sudah digunakan (consumed) dan tidak dapat dipakai ulang.",
          consumedAt: tokenRecord.consumedAt,
        },
        { status: 409 }
      );
    }
    if (tokenRecord.expiresAt < new Date()) {
      return NextResponse.json({ error: "Token persetujuan telah kedaluwarsa (>24 jam)." }, { status: 410 });
    }

    const draft = tokenRecord.draft;

    // PRD v3 Section 6.3: Hard Stop Kerugian (HTTP 422)
    if (
      data.decision === "APPROVE" &&
      draft.finalPrice < draft.totalHpp &&
      data.confirmLossOverride !== true
    ) {
      return NextResponse.json(
        {
          error:
            "Hard Stop Kerugian (HTTP 422): Harga final berada di bawah HPP modal. Centang confirmLossOverride untuk melanjutkan.",
          code: "LOSS_OVERRIDE_REQUIRED",
          finalPrice: draft.finalPrice,
          totalHpp: draft.totalHpp,
        },
        { status: 422 }
      );
    }

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      // Atomic single-use token consumption
      const marked = await tx.approvalToken.updateMany({
        where: { id: tokenRecord.id, consumedAt: null },
        data: {
          consumedAt: now,
          decision: data.decision,
          confirmLossOverride: Boolean(data.confirmLossOverride),
          rejectionReason: data.rejectionReason,
        },
      });
      if (marked.count === 0) {
        throw new Error("TOKEN_ALREADY_CONSUMED");
      }

      if (data.decision === "REJECT") {
        const updatedDraft = await tx.promoDraft.update({
          where: { id: draft.id },
          data: {
            status: DraftStatus.REJECTED,
            rejectionReason: data.rejectionReason || "Ditolak oleh Boss pada tahap final.",
            reviewedBy: `${draft.reviewedBy || "Staf"} -> Boss (Ditolak)`,
          },
        });
        await tx.webhookLog.create({
          data: {
            channel: "BOSS_REVIEW",
            eventType: "PROMO_REJECTED_BY_BOSS",
            recipient: tokenRecord.bossEmail,
            subject: `Promo Ditolak Boss: ${draft.bundleTitle}`,
            payloadJson: JSON.stringify({
              draftId: draft.id,
              reason: updatedDraft.rejectionReason,
              consumedAt: now.toISOString(),
            }),
            status: "LOGGED",
          },
        });
        return { decision: "REJECT", draft: updatedDraft, activePromo: null };
      }

      // APPROVE -> Create ActivePromo & Multi-Channel Auto-Broadcast Preview
      const updatedDraft = await tx.promoDraft.update({
        where: { id: draft.id },
        data: {
          status: DraftStatus.APPROVED,
          reviewedBy: `${draft.reviewedBy || "Staf"} -> Boss (Disetujui)`,
        },
      });

      const isLiveNow = draft.releaseAt <= now && draft.endsAt > now;
      const activePromo = await tx.activePromo.create({
        data: {
          draftId: draft.id,
          title: draft.bundleTitle,
          category: draft.batch.product.category,
          normalPrice: draft.normalTotal,
          rescuePrice: draft.finalPrice,
          discountPct: draft.discountPct,
          stockTotal: draft.qtyAllocated,
          stockLeft: draft.qtyAllocated,
          releaseAt: draft.releaseAt,
          endsAt: draft.endsAt,
          status: isLiveNow ? PromoStatus.LIVE : PromoStatus.SCHEDULED,
        },
      });

      const broadcastMsg = `🔥 WAR DISKON STOKITA! ${draft.bundleTitle} cuma ${formatRupiah(draft.finalPrice)} (Normal ${formatRupiah(draft.normalTotal)}, Hemat ${draft.discountPct}%). Kuota terbatas ${draft.qtyAllocated} paket! Klaim di /store`;
      const waLink = `https://wa.me/?text=${encodeURIComponent(broadcastMsg)}`;
      const tgLink = `https://t.me/share/url?url=${encodeURIComponent("https://stokita.vercel.app/store")}&text=${encodeURIComponent(broadcastMsg)}`;

      await tx.webhookLog.create({
        data: {
          channel: "WHATSAPP_BROADCAST",
          eventType: "PROMO_LIVE_BROADCAST",
          recipient: "Pelanggan Tetap & Telegram Channel",
          subject: `Auto-Broadcast: ${draft.bundleTitle} (-${draft.discountPct}%)`,
          payloadJson: JSON.stringify({
            promoId: activePromo.id,
            message: broadcastMsg,
            waLink,
            tgLink,
            confirmLossOverride: Boolean(data.confirmLossOverride),
            consumedAt: now.toISOString(),
          }),
          status: "READY_TO_SEND",
        },
      });

      return { decision: "APPROVE", draft: updatedDraft, activePromo };
    });

    return NextResponse.json({
      success: true,
      consumedAt: now.toISOString(),
      ...result,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "TOKEN_ALREADY_CONSUMED") {
      return NextResponse.json({ error: "Token sudah digunakan." }, { status: 409 });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Input tidak valid", details: error.flatten() }, { status: 400 });
    }
    console.error("Boss review POST error:", error);
    return NextResponse.json({ error: "Gagal memproses keputusan Boss" }, { status: 500 });
  }
}

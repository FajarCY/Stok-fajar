import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { DraftStatus } from "@prisma/client";
import { sendBossApprovalEmail } from "@/lib/email";

const StaffDecisionSchema = z.object({
  draftId: z.string().min(1),
  action: z.enum(["SEND_TO_BOSS", "REJECT"]),
  finalPrice: z.number().int().positive().optional(),
  releaseAt: z.string().optional(),
  rejectionReason: z.string().optional(),
  idempotencyKey: z.string().min(3),
  reviewedBy: z.string().default("Rina Sari (Staf Gudang)"),
});

export async function GET() {
  try {
    const drafts = await prisma.promoDraft.findMany({
      include: {
        batch: { include: { product: true } },
        approvalTokens: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ drafts });
  } catch (error) {
    console.error("Approvals GET error:", error);
    return NextResponse.json({ error: "Gagal memuat antrean persetujuan" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = StaffDecisionSchema.parse(body);

    // Idempotency guard
    const dup = await prisma.promoDraft.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
    });
    if (dup) {
      return NextResponse.json({
        deduplicated: true,
        draft: dup,
        message: "Permintaan ini sudah diproses (Idempotency Key).",
      });
    }

    const draft = await prisma.promoDraft.findUnique({
      where: { id: data.draftId },
      include: { batch: { include: { product: true } } },
    });

    if (!draft) {
      return NextResponse.json({ error: "Draf promo tidak ditemukan" }, { status: 404 });
    }
    if (draft.status !== DraftStatus.PENDING_STAFF) {
      return NextResponse.json(
        { error: `Draf sudah berstatus ${draft.status}, tidak dapat diproses ulang.` },
        { status: 409 }
      );
    }

    if (data.action === "REJECT") {
      const rejected = await prisma.promoDraft.update({
        where: { id: draft.id },
        data: {
          status: DraftStatus.REJECTED,
          rejectionReason: data.rejectionReason || "Ditolak oleh Staf Gudang pada Gerbang Karyawan.",
          reviewedBy: data.reviewedBy,
          idempotencyKey: data.idempotencyKey,
        },
      });
      await prisma.webhookLog.create({
        data: {
          channel: "STAFF_GATE",
          eventType: "DRAFT_REJECTED_BY_STAFF",
          recipient: "Internal Audit",
          subject: `Draf Ditolak Staf: ${draft.bundleTitle}`,
          payloadJson: JSON.stringify({
            draftId: draft.id,
            reason: rejected.rejectionReason,
            reviewedBy: data.reviewedBy,
          }),
          status: "LOGGED",
        },
      });
      return NextResponse.json({ draft: rejected });
    }

    // SEND_TO_BOSS
    const nextPrice = data.finalPrice ?? draft.finalPrice;
    const nextReleaseAt = data.releaseAt ? new Date(data.releaseAt) : draft.releaseAt;
    const nextDiscountPct = Math.max(
      0,
      Math.round(((draft.normalTotal - nextPrice) / Math.max(draft.normalTotal, 1)) * 100)
    );

    const updatedDraft = await prisma.promoDraft.update({
      where: { id: draft.id },
      data: {
        finalPrice: nextPrice,
        discountPct: nextDiscountPct,
        releaseAt: nextReleaseAt,
        status: DraftStatus.PENDING_BOSS,
        reviewedBy: data.reviewedBy,
        idempotencyKey: data.idempotencyKey,
      },
    });

    const settings = await prisma.storeSettings.findUnique({ where: { id: "default" } });
    const bossEmail = settings?.bossEmail || process.env.BOSS_EMAIL || "boss@stokita.id";

    // Generate cryptographically random token and store SHA-256 hash
    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await prisma.approvalToken.create({
      data: {
        draftId: draft.id,
        tokenHash,
        bossEmail,
        expiresAt,
      },
    });

    const baseUrl = req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const emailResult = await sendBossApprovalEmail({
      draftId: draft.id,
      bundleTitle: draft.bundleTitle,
      skuName: draft.batch.product.name,
      normalPrice: draft.normalTotal,
      finalPrice: nextPrice,
      totalHpp: draft.totalHpp,
      discountPct: nextDiscountPct,
      qtyAllocated: draft.qtyAllocated,
      releaseAt: nextReleaseAt,
      bossEmail,
      rawToken,
      baseUrl,
    });

    return NextResponse.json({
      draft: updatedDraft,
      emailStatus: emailResult.status,
      reviewUrl: emailResult.reviewUrl,
      rawToken,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Input tidak valid", details: error.flatten() }, { status: 400 });
    }
    console.error("Approvals POST error:", error);
    return NextResponse.json({ error: "Gagal memproses persetujuan staf" }, { status: 500 });
  }
}

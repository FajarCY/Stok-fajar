import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { ClaimStatus, PromoStatus } from "@prisma/client";

const CheckoutSchema = z.object({
  promoId: z.string().min(1),
  buyerName: z.string().min(2).max(80),
  qty: z.number().int().min(1).max(5).default(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { promoId, buyerName, qty } = CheckoutSchema.parse(body);

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      // PRD v3 Section 6.4: Atomic Anti-Oversell conditional updateMany
      const updated = await tx.activePromo.updateMany({
        where: {
          id: promoId,
          status: PromoStatus.LIVE,
          releaseAt: { lte: now },
          endsAt: { gt: now },
          stockLeft: { gte: qty },
        },
        data: {
          stockLeft: { decrement: qty },
        },
      });

      if (updated.count === 0) {
        return { conflict: true as const };
      }

      const promo = await tx.activePromo.findUnique({
        where: { id: promoId },
        include: { draft: true },
      });
      if (!promo) {
        return { conflict: true as const };
      }

      if (promo.stockLeft === 0) {
        await tx.activePromo.update({
          where: { id: promoId },
          data: { status: PromoStatus.SOLD_OUT },
        });
      }

      // Decrement batch inventory
      await tx.inventoryBatch.update({
        where: { id: promo.draft.batchId },
        data: {
          qtyRemaining: { decrement: qty },
        },
      });

      const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
      const claimCode = `STK-${suffix}-${Math.floor(100 + Math.random() * 900)}`;
      const voucherCode = `RESCUE-${suffix}`;
      const pickupPin = String(Math.floor(1000 + Math.random() * 9000));

      const order = await tx.claimOrder.create({
        data: {
          promoId: promo.id,
          buyerName: buyerName.trim(),
          qty,
          totalPaid: promo.rescuePrice * qty,
          voucherCode,
          claimCode,
          pickupPin,
          claimStatus: ClaimStatus.CLAIMED,
        },
      });

      // Log POS simulation webhook
      await tx.webhookLog.create({
        data: {
          channel: "POS_SIMULATION",
          eventType: "CLAIM_ORDER_CREATED",
          recipient: buyerName.trim(),
          subject: `Klaim Berhasil: ${claimCode} (PIN ${pickupPin})`,
          payloadJson: JSON.stringify({
            claimCode,
            pickupPin,
            promoTitle: promo.title,
            qty,
            totalPaid: order.totalPaid,
          }),
          status: "LOGGED",
        },
      });

      return { conflict: false as const, order, promo };
    });

    if (result.conflict) {
      return NextResponse.json(
        {
          error:
            "Kuota promo habis, belum rilis (16:00 WIB), atau tidak mencukupi (HTTP 409 Anti-Oversell).",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        order: result.order,
        promoTitle: result.promo.title,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Data checkout tidak valid", details: error.flatten() }, { status: 400 });
    }
    console.error("Checkout POST error:", error);
    return NextResponse.json({ error: "Gagal memproses checkout" }, { status: 500 });
  }
}

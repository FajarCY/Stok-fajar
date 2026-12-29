import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ClaimStatus } from "@prisma/client";

const VerifySchema = z.object({
  query: z.string().min(3).max(60), // claimCode or pickupPin
});

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q")?.trim();
    const orders = await prisma.claimOrder.findMany({
      where: q
        ? {
            OR: [
              { claimCode: { contains: q, mode: "insensitive" } },
              { pickupPin: { equals: q } },
              { buyerName: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: {
        promo: true,
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    return NextResponse.json({ orders });
  } catch (error) {
    console.error("POS Verify GET error:", error);
    return NextResponse.json({ error: "Gagal memuat daftar klaim" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { query } = VerifySchema.parse(body);
    const trimmed = query.trim();

    const order = await prisma.claimOrder.findFirst({
      where: {
        OR: [
          { claimCode: { equals: trimmed, mode: "insensitive" } },
          { pickupPin: { equals: trimmed } },
        ],
      },
      include: { promo: true },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Kode klaim atau PIN 4 digit tidak ditemukan." },
        { status: 404 }
      );
    }

    if (order.claimStatus === ClaimStatus.PICKED_UP) {
      return NextResponse.json(
        {
          error: "Pesanan ini sudah diambil sebelumnya (PICKED_UP).",
          order,
        },
        { status: 409 }
      );
    }

    if (order.claimStatus === ClaimStatus.EXPIRED_PICKUP) {
      return NextResponse.json(
        {
          error: "Batas waktu pengambilan paket telah lewat (EXPIRED_PICKUP).",
          order,
        },
        { status: 410 }
      );
    }

    const updated = await prisma.claimOrder.update({
      where: { id: order.id },
      data: {
        claimStatus: ClaimStatus.PICKED_UP,
        pickedUpAt: new Date(),
      },
      include: { promo: true },
    });

    await prisma.webhookLog.create({
      data: {
        channel: "POS_SIMULATION",
        eventType: "ORDER_PICKED_UP",
        recipient: updated.buyerName,
        subject: `Pengambilan Terverifikasi: ${updated.claimCode}`,
        payloadJson: JSON.stringify({
          claimCode: updated.claimCode,
          pickupPin: updated.pickupPin,
          pickedUpAt: updated.pickedUpAt,
        }),
        status: "VERIFIED",
      },
    });

    return NextResponse.json({
      success: true,
      order: updated,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Masukkan kode klaim atau PIN 4 digit." }, { status: 400 });
    }
    console.error("POS Verify POST error:", error);
    return NextResponse.json({ error: "Gagal memverifikasi pengambilan" }, { status: 500 });
  }
}

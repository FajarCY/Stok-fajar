import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runLazyExpirationCheck } from "@/lib/expiration";
import { getNextWarWindowWib } from "@/lib/timezone";
import { PromoStatus } from "@prisma/client";

export async function GET() {
  try {
    const now = new Date();
    await runLazyExpirationCheck(now);

    const [promos, settings] = await Promise.all([
      prisma.activePromo.findMany({
        where: {
          status: { in: [PromoStatus.LIVE, PromoStatus.SCHEDULED, PromoStatus.SOLD_OUT] },
        },
        include: {
          draft: {
            include: {
              batch: { include: { product: true } },
            },
          },
        },
        orderBy: [{ status: "asc" }, { releaseAt: "asc" }],
      }),
      prisma.storeSettings.findUnique({ where: { id: "default" } }),
    ]);

    const warWindow = getNextWarWindowWib(
      now,
      settings?.warHourWib ?? 16,
      settings?.warEndHourWib ?? 21
    );

    return NextResponse.json({
      promos,
      store: settings,
      nextWarReleaseAt: warWindow.releaseAt.toISOString(),
      nextWarEndsAt: warWindow.endsAt.toISOString(),
      serverNow: now.toISOString(),
    });
  } catch (error) {
    console.error("Store promos GET error:", error);
    return NextResponse.json({ error: "Gagal memuat etalase promo" }, { status: 500 });
  }
}

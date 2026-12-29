import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [logs, decisions] = await Promise.all([
      prisma.webhookLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.promoDraft.findMany({
        include: {
          batch: { include: { product: true } },
          approvalTokens: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 25,
      }),
    ]);

    return NextResponse.json({ logs, decisions });
  } catch (error) {
    console.error("Logs GET error:", error);
    return NextResponse.json({ error: "Gagal memuat log audit" }, { status: 500 });
  }
}

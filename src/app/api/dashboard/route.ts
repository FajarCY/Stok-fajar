import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runLazyExpirationCheck } from "@/lib/expiration";
import { BatchRiskStatus, DraftStatus } from "@prisma/client";

export async function GET() {
  try {
    await runLazyExpirationCheck();

    const [batches, drafts, claims, activePromos] = await Promise.all([
      prisma.inventoryBatch.findMany({
        include: { product: true },
        orderBy: { daysToExpiry: "asc" },
      }),
      prisma.promoDraft.findMany({
        where: { status: { in: [DraftStatus.PENDING_STAFF, DraftStatus.PENDING_BOSS] } },
        include: { batch: { include: { product: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.claimOrder.findMany({
        include: { promo: { include: { draft: { include: { batch: { include: { product: true } } } } } } },
      }),
      prisma.activePromo.findMany(),
    ]);

    const savedRevenue = claims.reduce((sum, c) => sum + c.totalPaid, 0);
    const writeOffAvoided = claims.reduce((sum, c) => sum + c.promo.normalPrice * c.qty, 0);

    const atRiskStatuses = new Set<BatchRiskStatus>([
      BatchRiskStatus.DARURAT_H3,
      BatchRiskStatus.KRITIS_H7,
      BatchRiskStatus.WASPADA_H14,
    ]);
    const totalAtRiskQty = batches
      .filter((b) => atRiskStatuses.has(b.riskStatus))
      .reduce((sum, b) => sum + b.qtyRemaining, 0);

    const totalRescuedUnits = claims.reduce((sum, c) => sum + c.qty, 0);
    const saveRatePct =
      totalAtRiskQty + totalRescuedUnits > 0
        ? Math.round((totalRescuedUnits / (totalAtRiskQty + totalRescuedUnits)) * 100)
        : 0;

    const riskDistribution = {
      AMAN: batches.filter((b) => b.riskStatus === BatchRiskStatus.AMAN).length,
      WASPADA_H14: batches.filter((b) => b.riskStatus === BatchRiskStatus.WASPADA_H14).length,
      KRITIS_H7: batches.filter((b) => b.riskStatus === BatchRiskStatus.KRITIS_H7).length,
      DARURAT_H3: batches.filter((b) => b.riskStatus === BatchRiskStatus.DARURAT_H3).length,
      LEWAT_KEDALUWARSA: batches.filter((b) => b.riskStatus === BatchRiskStatus.LEWAT_KEDALUWARSA).length,
    };

    const restockHoldAlerts = batches
      .filter((b) => b.isPreSlowMoving || b.restockHold)
      .map((b) => ({
        batchId: b.id,
        batchCode: b.batchCode,
        sku: b.product.sku,
        name: b.product.name,
        qtyRemaining: b.qtyRemaining,
        unitsSold7d: b.unitsSold7d,
        daysToExpiry: b.daysToExpiry,
        projectedDaysLeft: b.projectedDaysLeft,
      }));

    return NextResponse.json({
      kpis: {
        savedRevenue,
        writeOffAvoided,
        saveRatePct,
        totalBatches: batches.length,
        pendingApprovals: drafts.length,
        livePromos: activePromos.filter((p) => p.status === "LIVE").length,
        totalClaims: claims.length,
      },
      riskDistribution,
      restockHoldAlerts,
      pendingDrafts: drafts,
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json({ error: "Failed to load dashboard metrics" }, { status: 500 });
  }
}

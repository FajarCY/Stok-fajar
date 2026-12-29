import { prisma } from "@/lib/prisma";
import { computeDaysToExpiryWib } from "@/lib/timezone";
import { classifyBatchRisk } from "@/lib/pricing";
import { ClaimStatus, DraftStatus, PromoStatus } from "@prisma/client";

/**
 * Lazy Expiration Check (PRD v3 Section 2):
 * Runs on GET /api/store/promos, GET /api/boss-review, and daily Vercel Cron (/api/cron/expire).
 * Ensures expired promos, drafts, approval tokens, and unpicked claims are cleanly updated in WIB.
 */
export async function runLazyExpirationCheck(now: Date = new Date()) {
  const expiredPromos = await prisma.activePromo.updateMany({
    where: {
      endsAt: { lt: now },
      status: { in: [PromoStatus.SCHEDULED, PromoStatus.LIVE] },
    },
    data: { status: PromoStatus.EXPIRED },
  });

  // Also promote SCHEDULED promos to LIVE if releaseAt <= now < endsAt and stockLeft > 0
  const activatedPromos = await prisma.activePromo.updateMany({
    where: {
      releaseAt: { lte: now },
      endsAt: { gt: now },
      stockLeft: { gt: 0 },
      status: PromoStatus.SCHEDULED,
    },
    data: { status: PromoStatus.LIVE },
  });

  // Expire unreviewed drafts past their endsAt
  const expiredDrafts = await prisma.promoDraft.updateMany({
    where: {
      endsAt: { lt: now },
      status: { in: [DraftStatus.PENDING_STAFF, DraftStatus.PENDING_BOSS] },
    },
    data: { status: DraftStatus.EXPIRED },
  });

  // Mark unpicked ClaimOrders whose promo has expired as EXPIRED_PICKUP
  const expiredClaims = await prisma.claimOrder.updateMany({
    where: {
      claimStatus: ClaimStatus.CLAIMED,
      promo: {
        endsAt: { lt: now },
      },
    },
    data: { claimStatus: ClaimStatus.EXPIRED_PICKUP },
  });

  // Refresh daysToExpiry and riskStatus for all batches in WIB
  const batches = await prisma.inventoryBatch.findMany({
    include: { product: true },
  });

  for (const b of batches) {
    const daysToExpiry = computeDaysToExpiryWib(b.expiryDate, now);
    const riskStatus = classifyBatchRisk(daysToExpiry);
    const dailyRunRate = b.unitsSold7d / 7;
    const projectedDaysLeft =
      dailyRunRate > 0 ? Number((b.qtyRemaining / dailyRunRate).toFixed(1)) : 999;
    const isPreSlowMoving =
      daysToExpiry >= 0 &&
      daysToExpiry <= 21 &&
      (dailyRunRate === 0 || projectedDaysLeft > Math.max(daysToExpiry, 1));

    if (
      b.daysToExpiry !== daysToExpiry ||
      b.riskStatus !== riskStatus ||
      b.isPreSlowMoving !== isPreSlowMoving
    ) {
      await prisma.inventoryBatch.update({
        where: { id: b.id },
        data: {
          daysToExpiry,
          riskStatus,
          isPreSlowMoving,
          restockHold: isPreSlowMoving,
          projectedDaysLeft,
        },
      });
    }
  }

  return {
    expiredPromos: expiredPromos.count,
    activatedPromos: activatedPromos.count,
    expiredDrafts: expiredDrafts.count,
    expiredClaims: expiredClaims.count,
    checkedAt: now.toISOString(),
  };
}

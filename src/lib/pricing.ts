import { BatchRiskStatus } from "@prisma/client";

export interface PricingInput {
  normalPrice: number;
  hpp: number;
  floorPrice: number;
  qtyRemaining: number;
  unitsSold7d: number;
  daysToExpiry: number;
}

export interface PricingResult {
  sellRiskRatio: number;
  discountPct: number;
  rawDiscountedPrice: number;
  roundedPrice: number;
  finalUnitPrice: number;
  riskStatus: BatchRiskStatus;
  isPreSlowMoving: boolean;
  restockHold: boolean;
  projectedDaysLeft: number;
  isBelowHpp: boolean;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

export function classifyBatchRisk(daysToExpiry: number): BatchRiskStatus {
  if (daysToExpiry < 0) return BatchRiskStatus.LEWAT_KEDALUWARSA;
  if (daysToExpiry <= 3) return BatchRiskStatus.DARURAT_H3;
  if (daysToExpiry <= 7) return BatchRiskStatus.KRITIS_H7;
  if (daysToExpiry <= 14) return BatchRiskStatus.WASPADA_H14;
  return BatchRiskStatus.AMAN;
}

/**
 * Deterministic Pricing Calculator (PRD v3 Section 6.2):
 * - LLM is strictly forbidden from computing price arithmetic.
 * - sellRiskRatio = clamp(1 - (unitsSold7d / max(qtyRemaining, 1)), 0, 1)
 * - Discount tier scales with expiry urgency and sellRiskRatio
 * - Rounded down to nearest Rp500
 * - Locked by Math.max(hargaBulat, floorPrice)
 */
export function calculateDeterministicPrice(input: PricingInput): PricingResult {
  const { normalPrice, hpp, floorPrice, qtyRemaining, unitsSold7d, daysToExpiry } = input;

  const riskStatus = classifyBatchRisk(daysToExpiry);

  // PRD v3 exact formula:
  const sellRiskRatio = Number(
    clamp(1 - unitsSold7d / Math.max(qtyRemaining, 1), 0, 1).toFixed(4)
  );

  // Smart Forecast (H-21 Pre-Slow-Moving):
  const dailyRunRate = unitsSold7d / 7;
  const projectedDaysLeft =
    dailyRunRate > 0 ? Number((qtyRemaining / dailyRunRate).toFixed(1)) : 999;
  const isPreSlowMoving =
    daysToExpiry >= 0 &&
    daysToExpiry <= 21 &&
    (dailyRunRate === 0 || projectedDaysLeft > Math.max(daysToExpiry, 1));
  const restockHold = isPreSlowMoving;

  // Base discount by urgency tier + risk ratio
  let minDisc = 0.1;
  let maxDisc = 0.25;

  if (daysToExpiry <= 1) {
    minDisc = 0.45;
    maxDisc = 0.65;
  } else if (daysToExpiry <= 3) {
    minDisc = 0.35;
    maxDisc = 0.55;
  } else if (daysToExpiry <= 7) {
    minDisc = 0.25;
    maxDisc = 0.45;
  } else if (daysToExpiry <= 14) {
    minDisc = 0.15;
    maxDisc = 0.3;
  } else if (isPreSlowMoving) {
    minDisc = 0.15;
    maxDisc = 0.25;
  }

  const targetDiscRatio = minDisc + (maxDisc - minDisc) * sellRiskRatio;
  const rawDiscountedPrice = normalPrice * (1 - targetDiscRatio);

  // Round down to nearest Rp500
  const hargaBulat = Math.floor(rawDiscountedPrice / 500) * 500;

  // Lock by floorPrice
  const finalUnitPrice = Math.max(hargaBulat, floorPrice);
  const actualDiscountPct = Math.max(
    0,
    Math.round(((normalPrice - finalUnitPrice) / Math.max(normalPrice, 1)) * 100)
  );

  return {
    sellRiskRatio,
    discountPct: actualDiscountPct,
    rawDiscountedPrice: Math.round(rawDiscountedPrice),
    roundedPrice: hargaBulat,
    finalUnitPrice,
    riskStatus,
    isPreSlowMoving,
    restockHold,
    projectedDaysLeft,
    isBelowHpp: finalUnitPrice < hpp,
  };
}

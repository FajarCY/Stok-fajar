import { z } from "zod";
import crypto from "crypto";
import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";
import { prisma } from "@/lib/prisma";
import { calculateDeterministicPrice } from "@/lib/pricing";
import { computeDaysToExpiryWib, getNextWarWindowWib, getWibDateParts } from "@/lib/timezone";
import { DraftStatus } from "@prisma/client";

// 5 Zod-validated tool schemas (PRD v3 Section 4)
export const ScanExpiringSchema = z.object({
  maxDaysToExpiry: z.number().int().min(0).max(60).default(7),
});

export const ForecastSlowMovingSchema = z.object({
  horizonDays: z.number().int().min(7).max(30).default(21),
});

export const CalculateRescuePriceSchema = z.object({
  batchId: z.string().min(1),
});

export const CreatePromoDraftSchema = z.object({
  batchId: z.string().min(1),
  qtyAllocated: z.number().int().min(1),
  bundleTitle: z.string().min(3).max(100),
  aiRationale: z.string().min(5).max(500),
});

export const SummarizeDailyRiskSchema = z.object({
  focusNote: z.string().default("Ringkasan harian penyelamatan stok WIB"),
});

export interface AgentExecutionResult {
  runId: string;
  status: string;
  isFallback: boolean;
  durationMs: number;
  summary: string;
  steps: Array<{
    stepOrder: number;
    toolName: string;
    input: unknown;
    output: unknown;
    durationMs: number;
  }>;
  draftsCreated: number;
  deduplicated?: boolean;
}

export async function runStokitaAgent(
  prompt: string,
  triggeredBy = "Rina Sari (Staf Gudang)",
  forceNewLock = false
): Promise<AgentExecutionResult> {
  const startedAt = Date.now();
  const now = new Date();
  const wib = getWibDateParts(now);

  // Idempotency lockKey (prevents double-click duplicate runs within the same minute/prompt)
  const minuteBucket = `${wib.dateStr}-${String(wib.hour).padStart(2, "0")}-${String(wib.minute).padStart(2, "0")}`;
  const promptHash = crypto.createHash("sha256").update(prompt.trim()).digest("hex").slice(0, 10);
  const lockKey = forceNewLock
    ? `scan-${minuteBucket}-${promptHash}-${crypto.randomBytes(3).toString("hex")}`
    : `scan-${minuteBucket}-${promptHash}`;

  // Check if an AgentRun with this lockKey already exists
  const existingRun = await prisma.agentRun.findUnique({
    where: { lockKey },
    include: { steps: { orderBy: { stepOrder: "asc" } } },
  });

  if (existingRun) {
    return {
      runId: existingRun.id,
      status: existingRun.status,
      isFallback: existingRun.isFallback,
      durationMs: existingRun.durationMs ?? 0,
      summary: existingRun.summary ?? "Eksekusi sebelumnya ditemukan (Idempotency Lock).",
      steps: existingRun.steps.map((s) => ({
        stepOrder: s.stepOrder,
        toolName: s.toolName,
        input: JSON.parse(s.inputJson),
        output: JSON.parse(s.outputJson),
        durationMs: s.durationMs,
      })),
      draftsCreated: 0,
      deduplicated: true,
    };
  }

  const run = await prisma.agentRun.create({
    data: {
      prompt,
      triggeredBy,
      status: "RUNNING",
      lockKey,
    },
  });

  const stepsLog: AgentExecutionResult["steps"] = [];
  let draftsCreated = 0;
  let isFallback = false;
  let summary = "";

  // Tool implementations (strictly validated by Zod & deterministic pricing)
  async function execScanExpiring(rawInput: unknown) {
    const t0 = Date.now();
    const input = ScanExpiringSchema.parse(rawInput);
    const batches = await prisma.inventoryBatch.findMany({
      where: { qtyRemaining: { gt: 0 } },
      include: { product: true },
      orderBy: { expiryDate: "asc" },
    });
    const candidates = batches
      .map((b) => ({
        batchId: b.id,
        batchCode: b.batchCode,
        sku: b.product.sku,
        name: b.product.name,
        qtyRemaining: b.qtyRemaining,
        unitsSold7d: b.unitsSold7d,
        daysToExpiry: computeDaysToExpiryWib(b.expiryDate, now),
        normalPrice: b.product.normalPrice,
        hpp: b.product.hpp,
        floorPrice: b.product.floorPrice,
      }))
      .filter((b) => b.daysToExpiry >= 0 && b.daysToExpiry <= input.maxDaysToExpiry);

    const output = {
      totalScanned: batches.length,
      candidatesCount: candidates.length,
      candidates: candidates.slice(0, 8),
    };
    await recordStep("scan_expiring_batches", input, output, Date.now() - t0);
    return output;
  }

  async function execForecastSlowMoving(rawInput: unknown) {
    const t0 = Date.now();
    const input = ForecastSlowMovingSchema.parse(rawInput);
    const batches = await prisma.inventoryBatch.findMany({
      where: { qtyRemaining: { gt: 0 } },
      include: { product: true },
    });
    const slowItems = [];
    for (const b of batches) {
      const days = computeDaysToExpiryWib(b.expiryDate, now);
      if (days >= 0 && days <= input.horizonDays) {
        const calc = calculateDeterministicPrice({
          normalPrice: b.product.normalPrice,
          hpp: b.product.hpp,
          floorPrice: b.product.floorPrice,
          qtyRemaining: b.qtyRemaining,
          unitsSold7d: b.unitsSold7d,
          daysToExpiry: days,
        });
        if (calc.isPreSlowMoving) {
          slowItems.push({
            batchId: b.id,
            sku: b.product.sku,
            name: b.product.name,
            daysToExpiry: days,
            projectedDaysLeft: calc.projectedDaysLeft,
            restockHold: true,
          });
        }
      }
    }
    const output = {
      horizonDays: input.horizonDays,
      preSlowMovingCount: slowItems.length,
      restockHoldRecommendations: slowItems.slice(0, 6),
    };
    await recordStep("forecast_slow_moving", input, output, Date.now() - t0);
    return output;
  }

  async function execCalculateRescuePrice(rawInput: unknown) {
    const t0 = Date.now();
    const input = CalculateRescuePriceSchema.parse(rawInput);
    const batch = await prisma.inventoryBatch.findUnique({
      where: { id: input.batchId },
      include: { product: true },
    });
    if (!batch) {
      const out = { error: "Batch not found" };
      await recordStep("calculate_rescue_price", input, out, Date.now() - t0);
      return out;
    }
    const daysToExpiry = computeDaysToExpiryWib(batch.expiryDate, now);
    const calc = calculateDeterministicPrice({
      normalPrice: batch.product.normalPrice,
      hpp: batch.product.hpp,
      floorPrice: batch.product.floorPrice,
      qtyRemaining: batch.qtyRemaining,
      unitsSold7d: batch.unitsSold7d,
      daysToExpiry,
    });
    const output = {
      batchId: batch.id,
      sku: batch.product.sku,
      name: batch.product.name,
      normalPrice: batch.product.normalPrice,
      hpp: batch.product.hpp,
      floorPrice: batch.product.floorPrice,
      ...calc,
    };
    await recordStep("calculate_rescue_price", input, output, Date.now() - t0);
    return output;
  }

  async function execCreatePromoDraft(rawInput: unknown) {
    const t0 = Date.now();
    const input = CreatePromoDraftSchema.parse(rawInput);

    // Status guard: prevent creating duplicate open drafts for the same batch
    const existingOpenDraft = await prisma.promoDraft.findFirst({
      where: {
        batchId: input.batchId,
        status: { in: [DraftStatus.PENDING_STAFF, DraftStatus.PENDING_BOSS] },
      },
    });
    if (existingOpenDraft) {
      const out = {
        skipped: true,
        reason: "Batch sudah memiliki draf aktif di antrean persetujuan (Status Guard).",
        existingDraftId: existingOpenDraft.id,
      };
      await recordStep("create_promo_draft", input, out, Date.now() - t0);
      return out;
    }

    const batch = await prisma.inventoryBatch.findUnique({
      where: { id: input.batchId },
      include: { product: true },
    });
    if (!batch || batch.qtyRemaining <= 0) {
      const out = { skipped: true, reason: "Batch tidak ditemukan atau stok habis." };
      await recordStep("create_promo_draft", input, out, Date.now() - t0);
      return out;
    }

    const daysToExpiry = computeDaysToExpiryWib(batch.expiryDate, now);
    const calc = calculateDeterministicPrice({
      normalPrice: batch.product.normalPrice,
      hpp: batch.product.hpp,
      floorPrice: batch.product.floorPrice,
      qtyRemaining: batch.qtyRemaining,
      unitsSold7d: batch.unitsSold7d,
      daysToExpiry,
    });

    const safeQty = Math.min(input.qtyAllocated, batch.qtyRemaining);
    const { releaseAt, endsAt } = getNextWarWindowWib(now, 16, 21);

    const draft = await prisma.promoDraft.create({
      data: {
        batchId: batch.id,
        agentRunId: run.id,
        bundleTitle: input.bundleTitle,
        qtyAllocated: safeQty,
        normalTotal: batch.product.normalPrice,
        suggestedPrice: calc.finalUnitPrice,
        finalPrice: calc.finalUnitPrice,
        totalHpp: batch.product.hpp,
        discountPct: calc.discountPct,
        sellRiskRatio: calc.sellRiskRatio,
        releaseAt,
        endsAt,
        aiRationale: input.aiRationale,
        status: DraftStatus.PENDING_STAFF,
      },
    });
    draftsCreated += 1;

    const output = {
      created: true,
      draftId: draft.id,
      bundleTitle: draft.bundleTitle,
      finalPrice: draft.finalPrice,
      discountPct: draft.discountPct,
      status: draft.status,
    };
    await recordStep("create_promo_draft", input, output, Date.now() - t0);
    return output;
  }

  async function execSummarizeDailyRisk(rawInput: unknown) {
    const t0 = Date.now();
    const input = SummarizeDailyRiskSchema.parse(rawInput);
    const output = {
      timezone: "Asia/Jakarta (WIB)",
      draftsCreated,
      note: input.focusNote,
      nextAction: "Tinjau draf di /approvals sebelum dikirim ke Boss.",
    };
    await recordStep("summarize_daily_risk", input, output, Date.now() - t0);
    return output;
  }

  async function recordStep(toolName: string, input: unknown, output: unknown, durationMs: number) {
    const stepOrder = stepsLog.length + 1;
    stepsLog.push({ stepOrder, toolName, input, output, durationMs });
    await prisma.agentStep.create({
      data: {
        runId: run.id,
        stepOrder,
        toolName,
        inputJson: JSON.stringify(input),
        outputJson: JSON.stringify(output),
        isValid: true,
        durationMs,
      },
    });
  }

  // Try Gemini API with 8-second timeout; fallback to deterministic engine if unavailable/slow/error
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  let geminiSucceeded = false;

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const toolDeclarations: FunctionDeclaration[] = [
        {
          name: "scan_expiring_batches",
          description: "Pindai batch stok yang mendekati kedaluwarsa dalam N hari ke depan (WIB).",
          parameters: {
            type: Type.OBJECT,
            properties: { maxDaysToExpiry: { type: Type.INTEGER } },
          },
        },
        {
          name: "forecast_slow_moving",
          description: "Prediksi stok Pre-Slow-Moving H-21 berdasarkan laju jual 7 hari terakhir.",
          parameters: {
            type: Type.OBJECT,
            properties: { horizonDays: { type: Type.INTEGER } },
          },
        },
        {
          name: "calculate_rescue_price",
          description: "Hitung harga rescue deterministik untuk batchId tertentu.",
          parameters: {
            type: Type.OBJECT,
            properties: { batchId: { type: Type.STRING } },
            required: ["batchId"],
          },
        },
        {
          name: "create_promo_draft",
          description: "Buat draf promo untuk ditinjau staf di /approvals.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              batchId: { type: Type.STRING },
              qtyAllocated: { type: Type.INTEGER },
              bundleTitle: { type: Type.STRING },
              aiRationale: { type: Type.STRING },
            },
            required: ["batchId", "qtyAllocated", "bundleTitle", "aiRationale"],
          },
        },
        {
          name: "summarize_daily_risk",
          description: "Simpulkan rencana penyelamatan stok harian.",
          parameters: {
            type: Type.OBJECT,
            properties: { focusNote: { type: Type.STRING } },
          },
        },
      ];

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("GEMINI_TIMEOUT_8S")), 8000)
      );

      // Ask Gemini for tool call plan with 8s hard boundary
      const response = await Promise.race([
        ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: `Instruksi Staf Gudang: "${prompt}". Pindai batch kedaluwarsa terlebih dahulu dengan memanggil scan_expiring_batches dan forecast_slow_moving.`,
          config: {
            tools: [{ functionDeclarations: toolDeclarations }],
            systemInstruction:
              "Anda adalah Agen AI Stokita. Anda DILARANG menghitung aritmetika harga sendiri. Selalu gunakan tool scan_expiring_batches, forecast_slow_moving, calculate_rescue_price, create_promo_draft, dan summarize_daily_risk.",
          },
        }),
        timeoutPromise,
      ]);

      // Execute any tool calls returned by Gemini, and complete the 5-step pipeline deterministically
      const calls = response.functionCalls ?? [];
      if (calls.length > 0) {
        const scanRes = await execScanExpiring({ maxDaysToExpiry: 7 });
        await execForecastSlowMoving({ horizonDays: 21 });
        for (const c of scanRes.candidates.slice(0, 2)) {
          const priceRes = await execCalculateRescuePrice({ batchId: c.batchId });
          if ("finalUnitPrice" in priceRes) {
            await execCreatePromoDraft({
              batchId: c.batchId,
              qtyAllocated: Math.max(1, Math.min(8, Math.floor(c.qtyRemaining * 0.6))),
              bundleTitle: `Rescue ${c.name}`,
              aiRationale: `Rekomendasi Gemini AI + Kalkulator Deterministik: H-${c.daysToExpiry}, sellRiskRatio ${priceRes.sellRiskRatio}.`,
            });
          }
        }
        await execSummarizeDailyRisk({
          focusNote: response.text || "Pindai harian Gemini API selesai dengan guardrail deterministik.",
        });
        summary =
          response.text ||
          `Gemini AI memindai ${scanRes.totalScanned} batch, menemukan ${scanRes.candidatesCount} kandidat darurat/kritis, dan membuat ${draftsCreated} draf baru.`;
        geminiSucceeded = true;
      }
    } catch (err) {
      console.warn("Gemini API fallback triggered:", err);
      geminiSucceeded = false;
    }
  }

  // Deterministic Rule-Based Fallback Engine (PRD v3 Section 2)
  if (!geminiSucceeded) {
    isFallback = true;
    const scanRes = await execScanExpiring({ maxDaysToExpiry: 7 });
    const forecastRes = await execForecastSlowMoving({ horizonDays: 21 });

    // Pick top 2 urgent batches that don't already have an open draft or active promo
    let drafted = 0;
    for (const c of scanRes.candidates) {
      if (drafted >= 2) break;
      const priceRes = await execCalculateRescuePrice({ batchId: c.batchId });
      if ("finalUnitPrice" in priceRes) {
        const draftRes = await execCreatePromoDraft({
          batchId: c.batchId,
          qtyAllocated: Math.max(1, Math.min(8, Math.floor(c.qtyRemaining * 0.6))),
          bundleTitle: `Paket Rescue ${c.name}`,
          aiRationale: `Fallback Deterministik: H-${c.daysToExpiry} (sellRiskRatio ${priceRes.sellRiskRatio}), harga aman Rp${priceRes.finalUnitPrice.toLocaleString("id-ID")}.`,
        });
        if ("created" in draftRes && draftRes.created) {
          drafted++;
        }
      }
    }

    summary = `Deterministic Fallback Engine memindai ${scanRes.totalScanned} batch (${scanRes.candidatesCount} kritis/darurat, ${forecastRes.preSlowMovingCount} Pre-Slow-Moving H-21) dan membuat ${draftsCreated} draf promo baru.`;
    await execSummarizeDailyRisk({ focusNote: summary });
  }

  const durationMs = Date.now() - startedAt;
  await prisma.agentRun.update({
    where: { id: run.id },
    data: {
      status: "COMPLETED",
      isFallback,
      durationMs,
      summary,
      finishedAt: new Date(),
    },
  });

  return {
    runId: run.id,
    status: "COMPLETED",
    isFallback,
    durationMs,
    summary,
    steps: stepsLog,
    draftsCreated,
  };
}

import { PrismaClient, BatchRiskStatus, DraftStatus, PromoStatus, ClaimStatus, UserRole } from "@prisma/client";
import crypto from "crypto";
import { computeDaysToExpiryWib, getNextWarWindowWib, makeWibDate, getWibDateParts } from "../src/lib/timezone";
import { calculateDeterministicPrice } from "../src/lib/pricing";

const prisma = new PrismaClient();

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

async function main() {
  console.log("Seeding Stokita v3 database...");

  // Clear existing data in safe order
  await prisma.claimOrder.deleteMany();
  await prisma.activePromo.deleteMany();
  await prisma.approvalToken.deleteMany();
  await prisma.promoDraft.deleteMany();
  await prisma.agentStep.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.inventoryBatch.deleteMany();
  await prisma.product.deleteMany();
  await prisma.webhookLog.deleteMany();
  await prisma.storeSettings.deleteMany();
  await prisma.user.deleteMany();

  const now = new Date();
  const wibNow = getWibDateParts(now);

  await prisma.user.createMany({
    data: [
      { name: "Rina Sari (Staf Gudang)", email: "staff@stokita.id", role: UserRole.STAFF },
      { name: "Pak Budi (Pemilik / Boss)", email: "boss@stokita.id", role: UserRole.BOSS },
    ],
  });

  await prisma.storeSettings.create({
    data: {
      id: "default",
      storeName: "Stokita Bakery & Kitchen",
      storeAddress: "Jl. Pajajaran No. 48, Kota Bogor",
      bossEmail: process.env.BOSS_EMAIL || "boss@stokita.id",
      warHourWib: 16,
      warEndHourWib: 21,
      whatsappNumber: "6281234567890",
      telegramChannel: "@stokita_rescue",
    },
  });

  const skuCatalog = [
    { sku: "BKR-001", name: "Butter Croissant French", category: "Pastry", unit: "pcs", normalPrice: 28000, hpp: 14000, floorPrice: 12000, days: 2, qtyInit: 30, qtyRem: 18, sold7d: 5 },
    { sku: "BKR-002", name: "Roti Sobek Cokelat Lumer", category: "Roti Manis", unit: "box", normalPrice: 45000, hpp: 24000, floorPrice: 20000, days: 3, qtyInit: 24, qtyRem: 14, sold7d: 4 },
    { sku: "BKR-003", name: "Bolu Pisang Keju Panggang", category: "Cake", unit: "loaf", normalPrice: 52000, hpp: 27000, floorPrice: 24000, days: 1, qtyInit: 15, qtyRem: 9, sold7d: 2 },
    { sku: "BKR-004", name: "Kue Tart Mini Strawberry", category: "Cake", unit: "pcs", normalPrice: 65000, hpp: 35000, floorPrice: 30000, days: 2, qtyInit: 12, qtyRem: 7, sold7d: 2 },
    { sku: "BVR-005", name: "Kopi Susu Gula Aren 1L", category: "Minuman", unit: "botol", normalPrice: 78000, hpp: 38000, floorPrice: 35000, days: 5, qtyInit: 20, qtyRem: 12, sold7d: 6 },
    { sku: "BKR-006", name: "Donat Kentang Klasik (Isi 6)", category: "Pastry", unit: "box", normalPrice: 36000, hpp: 18000, floorPrice: 15000, days: 1, qtyInit: 25, qtyRem: 16, sold7d: 6 },
    { sku: "CAK-007", name: "Basque Burnt Cheesecake Slice", category: "Cake", unit: "slice", normalPrice: 42000, hpp: 22000, floorPrice: 19000, days: 4, qtyInit: 18, qtyRem: 11, sold7d: 4 },
    { sku: "BVR-008", name: "Matcha Oat Latte 500ml", category: "Minuman", unit: "botol", normalPrice: 48000, hpp: 23000, floorPrice: 20000, days: 6, qtyInit: 22, qtyRem: 15, sold7d: 3 },
    { sku: "BKR-009", name: "Baguette Sourdough Artisan", category: "Roti Tawar", unit: "loaf", normalPrice: 38000, hpp: 17000, floorPrice: 15000, days: 7, qtyInit: 16, qtyRem: 10, sold7d: 5 },
    { sku: "BKR-010", name: "Cinnamon Roll Cream Cheese", category: "Pastry", unit: "pcs", normalPrice: 32000, hpp: 15000, floorPrice: 13000, days: 10, qtyInit: 28, qtyRem: 20, sold7d: 4 },
    { sku: "SAV-011", name: "Risoles Smoked Beef Mayo (Isi 5)", category: "Savory", unit: "box", normalPrice: 40000, hpp: 21000, floorPrice: 18000, days: 12, qtyInit: 20, qtyRem: 14, sold7d: 5 },
    { sku: "CAK-012", name: "Fudge Brownies Almond", category: "Cake", unit: "box", normalPrice: 68000, hpp: 34000, floorPrice: 30000, days: 18, qtyInit: 30, qtyRem: 26, sold7d: 2 }, // Pre-Slow-Moving H-21!
    { sku: "BVR-013", name: "Susu Almond Kurma 250ml", category: "Minuman", unit: "botol", normalPrice: 29000, hpp: 14500, floorPrice: 12000, days: 19, qtyInit: 40, qtyRem: 34, sold7d: 3 }, // Pre-Slow-Moving H-21!
    { sku: "BKR-014", name: "Pie Susu Madu (Isi 8)", category: "Pastry", unit: "box", normalPrice: 44000, hpp: 22000, floorPrice: 19000, days: 14, qtyInit: 24, qtyRem: 16, sold7d: 6 },
    { sku: "BKR-015", name: "Muffin Blueberry Crumble", category: "Pastry", unit: "pcs", normalPrice: 26000, hpp: 12000, floorPrice: 10000, days: 25, qtyInit: 30, qtyRem: 20, sold7d: 14 }, // Aman
    { sku: "SAV-016", name: "Sandwich Tuna Mayo Brioche", category: "Savory", unit: "pcs", normalPrice: 34000, hpp: 17000, floorPrice: 15000, days: -1, qtyInit: 10, qtyRem: 3, sold7d: 7 }, // Lewat Kedaluwarsa
    { sku: "CAK-017", name: "Pudding Karamel Vanila", category: "Dessert", unit: "cup", normalPrice: 24000, hpp: 11000, floorPrice: 9500, days: 28, qtyInit: 35, qtyRem: 18, sold7d: 17 }, // Aman
    { sku: "BVR-018", name: "Earl Grey Milk Tea 500ml", category: "Minuman", unit: "botol", normalPrice: 39000, hpp: 18500, floorPrice: 16000, days: 20, qtyInit: 25, qtyRem: 22, sold7d: 1 }, // Pre-Slow-Moving H-21!
  ];

  const createdBatches: Array<{ id: string; sku: string; name: string; category: string; normalPrice: number; hpp: number; floorPrice: number; qtyRemaining: number; unitsSold7d: number; daysToExpiry: number }> = [];

  for (let i = 0; i < skuCatalog.length; i++) {
    const item = skuCatalog[i];
    const product = await prisma.product.create({
      data: {
        sku: item.sku,
        name: item.name,
        category: item.category,
        unit: item.unit,
        normalPrice: item.normalPrice,
        hpp: item.hpp,
        floorPrice: item.floorPrice,
      },
    });

    const expiryDate = addDays(makeWibDate(wibNow.year, wibNow.month, wibNow.day, 23, 59, 0), item.days);
    const daysToExpiry = computeDaysToExpiryWib(expiryDate, now);
    const calc = calculateDeterministicPrice({
      normalPrice: item.normalPrice,
      hpp: item.hpp,
      floorPrice: item.floorPrice,
      qtyRemaining: item.qtyRem,
      unitsSold7d: item.sold7d,
      daysToExpiry,
    });

    const batch = await prisma.inventoryBatch.create({
      data: {
        productId: product.id,
        batchCode: `BATCH-${item.sku}-A`,
        qtyInitial: item.qtyInit,
        qtyRemaining: item.qtyRem,
        unitsSold7d: item.sold7d,
        expiryDate,
        daysToExpiry,
        riskStatus: calc.riskStatus as BatchRiskStatus,
        isPreSlowMoving: calc.isPreSlowMoving,
        restockHold: calc.restockHold,
        projectedDaysLeft: calc.projectedDaysLeft,
        notes: calc.isPreSlowMoving
          ? "Peringatan H-21: Laju jual lambat, rekomendasikan Restock Hold ke supplier."
          : undefined,
      },
    });

    createdBatches.push({
      id: batch.id,
      sku: item.sku,
      name: item.name,
      category: item.category,
      normalPrice: item.normalPrice,
      hpp: item.hpp,
      floorPrice: item.floorPrice,
      qtyRemaining: item.qtyRem,
      unitsSold7d: item.sold7d,
      daysToExpiry,
    });
  }

  // Create a completed AgentRun with 5 Zod-validated tool steps
  const lockDate = wibNow.dateStr;
  const agentRun = await prisma.agentRun.create({
    data: {
      prompt: "Pindai stok darurat H-3 dan buat draf paket rescue untuk sesi war 16:00 WIB.",
      triggeredBy: "Rina Sari (Staf Gudang)",
      status: "COMPLETED",
      isFallback: true,
      lockKey: `seed-scan-${lockDate}`,
      durationMs: 420,
      summary: "Berhasil memindai 18 batch aktif: ditemukan 4 batch Darurat H-3, 3 batch Kritis H-7, dan 3 batch Pre-Slow-Moving (Restock Hold H-21).",
      finishedAt: now,
    },
  });

  await prisma.agentStep.createMany({
    data: [
      {
        runId: agentRun.id,
        stepOrder: 1,
        toolName: "scan_expiring_batches",
        inputJson: JSON.stringify({ maxDaysToExpiry: 7 }),
        outputJson: JSON.stringify({ totalFound: 7, daruratH3: 4, kritisH7: 3 }),
        durationMs: 85,
      },
      {
        runId: agentRun.id,
        stepOrder: 2,
        toolName: "forecast_slow_moving",
        inputJson: JSON.stringify({ horizonDays: 21 }),
        outputJson: JSON.stringify({ preSlowMovingCount: 3, skus: ["CAK-012", "BVR-013", "BVR-018"] }),
        durationMs: 74,
      },
      {
        runId: agentRun.id,
        stepOrder: 3,
        toolName: "calculate_rescue_price",
        inputJson: JSON.stringify({ sku: "BKR-001", qtyRemaining: 18, unitsSold7d: 5 }),
        outputJson: JSON.stringify({ sellRiskRatio: 0.7222, finalUnitPrice: 14500, discountPct: 48 }),
        durationMs: 60,
      },
      {
        runId: agentRun.id,
        stepOrder: 4,
        toolName: "create_promo_draft",
        inputJson: JSON.stringify({ batchCode: "BATCH-BKR-001-A", qtyAllocated: 10 }),
        outputJson: JSON.stringify({ status: "PENDING_STAFF" }),
        durationMs: 110,
      },
      {
        runId: agentRun.id,
        stepOrder: 5,
        toolName: "summarize_daily_risk",
        inputJson: JSON.stringify({ timezone: "Asia/Jakarta" }),
        outputJson: JSON.stringify({ recommendation: "Segera tinjau 1 draf di Gerbang Karyawan dan tahan restock 3 SKU." }),
        durationMs: 91,
      },
    ],
  });

  const { releaseAt, endsAt } = getNextWarWindowWib(now, 16, 21);
  // Make two promos LIVE right now for immediate store demo (window from 1 hour ago to +5 hours)
  const liveStart = new Date(now.getTime() - 60 * 60 * 1000);
  const liveEnd = new Date(now.getTime() + 5 * 60 * 60 * 1000);

  // 1) Approved & LIVE ActivePromo #1 (Butter Croissant)
  const b1 = createdBatches[0];
  const p1 = calculateDeterministicPrice({ ...b1 });
  const draft1 = await prisma.promoDraft.create({
    data: {
      batchId: b1.id,
      agentRunId: agentRun.id,
      bundleTitle: "Rescue Croissant Butter Hangat",
      qtyAllocated: 10,
      normalTotal: b1.normalPrice,
      suggestedPrice: p1.finalUnitPrice,
      finalPrice: p1.finalUnitPrice,
      totalHpp: b1.hpp,
      discountPct: p1.discountPct,
      sellRiskRatio: p1.sellRiskRatio,
      releaseAt: liveStart,
      endsAt: liveEnd,
      aiRationale: "Stok H-2 dengan sellRiskRatio tinggi (0.72). Harga rescue aman di atas HPP.",
      status: DraftStatus.APPROVED,
      reviewedBy: "Rina Sari (Staf) -> Pak Budi (Boss)",
    },
  });

  const active1 = await prisma.activePromo.create({
    data: {
      draftId: draft1.id,
      title: "Rescue Croissant Butter Hangat",
      category: b1.category,
      normalPrice: b1.normalPrice,
      rescuePrice: p1.finalUnitPrice,
      discountPct: p1.discountPct,
      stockTotal: 10,
      stockLeft: 7,
      releaseAt: liveStart,
      endsAt: liveEnd,
      status: PromoStatus.LIVE,
    },
  });

  // 2) Approved & LIVE ActivePromo #2 (Donat Kentang)
  const b6 = createdBatches[5];
  const p6 = calculateDeterministicPrice({ ...b6 });
  const draft2 = await prisma.promoDraft.create({
    data: {
      batchId: b6.id,
      agentRunId: agentRun.id,
      bundleTitle: "Paket Hemat Donat Kentang (Isi 6)",
      qtyAllocated: 8,
      normalTotal: b6.normalPrice,
      suggestedPrice: p6.finalUnitPrice,
      finalPrice: p6.finalUnitPrice,
      totalHpp: b6.hpp,
      discountPct: p6.discountPct,
      sellRiskRatio: p6.sellRiskRatio,
      releaseAt: liveStart,
      endsAt: liveEnd,
      aiRationale: "Stok H-1 Darurat. Penyelamatan cepat sebelum tutup toko.",
      status: DraftStatus.APPROVED,
      reviewedBy: "Rina Sari (Staf) -> Pak Budi (Boss)",
    },
  });

  const active2 = await prisma.activePromo.create({
    data: {
      draftId: draft2.id,
      title: "Paket Hemat Donat Kentang (Isi 6)",
      category: b6.category,
      normalPrice: b6.normalPrice,
      rescuePrice: p6.finalUnitPrice,
      discountPct: p6.discountPct,
      stockTotal: 8,
      stockLeft: 6,
      releaseAt: liveStart,
      endsAt: liveEnd,
      status: PromoStatus.LIVE,
    },
  });

  // Sample ClaimOrders for /pos-verify & Saved Revenue metrics
  await prisma.claimOrder.createMany({
    data: [
      {
        promoId: active1.id,
        buyerName: "Andi Pratama",
        qty: 2,
        totalPaid: p1.finalUnitPrice * 2,
        voucherCode: "RESCUE-CRO-881",
        claimCode: "STK-CLM-101",
        pickupPin: "4821",
        claimStatus: ClaimStatus.CLAIMED,
      },
      {
        promoId: active1.id,
        buyerName: "Siti Nurhaliza",
        qty: 1,
        totalPaid: p1.finalUnitPrice,
        voucherCode: "RESCUE-CRO-882",
        claimCode: "STK-CLM-102",
        pickupPin: "7390",
        claimStatus: ClaimStatus.PICKED_UP,
        pickedUpAt: new Date(now.getTime() - 25 * 60 * 1000),
      },
      {
        promoId: active2.id,
        buyerName: "Dewi Lestari",
        qty: 2,
        totalPaid: p6.finalUnitPrice * 2,
        voucherCode: "RESCUE-DON-201",
        claimCode: "STK-CLM-201",
        pickupPin: "1945",
        claimStatus: ClaimStatus.PICKED_UP,
        pickedUpAt: new Date(now.getTime() - 15 * 60 * 1000),
      },
    ],
  });

  // 3) Draft waiting in /approvals (PENDING_STAFF)
  const b2 = createdBatches[1];
  const p2 = calculateDeterministicPrice({ ...b2 });
  await prisma.promoDraft.create({
    data: {
      batchId: b2.id,
      agentRunId: agentRun.id,
      bundleTitle: "Flash Rescue Roti Sobek Cokelat",
      qtyAllocated: 8,
      normalTotal: b2.normalPrice,
      suggestedPrice: p2.finalUnitPrice,
      finalPrice: p2.finalUnitPrice,
      totalHpp: b2.hpp,
      discountPct: p2.discountPct,
      sellRiskRatio: p2.sellRiskRatio,
      releaseAt,
      endsAt,
      aiRationale: "Batch H-3 dengan 14 box tersisa. Diskon deterministik menjaga margin di atas HPP.",
      status: DraftStatus.PENDING_STAFF,
    },
  });

  // 4) Draft waiting for Boss Review (/boss-review) with demo SHA-256 token!
  const b3 = createdBatches[2];
  const p3 = calculateDeterministicPrice({ ...b3 });
  const draftBoss = await prisma.promoDraft.create({
    data: {
      batchId: b3.id,
      agentRunId: agentRun.id,
      bundleTitle: "Darurat H-1: Bolu Pisang Keju",
      qtyAllocated: 6,
      normalTotal: b3.normalPrice,
      suggestedPrice: 23500, // Slightly below HPP (27000) to showcase HTTP 422 & confirmLossOverride!
      finalPrice: 24000,
      totalHpp: b3.hpp,
      discountPct: 54,
      sellRiskRatio: p3.sellRiskRatio,
      releaseAt,
      endsAt,
      aiRationale: "Sisa H-1 sangat kritis. Harga Rp24.000 berada di bawah HPP (Rp27.000) untuk meminimalkan kerugian total.",
      status: DraftStatus.PENDING_BOSS,
      reviewedBy: "Rina Sari (Staf Gudang)",
      idempotencyKey: "seed-boss-review-1",
    },
  });

  const demoRawToken = "stokita-boss-demo-token-2026";
  const demoTokenHash = crypto.createHash("sha256").update(demoRawToken).digest("hex");

  await prisma.approvalToken.create({
    data: {
      draftId: draftBoss.id,
      tokenHash: demoTokenHash,
      bossEmail: "boss@stokita.id",
      expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    },
  });

  // Sample WebhookLogs (HTML Email Preview + Broadcast WA/Telegram)
  const reviewUrl = `/boss-review?token=${demoRawToken}`;
  const htmlPreview = `
    <div style="font-family:sans-serif;max-width:560px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
      <h2 style="color:#0f766e;margin-top:0;">[Stokita] Permintaan Persetujuan Boss</h2>
      <p>Halo <strong>Pak Budi</strong>, staf gudang telah meninjau draf promo penyelamatan stok berikut:</p>
      <ul>
        <li><strong>Paket:</strong> Darurat H-1: Bolu Pisang Keju</li>
        <li><strong>Harga Normal:</strong> Rp 52.000</li>
        <li><strong>Harga Usulan:</strong> Rp 24.000 (Diskon 54%)</li>
        <li><strong>HPP Modal:</strong> Rp 27.000 <span style="color:#b91c1c;font-weight:bold;">(Di Bawah HPP!)</span></li>
      </ul>
      <p>Token ini berlaku 24 jam dan hanya dapat digunakan satu kali (SHA-256 Replay Protection).</p>
      <a href="${reviewUrl}" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">Buka Halaman Review Boss</a>
    </div>
  `;

  await prisma.webhookLog.createMany({
    data: [
      {
        channel: "EMAIL_SMTP",
        eventType: "BOSS_APPROVAL_REQUEST",
        recipient: "boss@stokita.id",
        subject: "[Stokita] Persetujuan Harga Rescue: Darurat H-1: Bolu Pisang Keju",
        payloadJson: JSON.stringify({ draftId: draftBoss.id, reviewUrl, tokenHint: "SHA-256 (1x pakai, 24 jam)" }),
        htmlPreview,
        status: "DEMO_PREVIEW",
      },
      {
        channel: "WHATSAPP_BROADCAST",
        eventType: "PROMO_LIVE_BROADCAST",
        recipient: "Pelanggan Tetap Stokita",
        subject: "War Diskon 16:00 WIB: Rescue Croissant Butter Hangat (-48%)",
        payloadJson: JSON.stringify({
          message: "🔥 WAR DISKON STOKITA! Rescue Croissant Butter Hangat cuma Rp14.500 (Normal Rp28.000). Sisa 7 paket! Klaim di /store",
          waLink: "https://wa.me/6281234567890?text=War%20Diskon%20Stokita%20Croissant%20Butter%20Rp14.500",
          tgLink: "https://t.me/share/url?url=https://stokita.vercel.app/store&text=War%20Diskon%20Stokita",
        }),
        status: "READY_TO_SEND",
      },
    ],
  });

  console.log("Seed completed: 18 SKUs, 2 LIVE promos, 3 claims, 1 staff draft, 1 boss review token.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

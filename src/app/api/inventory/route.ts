import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { computeDaysToExpiryWib } from "@/lib/timezone";
import { calculateDeterministicPrice } from "@/lib/pricing";

const CreateInventorySchema = z.object({
  sku: z.string().min(2).max(32),
  name: z.string().min(2).max(120),
  category: z.string().min(2).max(60),
  unit: z.string().default("pcs"),
  normalPrice: z.number().int().positive(),
  hpp: z.number().int().positive(),
  floorPrice: z.number().int().positive(),
  batchCode: z.string().min(2).max(40),
  qtyInitial: z.number().int().positive(),
  unitsSold7d: z.number().int().min(0).default(0),
  expiryDate: z.string().min(8),
});

const UpdateBatchSchema = z.object({
  batchId: z.string().min(1),
  qtyRemaining: z.number().int().min(0).optional(),
  unitsSold7d: z.number().int().min(0).optional(),
  restockHold: z.boolean().optional(),
});

export async function GET() {
  try {
    const batches = await prisma.inventoryBatch.findMany({
      include: { product: true },
      orderBy: [{ daysToExpiry: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ batches });
  } catch (error) {
    console.error("Inventory GET error:", error);
    return NextResponse.json({ error: "Failed to load inventory" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = CreateInventorySchema.parse(body);

    const expiryDate = new Date(data.expiryDate);
    const daysToExpiry = computeDaysToExpiryWib(expiryDate);
    const calc = calculateDeterministicPrice({
      normalPrice: data.normalPrice,
      hpp: data.hpp,
      floorPrice: data.floorPrice,
      qtyRemaining: data.qtyInitial,
      unitsSold7d: data.unitsSold7d,
      daysToExpiry,
    });

    const product = await prisma.product.upsert({
      where: { sku: data.sku },
      update: {
        name: data.name,
        category: data.category,
        unit: data.unit,
        normalPrice: data.normalPrice,
        hpp: data.hpp,
        floorPrice: data.floorPrice,
      },
      create: {
        sku: data.sku,
        name: data.name,
        category: data.category,
        unit: data.unit,
        normalPrice: data.normalPrice,
        hpp: data.hpp,
        floorPrice: data.floorPrice,
      },
    });

    const batch = await prisma.inventoryBatch.create({
      data: {
        productId: product.id,
        batchCode: data.batchCode,
        qtyInitial: data.qtyInitial,
        qtyRemaining: data.qtyInitial,
        unitsSold7d: data.unitsSold7d,
        expiryDate,
        daysToExpiry,
        riskStatus: calc.riskStatus,
        isPreSlowMoving: calc.isPreSlowMoving,
        restockHold: calc.restockHold,
        projectedDaysLeft: calc.projectedDaysLeft,
      },
      include: { product: true },
    });

    return NextResponse.json({ batch }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Validasi gagal", details: error.flatten() }, { status: 400 });
    }
    console.error("Inventory POST error:", error);
    return NextResponse.json({ error: "Gagal menambahkan SKU/Batch" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const data = UpdateBatchSchema.parse(body);

    const existing = await prisma.inventoryBatch.findUnique({
      where: { id: data.batchId },
      include: { product: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Batch tidak ditemukan" }, { status: 404 });
    }

    const nextQty = data.qtyRemaining ?? existing.qtyRemaining;
    const nextSold = data.unitsSold7d ?? existing.unitsSold7d;
    const daysToExpiry = computeDaysToExpiryWib(existing.expiryDate);

    const calc = calculateDeterministicPrice({
      normalPrice: existing.product.normalPrice,
      hpp: existing.product.hpp,
      floorPrice: existing.product.floorPrice,
      qtyRemaining: nextQty,
      unitsSold7d: nextSold,
      daysToExpiry,
    });

    const updated = await prisma.inventoryBatch.update({
      where: { id: data.batchId },
      data: {
        qtyRemaining: nextQty,
        unitsSold7d: nextSold,
        daysToExpiry,
        riskStatus: calc.riskStatus,
        isPreSlowMoving: calc.isPreSlowMoving,
        restockHold: data.restockHold ?? calc.restockHold,
        projectedDaysLeft: calc.projectedDaysLeft,
      },
      include: { product: true },
    });

    return NextResponse.json({ batch: updated });
  } catch (error) {
    console.error("Inventory PATCH error:", error);
    return NextResponse.json({ error: "Gagal memperbarui batch" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const batchId = req.nextUrl.searchParams.get("batchId");
    if (!batchId) {
      return NextResponse.json({ error: "batchId diperlukan" }, { status: 400 });
    }
    await prisma.inventoryBatch.delete({ where: { id: batchId } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Inventory DELETE error:", error);
    return NextResponse.json({ error: "Gagal menghapus batch" }, { status: 500 });
  }
}

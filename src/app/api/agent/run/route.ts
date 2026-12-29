import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runStokitaAgent } from "@/lib/agent-engine";

const RunAgentSchema = z.object({
  prompt: z.string().min(3).max(500).default("Jalankan pindai harian stok mendekati kedaluwarsa (H-7 & H-3) dan cek Pre-Slow-Moving H-21."),
  triggeredBy: z.string().default("Rina Sari (Staf Gudang)"),
  forceNewLock: z.boolean().optional(),
});

export async function GET() {
  try {
    const runs = await prisma.agentRun.findMany({
      include: {
        steps: {
          orderBy: { stepOrder: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    return NextResponse.json({ runs });
  } catch (error) {
    console.error("Agent GET error:", error);
    return NextResponse.json({ error: "Gagal memuat riwayat agen" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { prompt, triggeredBy, forceNewLock } = RunAgentSchema.parse(body);

    const result = await runStokitaAgent(prompt, triggeredBy, forceNewLock);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Prompt tidak valid", details: error.flatten() }, { status: 400 });
    }
    console.error("Agent POST error:", error);
    return NextResponse.json({ error: "Gagal menjalankan agen AI" }, { status: 500 });
  }
}

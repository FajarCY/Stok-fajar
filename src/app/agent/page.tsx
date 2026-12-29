"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatWibDateTime } from "@/lib/timezone";
import { Bot, Play, ShieldAlert, CheckCircle2, Clock, Lock } from "lucide-react";

interface AgentStepLog {
  id?: string;
  stepOrder: number;
  toolName: string;
  inputJson?: string;
  outputJson?: string;
  input?: unknown;
  output?: unknown;
  durationMs: number;
}

interface AgentRunLog {
  id: string;
  prompt: string;
  triggeredBy: string;
  status: string;
  isFallback: boolean;
  lockKey: string | null;
  durationMs: number | null;
  summary: string | null;
  createdAt: string;
  steps: AgentStepLog[];
}

export default function AgentPage() {
  const [prompt, setPrompt] = useState(
    "Pindai stok darurat H-3 dan kritis H-7 hari ini, deteksi Pre-Slow-Moving H-21, dan buat draf promo untuk sesi war 16:00 WIB."
  );
  const [running, setRunning] = useState(false);
  const [runs, setRuns] = useState<AgentRunLog[]>([]);
  const [lastNotice, setLastNotice] = useState<string | null>(null);

  const loadRuns = async () => {
    const res = await fetch("/api/agent/run");
    const data = await res.json();
    setRuns(data.runs || []);
  };

  useEffect(() => {
    loadRuns();
  }, []);

  const handleRun = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setRunning(true);
    setLastNotice(null);
    try {
      const res = await fetch("/api/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (data.deduplicated) {
        setLastNotice(
          `Idempotency Lock aktif: Eksekusi untuk menit & prompt yang sama sudah dijalankan (${data.runId}).`
        );
      } else {
        setLastNotice(
          `Pindai selesai dalam ${data.durationMs}ms (${
            data.isFallback ? "Fallback Engine Deterministik" : "Gemini API"
          }) • ${data.draftsCreated} draf promo baru dibuat.`
        );
      }
      await loadRuns();
    } finally {
      setRunning(false);
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Ruang Agen AI</h1>
          <p className="text-sm text-slate-600 mt-1">
            Orkestrasi Gemini API (5 tools tervalidasi Zod) + Fallback Deterministik otomatis (batas 8 detik).
          </p>
        </div>
        <Link
          href="/approvals"
          className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-800 self-start"
        >
          Ke Gerbang Karyawan →
        </Link>
      </div>

      {/* Prompt Runner */}
      <form
        onSubmit={handleRun}
        className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs mb-6"
      >
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Instruksi Bahasa Alami untuk Agen Stokita
        </label>
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-700"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-teal-700" />
            <span>Dilindungi <code>lockKey</code> idempotency &amp; kalkulator harga deterministik</span>
          </div>
          <button
            type="submit"
            disabled={running}
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Play className="w-4 h-4" />
            <span>{running ? "Memindai..." : "Jalankan Pindai Harian"}</span>
          </button>
        </div>

        {lastNotice && (
          <div className="mt-4 p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-sm font-medium">
            {lastNotice}
          </div>
        )}
      </form>

      {/* Run History & 5 Zod Tools Log */}
      <div className="space-y-5">
        {runs.map((run) => (
          <div
            key={run.id}
            className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Bot className="w-4 h-4 text-teal-700" />
                  <span className="font-bold text-slate-900 text-sm">{run.prompt}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span>{formatWibDateTime(run.createdAt)}</span>
                  <span className="font-mono flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {run.durationMs ?? 0} ms
                  </span>
                  {run.lockKey && (
                    <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                      lock: {run.lockKey}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {run.isFallback ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Fallback Mode
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Gemini AI Active
                  </span>
                )}
              </div>
            </div>

            {run.summary && (
              <p className="mt-3 text-sm text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                {run.summary}
              </p>
            )}

            <div className="mt-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Log Pemanggilan Tools Tervalidasi Zod ({run.steps.length} langkah)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {run.steps.map((s) => (
                  <div
                    key={`${run.id}-${s.stepOrder}`}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 text-xs"
                  >
                    <div className="flex items-center justify-between font-mono font-semibold text-teal-800">
                      <span>
                        #{s.stepOrder} {s.toolName}
                      </span>
                      <span className="text-slate-500">{s.durationMs}ms</span>
                    </div>
                    <pre className="mt-1.5 text-[11px] text-slate-600 overflow-x-auto whitespace-pre-wrap break-all font-mono">
                      {s.outputJson || JSON.stringify(s.output)}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}

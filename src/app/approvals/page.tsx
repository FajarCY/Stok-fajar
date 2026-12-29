"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { formatRupiah, formatWibDateTime } from "@/lib/timezone";
import { ShieldCheck, Send, XCircle, AlertTriangle, ExternalLink } from "lucide-react";

interface DraftItem {
  id: string;
  bundleTitle: string;
  qtyAllocated: number;
  normalTotal: number;
  suggestedPrice: number;
  finalPrice: number;
  totalHpp: number;
  discountPct: number;
  sellRiskRatio: number;
  releaseAt: string;
  endsAt: string;
  aiRationale: string;
  status: string;
  reviewedBy: string | null;
  rejectionReason: string | null;
  batch: {
    batchCode: string;
    daysToExpiry: number;
    riskStatus: string;
    product: {
      name: string;
      sku: string;
    };
  };
}

export default function ApprovalsPage() {
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [releaseEdits, setReleaseEdits] = useState<Record<string, string>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ msg: string; reviewUrl?: string } | null>(null);

  const loadDrafts = async () => {
    setLoading(true);
    const res = await fetch("/api/approvals");
    const data = await res.json();
    const list: DraftItem[] = data.drafts || [];
    setDrafts(list);
    const pMap: Record<string, string> = {};
    const rMap: Record<string, string> = {};
    for (const d of list) {
      pMap[d.id] = String(d.finalPrice);
      rMap[d.id] = new Date(d.releaseAt).toISOString().slice(0, 16);
    }
    setPriceEdits(pMap);
    setReleaseEdits(rMap);
    setLoading(false);
  };

  useEffect(() => {
    loadDrafts();
  }, []);

  const handleDecision = async (draftId: string, action: "SEND_TO_BOSS" | "REJECT") => {
    setBusyId(draftId);
    setFeedback(null);
    try {
      const idempotencyKey = `staff-${draftId}-${action}-${Date.now()}`;
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draftId,
          action,
          finalPrice: Number(priceEdits[draftId]),
          releaseAt: releaseEdits[draftId] ? new Date(releaseEdits[draftId]).toISOString() : undefined,
          rejectionReason: rejectReasons[draftId] || undefined,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({
          msg:
            action === "SEND_TO_BOSS"
              ? `Token SHA-256 dikirim ke email Boss (${data.emailStatus}).`
              : "Draf ditolak oleh Karyawan dan dicatat ke log audit.",
          reviewUrl: data.reviewUrl,
        });
        await loadDrafts();
      } else {
        setFeedback({ msg: data.error || "Gagal memproses keputusan." });
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Gerbang Karyawan (Lapis 1)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Tinjau draf AI, sesuaikan harga &amp; jadwal rilis, lalu kirim token persetujuan SHA-256 ke email Boss.
        </p>
      </div>

      {feedback && (
        <div className="mb-6 p-4 rounded-2xl bg-teal-50 border border-teal-200 text-teal-900 text-sm flex flex-wrap items-center justify-between gap-3">
          <span className="font-medium">{feedback.msg}</span>
          {feedback.reviewUrl && (
            <Link
              href={feedback.reviewUrl}
              className="px-3.5 py-1.5 rounded-lg bg-teal-700 text-white font-semibold text-xs flex items-center gap-1.5"
            >
              <span>Buka Review Boss (Demo)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <div className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : drafts.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-slate-500 text-sm">
          Belum ada draf promo. Jalankan pindai di Ruang Agen AI terlebih dahulu.
        </div>
      ) : (
        <div className="space-y-4">
          {drafts.map((d) => {
            const editedPrice = Number(priceEdits[d.id] || d.finalPrice);
            const isBelowHpp = editedPrice < d.totalHpp;
            const isPendingStaff = d.status === "PENDING_STAFF";

            return (
              <div
                key={d.id}
                className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <ShieldCheck className="w-4 h-4 text-teal-700" />
                      <h2 className="font-bold text-base text-slate-900">{d.bundleTitle}</h2>
                      <RiskBadge
                        status={d.batch.riskStatus}
                        daysToExpiry={d.batch.daysToExpiry}
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-1 font-mono">
                      {d.batch.product.sku} • {d.batch.product.name} • Kuota: {d.qtyAllocated} pkt •
                      sellRiskRatio: {d.sellRiskRatio}
                    </p>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      d.status === "PENDING_STAFF"
                        ? "bg-sky-100 text-sky-800"
                        : d.status === "PENDING_BOSS"
                        ? "bg-amber-100 text-amber-900"
                        : d.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {d.status}
                  </span>
                </div>

                <p className="mt-3 text-sm text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {d.aiRationale}
                </p>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div>
                    <div className="text-xs text-slate-500">Normal / HPP Modal</div>
                    <div className="font-mono text-sm font-semibold text-slate-900 mt-1">
                      {formatRupiah(d.normalTotal)} / {formatRupiah(d.totalHpp)}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Harga Final (Rp)
                    </label>
                    <input
                      type="number"
                      disabled={!isPendingStaff}
                      value={priceEdits[d.id] || ""}
                      onChange={(e) => setPriceEdits({ ...priceEdits, [d.id]: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Jadwal Rilis (WIB)
                    </label>
                    <div className="text-xs font-mono text-slate-600 py-2">
                      {formatWibDateTime(d.releaseAt)}
                    </div>
                  </div>

                  {isPendingStaff && (
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => handleDecision(d.id, "REJECT")}
                        className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Tolak</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => handleDecision(d.id, "SEND_TO_BOSS")}
                        className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Send className="w-4 h-4" />
                        <span>Kirim ke Boss</span>
                      </button>
                    </div>
                  )}
                </div>

                {isBelowHpp && (
                  <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-medium">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      Peringatan Rugi di Bawah HPP: Harga ({formatRupiah(editedPrice)}) lebih rendah
                      dari HPP ({formatRupiah(d.totalHpp)}). Boss wajib mencentang{" "}
                      <code>confirmLossOverride</code> agar tidak ditolak HTTP 422.
                    </span>
                  </div>
                )}

                {isPendingStaff && (
                  <div className="mt-3">
                    <input
                      value={rejectReasons[d.id] || ""}
                      onChange={(e) => setRejectReasons({ ...rejectReasons, [d.id]: e.target.value })}
                      placeholder="Alasan penolakan (opsional jika menolak)..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}

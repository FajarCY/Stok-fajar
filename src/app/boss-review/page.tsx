"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatRupiah, formatWibDateTime } from "@/lib/timezone";
import { KeyRound, ShieldAlert, CheckCircle2, XCircle, Lock } from "lucide-react";

interface BossReviewPayload {
  tokenStatus: "VALID" | "CONSUMED" | "EXPIRED" | "NOT_FOUND" | "MISSING";
  tokenHashPrefix?: string;
  bossEmail?: string;
  expiresAt?: string;
  consumedAt?: string | null;
  decision?: string | null;
  confirmLossOverride?: boolean;
  draft?: {
    id: string;
    bundleTitle: string;
    qtyAllocated: number;
    normalTotal: number;
    finalPrice: number;
    totalHpp: number;
    discountPct: number;
    releaseAt: string;
    endsAt: string;
    aiRationale: string;
    status: string;
    batch: {
      product: { name: string; sku: string };
    };
  };
}

function BossReviewInner() {
  const searchParams = useSearchParams();
  const urlToken = searchParams.get("token") || "";
  const [tokenInput, setTokenInput] = useState(urlToken || "stokita-boss-demo-token-2026");
  const [data, setData] = useState<BossReviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmLossOverride, setConfirmLossOverride] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validateToken = async (tok: string) => {
    setLoading(true);
    setErrorMsg(null);
    const res = await fetch(`/api/boss-review?token=${encodeURIComponent(tok)}`);
    const json = await res.json();
    setData(json);
    setLoading(false);
  };

  useEffect(() => {
    const initial = urlToken || "stokita-boss-demo-token-2026";
    setTokenInput(initial);
    validateToken(initial);
  }, [urlToken]);

  const submitDecision = async (decision: "APPROVE" | "REJECT") => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/boss-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: tokenInput,
          decision,
          confirmLossOverride,
          rejectionReason: rejectionReason || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(`${res.status} — ${json.error}`);
      } else {
        setSuccessMsg(
          decision === "APPROVE"
            ? `Promo disetujui & tayang di /store! Token ditandai consumed pada ${formatWibDateTime(
                json.consumedAt
              )}.`
            : `Promo ditolak Boss. Token ditandai consumed pada ${formatWibDateTime(
                json.consumedAt
              )}.`
        );
        await validateToken(tokenInput);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const draft = data?.draft;
  const isBelowHpp = draft ? draft.finalPrice < draft.totalHpp : false;

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Review Boss (Lapis 2 • SHA-256)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Validasi token satu kali pakai (24 jam), Hard Stop Kerugian (HTTP 422), dan Audit Replay Protection.
        </p>
      </div>

      {/* Token Lookup Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs mb-6 flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label className="block text-xs font-semibold text-slate-500 mb-1">
            Token Persetujuan SHA-256
          </label>
          <input
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Tempel token dari email Boss..."
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono"
          />
        </div>
        <button
          type="button"
          onClick={() => validateToken(tokenInput)}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold self-end"
        >
          Validasi Token
        </button>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : !data || data.tokenStatus === "NOT_FOUND" ? (
        <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          Token SHA-256 tidak ditemukan. Periksa tautan dari email atau halaman{" "}
          <Link href="/logs" className="underline font-semibold">
            Log Audit &amp; Preview
          </Link>
          .
        </div>
      ) : (
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-5">
          {/* Replay Protection Audit Banner */}
          <div
            className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
              data.tokenStatus === "VALID"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : data.tokenStatus === "CONSUMED"
                ? "bg-slate-100 border-slate-300 text-slate-800"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5 shrink-0" />
              <div>
                <div className="font-bold text-sm">
                  Audit Replay Protection: Status Token = {data.tokenStatus}
                </div>
                <div className="text-xs font-mono opacity-80">
                  SHA-256 Hash: {data.tokenHashPrefix} • Boss: {data.bossEmail}
                </div>
              </div>
            </div>
            {data.consumedAt && (
              <div className="text-xs font-mono bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                consumedAt: {formatWibDateTime(data.consumedAt)} ({data.decision})
              </div>
            )}
          </div>

          {draft && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Paket Promo</div>
                  <div className="font-bold text-sm text-slate-900 mt-0.5">{draft.bundleTitle}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Harga Normal</div>
                  <div className="font-mono text-sm text-slate-700 mt-0.5">
                    {formatRupiah(draft.normalTotal)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Harga Rescue</div>
                  <div className="font-mono text-sm font-bold text-teal-700 mt-0.5">
                    {formatRupiah(draft.finalPrice)} (-{draft.discountPct}%)
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">HPP Modal</div>
                  <div
                    className={`font-mono text-sm font-bold mt-0.5 ${
                      isBelowHpp ? "text-rose-700" : "text-slate-900"
                    }`}
                  >
                    {formatRupiah(draft.totalHpp)}
                  </div>
                </div>
              </div>

              <p className="text-sm text-slate-600">{draft.aiRationale}</p>

              {isBelowHpp && data.tokenStatus === "VALID" && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
                  <div className="flex items-start gap-2 text-rose-900 text-sm font-semibold">
                    <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>
                      Peringatan Hard Stop Kerugian: Harga jual ({formatRupiah(draft.finalPrice)})
                      di bawah HPP ({formatRupiah(draft.totalHpp)}).
                    </span>
                  </div>
                  <label className="flex items-center gap-2.5 text-sm text-rose-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmLossOverride}
                      onChange={(e) => setConfirmLossOverride(e.target.checked)}
                      className="w-4 h-4 rounded border-rose-400 text-rose-700"
                    />
                    <span className="font-medium">
                      Saya mengerti risiko kerugian dan mengaktifkan{" "}
                      <code>confirmLossOverride</code>
                    </span>
                  </label>
                </div>
              )}

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 text-sm font-semibold">
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold flex items-center justify-between gap-3">
                  <span>{successMsg}</span>
                  <Link
                    href="/logs"
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs"
                  >
                    Lihat Broadcast di /logs
                  </Link>
                </div>
              )}

              {data.tokenStatus === "VALID" && (
                <div className="pt-2 space-y-3">
                  <input
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Catatan / alasan penolakan Boss (jika menolak)..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <div className="flex flex-wrap gap-3 justify-end">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => submitDecision("REJECT")}
                      className="px-5 py-2.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-sm font-semibold flex items-center gap-2"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Tolak Promo</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => submitDecision("APPROVE")}
                      className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Setujui &amp; Tayangkan ke Store</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function BossReviewPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="text-sm text-slate-500">Memuat Review Boss...</div>}>
        <BossReviewInner />
      </Suspense>
    </AppShell>
  );
}

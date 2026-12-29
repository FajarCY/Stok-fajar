"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { formatRupiah } from "@/lib/timezone";
import {
  TrendingUp,
  ShieldAlert,
  Percent,
  ArrowRight,
  AlertTriangle,
  PackageCheck,
} from "lucide-react";

interface DashboardData {
  kpis: {
    savedRevenue: number;
    writeOffAvoided: number;
    saveRatePct: number;
    totalBatches: number;
    pendingApprovals: number;
    livePromos: number;
    totalClaims: number;
  };
  riskDistribution: Record<string, number>;
  restockHoldAlerts: Array<{
    batchId: string;
    batchCode: string;
    sku: string;
    name: string;
    qtyRemaining: number;
    unitsSold7d: number;
    daysToExpiry: number;
    projectedDaysLeft: number;
  }>;
  pendingDrafts: Array<{
    id: string;
    bundleTitle: string;
    finalPrice: number;
    totalHpp: number;
    discountPct: number;
    status: string;
    batch: {
      daysToExpiry: number;
      riskStatus: string;
      product: { name: string; sku: string };
    };
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dasbor Eksekutif
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Ringkasan penyelamatan stok near-expiry, dampak finansial, dan peringatan dini H-21.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/agent"
            className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors"
          >
            Jalankan Agen AI
          </Link>
          <Link
            href="/store"
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors"
          >
            Buka Store
          </Link>
        </div>
      </div>

      {loading || !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>Saved Revenue</span>
                <TrendingUp className="w-4 h-4 text-teal-600" />
              </div>
              <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
                {formatRupiah(data.kpis.savedRevenue)}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Dari {data.kpis.totalClaims} transaksi klaim rescue O2O
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>Write-off Avoided</span>
                <PackageCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-emerald-700 font-mono">
                {formatRupiah(data.kpis.writeOffAvoided)}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Nilai harga normal stok yang berhasil dicegah dari buang sia-sia
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>Save Rate (%)</span>
                <Percent className="w-4 h-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
                {data.kpis.saveRatePct}%
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {data.kpis.livePromos} promo aktif • {data.kpis.pendingApprovals} antrean persetujuan
              </p>
            </div>
          </div>

          {/* Risk Distribution */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-900">Distribusi Risiko Batch (Zona WIB)</h2>
              <Link href="/inventory" className="text-xs font-semibold text-teal-700 hover:underline">
                Kelola {data.kpis.totalBatches} Batch →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { key: "DARURAT_H3", label: "Darurat H-3", color: "bg-rose-50 border-rose-200 text-rose-800" },
                { key: "KRITIS_H7", label: "Kritis H-7", color: "bg-amber-50 border-amber-200 text-amber-800" },
                { key: "WASPADA_H14", label: "Waspada H-14", color: "bg-sky-50 border-sky-200 text-sky-800" },
                { key: "AMAN", label: "Aman", color: "bg-emerald-50 border-emerald-200 text-emerald-800" },
                { key: "LEWAT_KEDALUWARSA", label: "Kedaluwarsa", color: "bg-slate-100 border-slate-300 text-slate-700" },
              ].map((tier) => (
                <div key={tier.key} className={`p-3.5 rounded-xl border ${tier.color}`}>
                  <div className="text-xs font-semibold">{tier.label}</div>
                  <div className="mt-1 text-2xl font-extrabold font-mono">
                    {data.riskDistribution[tier.key] ?? 0}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Two Columns: Restock Hold H-21 & Pending Approvals */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Restock Hold H-21 */}
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <h2 className="font-bold text-slate-900">
                    Peringatan Restock Hold (Smart Forecast H-21)
                  </h2>
                </div>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                  {data.restockHoldAlerts.length} SKU
                </span>
              </div>

              {data.restockHoldAlerts.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Tidak ada SKU dengan indikasi Pre-Slow-Moving saat ini.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.restockHoldAlerts.map((item) => (
                    <div
                      key={item.batchId}
                      className="p-3.5 rounded-xl border border-amber-200/80 bg-amber-50/40 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-sm text-slate-900">
                          {item.name}{" "}
                          <span className="text-xs font-mono text-slate-500">({item.sku})</span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Sisa {item.qtyRemaining} • Terjual 7h: {item.unitsSold7d} • Estimasi habis:{" "}
                          <span className="font-semibold text-rose-700">
                            {item.projectedDaysLeft} hari
                          </span>{" "}
                          (Kedaluwarsa H-{item.daysToExpiry})
                        </div>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-200/80 text-amber-950 text-xs font-bold">
                        Restock Hold
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Antrean Persetujuan */}
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-teal-700" />
                  <h2 className="font-bold text-slate-900">Antrean Persetujuan</h2>
                </div>
                <Link
                  href="/approvals"
                  className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1"
                >
                  <span>Buka Gerbang</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {data.pendingDrafts.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Semua draf promo telah diproses. Jalankan Agen AI untuk memindai stok baru.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.pendingDrafts.map((d) => (
                    <div
                      key={d.id}
                      className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-sm text-slate-900">{d.bundleTitle}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <RiskBadge
                            status={d.batch.riskStatus}
                            daysToExpiry={d.batch.daysToExpiry}
                          />
                          <span className="text-xs text-slate-600 font-mono">
                            {formatRupiah(d.finalPrice)} (-{d.discountPct}%)
                          </span>
                        </div>
                      </div>
                      <Link
                        href={d.status === "PENDING_BOSS" ? "/boss-review" : "/approvals"}
                        className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800"
                      >
                        {d.status === "PENDING_BOSS" ? "Menunggu Boss" : "Tinjau Staf"}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}

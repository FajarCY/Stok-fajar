"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatRupiah, formatWibDateTime } from "@/lib/timezone";
import { QrCode, CheckCircle2, AlertCircle } from "lucide-react";

interface OrderItem {
  id: string;
  buyerName: string;
  qty: number;
  totalPaid: number;
  claimCode: string;
  pickupPin: string;
  claimStatus: "CLAIMED" | "PICKED_UP" | "EXPIRED_PICKUP";
  pickedUpAt: string | null;
  createdAt: string;
  promo: { title: string };
}

export default function PosVerifyPage() {
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadOrders = async () => {
    const res = await fetch("/api/pos-verify");
    const data = await res.json();
    setOrders(data.orders || []);
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    setResultMsg(null);
    try {
      const res = await fetch("/api/pos-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResultMsg({ ok: false, text: json.error || "Verifikasi gagal." });
      } else {
        setResultMsg({
          ok: true,
          text: `Berhasil! Pesanan ${json.order.claimCode} (${json.order.buyerName}) berubah menjadi PICKED_UP.`,
        });
        setQuery("");
        await loadOrders();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Verifikasi Pengambilan Kasir (O2O)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Validasi kode klaim atau PIN 4 digit pembeli di meja kasir untuk mengubah status{" "}
          <code>CLAIMED</code> → <code>PICKED_UP</code>.
        </p>
      </div>

      {/* Verify Form */}
      <form
        onSubmit={handleVerify}
        className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs mb-6 max-w-2xl"
      >
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Masukkan Kode Klaim atau PIN 4 Digit
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Contoh: STK-CLM-101 atau 4821"
            className="flex-1 px-4 py-3 rounded-xl border border-slate-300 font-mono text-base"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <QrCode className="w-4 h-4" />
            <span>{busy ? "Memeriksa..." : "Verifikasi Pengambilan"}</span>
          </button>
        </div>

        {resultMsg && (
          <div
            className={`mt-4 p-3.5 rounded-xl border text-sm font-medium flex items-center gap-2 ${
              resultMsg.ok
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            {resultMsg.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{resultMsg.text}</span>
          </div>
        )}
      </form>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900 text-sm">
          Daftar Klaim O2O Terbaru
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-4 py-3">Kode Klaim &amp; PIN</th>
                <th className="px-4 py-3">Pembeli &amp; Paket</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Waktu Ambil (WIB)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono">
                    <div className="font-bold text-slate-900">{o.claimCode}</div>
                    <div className="text-xs text-teal-700">PIN: {o.pickupPin}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{o.buyerName}</div>
                    <div className="text-xs text-slate-500">
                      {o.promo.title} ({o.qty} pkt)
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    {formatRupiah(o.totalPaid)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        o.claimStatus === "PICKED_UP"
                          ? "bg-emerald-100 text-emerald-800"
                          : o.claimStatus === "CLAIMED"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {o.claimStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {o.pickedUpAt ? formatWibDateTime(o.pickedUpAt) : "Belum diambil"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

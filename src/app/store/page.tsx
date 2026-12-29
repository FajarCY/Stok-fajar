"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { formatRupiah, formatWibDateTime } from "@/lib/timezone";
import { Store, Clock, Flame, CheckCircle2, AlertCircle, ShoppingBag, ArrowLeft } from "lucide-react";

interface StorePromo {
  id: string;
  title: string;
  category: string;
  normalPrice: number;
  rescuePrice: number;
  discountPct: number;
  stockTotal: number;
  stockLeft: number;
  releaseAt: string;
  endsAt: string;
  status: "LIVE" | "SCHEDULED" | "SOLD_OUT" | "EXPIRED";
}

interface ClaimReceipt {
  claimCode: string;
  pickupPin: string;
  voucherCode: string;
  buyerName: string;
  qty: number;
  totalPaid: number;
  promoTitle: string;
}

export default function StorePage() {
  const [promos, setPromos] = useState<StorePromo[]>([]);
  const [storeName, setStoreName] = useState("Stokita Bakery & Kitchen");
  const [storeAddress, setStoreAddress] = useState("Jl. Pajajaran No. 48, Kota Bogor");
  const [nextWarReleaseAt, setNextWarReleaseAt] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [selectedPromo, setSelectedPromo] = useState<StorePromo | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [qty, setQty] = useState(1);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ClaimReceipt | null>(null);

  const loadPromos = async () => {
    const res = await fetch("/api/store/promos");
    const data = await res.json();
    setPromos(data.promos || []);
    if (data.store?.storeName) setStoreName(data.store.storeName);
    if (data.store?.storeAddress) setStoreAddress(data.store.storeAddress);
    if (data.nextWarReleaseAt) setNextWarReleaseAt(data.nextWarReleaseAt);
    setLoading(false);
  };

  useEffect(() => {
    loadPromos();
  }, []);

  useEffect(() => {
    if (!nextWarReleaseAt) return;
    const tick = () => {
      const target = new Date(nextWarReleaseAt).getTime();
      const diff = target - Date.now();
      if (diff <= 0) {
        setCountdown("SESI WAR SEDANG BERLANGSUNG!");
        return;
      }
      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setCountdown(
        `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(
          2,
          "0"
        )}`
      );
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [nextWarReleaseAt]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPromo) return;
    setCheckoutBusy(true);
    setCheckoutError(null);
    try {
      const res = await fetch("/api/store/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promoId: selectedPromo.id,
          buyerName,
          qty,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCheckoutError(json.error || "Gagal melakukan klaim.");
      } else {
        setReceipt({
          claimCode: json.order.claimCode,
          pickupPin: json.order.pickupPin,
          voucherCode: json.order.voucherCode,
          buyerName: json.order.buyerName,
          qty: json.order.qty,
          totalPaid: json.order.totalPaid,
          promoTitle: json.promoTitle,
        });
        setSelectedPromo(null);
        setBuyerName("");
        setQty(1);
        await loadPromos();
      }
    } finally {
      setCheckoutBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-slate-900">
      {/* Public Store Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 leading-tight">{storeName}</div>
              <div className="text-xs text-slate-500">{storeAddress}</div>
            </div>
          </div>
          <Link
            href="/dashboard"
            className="text-xs font-semibold px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Stokita Gudang</span>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* War Diskon 16:00 WIB Banner */}
        <div className="p-6 rounded-2xl bg-teal-800 text-white mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 mb-1.5">
              <Flame className="w-4 h-4" />
              <span>Rescue Marketplace • Tanpa Login</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              War Diskon Paket Hemat Harian (16:00 WIB)
            </h1>
            <p className="text-sm text-teal-100 mt-1">
              Klaim roti &amp; minuman segar harian dengan harga hemat, lalu ambil langsung di kasir toko.
            </p>
          </div>
          <div className="shrink-0 bg-teal-900/80 border border-teal-600/60 px-5 py-3.5 rounded-xl text-center">
            <div className="text-[11px] uppercase tracking-wider text-teal-200 flex items-center justify-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>Sesi War 16:00 WIB</span>
            </div>
            <div className="mt-1 font-mono text-xl font-extrabold text-amber-300">
              {countdown || "16:00 WIB"}
            </div>
          </div>
        </div>

        {/* Receipt Banner after Checkout */}
        {receipt && (
          <div className="mb-8 p-6 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-xs">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h2 className="font-bold text-lg text-emerald-950">
                  Klaim Paket Berhasil! Tunjukkan ke Kasir Toko
                </h2>
                <p className="text-sm text-emerald-800 mt-0.5">
                  {receipt.promoTitle} ({receipt.qty} paket) atas nama{" "}
                  <strong>{receipt.buyerName}</strong> • Total:{" "}
                  <span className="font-mono font-bold">{formatRupiah(receipt.totalPaid)}</span>
                </p>
                <div className="mt-4 flex flex-wrap gap-4">
                  <div className="px-4 py-2.5 rounded-xl bg-white border border-emerald-200">
                    <div className="text-[11px] uppercase text-slate-500 font-semibold">
                      Kode Klaim (O2O)
                    </div>
                    <div className="font-mono text-xl font-extrabold text-slate-900">
                      {receipt.claimCode}
                    </div>
                  </div>
                  <div className="px-4 py-2.5 rounded-xl bg-white border border-emerald-200">
                    <div className="text-[11px] uppercase text-slate-500 font-semibold">
                      PIN Pengambilan 4 Digit
                    </div>
                    <div className="font-mono text-xl font-extrabold text-teal-700">
                      {receipt.pickupPin}
                    </div>
                  </div>
                </div>
                <div className="mt-4">
                  <Link
                    href="/pos-verify"
                    className="text-xs font-semibold text-emerald-800 underline"
                  >
                    Uji Verifikasi Kasir di /pos-verify →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Promo Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2].map((i) => (
              <div key={i} className="h-52 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : promos.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white border border-slate-200 text-center text-slate-500">
            Belum ada paket rescue yang aktif saat ini. Cek kembali menjelang pukul 16:00 WIB!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {promos.map((p) => {
              const isLive = p.status === "LIVE" && p.stockLeft > 0;
              return (
                <div
                  key={p.id}
                  className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {p.category}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          isLive
                            ? "bg-emerald-100 text-emerald-800"
                            : p.status === "SCHEDULED"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {isLive
                          ? `LIVE • Sisa ${p.stockLeft}/${p.stockTotal}`
                          : p.status === "SCHEDULED"
                          ? "Terjadwal 16:00 WIB"
                          : "Habis (Sold Out)"}
                      </span>
                    </div>

                    <h2 className="mt-3 font-bold text-lg text-slate-900">{p.title}</h2>

                    <div className="mt-3 flex items-baseline gap-2.5">
                      <span className="text-2xl font-extrabold text-teal-700 font-mono">
                        {formatRupiah(p.rescuePrice)}
                      </span>
                      <span className="text-sm text-slate-400 line-through font-mono">
                        {formatRupiah(p.normalPrice)}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700">
                        -{p.discountPct}%
                      </span>
                    </div>

                    <div className="mt-2 text-xs text-slate-500">
                      Berakhir: {formatWibDateTime(p.endsAt)}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!isLive}
                    onClick={() => {
                      setSelectedPromo(p);
                      setCheckoutError(null);
                    }}
                    className="mt-5 w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-500 transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{isLive ? "Klaim Paket Sekarang" : "Tidak Tersedia"}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Atomic Checkout Modal */}
        {selectedPromo && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleCheckout}
              className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4"
            >
              <h3 className="font-bold text-lg text-slate-900">
                Klaim: {selectedPromo.title}
              </h3>
              <p className="text-xs text-slate-500">
                Sisa kuota langsung: <strong>{selectedPromo.stockLeft} paket</strong> • Dilindungi
                transaksi atomik anti-oversell (HTTP 409).
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Pembeli
                </label>
                <input
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jumlah Paket (Maks 5)
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.min(5, selectedPromo.stockLeft)}
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 flex items-center justify-between text-sm">
                <span className="text-slate-600">Total Bayar di Kasir/Online</span>
                <span className="font-mono font-bold text-teal-700">
                  {formatRupiah(selectedPromo.rescuePrice * qty)}
                </span>
              </div>

              {checkoutError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{checkoutError}</span>
                </div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedPromo(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={checkoutBusy}
                  className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {checkoutBusy ? "Memproses..." : "Konfirmasi Klaim"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

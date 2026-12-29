"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { RiskBadge } from "@/components/RiskBadge";
import { formatRupiah, formatWibDate } from "@/lib/timezone";
import { Plus, Search, Trash2, AlertCircle } from "lucide-react";

interface BatchItem {
  id: string;
  batchCode: string;
  qtyInitial: number;
  qtyRemaining: number;
  unitsSold7d: number;
  expiryDate: string;
  daysToExpiry: number;
  riskStatus: string;
  isPreSlowMoving: boolean;
  restockHold: boolean;
  projectedDaysLeft: number | null;
  product: {
    id: string;
    sku: string;
    name: string;
    category: string;
    unit: string;
    normalPrice: number;
    hpp: number;
    floorPrice: number;
  };
}

export default function InventoryPage() {
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    sku: "",
    name: "",
    category: "Pastry",
    unit: "pcs",
    normalPrice: "35000",
    hpp: "18000",
    floorPrice: "15000",
    batchCode: "",
    qtyInitial: "20",
    unitsSold7d: "4",
    expiryDate: "",
  });

  const loadBatches = async () => {
    setLoading(true);
    const res = await fetch("/api/inventory");
    const data = await res.json();
    setBatches(data.batches || []);
    setLoading(false);
  };

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      expiryDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    }));
    loadBatches();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          normalPrice: Number(form.normalPrice),
          hpp: Number(form.hpp),
          floorPrice: Number(form.floorPrice),
          qtyInitial: Number(form.qtyInitial),
          unitsSold7d: Number(form.unitsSold7d),
        }),
      });
      if (res.ok) {
        setShowForm(false);
        setForm({ ...form, sku: "", name: "", batchCode: "" });
        await loadBatches();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (batchId: string) => {
    await fetch(`/api/inventory?batchId=${encodeURIComponent(batchId)}`, {
      method: "DELETE",
    });
    await loadBatches();
  };

  const filtered = batches.filter((b) => {
    const matchText =
      b.product.name.toLowerCase().includes(search.toLowerCase()) ||
      b.product.sku.toLowerCase().includes(search.toLowerCase()) ||
      b.batchCode.toLowerCase().includes(search.toLowerCase());
    const matchStatus =
      filterStatus === "ALL"
        ? true
        : filterStatus === "PRE_SLOW"
        ? b.isPreSlowMoving
        : b.riskStatus === filterStatus;
    return matchText && matchStatus;
  });

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Inventaris &amp; Batch
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pemantauan 5 tingkat risiko kedaluwarsa (WIB) dan penanda Pre-Slow-Moving H-21.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center gap-2 transition-colors self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah SKU / Batch</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="mb-6 p-5 rounded-2xl bg-white border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kode SKU</label>
            <input
              required
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="BKR-020"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Produk</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Pain au Chocolat"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Batch</label>
            <input
              required
              value={form.batchCode}
              onChange={(e) => setForm({ ...form, batchCode: e.target.value })}
              placeholder="BATCH-BKR-020-A"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Harga Normal (Rp)</label>
            <input
              type="number"
              required
              value={form.normalPrice}
              onChange={(e) => setForm({ ...form, normalPrice: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">HPP Modal (Rp)</label>
            <input
              type="number"
              required
              value={form.hpp}
              onChange={(e) => setForm({ ...form, hpp: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Floor Price (Rp)</label>
            <input
              type="number"
              required
              value={form.floorPrice}
              onChange={(e) => setForm({ ...form, floorPrice: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Stok Awal</label>
            <input
              type="number"
              required
              value={form.qtyInitial}
              onChange={(e) => setForm({ ...form, qtyInitial: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Terjual 7 Hari</label>
            <input
              type="number"
              required
              value={form.unitsSold7d}
              onChange={(e) => setForm({ ...form, unitsSold7d: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Kedaluwarsa</label>
            <input
              type="date"
              required
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="sm:col-span-3 flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-teal-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Simpan Batch"}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk, SKU, atau kode batch..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700"
        >
          <option value="ALL">Semua Status ({batches.length})</option>
          <option value="DARURAT_H3">Darurat H-3</option>
          <option value="KRITIS_H7">Kritis H-7</option>
          <option value="WASPADA_H14">Waspada H-14</option>
          <option value="AMAN">Aman</option>
          <option value="LEWAT_KEDALUWARSA">Lewat Kedaluwarsa</option>
          <option value="PRE_SLOW">Pre-Slow-Moving (H-21)</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-4 py-3.5">SKU &amp; Produk</th>
                <th className="px-4 py-3.5">Batch &amp; Kedaluwarsa</th>
                <th className="px-4 py-3.5">Stok / Laju 7h</th>
                <th className="px-4 py-3.5">Normal / HPP</th>
                <th className="px-4 py-3.5">Status Risiko</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Memuat inventaris...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada batch yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{b.product.name}</div>
                      <div className="text-xs font-mono text-slate-500">
                        {b.product.sku} • {b.product.category}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-xs text-slate-700">{b.batchCode}</div>
                      <div className="text-xs text-slate-500">{formatWibDate(b.expiryDate)}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {b.qtyRemaining} / {b.qtyInitial} {b.product.unit}
                      </div>
                      <div className="text-xs text-slate-500">Terjual 7h: {b.unitsSold7d}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      <div className="text-slate-900 font-semibold">
                        {formatRupiah(b.product.normalPrice)}
                      </div>
                      <div className="text-slate-500">HPP {formatRupiah(b.product.hpp)}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1.5">
                        <RiskBadge status={b.riskStatus} daysToExpiry={b.daysToExpiry} />
                        {b.isPreSlowMoving && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold">
                            <AlertCircle className="w-3 h-3" />
                            Pre-Slow-Moving • Restock Hold
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(b.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Hapus Batch"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Bot,
  ShieldCheck,
  KeyRound,
  Store,
  QrCode,
  ScrollText,
  Clock,
  Menu,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dasbor Eksekutif", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventaris & Batch", icon: Package },
  { href: "/agent", label: "Ruang Agen AI", icon: Bot },
  { href: "/approvals", label: "Gerbang Karyawan", icon: ShieldCheck },
  { href: "/boss-review", label: "Review Boss", icon: KeyRound },
  { href: "/pos-verify", label: "Verifikasi Kasir", icon: QrCode },
  { href: "/logs", label: "Log Audit & Preview", icon: ScrollText },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [wibTime, setWibTime] = useState<string>("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const update = () => {
      setWibTime(
        new Intl.DateTimeFormat("id-ID", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date()) + " WIB"
      );
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8FAFC]">
      {/* Mobile Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 sticky top-0 z-30">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-sm">
            S
          </div>
          <div>
            <span className="font-bold text-slate-900 tracking-tight">Stokita</span>
            <span className="ml-1.5 text-[11px] font-medium px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
              Gudang
            </span>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-500">{wibTime}</span>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg border border-slate-200 text-slate-700"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? "fixed inset-0 z-40 flex" : "hidden"
        } lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100">
            <Link href="/" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center font-extrabold text-base shadow-sm">
                S
              </div>
              <div>
                <div className="font-bold text-slate-900 leading-tight tracking-tight">
                  Stokita v3
                </div>
                <div className="text-[11px] text-slate-500 font-medium">
                  Gudang & Human-AI Guardrail
                </div>
              </div>
            </Link>
            {mobileOpen && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Stokita Gudang
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? "bg-teal-50 text-teal-800 border border-teal-200/80"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? "text-teal-700" : "text-slate-400"}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div className="pt-5 pb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Etalase Publik (O2O)
            </div>
            <Link
              href="/store"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                pathname === "/store"
                  ? "bg-amber-50 text-amber-900 border border-amber-200"
                  : "bg-amber-50/60 text-amber-900 hover:bg-amber-100/70 border border-amber-200/60"
              }`}
            >
              <span className="flex items-center gap-3">
                <Store className="w-4 h-4 text-amber-700" />
                <span>Stokita Store</span>
              </span>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-900">
                16:00 WIB
              </span>
            </Link>
          </nav>

          <div className="p-4 border-t border-slate-100 bg-slate-50/70">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <Clock className="w-3.5 h-3.5 text-teal-700" />
              <span className="font-mono">{wibTime || "Memuat WIB..."}</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Zona Waktu Resmi: Asia/Jakarta
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}

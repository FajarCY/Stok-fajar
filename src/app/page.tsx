import Link from "next/link";
import {
  ArrowRight,
  Bot,
  KeyRound,
  QrCode,
  ShieldCheck,
  Store,
  TrendingDown,
  Clock,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FDFBF7] text-slate-900 flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center font-extrabold text-base">
              S
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900">Stokita</span>
              <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                v3.0
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/store"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-amber-900 bg-amber-100/80 hover:bg-amber-200/80 border border-amber-300/70 transition-colors"
            >
              Stokita Store
            </Link>
            <Link
              href="/dashboard"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 transition-colors flex items-center gap-1.5"
            >
              <span>Masuk Gudang</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-12 sm:pt-20 sm:pb-16">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-700 mb-3">
              Tech League 2026 • Agentic Era: Human-AI Collaboration
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              Selamatkan Stok Hampir Kedaluwarsa dengan Kolaborasi Manusia &amp; Agen AI.
            </h1>
            <p className="mt-5 text-lg text-slate-600 leading-relaxed">
              Stokita menggabungkan ruang operasional <strong>Stokita Gudang</strong> dan
              etalase <strong>Stokita Store</strong> (sesi war diskon pukul 16:00 WIB) untuk UMKM
              F&amp;B &amp; Bakery lokal. Setiap harga dihitung secara deterministik dan melewati
              pengawasan 2 lapis sebelum tayang ke publik.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                href="/dashboard"
                className="px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm shadow-sm flex items-center gap-2 transition-colors"
              >
                <span>Buka Stokita Gudang</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/store"
                className="px-6 py-3.5 rounded-xl bg-white hover:bg-amber-50 text-slate-900 border border-slate-300 font-semibold text-sm flex items-center gap-2 transition-colors"
              >
                <Store className="w-4 h-4 text-amber-600" />
                <span>Lihat Etalase War Diskon 16:00 WIB</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Architecture Flow */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <Link
              href="/agent"
              className="group p-6 rounded-2xl bg-white border border-slate-200 hover:border-teal-300 transition-all shadow-xs"
            >
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                <Bot className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-base text-slate-900 group-hover:text-teal-700">
                1. Agen AI + Kalkulator Deterministik
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Gemini API dengan 5 tools tervalidasi Zod + Fallback Engine otomatis (8 detik).
                Harga dihitung murni oleh <code>pricing.ts</code>, bukan halusinasi LLM.
              </p>
            </Link>

            <Link
              href="/approvals"
              className="group p-6 rounded-2xl bg-white border border-slate-200 hover:border-teal-300 transition-all shadow-xs"
            >
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-base text-slate-900 group-hover:text-teal-700">
                2. Gerbang Karyawan &amp; Review Boss
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Staf meninjau draf harga &amp; jadwal rilis, lalu Boss memutuskan lewat email
                bertoken SHA-256 satu kali pakai dengan Hard Stop Kerugian (HTTP 422).
              </p>
            </Link>

            <Link
              href="/pos-verify"
              className="group p-6 rounded-2xl bg-white border border-slate-200 hover:border-teal-300 transition-all shadow-xs"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
                <QrCode className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-base text-slate-900 group-hover:text-teal-700">
                3. War Diskon 16:00 WIB &amp; Verifikasi Kasir
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Checkout atomik anti-oversell (HTTP 409) menghasilkan kode klaim &amp; PIN 4 digit
                untuk divalidasi kasir di <code>/pos-verify</code>.
              </p>
            </Link>
          </div>

          <div className="mt-8 p-5 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6 flex-wrap text-sm text-slate-600">
              <span className="flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-teal-700" />
                <span>Smart Forecast H-21 (Restock Hold)</span>
              </span>
              <span className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-teal-700" />
                <span>SHA-256 Replay Protection</span>
              </span>
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-teal-700" />
                <span>Zona Waktu Resmi Asia/Jakarta (WIB)</span>
              </span>
            </div>
            <Link
              href="/logs"
              className="text-sm font-semibold text-teal-700 hover:text-teal-800 flex items-center gap-1"
            >
              <span>Lihat Log Audit &amp; Pratinjau Email Demo</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

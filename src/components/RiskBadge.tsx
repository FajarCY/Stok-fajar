import React from "react";

export function RiskBadge({
  status,
  daysToExpiry,
}: {
  status: string;
  daysToExpiry?: number;
}) {
  const config: Record<string, { label: string; cls: string }> = {
    AMAN: {
      label: "Aman",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    WASPADA_H14: {
      label: "Waspada H-14",
      cls: "bg-sky-50 text-sky-700 border-sky-200",
    },
    KRITIS_H7: {
      label: "Kritis H-7",
      cls: "bg-amber-50 text-amber-800 border-amber-200",
    },
    DARURAT_H3: {
      label: "Darurat H-3",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
    },
    LEWAT_KEDALUWARSA: {
      label: "Lewat Kedaluwarsa",
      cls: "bg-slate-100 text-slate-600 border-slate-300",
    },
  };

  const c = config[status] || config.AMAN;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${c.cls}`}
    >
      <span>{c.label}</span>
      {typeof daysToExpiry === "number" && (
        <span className="font-mono text-[11px] opacity-80">
          ({daysToExpiry < 0 ? `${daysToExpiry}h` : `H-${daysToExpiry}`})
        </span>
      )}
    </span>
  );
}

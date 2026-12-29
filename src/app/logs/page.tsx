"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatWibDateTime } from "@/lib/timezone";
import { Mail, MessageSquare, ScrollText, ExternalLink } from "lucide-react";

interface WebhookLogItem {
  id: string;
  channel: string;
  eventType: string;
  recipient: string;
  subject: string;
  payloadJson: string;
  htmlPreview: string | null;
  status: string;
  createdAt: string;
}

interface DecisionItem {
  id: string;
  bundleTitle: string;
  status: string;
  reviewedBy: string | null;
  rejectionReason: string | null;
  updatedAt: string;
}

export default function LogsPage() {
  const [logs, setLogs] = useState<WebhookLogItem[]>([]);
  const [decisions, setDecisions] = useState<DecisionItem[]>([]);
  const [activeHtml, setActiveHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/logs")
      .then((r) => r.json())
      .then((d) => {
        setLogs(d.logs || []);
        setDecisions(d.decisions || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Log Audit &amp; Preview (Mode Demo Juri)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Riwayat keputusan Karyawan/Boss, pratinjau email HTML bertoken SHA-256, serta simulasi
          Auto-Broadcast WhatsApp/Telegram/POS.
        </p>
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 cols: Webhook / Email / Broadcast Logs */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-teal-700" />
              <span>Pratinjau Email HTML &amp; Multi-Channel Broadcast</span>
            </h2>

            {logs.map((log) => {
              let parsed: Record<string, string> = {};
              try {
                parsed = JSON.parse(log.payloadJson);
              } catch {
                parsed = {};
              }

              return (
                <div
                  key={log.id}
                  className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-slate-100 text-slate-800">
                      {log.channel} • {log.eventType}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatWibDateTime(log.createdAt)}
                    </span>
                  </div>

                  <div>
                    <div className="font-bold text-sm text-slate-900">{log.subject}</div>
                    <div className="text-xs text-slate-500 mt-0.5">Kepada: {log.recipient}</div>
                  </div>

                  {log.htmlPreview && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveHtml(log.htmlPreview)}
                        className="px-3.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                      >
                        Buka Pratinjau Email HTML
                      </button>
                      {parsed.reviewUrl && (
                        <Link
                          href={parsed.reviewUrl}
                          className="px-3.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 text-xs font-semibold flex items-center gap-1"
                        >
                          <span>Buka Tautan Review Boss</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  )}

                  {log.channel === "WHATSAPP_BROADCAST" && (
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                      <div className="text-xs font-medium text-emerald-950 flex items-start gap-2">
                        <MessageSquare className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                        <span>{parsed.message}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {parsed.waLink && (
                          <a
                            href={parsed.waLink}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                          >
                            Bagikan via WhatsApp
                          </a>
                        )}
                        {parsed.tgLink && (
                          <a
                            href={parsed.tgLink}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold"
                          >
                            Bagikan via Telegram
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {!log.htmlPreview && log.channel !== "WHATSAPP_BROADCAST" && (
                    <pre className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-[11px] font-mono text-slate-600 overflow-x-auto">
                      {log.payloadJson}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Col: Decision History */}
          <div className="space-y-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <ScrollText className="w-4 h-4 text-teal-700" />
              <span>Riwayat Keputusan</span>
            </h2>
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {decisions.map((d) => (
                <div key={d.id} className="p-4 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{d.bundleTitle}</span>
                    <span className="font-mono font-semibold text-teal-700">{d.status}</span>
                  </div>
                  <div className="text-slate-500">Oleh: {d.reviewedBy || "Menunggu Staf"}</div>
                  {d.rejectionReason && (
                    <div className="text-rose-700 bg-rose-50 px-2.5 py-1 rounded">
                      Alasan: {d.rejectionReason}
                    </div>
                  )}
                  <div className="text-slate-400">{formatWibDateTime(d.updatedAt)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* HTML Email Preview Modal */}
      {activeHtml && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="font-bold text-sm text-slate-800">
                Pratinjau Email HTML (Mode Demo Juri)
              </span>
              <button
                type="button"
                onClick={() => setActiveHtml(null)}
                className="px-3 py-1 rounded-lg bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
            <div
              className="p-6 max-h-[75vh] overflow-y-auto"
              dangerouslySetInnerHTML={{ __html: activeHtml }}
            />
          </div>
        </div>
      )}
    </AppShell>
  );
}

"use client";

import { Activity, CheckCircle2, Database, RefreshCw, ShieldAlert } from "lucide-react";
import { formatDateTimeHK } from "@/lib/format";
import { DataSourceMode, SyncRunLog } from "@/types/radar";

interface SyncLogPanelProps {
  logs: SyncRunLog[];
  lastSyncAt: string;
  isSyncing: boolean;
  onTriggerSync: (mode: DataSourceMode) => void;
}

export function SyncLogPanel({
  logs,
  lastSyncAt,
  isSyncing,
  onTriggerSync,
}: SyncLogPanelProps) {
  const latestRun = logs[0] ?? null;

  return (
    <section
      id="sync-logs"
      aria-label="Part A 資料擷取同步日誌與手動觸發"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Part A 資料擷取與同步日誌 (Ingestion & Adapter Status)
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            上次同步時間：<span className="tabular-nums font-medium text-slate-700">{formatDateTimeHK(lastSyncAt)}</span>{" "}
            · 支援即時政府網站抓取並在離線／限流時自動無縫切換至結構化基準資料
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="trigger-live-sync-btn"
            type="button"
            disabled={isSyncing}
            onClick={() => onTriggerSync("live")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            {isSyncing ? "同步中..." : "立即觸發 Live 同步"}
          </button>

          <button
            id="trigger-fallback-sync-btn"
            type="button"
            disabled={isSyncing}
            onClick={() => onTriggerSync("fallback")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Database className="h-3.5 w-3.5 text-slate-500" />
            重載離線基準資料
          </button>
        </div>
      </div>

      {/* Latest Run Adapter Grid */}
      {latestRun && (
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="font-medium">
              最新同步批次：<code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">{latestRun.runId}</code>
            </span>
            <span className="tabular-nums">
              耗時 {latestRun.durationMs}ms · 現正標書 {latestRun.tendersSynced} 份 · 預報 {latestRun.forecastsSynced ?? 0} 項 · 指數 {latestRun.indicesSynced} 組 ·
              Live {latestRun.liveSuccessCount} / Fallback {latestRun.fallbackCount}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {latestRun.results.map((res) => (
              <div
                key={`${latestRun.runId}-${res.adapterId}`}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {res.sourceCode}
                    </span>
                    <span
                      className={`rounded px-1 py-0.5 text-[10px] font-medium ${
                        res.target === "forecasts"
                          ? "bg-violet-100 text-violet-800"
                          : res.target === "indices"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {res.target === "forecasts"
                        ? "預報"
                        : res.target === "indices"
                        ? "指數"
                        : "招標"}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      res.mode === "live"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-200/80 text-slate-700"
                    }`}
                  >
                    {res.mode === "live" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <ShieldAlert className="h-3 w-3 text-amber-600" />
                    )}
                    {res.mode}
                  </span>
                </div>
                <div className="mt-1 truncate text-xs font-medium text-slate-700" title={res.adapterName}>
                  {res.adapterName}
                </div>
                <div className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500">
                  {res.message}
                </div>
                <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                  <span>{res.recordCount} 筆</span>
                  <span>{res.durationMs}ms</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Historical Sync Runs Table */}
      <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200/80">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 px-3.5">批次編號</th>
              <th className="py-2.5 px-3.5">觸發方式</th>
              <th className="py-2.5 px-3.5">狀態</th>
              <th className="py-2.5 px-3.5 text-right">招標 / 預報 / 指數</th>
              <th className="py-2.5 px-3.5 text-right">Live / Fallback</th>
              <th className="py-2.5 px-3.5 text-right">耗時</th>
              <th className="py-2.5 px-3.5 text-right">完成時間 (HKT)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.slice(0, 6).map((log) => (
              <tr key={log.runId} className="hover:bg-slate-50/70">
                <td className="py-2.5 px-3.5 font-mono font-medium text-slate-800">
                  {log.runId}
                </td>
                <td className="py-2.5 px-3.5 text-slate-600">
                  {log.triggeredBy === "manual"
                    ? "手動觸發"
                    : log.triggeredBy === "cron"
                    ? "Vercel Cron"
                    : "系統初始化"}
                </td>
                <td className="py-2.5 px-3.5">
                  <span
                    className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${
                      log.status === "success"
                        ? "bg-emerald-50 text-emerald-700"
                        : log.status === "partial"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {log.status === "success"
                      ? "全部 Live"
                      : log.status === "partial"
                      ? "部分 Live"
                      : "離線基準"}
                  </span>
                </td>
                <td className="py-2.5 px-3.5 text-right tabular-nums text-slate-700">
                  {log.tendersSynced} / {log.forecastsSynced ?? 0} / {log.indicesSynced}
                </td>
                <td className="py-2.5 px-3.5 text-right tabular-nums text-slate-600">
                  {log.liveSuccessCount} / {log.fallbackCount}
                </td>
                <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-slate-500">
                  {log.durationMs}ms
                </td>
                <td className="py-2.5 px-3.5 text-right tabular-nums text-slate-500">
                  {formatDateTimeHK(log.completedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

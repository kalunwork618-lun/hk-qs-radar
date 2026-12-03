"use client";

import { useMemo, useState } from "react";
import { Compass, RefreshCw } from "lucide-react";
import { computeTenderSummary, filterAndSortTenders } from "@/lib/filters";
import { formatDateTimeHK } from "@/lib/format";
import {
  CostIndexSeries,
  DataSourceMode,
  IndicesApiResponse,
  SyncApiResponse,
  SyncRunLog,
  TenderFilterParams,
  TenderItem,
  TendersApiResponse,
} from "@/types/radar";
import { IndexTrendChart } from "./IndexTrendChart";
import { KpiStrip } from "./KpiStrip";
import { SyncLogPanel } from "./SyncLogPanel";
import { TenderDetailModal } from "./TenderDetailModal";
import { TenderRadarTable } from "./TenderRadarTable";

interface DashboardClientProps {
  initialTenders: TenderItem[];
  initialIndices: CostIndexSeries[];
  initialMonths: string[];
  initialIndexSummary: IndicesApiResponse["summary"];
  initialSyncLogs: SyncRunLog[];
  initialLastSyncAt: string;
}

const DEFAULT_FILTERS: TenderFilterParams = {
  q: "",
  department: "ALL",
  category: "ALL",
  status: "ALL",
  contractType: "ALL",
  bookmarked: undefined,
  sort: "closingSoon",
};

function buildExportUrl(format: "csv" | "json", filters: TenderFilterParams): string {
  const params = new URLSearchParams();
  params.set("format", format);
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  if (filters.department && filters.department !== "ALL") {
    params.set("department", filters.department);
  }
  if (filters.category && filters.category !== "ALL") {
    params.set("category", filters.category);
  }
  if (filters.status && filters.status !== "ALL") {
    params.set("status", filters.status);
  }
  if (filters.contractType && filters.contractType !== "ALL") {
    params.set("contractType", filters.contractType);
  }
  if (filters.bookmarked) {
    params.set("bookmarked", "true");
  }
  if (filters.sort) {
    params.set("sort", filters.sort);
  }
  return `/api/tenders/export?${params.toString()}`;
}

export function DashboardClient({
  initialTenders,
  initialIndices,
  initialMonths,
  initialIndexSummary,
  initialSyncLogs,
  initialLastSyncAt,
}: DashboardClientProps) {
  const [tenders, setTenders] = useState<TenderItem[]>(initialTenders);
  const [indices, setIndices] = useState<CostIndexSeries[]>(initialIndices);
  const [months, setMonths] = useState<string[]>(initialMonths);
  const [indexSummary, setIndexSummary] =
    useState<IndicesApiResponse["summary"]>(initialIndexSummary);
  const [syncLogs, setSyncLogs] = useState<SyncRunLog[]>(initialSyncLogs);
  const [lastSyncAt, setLastSyncAt] = useState<string>(initialLastSyncAt);

  const [filters, setFilters] = useState<TenderFilterParams>(DEFAULT_FILTERS);
  const [selectedTenderId, setSelectedTenderId] = useState<string | null>(null);
  const [bookmarkPendingId, setBookmarkPendingId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const filteredTenders = useMemo(
    () => filterAndSortTenders(tenders, filters),
    [tenders, filters]
  );

  const tenderSummary = useMemo(() => computeTenderSummary(tenders), [tenders]);

  const selectedTender = useMemo(
    () => tenders.find((t) => t.id === selectedTenderId) ?? null,
    [tenders, selectedTenderId]
  );

  const exportUrlCsv = useMemo(() => buildExportUrl("csv", filters), [filters]);
  const exportUrlJson = useMemo(() => buildExportUrl("json", filters), [filters]);

  const handleToggleBookmark = async (tenderId: string) => {
    setBookmarkPendingId(tenderId);
    // Optimistic update
    setTenders((prev) =>
      prev.map((item) =>
        item.id === tenderId ? { ...item, bookmarked: !item.bookmarked } : item
      )
    );

    try {
      const res = await fetch(`/api/tenders/${encodeURIComponent(tenderId)}/bookmark`, {
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { tender: TenderItem };
      setTenders((prev) =>
        prev.map((item) => (item.id === tenderId ? data.tender : item))
      );
    } catch {
      // Revert on failure
      setTenders((prev) =>
        prev.map((item) =>
          item.id === tenderId ? { ...item, bookmarked: !item.bookmarked } : item
        )
      );
      setNotice("更新追蹤狀態失敗，請稍後再試。");
    } finally {
      setBookmarkPendingId(null);
    }
  };

  const handleTriggerSync = async (mode: DataSourceMode) => {
    setIsSyncing(true);
    setNotice(null);

    try {
      const syncRes = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, targets: ["tenders", "indices"] }),
      });

      if (!syncRes.ok) {
        throw new Error(`Sync HTTP ${syncRes.status}`);
      }

      const syncPayload = (await syncRes.json()) as SyncApiResponse;

      const [tendersRes, indicesRes] = await Promise.all([
        fetch("/api/tenders", { cache: "no-store" }),
        fetch("/api/indices", { cache: "no-store" }),
      ]);

      if (tendersRes.ok) {
        const tData = (await tendersRes.json()) as TendersApiResponse;
        setTenders(tData.items);
      }

      if (indicesRes.ok) {
        const iData = (await indicesRes.json()) as IndicesApiResponse;
        setIndices(iData.series);
        setMonths(iData.months);
        setIndexSummary(iData.summary);
      }

      setSyncLogs(syncPayload.logs);
      setLastSyncAt(syncPayload.lastSyncAt);

      const latest = syncPayload.latestRun;
      if (latest) {
        setNotice(
          `Part A 同步完成 (${latest.runId})：更新 ${latest.tendersSynced} 份標書及 ${latest.indicesSynced} 組造價指數（Live ${latest.liveSuccessCount} / Fallback ${latest.fallbackCount}，耗時 ${latest.durationMs}ms）。`
        );
      }
    } catch {
      setNotice("觸發 Part A 同步時發生錯誤，請檢查網路或 API 狀態。");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                HK QS Radar
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                香港工料測量公務招標與造價指數雷達 · Phase 1
              </p>
            </div>
          </div>

          <nav aria-label="主要區塊導覽" className="hidden items-center gap-5 text-xs font-medium text-slate-600 md:flex">
            <a href="#tender-radar" className="hover:text-slate-900">
              招標雷達
            </a>
            <a href="#cost-indices" className="hover:text-slate-900">
              12 個月造價指數
            </a>
            <a href="#sync-logs" className="hover:text-slate-900">
              Part A 同步日誌
            </a>
            <a
              href="/api/health"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] text-slate-400 hover:text-slate-700"
            >
              /api/health
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-[11px] text-slate-500 sm:inline tabular-nums">
              更新：{formatDateTimeHK(lastSyncAt)}
            </span>
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => handleTriggerSync("live")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              {isSyncing ? "同步中" : "同步資料"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-medium text-sky-900"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-sky-700 underline hover:text-sky-950"
            >
              關閉
            </button>
          </div>
        )}

        <KpiStrip
          tenderSummary={tenderSummary}
          indexSummary={indexSummary}
          onQuickFilterClosingSoon={() =>
            setFilters((prev) => ({
              ...DEFAULT_FILTERS,
              status: prev.status === "Closing Soon" ? "ALL" : "Closing Soon",
            }))
          }
          onQuickFilterBookmarked={() =>
            setFilters((prev) => ({
              ...prev,
              bookmarked: prev.bookmarked ? undefined : true,
            }))
          }
        />

        <TenderRadarTable
          items={filteredTenders}
          totalCount={tenders.length}
          filters={filters}
          onChangeFilters={setFilters}
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          onSelectTender={(tender) => setSelectedTenderId(tender.id)}
          onToggleBookmark={handleToggleBookmark}
          bookmarkPendingId={bookmarkPendingId}
          exportUrlCsv={exportUrlCsv}
          exportUrlJson={exportUrlJson}
        />

        <IndexTrendChart series={indices} months={months} />

        <SyncLogPanel
          logs={syncLogs}
          lastSyncAt={lastSyncAt}
          isSyncing={isSyncing}
          onTriggerSync={handleTriggerSync}
        />
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div>
            HK QS Radar · 涵蓋 ArchSD / DevB / HA / DSD / CEDD / HyD / WSD 及 C&SD E052 / BPI / CIC
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            Next.js App Router · TypeScript · Vercel Ready
          </div>
        </div>
      </footer>

      <TenderDetailModal
        tender={selectedTender}
        onClose={() => setSelectedTenderId(null)}
        onToggleBookmark={handleToggleBookmark}
        bookmarkPendingId={bookmarkPendingId}
      />
    </div>
  );
}

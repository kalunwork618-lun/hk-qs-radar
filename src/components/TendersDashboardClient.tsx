"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { HongKongTenderMap } from "@/components/HongKongTenderMap";
import { Navbar } from "@/components/Navbar";
import { IndexTrendChart } from "@/components/IndexTrendChart";
import { KpiStrip } from "@/components/KpiStrip";
import { SyncLogPanel } from "@/components/SyncLogPanel";
import { TenderDetailModal } from "@/components/TenderDetailModal";
import { TenderRadarTable } from "@/components/TenderRadarTable";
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

interface TendersDashboardClientProps {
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

export function TendersDashboardClient({
  initialTenders,
  initialIndices,
  initialMonths,
  initialIndexSummary,
  initialSyncLogs,
  initialLastSyncAt,
}: TendersDashboardClientProps) {
  const [tenders, setTenders] = useState<TenderItem[]>(initialTenders);
  const [indices, setIndices] = useState<CostIndexSeries[]>(initialIndices);
  const [months, setMonths] = useState<string[]>(initialMonths);
  const [indexSummary, setIndexSummary] =
    useState<IndicesApiResponse["summary"]>(initialIndexSummary);
  const [syncLogs, setSyncLogs] = useState<SyncRunLog[]>(initialSyncLogs);
  const [lastSyncAt, setLastSyncAt] = useState<string>(initialLastSyncAt);

  const [filters, setFilters] = useState<TenderFilterParams>(DEFAULT_FILTERS);
  const [selectedTenderId, setSelectedTenderId] = useState<string | null>(null);
  const [focusedTenderId, setFocusedTenderId] = useState<string | null>(
    initialTenders[0]?.id ?? null
  );
  const [bookmarkPendingId, setBookmarkPendingId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLocateOnMap = (tender: TenderItem) => {
    setFocusedTenderId(tender.id);
    const mapEl = document.getElementById("tender-map");
    if (mapEl) {
      mapEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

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
          `同步完成 (${latest.runId})：更新 ${latest.tendersSynced} 份標書及 ${latest.indicesSynced} 組造價指數（Live ${latest.liveSuccessCount} / Fallback ${latest.fallbackCount}，耗時 ${latest.durationMs}ms）。`
        );
      }
    } catch {
      setNotice("觸發同步時發生錯誤，請檢查網路或 API 狀態。");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar activeSource="tenders" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Page Header + Sync Trigger */}
        <div className="rounded-2xl border border-[#1E293B] bg-[#0B1120] px-5 py-5 text-white shadow-sm sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-xl">
                公務工程招標與造價指數雷達
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
                追蹤香港七大工務部門（ArchSD / DevB / HA / DSD / CEDD / HyD / WSD）招標公告與地政總署 3D 互動工地地圖，以及 C&amp;SD E052、ArchSD BPI 及 CIC 工資走勢。
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-auto">
              <span className="text-xs text-slate-400 tabular-nums">
                更新：{formatDateTimeHK(lastSyncAt)}
              </span>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => handleTriggerSync("live")}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#0B1120] shadow-sm transition-colors hover:bg-[#FBBF24] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                {isSyncing ? "同步中..." : "即時同步招標與指數"}
              </button>
            </div>
          </div>
        </div>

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
          activeClosingSoon={filters.status === "Closing Soon"}
          activeBookmarked={Boolean(filters.bookmarked)}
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

        <HongKongTenderMap
          tenders={filteredTenders}
          focusedTenderId={focusedTenderId}
          onFocusTender={setFocusedTenderId}
          onOpenDetail={(tender) => {
            setFocusedTenderId(tender.id);
            setSelectedTenderId(tender.id);
          }}
        />

        <TenderRadarTable
          items={filteredTenders}
          totalCount={tenders.length}
          filters={filters}
          onChangeFilters={setFilters}
          onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          onSelectTender={(tender) => {
            setFocusedTenderId(tender.id);
            setSelectedTenderId(tender.id);
          }}
          onLocateOnMap={handleLocateOnMap}
          focusedTenderId={focusedTenderId}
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

      <footer className="mt-12 border-t border-[#1E293B] bg-[#0F172A] text-slate-300">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs sm:flex-row sm:px-6">
          <span className="font-medium text-slate-200">
            HKQS <span className="text-[#FBBF24]">Pulse</span>｜港測脈搏 · ArchSD / DevB / HA / DSD / CEDD / HyD / WSD 及 C&amp;SD E052 / BPI / CIC
          </span>
          <span className="text-slate-400">以上資料僅供參考，請以政府官方招標公告為準</span>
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

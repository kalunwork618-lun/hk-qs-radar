"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Briefcase, CalendarClock, RefreshCw } from "lucide-react";
import { HarmonicWaveBackdrop } from "@/components/HarmonicWaveBackdrop";
import { HongKongTenderMap } from "@/components/HongKongTenderMap";
import { IndexTrendChart } from "@/components/IndexTrendChart";
import { KpiStrip } from "@/components/KpiStrip";
import { Navbar } from "@/components/Navbar";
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
  TenderNoticeType,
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
  noticeType: "current",
  forecastQuarter: "ALL",
  department: "ALL",
  category: "ALL",
  status: "ALL",
  contractType: "ALL",
  bookmarked: undefined,
  sort: "closingSoon",
};

function isImminentForecast(item: TenderItem): boolean {
  const q = item.forecastQuarter ?? "";
  return (
    q.startsWith("2026 Q4") ||
    q.startsWith("2027 Q1") ||
    q.startsWith("2026/")
  );
}

function buildExportUrl(
  format: "csv" | "json",
  filters: TenderFilterParams,
  activeTab: TenderNoticeType
): string {
  const params = new URLSearchParams();
  params.set("format", format);
  params.set("noticeType", activeTab);
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  if (filters.department && filters.department !== "ALL") {
    params.set("department", filters.department);
  }
  if (filters.category && filters.category !== "ALL") {
    params.set("category", filters.category);
  }
  if (activeTab === "current" && filters.status && filters.status !== "ALL") {
    params.set("status", filters.status);
  }
  if (
    activeTab === "forecast" &&
    filters.forecastQuarter &&
    filters.forecastQuarter !== "ALL"
  ) {
    params.set("forecastQuarter", filters.forecastQuarter);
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

  const [activeTab, setActiveTab] = useState<TenderNoticeType>("current");
  const [filters, setFilters] = useState<TenderFilterParams>(DEFAULT_FILTERS);
  const [activeForecastImminent, setActiveForecastImminent] = useState<boolean>(false);
  const [selectedTenderId, setSelectedTenderId] = useState<string | null>(null);
  const [focusedTenderId, setFocusedTenderId] = useState<string | null>(
    initialTenders.find((t) => t.noticeType === "current")?.id ??
      initialTenders[0]?.id ??
      null
  );
  const [bookmarkPendingId, setBookmarkPendingId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const didAutoSyncRef = useRef(false);

  const handleLocateOnMap = (tender: TenderItem) => {
    setFocusedTenderId(tender.id);
    const mapEl = document.getElementById("tender-map");
    if (mapEl) {
      mapEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const tabTotalCount = useMemo(
    () => tenders.filter((t) => t.noticeType === activeTab).length,
    [tenders, activeTab]
  );

  const availableQuarters = useMemo(() => {
    const earliestByQuarter = new Map<string, number>();
    for (const t of tenders) {
      if (t.noticeType !== "forecast" || !t.forecastQuarter) continue;
      const ms = Date.parse(t.closingDate) || 0;
      const prev = earliestByQuarter.get(t.forecastQuarter);
      if (prev === undefined || ms < prev) {
        earliestByQuarter.set(t.forecastQuarter, ms);
      }
    }
    return Array.from(earliestByQuarter.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([q]) => q);
  }, [tenders]);

  const forecastImminentCount = useMemo(
    () => tenders.filter((t) => t.noticeType === "forecast" && isImminentForecast(t)).length,
    [tenders]
  );

  const filteredTenders = useMemo(() => {
    const base = filterAndSortTenders(tenders, {
      ...filters,
      noticeType: activeTab,
    });
    if (activeTab === "forecast" && activeForecastImminent) {
      return base.filter(isImminentForecast);
    }
    return base;
  }, [tenders, filters, activeTab, activeForecastImminent]);

  const tenderSummary = useMemo(() => computeTenderSummary(tenders), [tenders]);

  const selectedTender = useMemo(
    () => tenders.find((t) => t.id === selectedTenderId) ?? null,
    [tenders, selectedTenderId]
  );

  const exportUrlCsv = useMemo(
    () => buildExportUrl("csv", filters, activeTab),
    [filters, activeTab]
  );
  const exportUrlJson = useMemo(
    () => buildExportUrl("json", filters, activeTab),
    [filters, activeTab]
  );

  const handleSwitchTab = (nextTab: TenderNoticeType) => {
    setActiveTab(nextTab);
    setActiveForecastImminent(false);
    setFilters({ ...DEFAULT_FILTERS, noticeType: nextTab });
    const firstInTab = tenders.find((t) => t.noticeType === nextTab);
    setFocusedTenderId(firstInTab?.id ?? null);
  };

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
      if (res.status === 404) {
        // Live-synced tender may live on a separate serverless instance; keep local optimistic state
        return;
      }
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

  const handleTriggerSync = useCallback(async (mode: DataSourceMode) => {
    setIsSyncing(true);
    setNotice(null);

    try {
      const syncRes = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          targets: ["tenders", "forecasts", "indices"],
        }),
      });

      if (!syncRes.ok) {
        throw new Error(`Sync HTTP ${syncRes.status}`);
      }

      const syncPayload = (await syncRes.json()) as SyncApiResponse;

      if (syncPayload.tenders && syncPayload.tenders.length > 0) {
        const syncedTenders = syncPayload.tenders;
        setTenders((prev) => {
          const bookmarkedIds = new Set(prev.filter((t) => t.bookmarked).map((t) => t.id));
          return syncedTenders.map((item) => ({
            ...item,
            bookmarked: bookmarkedIds.has(item.id) || item.bookmarked,
          }));
        });
      } else {
        const tendersRes = await fetch("/api/tenders", { cache: "no-store" });
        if (tendersRes.ok) {
          const tData = (await tendersRes.json()) as TendersApiResponse;
          setTenders(tData.items);
        }
      }

      if (syncPayload.indices && syncPayload.indices.length > 0) {
        const nextIndices = syncPayload.indices;
        setIndices(nextIndices);
        setMonths(nextIndices[0]?.points.map((p) => p.month) ?? []);
        const bpi = nextIndices.find((s) => s.id === "archsd-bpi");
        const rebar = nextIndices.find((s) => s.id === "csd-e052-rebar");
        const barBender = nextIndices.find((s) => s.id === "cic-wage-barbender");
        setIndexSummary({
          archsdBpiLatest: bpi?.latestValue ?? 0,
          archsdBpiYoyPct: bpi?.yoyChangePct ?? 0,
          rebarLatest: rebar?.latestValue ?? 0,
          rebarYoyPct: rebar?.yoyChangePct ?? 0,
          barBenderWageLatest: barBender?.latestValue ?? 0,
          barBenderWageYoyPct: barBender?.yoyChangePct ?? 0,
        });
      } else {
        const indicesRes = await fetch("/api/indices", { cache: "no-store" });
        if (indicesRes.ok) {
          const iData = (await indicesRes.json()) as IndicesApiResponse;
          setIndices(iData.series);
          setMonths(iData.months);
          setIndexSummary(iData.summary);
        }
      }

      setSyncLogs(syncPayload.logs);
      setLastSyncAt(syncPayload.lastSyncAt);

      const latest = syncPayload.latestRun;
      if (latest) {
        setNotice(
          `同步完成 (${latest.runId})：更新 ${latest.tendersSynced} 份現正招標、${
            latest.forecastsSynced ?? 0
          } 項招標預報及 ${latest.indicesSynced} 組造價指數（Live ${
            latest.liveSuccessCount
          } / Fallback ${latest.fallbackCount}，耗時 ${latest.durationMs}ms）。`
        );
      }
    } catch {
      setNotice("觸發同步時發生錯誤，請檢查網路或 API 狀態。");
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Support deep link ?tab=forecast & auto-sync live data once on cold bootstrap
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") ?? params.get("noticeType");
    if (tabParam === "forecast") {
      setActiveTab("forecast");
      setFilters((prev) => ({ ...prev, noticeType: "forecast" }));
      const firstForecast = initialTenders.find((t) => t.noticeType === "forecast");
      if (firstForecast) setFocusedTenderId(firstForecast.id);
    }

    if (!didAutoSyncRef.current && initialSyncLogs[0]?.triggeredBy === "bootstrap") {
      didAutoSyncRef.current = true;
      void handleTriggerSync("live");
    }
  }, [handleTriggerSync, initialSyncLogs, initialTenders]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar activeSource="tenders" />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Page Header + Sync Trigger — Obsidian Liquid Glass Banner */}
        <div className="lg-obsidian-banner lg-specular-edge relative overflow-hidden rounded-3xl px-5 py-6 text-white sm:px-7">
          <HarmonicWaveBackdrop density="banner" className="opacity-55" />

          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
                公務工程招標、預報與造價指數雷達
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
                同步追蹤香港七大工務部門（ArchSD / DevB / HA / DSD / CEDD / HyD / WSD）現正招標公告及未來 4 季招標預報，結合地政總署 3D 地圖與 C&amp;SD / BPI / 工人日薪指數。
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-auto">
              <span className="lg-dark-pill rounded-full px-3 py-1 text-xs text-slate-300 tabular-nums">
                更新：{formatDateTimeHK(lastSyncAt)}
              </span>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => handleTriggerSync("live")}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-4 py-2 text-xs font-bold text-[#070D19] shadow-[0_10px_24px_-6px_rgba(245,158,11,0.5)] transition-all hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                {isSyncing ? "同步中..." : "即時同步招標、預報與指數"}
              </button>
            </div>
          </div>

          {/* Obsidian Liquid Glass Notice-Type Segmented Tab Switcher */}
          <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-4">
            <div
              role="tablist"
              aria-label="切換招標公告類型"
              className="inline-flex flex-wrap rounded-full border border-white/15 bg-white/[0.06] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-xl"
            >
              <button
                id="tab-current-tenders"
                type="button"
                role="tab"
                aria-selected={activeTab === "current"}
                onClick={() => handleSwitchTab("current")}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                  activeTab === "current"
                    ? "bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] text-[#070D19] shadow-[0_6px_18px_-4px_rgba(245,158,11,0.55)]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Briefcase className="h-3.5 w-3.5" />
                <span>現正招標公告</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                    activeTab === "current"
                      ? "bg-[#070D19]/15 text-[#070D19]"
                      : "bg-white/10 text-slate-200"
                  }`}
                >
                  {tenderSummary.currentCount}
                </span>
              </button>

              <button
                id="tab-forecast-tenders"
                type="button"
                role="tab"
                aria-selected={activeTab === "forecast"}
                onClick={() => handleSwitchTab("forecast")}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                  activeTab === "forecast"
                    ? "bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] text-[#070D19] shadow-[0_6px_18px_-4px_rgba(245,158,11,0.55)]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                <span>招標預報（未來 4 季）</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                    activeTab === "forecast"
                      ? "bg-[#070D19]/15 text-[#070D19]"
                      : "bg-white/10 text-slate-200"
                  }`}
                >
                  {tenderSummary.forecastCount}
                </span>
              </button>
            </div>

            <span className="text-[11px] text-slate-300">
              {activeTab === "forecast"
                ? "來源：發展局每季工程招標預報 (2026 Q4–2027 Q3) 及房委會半年招標預報"
                : "來源：ArchSD / CEDD / DSD / HyD / WSD / HA / DevB 官方現正及近期招標數據"}
            </span>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className="lg-card-sky flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-medium text-sky-950"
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
          activeTab={activeTab}
          forecastImminentCount={forecastImminentCount}
          activeClosingSoon={filters.status === "Closing Soon"}
          activeForecastImminent={activeForecastImminent}
          activeBookmarked={Boolean(filters.bookmarked)}
          onQuickFilterClosingSoon={() =>
            setFilters((prev) => ({
              ...DEFAULT_FILTERS,
              noticeType: "current",
              status: prev.status === "Closing Soon" ? "ALL" : "Closing Soon",
            }))
          }
          onQuickFilterForecastImminent={() =>
            setActiveForecastImminent((prev) => !prev)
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
          totalCount={tabTotalCount}
          activeTab={activeTab}
          availableQuarters={availableQuarters}
          filters={filters}
          onChangeFilters={(next) => {
            setActiveForecastImminent(false);
            setFilters(next);
          }}
          onResetFilters={() => {
            setActiveForecastImminent(false);
            setFilters({ ...DEFAULT_FILTERS, noticeType: activeTab });
          }}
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

      <footer className="mt-12 border-t border-white/10 bg-[#070D19]/95 text-slate-300 backdrop-blur-xl md:pb-16">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs sm:flex-row sm:px-6">
          <span className="font-medium text-slate-200">
            HKQS <span className="text-[#FBBF24]">Pulse</span>｜港測脈搏 · ArchSD / DevB / HA / DSD / CEDD / HyD / WSD 及 C&amp;SD / BPI / 工人日薪指數
          </span>
          <span className="text-slate-400">以上資料僅供參考，請以政府官方招標公告及招標預報為準</span>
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

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Download,
  ExternalLink,
  HardHat,
  Layers,
  LineChart,
  RefreshCw,
  Search,
  TrendingUp,
} from "lucide-react";
import { HarmonicWaveBackdrop } from "@/components/HarmonicWaveBackdrop";
import { Navbar } from "@/components/Navbar";
import { formatDateTimeHK } from "@/lib/format";
import {
  CostIndexSeries,
  IndexSourceGroup,
  SyncApiResponse,
  SyncRunLog,
} from "@/types/radar";

interface IndicesDashboardClientProps {
  initialIndices: CostIndexSeries[];
  initialSyncLogs: SyncRunLog[];
  initialLastSyncAt: string;
}

type ChartCategoryKey = "OVERVIEW" | IndexSourceGroup;
type WindowMonths = 3 | 6 | 12;

const CHART_TABS: Array<{ key: ChartCategoryKey; label: string; shortLabel: string }> = [
  { key: "OVERVIEW", label: "綜合關鍵指標對比 (基期=100)", shortLabel: "綜合對比" },
  { key: "CIC_WAGE", label: "每月工人每日薪金 (10 大工種)", shortLabel: "工人日薪" },
  { key: "CSD_LABOUR_INDEX", label: "公營工資成本指數 (建築 vs 土木)", shortLabel: "工資指數" },
  { key: "CSD_E052", label: "建築物料成本指數 (8 大材料)", shortLabel: "建築物料" },
  { key: "ARCHSD_BPI", label: "ArchSD 投標價格指數 (BPI / BSTPI)", shortLabel: "ArchSD BPI" },
];

const OVERVIEW_IDS = [
  "archsd-bpi",
  "csd-labour-bc",
  "csd-e052-rebar",
  "csd-e052-concrete",
  "cic-wage-barbender",
];

const DEFAULT_VISIBLE_WAGE_IDS = new Set([
  "cic-wage-barbender",
  "cic-wage-formwork",
  "cic-wage-concretor",
  "cic-wage-electrical",
  "cic-wage-general",
]);

function formatMetricValue(val: number, unit: string): string {
  if (unit.includes("HK$")) {
    return `HK$${val.toLocaleString("en-HK", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}`;
  }
  return val.toLocaleString("en-HK", {
    minimumFractionDigits: Number.isInteger(val) ? 0 : 1,
    maximumFractionDigits: 1,
  });
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function IndicesDashboardClient({
  initialIndices,
  initialSyncLogs,
  initialLastSyncAt,
}: IndicesDashboardClientProps) {
  const [indices, setIndices] = useState<CostIndexSeries[]>(initialIndices);
  const [lastSyncAt, setLastSyncAt] = useState<string>(initialLastSyncAt);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ChartCategoryKey>("CIC_WAGE");
  const [windowMonths, setWindowMonths] = useState<WindowMonths>(12);
  const [normalized, setNormalized] = useState<boolean>(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => {
    const initialHidden = new Set<string>();
    for (const s of initialIndices) {
      if (s.sourceGroup === "CIC_WAGE" && !DEFAULT_VISIBLE_WAGE_IDS.has(s.id)) {
        initialHidden.add(s.id);
      }
    }
    return initialHidden;
  });
  const [tableQuery, setTableQuery] = useState<string>("");
  const [isAdminDebug, setIsAdminDebug] = useState<boolean>(false);
  const didAutoSyncRef = useRef(false);

  const months = useMemo(() => {
    const refSeries =
      indices.find((s) => s.sourceGroup === "CIC_WAGE") ?? indices[0];
    const allMonths = refSeries?.points.map((p) => p.month) ?? [];
    return allMonths.slice(-windowMonths);
  }, [indices, windowMonths]);

  const fullMonths = useMemo(() => {
    const refSeries =
      indices.find((s) => s.sourceGroup === "CIC_WAGE") ?? indices[0];
    return refSeries?.points.map((p) => p.month) ?? [];
  }, [indices]);

  const handleTriggerSync = useCallback(async (silent = false) => {
    setIsSyncing(true);
    if (!silent) setNotice(null);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "live",
          targets: ["indices"],
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const payload = (await res.json()) as SyncApiResponse;
      if (payload.indices && payload.indices.length > 0) {
        setIndices(payload.indices);
      }
      setLastSyncAt(payload.lastSyncAt);
      const latest = payload.latestRun;
      if (!silent && latest) {
        setNotice(
          `官方指數同步完成 (${latest.runId})：已即時更新 ${latest.indicesSynced} 組政府統計處及建築署指數（Live ${latest.liveSuccessCount} / Fallback ${latest.fallbackCount}，耗時 ${latest.durationMs}ms）。`
        );
      }
    } catch {
      if (!silent) {
        setNotice("即時同步指數時發生錯誤，現顯示最新核驗基準數據。");
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("debug") === "1") {
      setIsAdminDebug(true);
    }
    if (!didAutoSyncRef.current && initialSyncLogs[0]?.triggeredBy === "bootstrap") {
      didAutoSyncRef.current = true;
      void handleTriggerSync(true);
    }
  }, [handleTriggerSync, initialSyncLogs]);

  const handleSelectTab = (tab: ChartCategoryKey) => {
    setActiveTab(tab);
    setHoverIdx(null);
    if (tab === "CIC_WAGE") {
      const next = new Set<string>();
      for (const s of indices) {
        if (s.sourceGroup === "CIC_WAGE" && !DEFAULT_VISIBLE_WAGE_IDS.has(s.id)) {
          next.add(s.id);
        }
      }
      setHiddenIds(next);
    } else {
      setHiddenIds(new Set());
    }
  };

  const visibleGroupSeries = useMemo(() => {
    if (activeTab === "OVERVIEW") {
      return indices.filter((s) => OVERVIEW_IDS.includes(s.id));
    }
    return indices.filter((s) => s.sourceGroup === activeTab);
  }, [indices, activeTab]);

  const activeSeries = useMemo(
    () => visibleGroupSeries.filter((s) => !hiddenIds.has(s.id)),
    [visibleGroupSeries, hiddenIds]
  );

  const useNormalized = activeTab === "OVERVIEW" ? true : normalized;

  const toggleSeries = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (visibleGroupSeries.length - next.size > 1) {
        next.add(id);
      }
      return next;
    });
  };

  const chartData = useMemo(() => {
    const plotted = activeSeries.map((s) => {
      const sliced = s.points.slice(-windowMonths);
      const base = sliced[0]?.value || 1;
      const values = sliced.map((p) =>
        useNormalized ? Math.round((p.value / base) * 10000) / 100 : p.value
      );
      return { series: s, sliced, values };
    });

    const allVals = plotted.flatMap((p) => p.values);
    const rawMin = allVals.length > 0 ? Math.min(...allVals) : 95;
    const rawMax = allVals.length > 0 ? Math.max(...allVals) : 105;
    const span = Math.max(rawMax - rawMin, useNormalized ? 2 : rawMax * 0.03);
    const pad = span * 0.14;

    return {
      plotted,
      minY: rawMin - pad,
      maxY: rawMax + pad,
    };
  }, [activeSeries, windowMonths, useNormalized]);

  const width = 880;
  const height = 310;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const getX = (idx: number) => {
    if (months.length <= 1) return padLeft;
    return padLeft + (idx / (months.length - 1)) * innerW;
  };

  const getY = (val: number) => {
    const span = chartData.maxY - chartData.minY || 1;
    return padTop + innerH - ((val - chartData.minY) / span) * innerH;
  };

  const yTicks = useMemo(() => {
    const count = 4;
    const ticks: number[] = [];
    const span = chartData.maxY - chartData.minY;
    for (let i = 0; i <= count; i++) {
      ticks.push(chartData.minY + (span * i) / count);
    }
    return ticks;
  }, [chartData.minY, chartData.maxY]);

  const activeHoverIdx =
    hoverIdx !== null ? Math.min(hoverIdx, Math.max(0, months.length - 1)) : Math.max(0, months.length - 1);

  // KPI headline series
  const bpiSeries = indices.find((s) => s.id === "archsd-bpi");
  const bstpiSeries = indices.find((s) => s.id === "archsd-bsi");
  const labourBc = indices.find((s) => s.id === "csd-labour-bc");
  const labourCe = indices.find((s) => s.id === "csd-labour-ce");
  const rebarSeries = indices.find((s) => s.id === "csd-e052-rebar");
  const barBenderSeries = indices.find((s) => s.id === "cic-wage-barbender");

  // Grouped tables with search filter
  const normalizedQuery = tableQuery.trim().toLowerCase();
  const filterByQuery = useCallback(
    (list: CostIndexSeries[]) => {
      if (!normalizedQuery) return list;
      return list.filter((s) =>
        `${s.nameZh} ${s.nameEn} ${s.code} ${s.sourceLabel}`
          .toLowerCase()
          .includes(normalizedQuery)
      );
    },
    [normalizedQuery]
  );

  const wageAndLabourRows = useMemo(
    () =>
      filterByQuery([
        ...indices.filter((s) => s.sourceGroup === "CSD_LABOUR_INDEX"),
        ...indices.filter((s) => s.sourceGroup === "CIC_WAGE"),
      ]),
    [indices, filterByQuery]
  );

  const materialAndBpiRows = useMemo(
    () =>
      filterByQuery([
        ...indices.filter((s) => s.sourceGroup === "ARCHSD_BPI"),
        ...indices.filter((s) => s.sourceGroup === "CSD_E052"),
      ]),
    [indices, filterByQuery]
  );

  const liveCount = useMemo(
    () => indices.filter((s) => s.sourceMode === "live").length,
    [indices]
  );

  const handleDownloadCsv = () => {
    const header = [
      "指標代碼",
      "類別",
      "指標名稱 (中文)",
      "Indicator (EN)",
      "單位",
      "基期／說明",
      "最新數值",
      "按月變動 (%)",
      "12個月變動 (%)",
      ...fullMonths,
      "官方來源",
    ];
    const rows = indices.map((s) => [
      s.code,
      s.sourceLabel,
      s.nameZh,
      s.nameEn,
      s.unit,
      s.baseInfo,
      s.latestValue,
      s.momChangePct,
      s.yoyChangePct,
      ...s.points.map((p) => p.value),
      s.sourceUrl,
    ]);
    const csv =
      "\uFEFF" +
      [header, ...rows]
        .map((r) => r.map(escapeCsvCell).join(","))
        .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hk-qs-radar-cost-wages-indices-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen text-slate-900 md:pb-20">
      <Navbar activeSource="indices" />

      {/* Transparent Light Liquid Glass Hero over Global Daylight Aurora Backdrop */}
      <section className="relative isolate overflow-hidden border-b border-white/75 text-[#0F172A]">
        <HarmonicWaveBackdrop density="banner" className="opacity-70" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(251,191,36,0.16),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(56,189,248,0.18),transparent_55%)]"
        />
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Link
                  href="/tenders"
                  className="lg-dark-pill inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium text-slate-700 transition-colors hover:border-[#0284C7]/60 hover:bg-white/85 hover:text-[#0F172A]"
                >
                  <ArrowLeft className="h-3 w-3" />
                  招標雷達
                </Link>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-100/75 px-3 py-1 font-semibold text-amber-900 backdrop-blur-md">
                  <TrendingUp className="h-3.5 w-3.5 text-[#D97706]" />
                  詳細版 · 官方開放數據即時對接
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-100/75 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-800 backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.55)]" />
                  {liveCount > 0 ? `Live ${liveCount}/${indices.length} 組` : `核驗基準 ${indices.length} 組`}
                </span>
              </div>

              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                12 個月物料價格、造價指數與工人每日薪金走勢
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                專為香港工料測量師（QS）整理：整合建築署{" "}
                <strong className="font-semibold text-[#B45309]">BWTPI / BSTPI 投標價格指數</strong>、政府統計處{" "}
                <strong className="font-semibold text-[#0369A1]">表 615-21002（建築材料成本指數）</strong>、
                <strong className="font-semibold text-emerald-700">表 615-21001（公營工程工資指數）</strong>及{" "}
                <strong className="font-semibold text-emerald-700">表 220-20001（每月 10 大工種平均日薪）</strong>。
              </p>
              <p className="mt-2 font-mono text-[11px] text-slate-600">
                最後同步時間：{formatDateTimeHK(lastSyncAt)} · 最新統計期：{fullMonths[fullMonths.length - 1] ?? "-"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isAdminDebug && (
                <button
                  type="button"
                  onClick={() => void handleTriggerSync(false)}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-5 py-2.5 text-xs font-bold text-[#070D19] shadow-[0_10px_24px_-6px_rgba(217,119,6,0.45)] transition-all hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                  {isSyncing ? "正在同步官方數據..." : "即時同步 C&SD / ArchSD"}
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="lg-dark-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold text-[#0F172A] transition-all hover:-translate-y-0.5 hover:border-[#0284C7]/60 hover:bg-white/85 active:scale-[0.98]"
              >
                <Download className="h-3.5 w-3.5 text-[#0284C7]" />
                匯出 12 個月 CSV
              </button>
            </div>
          </div>

          {isAdminDebug && notice && (
            <div
              role="status"
              className="lg-card-sky mt-4 rounded-2xl px-4 py-2.5 text-xs font-medium text-sky-950"
            >
              {notice}
            </div>
          )}

          {/* 4 Headline KPI Cards */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiHeroCard
              label="建築署投標價格指數 (BWTPI / BPI)"
              value={bpiSeries ? `${bpiSeries.latestValue.toLocaleString("en-HK")}` : "-"}
              sub={
                bstpiSeries
                  ? `1970 Q1=100 · BSTPI 屋宇設備：${bstpiSeries.latestValue}`
                  : "1970 Q1 = 100（按季公布）"
              }
              yoyPct={bpiSeries?.yoyChangePct ?? 0}
              accent="amber"
            />
            <KpiHeroCard
              label="公營工程綜合工資指數 (C&SD 615-21001)"
              value={labourBc ? `${labourBc.latestValue.toFixed(1)}` : "-"}
              sub={
                labourCe
                  ? `建築合約 · 土木工程合約：${labourCe.latestValue.toFixed(1)}`
                  : "2021年4月 = 100"
              }
              yoyPct={labourBc?.yoyChangePct ?? 0}
              accent="emerald"
            />
            <KpiHeroCard
              label="鋼筋屈紮工平均日薪 (C&SD 220-20001)"
              value={
                barBenderSeries
                  ? `HK$${barBenderSeries.latestValue.toLocaleString("en-HK", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}`
                  : "-"
              }
              sub={`每工作日平均工資（${fullMonths[fullMonths.length - 1] ?? "最新"}）`}
              yoyPct={barBenderSeries?.yoyChangePct ?? 0}
              accent="sky"
            />
            <KpiHeroCard
              label="鋼筋成本指數 (C&SD 615-21002)"
              value={rebarSeries ? `${rebarSeries.latestValue.toFixed(1)}` : "-"}
              sub="基期 2021年4月 = 100（公營建築材料）"
              yoyPct={rebarSeries?.yoyChangePct ?? 0}
              accent="blue"
            />
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* QS Explainer: What is BPI (BWTPI) & how it differs from C&SD Material & Wage Indices */}
        <section
          id="what-is-bpi"
          aria-label="BPI 投標價格指數與工料薪金指數解說"
          className="lg-obsidian-banner lg-specular-edge rounded-3xl p-5 text-[#0F172A] sm:p-6"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#D97706]" />
              <h2 className="text-base font-bold text-[#0F172A]">
                QS 速讀：BPI 投標指數係咩？同物料／工人薪金指數有咩分別？
              </h2>
            </div>
            <a
              href="https://www.archsd.gov.hk/tc/reports/building-works-tender-price-index.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
            >
              建築署 BWTPI 官方說明
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
            <div className="lg-pill-light rounded-2xl border-t-4 border-t-[#F59E0B] p-4">
              <div className="text-xs font-bold text-[#B45309]">
                1. 建築署投標價格指數 (BWTPI / 俗稱 BPI)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                全稱 <strong>Building Works Tender Price Index</strong>，由建築署按季編製（基期{" "}
                <span className="font-mono font-semibold text-[#B45309]">1970 Q1 = 100</span>），量度香港公營新建築工程（不包括屋宇設備）嘅<strong>實際中標價水平</strong>。它同時反映工料成本、市場競爭激烈程度及承建商利潤／風險溢價；機電工程則另睇{" "}
                <strong>BSTPI</strong>（<span className="font-mono font-semibold text-[#B45309]">1989 Q4 = 100</span>）。
              </p>
              <p className="mt-2 text-[11px] font-medium text-amber-800">
                QS 用途：舊項目每平方米單價換算今日估算、核對回標價水平。
              </p>
            </div>

            <div className="lg-pill-light rounded-2xl border-t-4 border-t-[#10B981] p-4">
              <div className="text-xs font-bold text-emerald-700">
                2. 工人每日薪金 &amp; 工資成本指數 (C&amp;SD)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                政府統計處每月根據總承建商申報公布：
                <strong>表 220-20001</strong> 提供 39 個公營建築工種（紮鐵、釘板、落石屎、電工、水喉、雜工等）<strong>實際平均日薪（HK$/日）</strong>；
                <strong>表 615-21001</strong> 則彙編為「綜合工資指數」（分建築合約／土木合約，基期{" "}
                <span className="font-mono font-semibold text-emerald-700">2021年4月 = 100</span>）。
              </p>
              <p className="mt-2 text-[11px] font-medium text-emerald-800">
                QS 用途：人工單價拆解（Rate Build-up）、VO / Star Rate 審核、CPF 價格波動調整。
              </p>
            </div>

            <div className="lg-pill-light rounded-2xl border-t-4 border-t-[#0284C7] p-4">
              <div className="text-xs font-bold text-[#0369A1]">
                3. 建築材料成本指數 (C&amp;SD 表 615-21002)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                按月追蹤公營建築工程主要材料（鋼筋、波特蘭水泥、預拌混凝土、柴油、銅喉、瀝青、玻璃、鍍鋅軟鋼等）嘅投入成本指數（基期{" "}
                <span className="font-mono font-semibold text-[#0369A1]">2021年4月 = 100</span>，預拌混凝土基期為{" "}
                <span className="font-mono font-semibold text-[#0369A1]">2025年4月 = 100</span>）。反映上游材料通脹，未必即時等於投標市價。
              </p>
              <p className="mt-2 text-[11px] font-medium text-sky-800">
                QS 用途：追蹤鋼筋／銅喉／柴油波動、公營合約 CPF 調整公式核對。
              </p>
            </div>
          </div>
        </section>

        {/* Interactive Multi-Series Chart */}
        <section
          id="interactive-chart"
          aria-label="互動式造價與薪金指數走勢圖"
          className="lg-card rounded-3xl p-5 sm:p-6"
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <LineChart className="h-4 w-4 text-[#0284C7]" />
                  <h2 className="text-base font-bold text-slate-900">
                    互動走勢對比圖（支援多工種／多材料切換）
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  點擊下方圖例標籤可自由開關單一工種或物料曲線；移動滑鼠或按鍵盤左右鍵可檢視每月明細數值
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Time Window Selector */}
                <div className="lg-segment-track inline-flex rounded-full p-0.5">
                  {([3, 6, 12] as WindowMonths[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        setWindowMonths(w);
                        setHoverIdx(null);
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                        windowMonths === w
                          ? "bg-gradient-to-b from-[#0F172A] to-[#070D19] text-[#FDE68A] shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      近 {w} 個月
                    </button>
                  ))}
                </div>

                {activeTab !== "OVERVIEW" && (
                  <button
                    type="button"
                    onClick={() => setNormalized((prev) => !prev)}
                    className="lg-pill-light rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all hover:border-[#0284C7]/50 active:scale-[0.98]"
                  >
                    {useNormalized ? "切換為原始數值" : "切換為首月=100"}
                  </button>
                )}
              </div>
            </div>

            {/* Category Tabs */}
            <div className="no-scrollbar overflow-x-auto pb-0.5">
              <div className="lg-segment-track inline-flex rounded-full p-1">
                {CHART_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleSelectTab(tab.key)}
                    className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                      activeTab === tab.key
                        ? "bg-gradient-to-b from-[#0F172A] to-[#070D19] text-[#FDE68A] shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Series Toggle Chips + Hovered Month Summary */}
          <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {visibleGroupSeries.map((s) => {
                  const isHidden = hiddenIds.has(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleSeries(s.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                        isHidden
                          ? "border-slate-200 bg-slate-100 text-slate-400 opacity-65"
                          : "border-slate-200 bg-white text-slate-800 shadow-sm"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.nameZh}
                    </button>
                  );
                })}
              </div>

              <div className="font-mono text-xs text-slate-500">
                檢視月份：
                <span className="font-bold text-slate-900">
                  {months[activeHoverIdx] ?? "-"}
                </span>
                {useNormalized ? "（首月 = 100）" : ""}
              </div>
            </div>

            {/* Active Month Readout Strip */}
            <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {chartData.plotted.map(({ series: s, sliced, values }) => {
                const rawPt = sliced[activeHoverIdx]?.value ?? s.latestValue;
                const plottedVal = values[activeHoverIdx] ?? 100;
                const firstVal = sliced[0]?.value || 1;
                const pctFromStart = Math.round(((rawPt - firstVal) / firstVal) * 10000) / 100;
                const isUp = pctFromStart >= 0;
                return (
                  <div
                    key={s.id}
                    className="rounded-lg border border-slate-200/90 bg-white px-2.5 py-2"
                  >
                    <div className="flex items-center gap-1.5 truncate text-[11px] font-medium text-slate-600">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate">{s.nameZh}</span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-1">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {formatMetricValue(rawPt, s.unit)}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-semibold ${
                          isUp ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {isUp ? "+" : ""}
                        {pctFromStart.toFixed(1)}%
                      </span>
                    </div>
                    {useNormalized && (
                      <div className="font-mono text-[10px] text-slate-400">
                        正規化：{plottedVal.toFixed(1)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* SVG Line Chart */}
            <div
              className="w-full overflow-x-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
              tabIndex={0}
              aria-label="互動式造價與工人每日薪金折線圖，可使用左右方向鍵切換月份"
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  setHoverIdx((prev) =>
                    Math.max(0, (prev ?? months.length - 1) - 1)
                  );
                } else if (e.key === "ArrowRight") {
                  e.preventDefault();
                  setHoverIdx((prev) =>
                    Math.min(months.length - 1, (prev ?? months.length - 1) + 1)
                  );
                }
              }}
            >
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="h-auto w-full min-w-[600px] select-none"
                role="img"
                aria-label="12 個月物料價格、造價指數與工人每日薪金走勢折線圖"
                onMouseLeave={() => setHoverIdx(null)}
              >
                {yTicks.map((tick, idx) => {
                  const y = getY(tick);
                  return (
                    <g key={idx}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={width - padRight}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 font-mono text-[10px]"
                      >
                        {useNormalized
                          ? tick.toFixed(1)
                          : Math.round(tick).toLocaleString("en-HK")}
                      </text>
                    </g>
                  );
                })}

                {useNormalized && chartData.minY <= 100 && chartData.maxY >= 100 && (
                  <line
                    x1={padLeft}
                    y1={getY(100)}
                    x2={width - padRight}
                    y2={getY(100)}
                    stroke="#94A3B8"
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                )}

                {months.length > 0 && (
                  <line
                    x1={getX(activeHoverIdx)}
                    y1={padTop}
                    x2={getX(activeHoverIdx)}
                    y2={height - padBottom}
                    stroke="#0284C7"
                    strokeOpacity={0.35}
                    strokeWidth={1.5}
                  />
                )}

                {chartData.plotted.map(({ series: s, values }) => {
                  const pathD = values
                    .map((v, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
                    .join(" ");
                  return (
                    <g key={s.id}>
                      <path
                        d={pathD}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={2.4}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {values.map((v, i) => (
                        <circle
                          key={i}
                          cx={getX(i)}
                          cy={getY(v)}
                          r={i === activeHoverIdx ? 5 : 2.5}
                          fill={i === activeHoverIdx ? "#ffffff" : s.color}
                          stroke={s.color}
                          strokeWidth={i === activeHoverIdx ? 2.5 : 0}
                        />
                      ))}
                    </g>
                  );
                })}

                {months.map((m, idx) => (
                  <text
                    key={m}
                    x={getX(idx)}
                    y={height - 12}
                    textAnchor="middle"
                    className={`font-mono text-[10px] ${
                      idx === activeHoverIdx
                        ? "fill-[#0B1120] font-bold"
                        : "fill-slate-400"
                    }`}
                  >
                    {m.slice(2)}
                  </text>
                ))}

                {months.map((m, idx) => {
                  const step = innerW / Math.max(1, months.length - 1);
                  const x = idx === 0 ? padLeft : getX(idx) - step / 2;
                  const rectW =
                    idx === 0 || idx === months.length - 1 ? step / 2 : step;
                  return (
                    <rect
                      key={`hit-${m}`}
                      x={x}
                      y={padTop}
                      width={Math.max(12, rectW)}
                      height={innerH}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoverIdx(idx)}
                    />
                  );
                })}
              </svg>
            </div>
          </div>
        </section>

        {/* Search bar for detailed 12-month tables */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <Layers className="h-4 w-4 text-[#D97706]" />
            <span>12 個月詳細數據表（橫向可滑動查看逐月數值）</span>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={tableQuery}
              onChange={(e) => setTableQuery(e.target.value)}
              placeholder="篩選工種或材料（如 紮鐵、電工、鋼筋）"
              className="w-full rounded-full border border-white/85 bg-white/65 py-2 pl-8 pr-3 text-xs text-slate-900 shadow-sm placeholder:text-slate-500 backdrop-blur-xl focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/25"
            />
          </div>
        </div>

        {/* Detailed Table 1: Monthly Construction Workers' Daily Wages & Labour Cost Index */}
        <section
          id="daily-wages-table"
          aria-label="每月建築工人每日薪金與工資成本指數明細表"
          className="lg-card overflow-hidden rounded-3xl"
        >
          <div className="flex flex-col gap-1 border-b border-white/75 bg-white/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <HardHat className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  每月工人每日薪金指數與平均日薪走勢（C&amp;SD 表 615-21001 &amp; 表 220-20001）
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                涵蓋建築／土木綜合工資指數及 10 大主要建築工種每月總承建商申報平均每日工資（港元/日）
              </p>
            </div>
            <a
              href="https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] hover:underline"
            >
              統計處表 220-20001
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <MonthlyMatrixTable rows={wageAndLabourRows} months={fullMonths} />
        </section>

        {/* Detailed Table 2: Building Material Cost Indices & ArchSD BWTPI / BSTPI */}
        <section
          id="materials-bpi-table"
          aria-label="建築物料成本指數與 ArchSD 投標指數 12 個月明細表"
          className="lg-card overflow-hidden rounded-3xl"
        >
          <div className="flex flex-col gap-1 border-b border-white/75 bg-white/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#D97706]" />
                <h2 className="text-sm font-bold text-slate-900">
                  ArchSD 投標價格指數（BPI / BSTPI）與建築物料成本指數 12 個月明細（表 615-21002）
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                建築署按季投標價格指數（已對齊月度時間軸）及政府統計處 8 大主要公營建築材料月度成本指數
              </p>
            </div>
            <a
              href="https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] hover:underline"
            >
              統計處表 615-21002
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <MonthlyMatrixTable rows={materialAndBpiRows} months={fullMonths} />
        </section>
      </main>
    </div>
  );
}

function KpiHeroCard({
  label,
  value,
  sub,
  yoyPct,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  yoyPct: number;
  accent: "amber" | "emerald" | "sky" | "blue";
}) {
  const isUp = yoyPct >= 0;
  const accentBorder =
    accent === "amber"
      ? "border-t-[#F59E0B]"
      : accent === "emerald"
      ? "border-t-[#10B981]"
      : accent === "sky"
      ? "border-t-[#0284C7]"
      : "border-t-indigo-500";

  return (
    <div className={`lg-card lg-card-interactive rounded-2xl border-t-4 p-4 ${accentBorder}`}>
      <div className="text-[11px] font-semibold text-slate-600">{label}</div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="font-mono text-xl font-extrabold tracking-tight text-[#0F172A]">
          {value}
        </span>
        <span
          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
            isUp
              ? "bg-rose-100/85 text-rose-700"
              : "bg-emerald-100/85 text-emerald-700"
          }`}
        >
          {isUp ? (
            <ArrowUpRight className="h-3 w-3" />
          ) : (
            <ArrowDownRight className="h-3 w-3" />
          )}
          {isUp ? "+" : ""}
          {yoyPct.toFixed(1)}%
        </span>
      </div>
      <div className="mt-1.5 truncate text-[11px] text-slate-600">{sub}</div>
    </div>
  );
}

function MonthlyMatrixTable({
  rows,
  months,
}: {
  rows: CostIndexSeries[];
  months: string[];
}) {
  if (rows.length === 0) {
    return (
      <div className="px-5 py-8 text-center text-xs text-slate-500">
        找不到符合條件的工種或造價指數。
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
            <th className="sticky left-0 z-10 min-w-[210px] border-r border-slate-200 bg-slate-50 px-4 py-3">
              指標／工種名稱
            </th>
            <th className="px-3 py-3 text-right">最新數值</th>
            <th className="px-3 py-3 text-right">按月 (MoM)</th>
            <th className="px-3 py-3 text-right">12個月變動</th>
            <th className="px-3 py-3 text-right">12個月區間</th>
            {months.map((m) => (
              <th key={m} className="px-2.5 py-3 text-right font-mono">
                {m.slice(2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((s) => {
            const vals = s.points.map((p) => p.value);
            const minV = Math.min(...vals);
            const maxV = Math.max(...vals);
            const momUp = s.momChangePct >= 0;
            const yoyUp = s.yoyChangePct >= 0;

            return (
              <tr
                key={s.id}
                className="transition-colors hover:bg-sky-50/40"
              >
                <td className="sticky left-0 z-10 border-r border-slate-200/80 bg-white px-4 py-3">
                  <div className="flex items-start gap-2">
                    <span
                      className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={s.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-slate-900 hover:text-[#0284C7] hover:underline"
                        >
                          {s.nameZh}
                        </a>
                        {s.sourceMode === "live" && (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                            LIVE
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-slate-400">
                        {s.sourceLabel} · {s.unit}
                      </div>
                    </div>
                  </div>
                </td>

                <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-bold text-slate-900">
                  {formatMetricValue(s.latestValue, s.unit)}
                </td>

                <td className="whitespace-nowrap px-3 py-3 text-right font-mono">
                  <span
                    className={`font-semibold ${
                      s.momChangePct === 0
                        ? "text-slate-400"
                        : momUp
                        ? "text-rose-600"
                        : "text-emerald-600"
                    }`}
                  >
                    {momUp ? "+" : ""}
                    {s.momChangePct.toFixed(2)}%
                  </span>
                </td>

                <td className="whitespace-nowrap px-3 py-3 text-right font-mono">
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 font-semibold ${
                      s.yoyChangePct === 0
                        ? "bg-slate-100 text-slate-500"
                        : yoyUp
                        ? "bg-rose-50 text-rose-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {yoyUp ? "+" : ""}
                    {s.yoyChangePct.toFixed(1)}%
                  </span>
                </td>

                <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] text-slate-500">
                  {minV.toLocaleString("en-HK")} – {maxV.toLocaleString("en-HK")}
                </td>

                {s.points.map((pt, idx) => {
                  const isLatest = idx === s.points.length - 1;
                  return (
                    <td
                      key={pt.month}
                      className={`whitespace-nowrap px-2.5 py-3 text-right font-mono text-[11px] ${
                        isLatest
                          ? "bg-amber-50/60 font-bold text-slate-900"
                          : "text-slate-600"
                      }`}
                    >
                      {pt.value.toLocaleString("en-HK", {
                        minimumFractionDigits: Number.isInteger(pt.value) ? 0 : 1,
                        maximumFractionDigits: 1,
                      })}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

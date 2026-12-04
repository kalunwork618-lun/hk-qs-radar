"use client";

import {
  AlertTriangle,
  Bookmark,
  Briefcase,
  Check,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import { formatHKDMillions } from "@/lib/format";
import {
  IndicesApiResponse,
  TenderNoticeType,
  TenderSummaryKpi,
} from "@/types/radar";

interface KpiStripProps {
  tenderSummary: TenderSummaryKpi;
  indexSummary: IndicesApiResponse["summary"];
  activeTab?: TenderNoticeType;
  forecastImminentCount?: number;
  activeClosingSoon?: boolean;
  activeForecastImminent?: boolean;
  activeBookmarked?: boolean;
  onQuickFilterClosingSoon: () => void;
  onQuickFilterForecastImminent?: () => void;
  onQuickFilterBookmarked: () => void;
}

export function KpiStrip({
  tenderSummary,
  indexSummary,
  activeTab = "current",
  forecastImminentCount = 0,
  activeClosingSoon = false,
  activeForecastImminent = false,
  activeBookmarked = false,
  onQuickFilterClosingSoon,
  onQuickFilterForecastImminent,
  onQuickFilterBookmarked,
}: KpiStripProps) {
  const bpiUp = indexSummary.archsdBpiYoyPct >= 0;
  const isForecast = activeTab === "forecast";

  return (
    <section
      aria-label="關鍵績效指標總覽"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      <div className="rounded-xl border border-slate-200/90 border-t-4 border-t-[#0B1120] bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
          <span>{isForecast ? "未來 4 季招標預報" : "進行中公務招標"}</span>
          <Briefcase className="h-4 w-4 text-[#0284C7]" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-bold tracking-tight text-[#0B1120]">
            {isForecast ? tenderSummary.forecastCount : tenderSummary.openCount}
          </span>
          <span className="text-xs text-slate-500">
            {isForecast
              ? "項預報工程"
              : `/ ${tenderSummary.currentCount} 份現正記錄`}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {isForecast
            ? "涵蓋發展局 2026 Q4–2027 Q3 及房委會"
            : "涵蓋 7 大工務部門及房委會"}
        </p>
      </div>

      {isForecast ? (
        <button
          id="kpi-forecast-imminent-btn"
          type="button"
          aria-pressed={activeForecastImminent}
          onClick={onQuickFilterForecastImminent}
          className={`group rounded-xl border border-t-4 border-t-[#F59E0B] p-4 text-left shadow-sm transition-all active:scale-[0.985] ${
            activeForecastImminent
              ? "border-[#F59E0B] bg-amber-100/80 ring-2 ring-[#F59E0B] ring-offset-2"
              : "border-amber-300/80 bg-amber-50/70 hover:bg-amber-50 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-xs font-semibold text-amber-900">
            <span>近期預計招標（Q4 / Q1）</span>
            {activeForecastImminent ? (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#0B1120] px-2 py-0.5 text-[10px] font-bold text-[#FBBF24]">
                <Check className="h-2.5 w-2.5" />
                篩選中
              </span>
            ) : (
              <AlertTriangle className="h-4 w-4 text-[#D97706]" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold tracking-tight text-amber-950">
              {forecastImminentCount}
            </span>
            <span className="text-xs font-semibold text-[#D97706]">項近期出標</span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-amber-800 group-hover:underline">
            {activeForecastImminent ? "點擊取消此篩選 ✕" : "點擊篩選 Q4 / Q1 項目 →"}
          </p>
        </button>
      ) : (
        <button
          id="kpi-closing-soon-btn"
          type="button"
          aria-pressed={activeClosingSoon}
          onClick={onQuickFilterClosingSoon}
          className={`group rounded-xl border border-t-4 border-t-[#F59E0B] p-4 text-left shadow-sm transition-all active:scale-[0.985] ${
            activeClosingSoon
              ? "border-[#F59E0B] bg-amber-100/80 ring-2 ring-[#F59E0B] ring-offset-2"
              : "border-amber-300/80 bg-amber-50/70 hover:bg-amber-50 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-xs font-semibold text-amber-900">
            <span>7 天內截標警示</span>
            {activeClosingSoon ? (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#0B1120] px-2 py-0.5 text-[10px] font-bold text-[#FBBF24]">
                <Check className="h-2.5 w-2.5" />
                篩選中
              </span>
            ) : (
              <AlertTriangle className="h-4 w-4 text-[#D97706]" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold tracking-tight text-amber-950">
              {tenderSummary.closingSoonCount}
            </span>
            <span className="text-xs font-semibold text-[#D97706]">份緊急標書</span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-amber-800 group-hover:underline">
            {activeClosingSoon ? "點擊取消此篩選 ✕" : "點擊篩選即將截標項目 →"}
          </p>
        </button>
      )}

      <button
        id="kpi-bookmarked-btn"
        type="button"
        aria-pressed={activeBookmarked}
        onClick={onQuickFilterBookmarked}
        className={`group rounded-xl border border-t-4 border-t-[#0284C7] p-4 text-left shadow-sm transition-all active:scale-[0.985] ${
          activeBookmarked
            ? "border-[#0284C7] bg-sky-100/75 ring-2 ring-[#0284C7] ring-offset-2"
            : "border-sky-200/90 bg-sky-50/50 hover:bg-sky-50 hover:shadow-md"
        }`}
      >
        <div className="flex items-center justify-between gap-1 text-xs font-semibold text-sky-900">
          <span>個人追蹤清單</span>
          {activeBookmarked ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#0284C7] px-2 py-0.5 text-[10px] font-bold text-white">
              <Check className="h-2.5 w-2.5" />
              篩選中
            </span>
          ) : (
            <Bookmark className="h-4 w-4 text-[#0284C7]" />
          )}
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-bold tracking-tight text-[#0B1120]">
            {tenderSummary.bookmarkedCount}
          </span>
          <span className="text-xs text-sky-800">份重點跟進</span>
        </div>
        <p className="mt-1.5 text-xs font-medium text-[#0284C7] group-hover:underline">
          {activeBookmarked ? "點擊顯示全部項目 ✕" : "切換至追蹤清單檢視 →"}
        </p>
      </button>

      <div className="rounded-xl border border-emerald-200/90 border-t-4 border-t-[#10B981] bg-emerald-50/40 p-4 shadow-sm transition-shadow hover:shadow-md">
        {isForecast ? (
          <>
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
              <span>M5 大型預報工程</span>
              <DollarSign className="h-4 w-4 text-[#10B981]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-bold tracking-tight text-[#0B1120]">
                {tenderSummary.forecastM5Count} 份
              </span>
              <span className="text-xs text-emerald-800/80">
                / {tenderSummary.forecastCount} 份預報
              </span>
            </div>
            <p className="mt-1.5 text-xs text-emerald-800/80">
              DEVB M5 門檻 &gt; HK$400M · 暫定級別
            </p>
          </>
        ) : tenderSummary.disclosedValueCount > 0 ? (
          <>
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
              <span>進行中已公開總值</span>
              <DollarSign className="h-4 w-4 text-[#10B981]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-bold tracking-tight text-[#0B1120]">
                {formatHKDMillions(tenderSummary.totalEstimatedValueHKD)}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-emerald-800/80">
              已公開預算共 {tenderSummary.disclosedValueCount} 份
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
              <span>Group C 大型標書</span>
              <DollarSign className="h-4 w-4 text-[#10B981]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="tabular-nums text-2xl font-bold tracking-tight text-[#0B1120]">
                {tenderSummary.groupCOpenCount} 份
              </span>
              <span className="text-xs text-emerald-800/80">
                / {tenderSummary.openCount} 份進行中
              </span>
            </div>
            <p className="mt-1.5 text-xs text-emerald-800/80">
              DEVB 丙組門檻 &gt; HK$400M · 實價見原文
            </p>
          </>
        )}
      </div>

      <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-4 text-white shadow-sm transition-shadow hover:shadow-md">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
          <span>ArchSD BPI 投標指數</span>
          <TrendingUp className="h-4 w-4 text-[#FBBF24]" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-bold tracking-tight text-[#FBBF24]">
            {indexSummary.archsdBpiLatest.toLocaleString("en-HK")}
          </span>
          <span
            className={`tabular-nums rounded-md px-1.5 py-0.5 text-xs font-semibold ${
              bpiUp
                ? "bg-rose-500/20 text-rose-300"
                : "bg-emerald-500/20 text-emerald-300"
            }`}
          >
            {bpiUp ? "+" : ""}
            {indexSummary.archsdBpiYoyPct}% YoY
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-400">
          鋼筋 HK${indexSummary.rebarLatest.toLocaleString("en-HK")}/t
        </p>
      </div>
    </section>
  );
}

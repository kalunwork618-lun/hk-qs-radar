"use client";

import {
  AlertTriangle,
  Bookmark,
  Briefcase,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import { formatHKDMillions } from "@/lib/format";
import { IndicesApiResponse, TenderSummaryKpi } from "@/types/radar";

interface KpiStripProps {
  tenderSummary: TenderSummaryKpi;
  indexSummary: IndicesApiResponse["summary"];
  onQuickFilterClosingSoon: () => void;
  onQuickFilterBookmarked: () => void;
}

export function KpiStrip({
  tenderSummary,
  indexSummary,
  onQuickFilterClosingSoon,
  onQuickFilterBookmarked,
}: KpiStripProps) {
  const bpiUp = indexSummary.archsdBpiYoyPct >= 0;

  return (
    <section aria-label="關鍵績效指標總覽" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>進行中公務招標</span>
          <Briefcase className="h-4 w-4 text-slate-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
            {tenderSummary.openCount}
          </span>
          <span className="text-xs text-slate-500">/ {tenderSummary.totalTenders} 份總計</span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">涵蓋 7 大工務部門及房委會</p>
      </div>

      <button
        type="button"
        onClick={onQuickFilterClosingSoon}
        className="group rounded-xl border border-amber-200/90 bg-amber-50/50 p-4 text-left shadow-sm transition-all hover:border-amber-300 hover:bg-amber-50 hover:shadow-md"
      >
        <div className="flex items-center justify-between text-xs font-medium text-amber-800">
          <span>7 天內截標警示</span>
          <AlertTriangle className="h-4 w-4 text-amber-600" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-amber-900">
            {tenderSummary.closingSoonCount}
          </span>
          <span className="text-xs font-medium text-amber-700">份緊急標書</span>
        </div>
        <p className="mt-1.5 text-xs text-amber-700/90 group-hover:underline">
          點擊篩選即將截標項目 →
        </p>
      </button>

      <button
        type="button"
        onClick={onQuickFilterBookmarked}
        className="group rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
      >
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>個人追蹤清單</span>
          <Bookmark className="h-4 w-4 text-sky-600" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
            {tenderSummary.bookmarkedCount}
          </span>
          <span className="text-xs text-slate-500">份重點跟進</span>
        </div>
        <p className="mt-1.5 text-xs text-sky-700 group-hover:underline">
          切換至追蹤清單檢視 →
        </p>
      </button>

      <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>進行中標書估計總值</span>
          <DollarSign className="h-4 w-4 text-emerald-600" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
            {formatHKDMillions(tenderSummary.totalEstimatedValueHKD)}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">僅計算招標中及即將截標項目</p>
      </div>

      <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>ArchSD BPI 投標價格指數</span>
          <TrendingUp className="h-4 w-4 text-slate-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
            {indexSummary.archsdBpiLatest.toLocaleString("en-HK")}
          </span>
          <span
            className={`tabular-nums rounded-md px-1.5 py-0.5 text-xs font-medium ${
              bpiUp ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {bpiUp ? "+" : ""}
            {indexSummary.archsdBpiYoyPct}% YoY
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          鋼筋 HK${indexSummary.rebarLatest.toLocaleString("en-HK")}/t
        </p>
      </div>
    </section>
  );
}

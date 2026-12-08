import { Clock, FileText, Newspaper } from "lucide-react";
import { formatHkDateTime } from "@/lib/utils";
import { RadarStats } from "@/types/update";

interface StatsBarProps {
  stats: RadarStats;
}

export function StatsBar({ stats }: StatsBarProps) {
  return (
    <section
      aria-label="最新監測數據總覽"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-3"
    >
      <div className="lg-card lg-card-interactive flex items-center gap-3.5 rounded-2xl border-l-4 border-l-[#F59E0B] px-4 py-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B1120] to-[#1E293B] text-[#FBBF24] shadow-[0_6px_16px_-6px_rgba(11,17,32,0.5)]">
          <Clock className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-slate-500">最後更新時間 (HKT)</p>
          <p className="truncate font-mono text-sm font-bold text-[#0B1120] tabular-nums">
            {formatHkDateTime(stats.lastUpdatedAt)}
          </p>
        </div>
      </div>

      <div className="lg-card lg-card-interactive flex items-center gap-3.5 rounded-2xl border-l-4 border-l-[#0284C7] px-4 py-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200/80 bg-sky-50/80 text-[#0284C7]">
          <FileText className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-500">本週新增政府通告</p>
          <p className="text-sm font-semibold text-slate-900 tabular-nums">
            <span className="text-xl font-extrabold text-[#0284C7]">{stats.weeklyGovCount}</span>{" "}
            <span className="text-xs font-medium text-slate-500">份（BD / DEVB）</span>
          </p>
        </div>
      </div>

      <div className="lg-card lg-card-interactive flex items-center gap-3.5 rounded-2xl border-l-4 border-l-[#10B981] px-4 py-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50/80 text-emerald-700">
          <Newspaper className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-500">今日工程新聞</p>
          <p className="text-sm font-semibold text-slate-900 tabular-nums">
            <span className="text-xl font-extrabold text-emerald-700">{stats.todayNewsCount}</span>{" "}
            <span className="text-xs font-medium text-slate-500">則精選動態</span>
          </p>
        </div>
      </div>
    </section>
  );
}

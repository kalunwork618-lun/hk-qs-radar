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
      <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/90 border-l-4 border-l-[#F59E0B] bg-white px-4 py-3.5 shadow-sm">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B1120] text-[#FBBF24] shadow-sm">
          <Clock className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-slate-500">最後更新時間 (HKT)</p>
          <p className="truncate font-mono text-sm font-bold text-[#0B1120] tabular-nums">
            {formatHkDateTime(stats.lastUpdatedAt)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/90 border-l-4 border-l-[#0284C7] bg-white px-4 py-3.5 shadow-sm">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7]">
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

      <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/90 border-l-4 border-l-[#10B981] bg-white px-4 py-3.5 shadow-sm">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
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

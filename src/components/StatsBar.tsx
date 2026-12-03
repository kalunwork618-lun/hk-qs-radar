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
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      <div className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-sm">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
          <Clock className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-slate-500">最後更新時間 (HKT)</p>
          <p className="truncate font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {formatHkDateTime(stats.lastUpdatedAt)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-sm">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
          <FileText className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">本週新增政府通告</p>
          <p className="text-sm font-semibold text-slate-900 tabular-nums">
            <span className="text-lg font-bold text-slate-950">{stats.weeklyGovCount}</span>{" "}
            <span className="text-xs font-normal text-slate-500">份（BD / DEVB）</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-sm">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          <Newspaper className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">今日工程新聞</p>
          <p className="text-sm font-semibold text-slate-900 tabular-nums">
            <span className="text-lg font-bold text-slate-950">{stats.todayNewsCount}</span>{" "}
            <span className="text-xs font-normal text-slate-500">則精選動態</span>
          </p>
        </div>
      </div>
    </section>
  );
}

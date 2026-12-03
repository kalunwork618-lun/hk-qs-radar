import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarClock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getEffectiveDateStatus } from "@/lib/utils";
import { UpdateRecord } from "@/types/update";

interface UpdateCardProps {
  update: UpdateRecord;
}

function getDepartmentVariant(dept: string, sourceType: UpdateRecord["source_type"]) {
  if (sourceType === "news") return "news" as const;
  if (dept.toUpperCase() === "BD") return "bd" as const;
  if (dept.toUpperCase() === "DEVB") return "devb" as const;
  return "secondary" as const;
}

function getCardAccentClass(update: UpdateRecord): string {
  if (update.needs_manual_review) return "border-l-4 border-l-[#F59E0B]";
  if (update.source_type === "news") return "border-l-4 border-l-[#10B981]";
  if (update.department.toUpperCase() === "DEVB") return "border-l-4 border-l-indigo-600";
  return "border-l-4 border-l-[#0284C7]";
}

export function UpdateCard({ update }: UpdateCardProps) {
  const effectiveStatus = getEffectiveDateStatus(update.effective_date);

  return (
    <Link href={`/updates/${encodeURIComponent(update.id)}`} className="block group">
      <Card
        className={`transition-all duration-150 hover:border-slate-300 hover:bg-[#FCFDFE] hover:shadow-md ${getCardAccentClass(update)}`}
      >
        <CardContent className="p-5">
          {/* Top Metadata Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={getDepartmentVariant(update.department, update.source_type)}>
                {update.department === "BD"
                  ? "BD 屋宇署"
                  : update.department === "DEVB"
                  ? "DEVB 發展局"
                  : update.source_type === "news" && update.doc_type
                  ? `新聞 · ${update.doc_type}`
                  : update.department}
              </Badge>

              <span className="rounded-md border border-slate-200/80 bg-[#F1F5F9] px-2 py-0.5 font-mono text-xs font-bold text-[#0B1120]">
                {update.ref_no}
              </span>

              <Badge variant={update.change_type === "revised" ? "revised" : "newItem"}>
                {update.change_type === "revised" ? "修訂" : "新增"}
              </Badge>

              {update.needs_manual_review && (
                <Badge variant="warning" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  需人工查閱原文
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                發佈：{update.publish_date}
              </span>

              {update.effective_date && (
                <span
                  className={
                    effectiveStatus.isUpcomingSoon
                      ? "inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700"
                      : "inline-flex items-center gap-1 text-slate-600"
                  }
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  {effectiveStatus.label}
                </span>
              )}
            </div>
          </div>

          {/* Title */}
          <h2 className="mt-3 text-base font-bold leading-snug text-[#0B1120] transition-colors group-hover:text-[#0284C7] sm:text-lg">
            {update.title}
          </h2>

          {/* 2-line Plain Summary Preview */}
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
            {update.qs_analysis.plain_summary}
          </p>

          {/* Footer: Trade Pills & Read Analysis CTA */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {update.trades.map((trade) => (
                <span
                  key={trade}
                  className="rounded-full border border-sky-200/70 bg-sky-50/50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {trade}
                </span>
              ))}
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0284C7] transition-colors group-hover:text-[#D97706]">
              查看 QS 實戰分析
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

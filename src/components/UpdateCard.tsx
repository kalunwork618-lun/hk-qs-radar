"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Eye,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getEffectiveDateStatus } from "@/lib/utils";
import { UpdateRecord } from "@/types/update";

interface UpdateCardProps {
  update: UpdateRecord;
  isRead?: boolean;
  isSaved?: boolean;
  onQuickPeek?: (update: UpdateRecord) => void;
  onToggleSaved?: (id: string) => void;
  onOpenDetail?: (id: string) => void;
}

export function isContractAwardUpdate(update: UpdateRecord): boolean {
  return (
    update.source_type === "news" &&
    (update.trades.includes("工程中標") ||
      update.ref_no.startsWith("AWARD-") ||
      update.doc_type.includes("批出合約"))
  );
}

function getDepartmentVariant(
  dept: string,
  sourceType: UpdateRecord["source_type"]
) {
  if (sourceType === "news") return "news" as const;
  if (dept.toUpperCase() === "BD") return "bd" as const;
  if (dept.toUpperCase() === "DEVB") return "devb" as const;
  return "secondary" as const;
}

function getCardAccentClass(update: UpdateRecord): string {
  if (update.needs_manual_review) return "border-l-4 border-l-[#F59E0B]";
  if (isContractAwardUpdate(update)) return "border-l-4 border-l-[#D97706]";
  if (update.source_type === "news") return "border-l-4 border-l-[#10B981]";
  if (update.department.toUpperCase() === "DEVB")
    return "border-l-4 border-l-indigo-600";
  return "border-l-4 border-l-[#0284C7]";
}

export function UpdateCard({
  update,
  isRead = false,
  isSaved = false,
  onQuickPeek,
  onToggleSaved,
  onOpenDetail,
}: UpdateCardProps) {
  const effectiveStatus = getEffectiveDateStatus(update.effective_date);
  const isAward = isContractAwardUpdate(update);

  return (
    <Card
      className={`lg-card-interactive group relative ${getCardAccentClass(
        update
      )} ${isRead ? "opacity-85" : ""}`}
    >
      <CardContent className="p-5">
        {/* Top Metadata Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={getDepartmentVariant(
                update.department,
                update.source_type
              )}
            >
              {update.department === "BD"
                ? "BD 屋宇署"
                : update.department === "DEVB"
                ? "DEVB 發展局"
                : update.source_type === "news" && update.doc_type
                ? `新聞 · ${update.doc_type}`
                : update.department}
            </Badge>

            {isAward && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/90 bg-amber-100/80 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 shadow-sm">
                <Trophy className="h-3 w-3 text-[#D97706]" />
                工程中標
              </span>
            )}

            <span className="rounded-md border border-slate-200/80 bg-[#F1F5F9] px-2 py-0.5 font-mono text-xs font-bold text-[#0B1120]">
              {update.ref_no}
            </span>

            <Badge
              variant={
                update.change_type === "revised" ? "revised" : "newItem"
              }
            >
              {update.change_type === "revised" ? "修訂" : "新增"}
            </Badge>

            {update.needs_manual_review && (
              <Badge variant="warning" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                需人工查閱原文
              </Badge>
            )}

            {isRead && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                <CheckCircle2 className="h-3 w-3 text-slate-400" />
                已讀
              </span>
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

            {onToggleSaved && (
              <button
                type="button"
                aria-label={isSaved ? "取消收藏" : "加入收藏"}
                title={isSaved ? "取消收藏" : "收藏此條文"}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleSaved(update.id);
                }}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-all active:scale-95 ${
                  isSaved
                    ? "border-amber-300 bg-amber-50 text-[#D97706]"
                    : "border-transparent text-slate-400 hover:border-slate-200 hover:bg-slate-100 hover:text-[#0B1120]"
                }`}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${
                    isSaved ? "fill-[#F59E0B] text-[#F59E0B]" : ""
                  }`}
                />
              </button>
            )}
          </div>
        </div>

        {/* Clickable Title & Summary Link */}
        <Link
          href={`/updates/${encodeURIComponent(update.id)}`}
          onClick={() => onOpenDetail?.(update.id)}
          className="mt-3 block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:ring-offset-2"
        >
          <h2
            className={`text-base font-bold leading-snug transition-colors group-hover:text-[#0284C7] sm:text-lg ${
              isRead ? "text-slate-600" : "text-[#0B1120]"
            }`}
          >
            {update.title}
          </h2>

          <p
            className={`mt-2 line-clamp-2 text-sm leading-relaxed ${
              isRead ? "text-slate-500" : "text-slate-600"
            }`}
          >
            {update.qs_analysis.plain_summary}
          </p>
        </Link>

        {/* Footer: Trade Pills & Quick Actions */}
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

          <div className="flex items-center gap-2">
            {onQuickPeek && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onQuickPeek(update);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-all hover:border-[#0B1120] hover:bg-[#0B1120] hover:text-[#FBBF24] active:scale-[0.98]"
              >
                <Eye className="h-3.5 w-3.5" />
                快速預覽
              </button>
            )}

            <Link
              href={`/updates/${encodeURIComponent(update.id)}`}
              onClick={() => onOpenDetail?.(update.id)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0284C7] transition-colors hover:text-[#D97706]"
            >
              查看 QS 實戰分析
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

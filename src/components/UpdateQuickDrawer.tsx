"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  BookOpenCheck,
  Calculator,
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  HardHat,
  Maximize2,
  Newspaper,
  Scale,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatQsBriefText } from "@/lib/briefFormat";
import { getEffectiveDateStatus } from "@/lib/utils";
import { UpdateRecord } from "@/types/update";

interface UpdateQuickDrawerProps {
  update: UpdateRecord | null;
  currentIndex: number;
  totalCount: number;
  isSaved: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleSaved: (id: string) => void;
}

export function UpdateQuickDrawer({
  update,
  currentIndex,
  totalCount,
  isSaved,
  onClose,
  onPrev,
  onNext,
  onToggleSaved,
}: UpdateQuickDrawerProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [update?.id]);

  // Keyboard shortcuts: Esc to close, Left/Right arrows to flip updates
  useEffect(() => {
    if (!update) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft" && currentIndex > 0) {
        e.preventDefault();
        onPrev();
      } else if (e.key === "ArrowRight" && currentIndex < totalCount - 1) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [update, currentIndex, totalCount, onClose, onPrev, onNext]);

  if (!update) return null;

  const effectiveStatus = getEffectiveDateStatus(update.effective_date);
  const canPrev = currentIndex > 0;
  const canNext = currentIndex < totalCount - 1;

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(formatQsBriefText(update));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback copy via temporary textarea
      const ta = document.createElement("textarea");
      ta.value = formatQsBriefText(update);
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-drawer-title"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in lg-dark-surface flex h-full w-full max-w-2xl flex-col border-l border-white/90 text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Daylight Crystal Glass Header */}
        <div className="lg-specular-edge flex items-center justify-between gap-2 border-b border-white/80 bg-white/75 px-5 py-3.5 text-[#0F172A] backdrop-blur-2xl">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#B45309]">
              {update.ref_no}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              · {currentIndex + 1} / {totalCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrev}
              disabled={!canPrev}
              aria-label="上一則更新"
              title="上一則 (←)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/85 bg-white/75 text-slate-700 shadow-sm transition-colors hover:border-[#0284C7] hover:bg-white hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!canNext}
              aria-label="下一則更新"
              title="下一則 (→)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/85 bg-white/75 text-slate-700 shadow-sm transition-colors hover:border-[#0284C7] hover:bg-white hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <Link
              href={`/updates/${encodeURIComponent(update.id)}`}
              title="以完整頁面開啟"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/85 bg-white/75 px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-[#0284C7] hover:bg-white hover:text-[#0F172A]"
            >
              <Maximize2 className="h-3.5 w-3.5 text-[#0284C7]" />
              <span className="hidden sm:inline">完整頁面</span>
            </Link>

            <button
              type="button"
              onClick={onClose}
              aria-label="關閉快速預覽"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white/80 hover:text-[#0F172A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {update.needs_manual_review && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs text-amber-950"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
              <div>
                <p className="font-semibold">
                  此文件需人工查閱官方原文（掃描版 PDF 或文字不足）
                </p>
                <p className="mt-0.5 leading-relaxed text-amber-900/90">
                  為防止 AI 誤讀技術數值，請直接點擊下方「查看官方原文」核對。
                </p>
              </div>
            </div>
          )}

          {/* Header Summary */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={
                  update.source_type === "news"
                    ? "news"
                    : update.department === "BD"
                    ? "bd"
                    : update.department === "DEVB"
                    ? "devb"
                    : "secondary"
                }
              >
                {update.department === "BD"
                  ? "BD 屋宇署"
                  : update.department === "DEVB"
                  ? "DEVB 發展局"
                  : update.department}
              </Badge>
              <Badge variant="secondary">
                {update.source_type === "news"
                  ? update.trades.includes("工程中標") || update.ref_no.startsWith("AWARD-")
                    ? "工程中標"
                    : "重點工程"
                  : update.doc_type}
              </Badge>
              <Badge
                variant={
                  update.change_type === "revised" ? "revised" : "newItem"
                }
              >
                {update.change_type === "revised" ? "修訂" : "新增"}
              </Badge>
            </div>

            <h2
              id="quick-drawer-title"
              className="mt-2.5 text-lg font-bold leading-snug text-[#0B1120]"
            >
              {update.title}
            </h2>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                發佈：{update.publish_date}
              </span>
              {update.effective_date && (
                <span
                  className={
                    effectiveStatus.isUpcomingSoon
                      ? "inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-700"
                      : "inline-flex items-center gap-1"
                  }
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  {effectiveStatus.label}
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {update.trades.map((trade) => (
                <span
                  key={trade}
                  className="rounded-full border border-sky-200/70 bg-sky-50/60 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  # {trade}
                </span>
              ))}
            </div>
          </div>

          {/* News Article Content (for news items with body) */}
          {update.source_type === "news" && update.news_body && (
            <div className="overflow-hidden rounded-xl border border-emerald-200/80 bg-white/85 shadow-sm backdrop-blur-md">
              <div className="flex items-center gap-2 border-b border-emerald-100/90 bg-gradient-to-r from-emerald-50/90 via-white/85 to-sky-50/70 px-4 py-2.5 text-sm font-bold text-[#0F172A]">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-600 text-white">
                  <Newspaper className="h-3.5 w-3.5" />
                </span>
                新聞報道內容
              </div>
              <div className="space-y-3 p-4 text-sm leading-relaxed text-slate-700">
                {update.news_body.split(/\n{2,}/).map((para, idx) => (
                  <p key={idx}>{para.trim()}</p>
                ))}
              </div>
            </div>
          )}

          {/* Card 1: Plain Summary */}
          <div className="overflow-hidden rounded-xl border border-white/85 bg-white/75 shadow-sm backdrop-blur-md">
            <div className="flex items-center gap-2 border-b border-white/80 bg-gradient-to-r from-sky-100/80 via-white/80 to-amber-100/70 px-4 py-2.5 text-sm font-bold text-[#0F172A]">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F59E0B] text-[#0B1120]">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              白話重點懶人包
            </div>
            <p className="p-4 text-sm leading-relaxed text-slate-700">
              {update.qs_analysis.plain_summary}
            </p>
          </div>

          {/* Cards 2-4: Practical QS Impact Cards */}
          <div className="space-y-3">
            <div className="rounded-xl border border-white/85 border-t-4 border-t-[#0284C7] bg-white/75 p-4 shadow-sm backdrop-blur-md">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1120]">
                <Calculator className="h-4 w-4 text-[#0284C7]" />
                標書報價影響
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {update.qs_analysis.tender_impact}
              </p>
            </div>

            <div className="rounded-xl border border-white/85 border-t-4 border-t-indigo-600 bg-white/75 p-4 shadow-sm backdrop-blur-md">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1120]">
                <Scale className="h-4 w-4 text-indigo-600" />
                現有合約與 VO 影響
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {update.qs_analysis.contract_vo_impact}
              </p>
            </div>

            <div className="rounded-xl border border-white/85 border-t-4 border-t-[#F59E0B] bg-white/75 p-4 shadow-sm backdrop-blur-md">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1120]">
                <HardHat className="h-4 w-4 text-[#D97706]" />
                地盤 Preliminaries 與分判風險
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {update.qs_analysis.preliminaries_risk}
              </p>
            </div>
          </div>

          {/* Citations */}
          <div className="rounded-xl border border-white/85 bg-white/60 p-4 backdrop-blur-md">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <BookOpenCheck className="h-3.5 w-3.5 text-[#0284C7]" />
              原文引用與條文依據 (Citations)
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
              {update.qs_analysis.citations.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/80 bg-white/75 px-5 py-3.5 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleSaved(update.id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all active:scale-[0.98] ${
                isSaved
                  ? "border-[#F59E0B] bg-amber-50 text-[#B45309]"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${
                  isSaved ? "fill-[#F59E0B] text-[#F59E0B]" : ""
                }`}
              />
              {isSaved ? "已收藏" : "收藏"}
            </button>

            <button
              type="button"
              onClick={handleCopyBrief}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all active:scale-[0.98] ${
                copied
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-700 hover:border-[#0284C7] hover:text-[#0B1120]"
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  已複製 QS 簡報
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#0284C7]" />
                  複製 QS 簡報
                </>
              )}
            </button>
          </div>

          <a
            href={update.original_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F59E0B] px-4 text-xs font-bold text-[#0B1120] shadow-sm transition-all hover:bg-[#FBBF24] active:scale-[0.98]"
          >
            查看官方原文
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

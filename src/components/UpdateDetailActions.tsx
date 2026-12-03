"use client";

import { useEffect, useState } from "react";
import { Bookmark, Check, Copy } from "lucide-react";
import { formatQsBriefText } from "@/lib/briefFormat";
import { useReadingState } from "@/lib/useReadingState";
import { UpdateRecord } from "@/types/update";

interface UpdateDetailActionsProps {
  update: UpdateRecord;
}

export function UpdateDetailActions({ update }: UpdateDetailActionsProps) {
  const { savedIds, hydrated, markAsRead, toggleSaved } = useReadingState();
  const [copied, setCopied] = useState(false);

  // Automatically record this update as read when visiting the detail page
  useEffect(() => {
    markAsRead(update.id);
  }, [update.id, markAsRead]);

  const isSaved = hydrated && savedIds.has(update.id);

  const handleCopyBrief = async () => {
    const text = formatQsBriefText(update);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        id="detail-bookmark-btn"
        type="button"
        onClick={() => toggleSaved(update.id)}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-sm transition-all active:scale-[0.98] ${
          isSaved
            ? "border-amber-300 bg-amber-50 text-[#B45309]"
            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900"
        }`}
      >
        <Bookmark
          className={`h-3.5 w-3.5 ${
            isSaved ? "fill-[#F59E0B] text-[#F59E0B]" : ""
          }`}
        />
        {isSaved ? "已收藏條文" : "收藏條文"}
      </button>

      <button
        id="copy-qs-brief-btn"
        type="button"
        onClick={handleCopyBrief}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold shadow-sm transition-all active:scale-[0.98] ${
          copied
            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
            : "border-slate-200 bg-white text-slate-700 hover:border-[#0284C7] hover:bg-sky-50/40 hover:text-[#0B1120]"
        }`}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            已複製 QS 簡報 ✓
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-[#0284C7]" />
            一鍵複製 QS 簡報
          </>
        )}
      </button>
    </div>
  );
}

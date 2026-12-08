"use client";

import { useEffect, useState } from "react";
import {
  Bookmark,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  MapPin,
  UserCheck,
  X,
} from "lucide-react";
import {
  formatDateShort,
  getClosingCountdown,
  getTenderValueInfo,
} from "@/lib/format";
import { getGeoPrecisionMeta, resolveTenderCoordinates } from "@/lib/hk-geo";
import { CATEGORY_LABELS, STATUS_LABELS, TenderItem } from "@/types/radar";

interface TenderDetailModalProps {
  tender: TenderItem | null;
  onClose: () => void;
  onToggleBookmark: (tenderId: string) => void;
  bookmarkPendingId: string | null;
}

export function TenderDetailModal({
  tender,
  onClose,
  onToggleBookmark,
  bookmarkPendingId,
}: TenderDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [tender?.id]);

  useEffect(() => {
    if (!tender) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tender, onClose]);

  if (!tender) return null;

  const countdown = getClosingCountdown(tender.closingDate);
  const valueInfo = getTenderValueInfo(tender);
  const isPending = bookmarkPendingId === tender.id;
  const isForecast = tender.noticeType === "forecast" || tender.status === "Forecast";

  const handleCopySummary = async () => {
    const text = [
      isForecast
        ? `【HKQS Pulse 公務工程招標預報摘要】`
        : `【HKQS Pulse 公務招標摘要】`,
      `[${tender.department} · ${tender.departmentNameZh}] ${tender.tenderRef}${
        tender.pwpItemNo ? ` (PWP ${tender.pwpItemNo})` : ""
      }`,
      `工程名稱：${tender.title}`,
      `工程規模：${valueInfo.display}（${valueInfo.basisShort}） ｜ 合約：${tender.contractType}`,
      isForecast
        ? `暫定招標季度：${tender.forecastQuarter ?? "未來 4 季"}（尚未刊憲）`
        : `截標時間：${formatDateShort(tender.closingDate)} 12:00 HKT（${countdown.label}）`,
      `地點：${tender.location}`,
      `資格：${tender.contractorGroup}`,
      `官方文件：${tender.sourceUrl}`,
    ].join("\n");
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
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#070D19]/60 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tender-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in lg-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-white/70 bg-white/80 px-6 py-4 backdrop-blur-xl">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wide text-slate-700">
                {tender.tenderRef}
              </span>
              {tender.pwpItemNo && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                  PWP {tender.pwpItemNo}
                </span>
              )}
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {tender.department} · {tender.departmentNameZh}
              </span>
              <span className="rounded-md bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800">
                {tender.contractType}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                  isForecast
                    ? "bg-violet-50 text-violet-700"
                    : countdown.urgency === "critical"
                    ? "bg-rose-50 text-rose-700"
                    : countdown.urgency === "warning"
                    ? "bg-amber-50 text-amber-800"
                    : countdown.urgency === "closed"
                    ? "bg-slate-100 text-slate-600"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {isForecast
                  ? `招標預報 · 暫定 ${tender.forecastQuarter ?? "未來 4 季"}`
                  : `${STATUS_LABELS[tender.status]} · ${
                      tender.status === "Awarded" ? "已批出" : countdown.label
                    }`}
              </span>
            </div>
            <h2
              id="tender-modal-title"
              className="mt-2 text-lg font-semibold leading-snug text-slate-900"
            >
              {tender.title}
            </h2>
            {tender.titleEn && tender.titleEn !== tender.title && (
              <p className="mt-1 text-xs text-slate-500">{tender.titleEn}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉標書詳情"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 px-6 py-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <FileText className="h-3.5 w-3.5" />
                工程規模參考 / 工程類別
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  className={`tabular-nums text-lg font-semibold ${
                    !valueInfo.isDisclosed && !valueInfo.devbGroup && !tender.costRangeCode
                      ? "text-slate-600"
                      : "text-slate-900"
                  }`}
                >
                  {valueInfo.display}
                </span>
                <span className="text-xs text-slate-600">
                  {CATEGORY_LABELS[tender.category]}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {valueInfo.basisLabel}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <CalendarClock className="h-3.5 w-3.5" />
                {isForecast ? "預計招標時間 (DEVB 預報)" : "招標及截標日期 (HKT)"}
              </div>
              {isForecast ? (
                <div className="mt-1.5 space-y-0.5 text-xs text-slate-700 tabular-nums">
                  <div className="font-semibold text-violet-900">
                    暫定招標季度：{tender.forecastQuarter ?? "未來 4 季"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    未刊憲預報，實際招標日及要求以官方公告為準
                  </div>
                </div>
              ) : (
                <div className="mt-1.5 space-y-0.5 text-xs text-slate-700 tabular-nums">
                  <div>發佈日期：{tender.publishDate}</div>
                  <div className="font-semibold text-slate-900">
                    截標時間：{formatDateShort(tender.closingDate)} 12:00 HKT
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Building2 className="h-3.5 w-3.5" />
                承建商資格組別
              </div>
              <div className="mt-1.5 text-xs font-medium text-slate-800">
                {tender.contractorGroup}
              </div>
            </div>

            {(() => {
              const coords = resolveTenderCoordinates(tender);
              const precision = getGeoPrecisionMeta(coords.precision);
              return (
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-rose-600" />
                      工程地點
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200/80">
                        {precision.shortZh}
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={`https://3d.map.gov.hk/?lng=${coords.lng}&lat=${coords.lat}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-sky-700 hover:underline"
                      >
                        3d.map.gov.hk
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-600 hover:underline"
                      >
                        Google
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                  <div className="mt-1.5 text-xs font-medium text-slate-800">
                    {coords.siteNameZh ?? tender.location}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                    {coords.districtZh} · {coords.lat.toFixed(5)}°N,{" "}
                    {coords.lng.toFixed(5)}°E
                    {coords.siteAreaHa
                      ? ` · 工地範圍約 ${coords.siteAreaHa.toFixed(coords.siteAreaHa < 1 ? 2 : 1)} 公頃`
                      : ""}
                  </div>
                </div>
              );
            })()}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              項目摘要 (QS 評估重點)
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {tender.summary}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              主要工程範圍 (Key Scope of Works)
            </h3>
            <ul className="mt-2.5 space-y-2">
              {tender.keyScope.map((scopeItem, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2.5 text-sm text-slate-700"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{scopeItem}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            <UserCheck className="h-4 w-4 shrink-0 text-slate-400" />
            <span>聯絡人員：{tender.contactOfficer}</span>
          </div>
        </div>

        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/95 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => onToggleBookmark(tender.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.98] ${
                tender.bookmarked
                  ? "border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${
                  tender.bookmarked ? "fill-sky-600 text-sky-600" : ""
                }`}
              />
              {tender.bookmarked ? "已追蹤" : "加入追蹤"}
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all active:scale-[0.98] ${
                copied
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-300 bg-white text-slate-700 hover:border-[#0284C7] hover:text-[#0B1120]"
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  已複製摘要 ✓
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#0284C7]" />
                  複製招標摘要
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={tender.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1120] px-4 py-2 text-xs font-bold text-[#FBBF24] transition-all hover:bg-[#1E293B] active:scale-[0.98]"
            >
              {isForecast ? "開啟官方招標預報文件" : "前往官方招標公告"}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Compass,
  CornerDownLeft,
  FileText,
  HardHat,
  Map as MapIcon,
  Newspaper,
  Search,
  X,
} from "lucide-react";
import { getTenderValueInfo } from "@/lib/format";
import {
  DevbCostRangeCode,
  TenderNoticeType,
  TenderStatus,
  TenderValueBasis,
} from "@/types/radar";

interface SearchUpdateItem {
  id: string;
  ref_no: string;
  department: string;
  source_type: "government" | "news";
  title: string;
  publish_date: string;
  trades: string[];
  summary: string;
}

interface SearchTenderItem {
  id: string;
  tenderRef: string;
  department: string;
  departmentNameZh: string;
  title: string;
  location: string;
  contractType: string;
  contractorGroup: string;
  noticeType?: TenderNoticeType;
  status: TenderStatus;
  forecastQuarter?: string;
  costRangeCode?: DevbCostRangeCode;
  estimatedValueHKD: number | null;
  valueBasis: TenderValueBasis;
}

interface PaletteEntry {
  key: string;
  group: "quick" | "update" | "tender";
  title: string;
  subtitle: string;
  badge: string;
  meta?: string;
  href: string;
}

const QUICK_NAV_ITEMS: PaletteEntry[] = [
  {
    key: "nav-radar",
    group: "quick",
    title: "今日情報雷達（全部法規與新聞）",
    subtitle: "篩選 BD / DEVB 通告、工種影響與每日工程動態",
    badge: "導覽",
    href: "/radar",
  },
  {
    key: "nav-gov",
    group: "quick",
    title: "政府部門法規通告（BD / DEVB）",
    subtitle: "只看屋宇署 PNAP / PNRC 及發展局 TC(W)",
    badge: "導覽",
    href: "/radar?source=government",
  },
  {
    key: "nav-news",
    group: "quick",
    title: "香港工程新聞精選",
    subtitle: "RTHK / SCMP / 港媒建造業重點新聞",
    badge: "導覽",
    href: "/radar?source=news",
  },
  {
    key: "nav-tenders",
    group: "quick",
    title: "公務工程招標 3D 地圖與造價指數",
    subtitle: "七大工務部門標書、LandsD 3D 地圖、E052 / BPI / CIC",
    badge: "導覽",
    href: "/tenders",
  },
  {
    key: "nav-forecasts",
    group: "quick",
    title: "發展局工程招標預報（未來 4 季）",
    subtitle: "ArchSD / CEDD / DSD / HyD / WSD / HA 未來 4 季預報及 M1–M5 規模",
    badge: "預報",
    href: "/tenders?tab=forecast",
  },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [updates, setUpdates] = useState<SearchUpdateItem[]>([]);
  const [tenders, setTenders] = useState<SearchTenderItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  // Proactively prefetch unified index once on mount so Cmd+K search is instant (0ms)
  useEffect(() => {
    if (loaded) return;
    let cancelled = false;
    setLoading(true);
    fetch("/api/search")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setUpdates(Array.isArray(data.updates) ? data.updates : []);
        setTenders(Array.isArray(data.tenders) ? data.tenders : []);
        setLoaded(true);
      })
      .catch(() => {
        // Silently degrade to quick nav items if fetch fails
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loaded]);

  // Autofocus input & reset query when opening
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const results = useMemo<PaletteEntry[]>(() => {
    const rawQ = query.trim().toLowerCase();
    const compactQ = rawQ.replace(/[-\s/_]+/g, "");

    if (!rawQ) {
      const recentUpdates: PaletteEntry[] = updates.slice(0, 4).map((u) => ({
        key: `u-${u.id}`,
        group: "update",
        title: u.title,
        subtitle: u.summary,
        badge: `${u.department} · ${u.ref_no}`,
        meta: u.publish_date,
        href: `/updates/${encodeURIComponent(u.id)}`,
      }));
      return [...QUICK_NAV_ITEMS, ...recentUpdates];
    }

    const matchesQuery = (fields: string[]) => {
      const hay = fields.join(" ").toLowerCase();
      if (hay.includes(rawQ)) return true;
      const compactHay = hay.replace(/[-\s/_]+/g, "");
      return compactQ.length > 0 && compactHay.includes(compactQ);
    };

    const matchedUpdates: PaletteEntry[] = updates
      .filter((u) =>
        matchesQuery([
          u.ref_no,
          u.department,
          u.title,
          u.summary,
          u.trades.join(" "),
        ])
      )
      .slice(0, 6)
      .map((u) => ({
        key: `u-${u.id}`,
        group: "update",
        title: u.title,
        subtitle: u.summary,
        badge: `${u.department} · ${u.ref_no}`,
        meta: u.publish_date,
        href: `/updates/${encodeURIComponent(u.id)}`,
      }));

    const matchedTenders: PaletteEntry[] = tenders
      .filter((t) =>
        matchesQuery([
          t.tenderRef,
          t.department,
          t.departmentNameZh,
          t.title,
          t.location,
          t.contractType,
          t.forecastQuarter ?? "",
          t.costRangeCode ?? "",
        ])
      )
      .slice(0, 5)
      .map((t) => ({
        key: `t-${t.id}`,
        group: "tender",
        title: t.title,
        subtitle:
          t.noticeType === "forecast" && t.forecastQuarter
            ? `暫定 ${t.forecastQuarter} · ${t.location} · ${t.contractType}`
            : `${t.location} · ${t.contractType}`,
        badge:
          t.noticeType === "forecast"
            ? `預報 · ${t.department} · ${t.tenderRef}`
            : `${t.department} · ${t.tenderRef}`,
        meta: getTenderValueInfo(t).compactDisplay,
        href: t.noticeType === "forecast" ? `/tenders?tab=forecast` : `/tenders`,
      }));

    const matchedNav = QUICK_NAV_ITEMS.filter((item) =>
      matchesQuery([item.title, item.subtitle])
    );

    return [...matchedUpdates, ...matchedTenders, ...matchedNav];
  }, [query, updates, tenders]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keyboard navigation inside modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0 ? 0 : (prev + 1) % results.length
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0
            ? 0
            : (prev - 1 + results.length) % results.length
        );
        return;
      }
      if (e.key === "Enter" && results[activeIndex]) {
        e.preventDefault();
        const target = results[activeIndex];
        onClose();
        router.push(target.href);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, results, activeIndex, onClose, router]);

  if (!open) return null;

  const navigateTo = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-start justify-center bg-[#0B1120]/70 px-4 pt-[10vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="全站快捷搜尋"
      onClick={onClose}
    >
      <div
        className="animate-modal-in w-full max-w-2xl overflow-hidden rounded-2xl border border-[#1E293B] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-slate-200 bg-[#0B1120] px-4 py-3.5 text-white">
          <Search className="h-4 w-4 shrink-0 text-[#FBBF24]" />
          <input
            ref={inputRef}
            id="global-command-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋法規編號 (如 APP-78、TC(W))、工種、新聞或公務招標..."
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清除搜尋文字"
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-[#1E293B] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hidden rounded border border-[#334155] bg-[#0F172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white sm:inline-block"
          >
            ESC
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[58vh] overflow-y-auto p-2">
          {loading && !loaded ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              正在載入法規與招標索引...
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-semibold text-slate-800">
                找不到與「{query}」相符的項目
              </p>
              <p className="mt-1 text-xs text-slate-500">
                試試搜尋「PNAP」、「消防」、「NEC4」、「啟德」或「ArchSD」
              </p>
              <button
                type="button"
                onClick={() =>
                  navigateTo(`/radar?q=${encodeURIComponent(query.trim())}`)
                }
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B1120] px-3.5 py-2 text-xs font-semibold text-[#FBBF24] transition-colors hover:bg-[#1E293B]"
              >
                前往情報雷達全文搜尋「{query.trim()}」
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <ul className="space-y-1" role="listbox">
              {results.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <li key={item.key} role="option" aria-selected={isActive}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateTo(item.href)}
                      className={`flex w-full items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? "bg-[#0B1120] text-white shadow-sm"
                          : "text-slate-800 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            isActive
                              ? "bg-[#1E293B] text-[#FBBF24]"
                              : item.group === "update"
                              ? "bg-sky-50 text-[#0284C7]"
                              : item.group === "tender"
                              ? "bg-amber-50 text-[#D97706]"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.group === "update" ? (
                            <FileText className="h-3.5 w-3.5" />
                          ) : item.group === "tender" ? (
                            <HardHat className="h-3.5 w-3.5" />
                          ) : item.key === "nav-tenders" ? (
                            <MapIcon className="h-3.5 w-3.5" />
                          ) : item.key === "nav-news" ? (
                            <Newspaper className="h-3.5 w-3.5" />
                          ) : (
                            <Compass className="h-3.5 w-3.5" />
                          )}
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                isActive
                                  ? "bg-[#1E293B] text-[#38BDF8]"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {item.badge}
                            </span>
                            <span className="truncate text-xs font-semibold sm:text-sm">
                              {item.title}
                            </span>
                          </div>
                          <p
                            className={`mt-0.5 line-clamp-1 text-[11px] ${
                              isActive ? "text-slate-300" : "text-slate-500"
                            }`}
                          >
                            {item.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 self-center">
                        {item.meta && (
                          <span
                            className={`hidden font-mono text-[11px] tabular-nums sm:inline ${
                              isActive ? "text-[#FBBF24]" : "text-slate-400"
                            }`}
                          >
                            {item.meta}
                          </span>
                        )}
                        <CornerDownLeft
                          className={`h-3.5 w-3.5 ${
                            isActive ? "text-[#FBBF24]" : "text-transparent"
                          }`}
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Keyboard Hints Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                ↑↓
              </kbd>
              選擇
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                Enter
              </kbd>
              開啟
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                Esc
              </kbd>
              關閉
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            HKQS Pulse 全站索引（法規＋招標）
          </span>
        </div>
      </div>
    </div>
  );
}

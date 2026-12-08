"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SortOption, SourceType, UpdateFilterParams } from "@/types/update";

interface FilterBarProps {
  filters: UpdateFilterParams;
  departments: string[];
  trades: string[];
  filteredCount: number;
  totalCount: number;
}

const SOURCE_OPTIONS: Array<{ value: "all" | SourceType; label: string }> = [
  { value: "all", label: "全部" },
  { value: "government", label: "政府文件" },
  { value: "news", label: "工程新聞" },
];

export function FilterBar({
  filters,
  departments,
  trades,
  filteredCount,
  totalCount,
}: FilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [searchText, setSearchText] = useState(filters.q ?? "");

  // Keep input synced if user navigates via Navbar or back button
  useEffect(() => {
    setSearchText(filters.q ?? "");
  }, [filters.q]);

  const pushFilters = (patch: Partial<UpdateFilterParams>) => {
    const next: UpdateFilterParams = {
      ...filters,
      ...patch,
    };

    const params = new URLSearchParams();
    if (next.q && next.q.trim()) params.set("q", next.q.trim());
    if (next.source && next.source !== "all") params.set("source", next.source);
    if (next.dept && next.dept !== "ALL") params.set("dept", next.dept);
    if (next.trade && next.trade !== "ALL") params.set("trade", next.trade);
    if (next.sort && next.sort !== "publish_desc") params.set("sort", next.sort);

    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  };

  // Debounce keyword search to avoid excessive URL churn while typing
  useEffect(() => {
    const trimmed = searchText.trim();
    const current = (filters.q ?? "").trim();
    if (trimmed === current) return;

    const timer = setTimeout(() => {
      pushFilters({ q: trimmed });
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const hasActiveFilter = Boolean(
    (filters.q && filters.q.trim()) ||
      (filters.source && filters.source !== "all") ||
      (filters.dept && filters.dept !== "ALL") ||
      (filters.trade && filters.trade !== "ALL") ||
      (filters.sort && filters.sort !== "publish_desc")
  );

  const handleReset = () => {
    setSearchText("");
    startTransition(() => {
      router.replace(pathname, { scroll: false });
    });
  };

  return (
    <section
      aria-label="多維篩選欄"
      className="lg-bar rounded-2xl p-3.5 lg:sticky lg:top-[76px] lg:z-30"
    >
      {/* Row 1: Search, Source Toggle, Dept Select, Sort */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
        {/* Keyword Search with instant clear button */}
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="radar-search-input"
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="搜尋標題、編號 (如 PNRC 85) 或摘要..."
            className="rounded-xl border-white/80 bg-white/75 pl-9 pr-8 shadow-inner backdrop-blur-md"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => {
                setSearchText("");
                pushFilters({ q: "" });
              }}
              aria-label="清除關鍵字"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Source Type Toggle — Frosted Segmented Capsule */}
        <div
          role="group"
          aria-label="來源類型切換"
          className="lg-segment-track inline-flex h-9 items-center rounded-full p-0.5 md:col-span-3"
        >
          {SOURCE_OPTIONS.map((opt) => {
            const active = (filters.source ?? "all") === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => pushFilters({ source: opt.value })}
                className={cn(
                  "flex-1 rounded-full px-2 py-1 text-xs font-semibold transition-all active:scale-[0.98]",
                  active
                    ? "bg-gradient-to-b from-[#0F172A] to-[#070D19] text-[#FDE68A] shadow-[0_4px_12px_-3px_rgba(7,13,25,0.45)]"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Department Dropdown */}
        <div className="md:col-span-2">
          <select
            aria-label="部門篩選"
            value={filters.dept ?? "ALL"}
            onChange={(e) => pushFilters({ dept: e.target.value })}
            className="h-9 w-full rounded-xl border border-white/80 bg-white/75 px-3 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-md focus:border-[#0284C7] focus:outline-none focus:ring-1 focus:ring-[#0284C7]"
          >
            <option value="ALL">所有部門</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d === "BD"
                  ? "BD 屋宇署"
                  : d === "DEVB"
                  ? "DEVB 發展局"
                  : d}
              </option>
            ))}
          </select>
        </div>

        {/* Sort Select */}
        <div className="relative md:col-span-3">
          <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <select
            aria-label="排序方式"
            value={filters.sort ?? "publish_desc"}
            onChange={(e) =>
              pushFilters({ sort: e.target.value as SortOption })
            }
            className="h-9 w-full rounded-xl border border-white/80 bg-white/75 pl-8 pr-3 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-md focus:border-[#0284C7] focus:outline-none focus:ring-1 focus:ring-[#0284C7]"
          >
            <option value="publish_desc">排序：最新發佈日期</option>
            <option value="effective_asc">排序：最近生效日期</option>
          </select>
        </div>
      </div>

      {/* Row 2: Mobile horizontal-scroll / Desktop wrapped Trade Pills + Result Summary */}
      <div className="mt-2.5 flex flex-col gap-2 border-t border-slate-100 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <span className="mr-0.5 inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-slate-500">
            <SlidersHorizontal className="h-3 w-3 text-[#D97706]" />
            工種：
          </span>
          <button
            type="button"
            onClick={() => pushFilters({ trade: "ALL" })}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold transition-all active:scale-[0.98]",
              !filters.trade || filters.trade === "ALL"
                ? "border-[#0B1120] bg-[#0B1120] text-[#FBBF24]"
                : "border-slate-200 bg-white text-slate-600 hover:border-[#0284C7]/40 hover:text-slate-900"
            )}
          >
            全部工種
          </button>
          {trades.map((trade) => {
            const active = filters.trade === trade;
            return (
              <button
                key={trade}
                type="button"
                onClick={() =>
                  pushFilters({ trade: active ? "ALL" : trade })
                }
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium transition-all active:scale-[0.98]",
                  active
                    ? "border-[#0B1120] bg-[#0B1120] font-semibold text-[#FBBF24]"
                    : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-[#0284C7]/50 hover:bg-sky-50/50 hover:text-[#0B1120]"
                )}
              >
                {trade}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 text-xs text-slate-500 sm:justify-end">
          <span className="tabular-nums">
            {isPending ? "更新中..." : `顯示 ${filteredCount} / ${totalCount} 則`}
          </span>
          {hasActiveFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-7 px-2 text-xs text-slate-600"
            >
              <RotateCcw className="h-3 w-3" />
              重設
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

"use client";

import {
  Bookmark,
  ChevronRight,
  Download,
  FileJson,
  Filter,
  MapPin,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  formatDateShort,
  getClosingCountdown,
  getTenderValueInfo,
} from "@/lib/format";
import {
  CATEGORY_LABELS,
  ContractType,
  DEPARTMENT_LABELS,
  DepartmentCode,
  STATUS_LABELS,
  TenderCategory,
  TenderFilterParams,
  TenderItem,
  TenderNoticeType,
  TenderStatus,
} from "@/types/radar";

interface TenderRadarTableProps {
  items: TenderItem[];
  totalCount: number;
  activeTab?: TenderNoticeType;
  availableQuarters?: string[];
  filters: TenderFilterParams;
  onChangeFilters: (next: TenderFilterParams) => void;
  onResetFilters: () => void;
  onSelectTender: (tender: TenderItem) => void;
  onLocateOnMap?: (tender: TenderItem) => void;
  focusedTenderId?: string | null;
  onToggleBookmark: (tenderId: string) => void;
  bookmarkPendingId: string | null;
  exportUrlCsv: string;
  exportUrlJson: string;
}

const DEPARTMENTS: DepartmentCode[] = [
  "ArchSD",
  "DevB",
  "HA",
  "DSD",
  "CEDD",
  "HyD",
  "WSD",
];

const CATEGORIES: TenderCategory[] = [
  "Building",
  "Civil",
  "E&M",
  "Maintenance",
  "Term Contract",
  "Slope & Geotech",
  "Waterworks",
];

const STATUSES: TenderStatus[] = ["Open", "Closing Soon", "Closed", "Awarded"];

const CONTRACT_TYPES: ContractType[] = [
  "NEC4 ECC",
  "NEC4 TSC",
  "GCC Lump Sum",
  "GCC Remeasurement",
  "Design & Build",
];

export function TenderRadarTable({
  items,
  totalCount,
  activeTab = "current",
  availableQuarters = [],
  filters,
  onChangeFilters,
  onResetFilters,
  onSelectTender,
  onLocateOnMap,
  focusedTenderId,
  onToggleBookmark,
  bookmarkPendingId,
  exportUrlCsv,
  exportUrlJson,
}: TenderRadarTableProps) {
  const isForecast = activeTab === "forecast";
  const hasActiveFilter = Boolean(
    filters.q ||
      (filters.department && filters.department !== "ALL") ||
      (filters.category && filters.category !== "ALL") ||
      (filters.status && filters.status !== "ALL") ||
      (filters.forecastQuarter && filters.forecastQuarter !== "ALL") ||
      (filters.contractType && filters.contractType !== "ALL") ||
      filters.bookmarked
  );

  return (
    <section
      id="tender-radar"
      aria-label={isForecast ? "公務工程招標預報雷達列表" : "公務工程招標雷達列表"}
      className="rounded-2xl border border-slate-200/90 bg-white shadow-sm"
    >
      <div className="border-b border-slate-200/80 px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isForecast
                ? "公務工程招標預報雷達 (DEVB Tender Forecasts · 未來 4 季)"
                : "公務工程招標雷達 (Public Works Tender Radar)"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              顯示 <span className="tabular-nums font-semibold text-slate-700">{items.length}</span>{" "}
              / {totalCount} {isForecast ? "項預報工程" : "份標書"}，點擊任意項目可檢視完整工程範圍與 QS 評估資訊
            </p>
            {isForecast && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                <span className="rounded bg-violet-50 px-1.5 py-0.5 font-semibold text-violet-800">
                  DEVB 官方估計造價級別
                </span>
                <span>M1 ≤HK$100M</span>
                <span>·</span>
                <span>M2 HK$100M–$200M</span>
                <span>·</span>
                <span>M3 HK$200M–$300M</span>
                <span>·</span>
                <span>M4 HK$300M–$400M</span>
                <span>·</span>
                <span>M5 &gt;HK$400M</span>
                <span className="text-slate-400">（暫定日期僅供參考）</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              id="export-csv-btn"
              href={exportUrlCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              匯出 Excel CSV (UTF-8 BOM)
            </a>
            <a
              id="export-json-btn"
              href={exportUrlJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <FileJson className="h-3.5 w-3.5 text-slate-500" />
              匯出 JSON
            </a>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="tender-search-input"
              type="text"
              value={filters.q ?? ""}
              onChange={(e) =>
                onChangeFilters({ ...filters, q: e.target.value })
              }
              placeholder={
                isForecast
                  ? "搜尋合約編號、PWP、工程名稱、地點或季度..."
                  : "搜尋標書編號、工程名稱、地點或合約..."
              }
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none focus:ring-1 focus:ring-[#0284C7]"
            />
            {filters.q && (
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, q: "" })}
                aria-label="清除標書搜尋關鍵字"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="篩選部門"
            value={filters.department ?? "ALL"}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                department: e.target.value as DepartmentCode | "ALL",
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0284C7] focus:outline-none focus:ring-1 focus:ring-[#0284C7] lg:col-span-2"
          >
            <option value="ALL">所有部門 (7)</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept} · {DEPARTMENT_LABELS[dept].zh}
              </option>
            ))}
          </select>

          <select
            aria-label="篩選工程類別"
            value={filters.category ?? "ALL"}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                category: e.target.value as TenderCategory | "ALL",
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0284C7] focus:outline-none focus:ring-1 focus:ring-[#0284C7] lg:col-span-2"
          >
            <option value="ALL">所有工程類別</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          {isForecast ? (
            <select
              aria-label="篩選暫定招標季度"
              value={filters.forecastQuarter ?? "ALL"}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  forecastQuarter: e.target.value,
                })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0284C7] focus:outline-none focus:ring-1 focus:ring-[#0284C7] lg:col-span-2"
            >
              <option value="ALL">所有預計季度</option>
              {availableQuarters.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          ) : (
            <select
              aria-label="篩選狀態"
              value={filters.status ?? "ALL"}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  status: e.target.value as TenderStatus | "ALL",
                })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0284C7] focus:outline-none focus:ring-1 focus:ring-[#0284C7] lg:col-span-2"
            >
              <option value="ALL">所有狀態</option>
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="篩選合約形式"
            value={filters.contractType ?? "ALL"}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                contractType: e.target.value as ContractType | "ALL",
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0284C7] focus:outline-none focus:ring-1 focus:ring-[#0284C7] lg:col-span-2"
          >
            <option value="ALL">所有合約形式</option>
            {CONTRACT_TYPES.map((ct) => (
              <option key={ct} value={ct}>
                {ct}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="toggle-bookmarked-filter"
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  bookmarked: filters.bookmarked ? undefined : true,
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filters.bookmarked
                  ? "bg-sky-600 text-white shadow-sm"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${filters.bookmarked ? "fill-white" : ""}`}
              />
              僅顯示追蹤清單
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重設篩選
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            <span>排序：</span>
            <select
              aria-label="排序方式"
              value={filters.sort ?? "closingSoon"}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  sort: e.target.value as TenderFilterParams["sort"],
                })
              }
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="closingSoon">
                {isForecast ? "按預計季度優先" : "即將截標優先"}
              </option>
              <option value="valueDesc">工程規模 / 金額（高至低）</option>
              <option value="valueAsc">工程規模 / 金額（低至高）</option>
              <option value="latest">最新發佈日期</option>
            </select>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">
            沒有符合目前篩選條件的招標項目
          </p>
          <p className="mt-1 text-xs text-slate-500">
            請嘗試放寬關鍵字、部門或合約形式篩選條件。
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            顯示所有招標項目
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Ergonomic Card List (< md) — Zero Horizontal Scroll */}
          <div className="divide-y divide-slate-100 md:hidden">
            {items.map((tender) => {
              const countdown = getClosingCountdown(tender.closingDate);
              const valueInfo = getTenderValueInfo(tender);
              const isPending = bookmarkPendingId === tender.id;
              const isFocused = focusedTenderId === tender.id;

              return (
                <div
                  key={`mobile-${tender.id}`}
                  onClick={() => onSelectTender(tender)}
                  className={`cursor-pointer p-4 transition-colors ${
                    isFocused ? "bg-sky-50/70" : "bg-white hover:bg-slate-50/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-[#0B1120]">
                        {tender.tenderRef}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {tender.department}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                          tender.noticeType === "forecast"
                            ? "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200"
                            : countdown.urgency === "critical"
                            ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                            : countdown.urgency === "warning"
                            ? "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200"
                            : countdown.urgency === "closed"
                            ? "bg-slate-100 text-slate-500"
                            : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                        }`}
                      >
                        {tender.noticeType === "forecast"
                          ? tender.forecastQuarter ?? "招標預報"
                          : tender.status === "Awarded"
                          ? "已批出"
                          : countdown.label}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      aria-label={tender.bookmarked ? "取消追蹤" : "加入追蹤"}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleBookmark(tender.id);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-sky-600 disabled:opacity-50"
                    >
                      <Bookmark
                        className={`h-4 w-4 ${
                          tender.bookmarked
                            ? "fill-sky-600 text-sky-600"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  </div>

                  <h3 className="mt-1.5 text-sm font-semibold leading-snug text-[#0B1120]">
                    {tender.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          !valueInfo.isDisclosed &&
                          !valueInfo.devbGroup &&
                          !tender.costRangeCode
                            ? "text-slate-500"
                            : "text-[#0B1120]"
                        }`}
                      >
                        {valueInfo.display}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {valueInfo.basisShort}
                      </span>
                    </div>
                    <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                      {tender.contractType}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {tender.noticeType === "forecast"
                        ? tender.pwpItemNo
                          ? `PWP ${tender.pwpItemNo}`
                          : "暫定未刊憲"
                        : `截標 ${formatDateShort(tender.closingDate)}`}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    {onLocateOnMap ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onLocateOnMap(tender);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 active:scale-[0.98]"
                      >
                        <MapPin className="h-3 w-3 text-rose-600" />
                        {tender.location} · 地圖定位
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {tender.location}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#0284C7]">
                      詳情
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop High-Density Table (md+) */}
          <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="w-12 py-3 pl-5 pr-2 text-center">追蹤</th>
                <th className="py-3 px-3">標書編號 / 部門</th>
                <th className="py-3 px-3">工程名稱與地點</th>
                <th className="py-3 px-3">類別 / 合約</th>
                <th className="py-3 px-3 text-right">工程規模 / 金額</th>
                <th className="py-3 px-3">
                  {isForecast ? "暫定招標季度" : "截標日期 / 倒數"}
                </th>
                <th className="w-10 py-3 pl-2 pr-5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {items.map((tender) => {
                const countdown = getClosingCountdown(tender.closingDate);
                const valueInfo = getTenderValueInfo(tender);
                const isPending = bookmarkPendingId === tender.id;

                const isFocused = focusedTenderId === tender.id;

                return (
                  <tr
                    key={tender.id}
                    onClick={() => onSelectTender(tender)}
                    className={`group cursor-pointer transition-colors ${
                      isFocused ? "bg-sky-50/70 hover:bg-sky-50" : "hover:bg-slate-50/90"
                    }`}
                  >
                    <td
                      className="py-3.5 pl-5 pr-2 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isPending}
                        aria-label={tender.bookmarked ? "取消追蹤" : "加入追蹤"}
                        onClick={() => onToggleBookmark(tender.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-sky-600 disabled:opacity-50"
                      >
                        <Bookmark
                          className={`h-4 w-4 ${
                            tender.bookmarked
                              ? "fill-sky-600 text-sky-600"
                              : "text-slate-300 group-hover:text-slate-400"
                          }`}
                        />
                      </button>
                    </td>

                    <td className="py-3.5 px-3 align-top">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {tender.tenderRef}
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {tender.department} · {tender.departmentNameZh}
                      </div>
                    </td>

                    <td className="max-w-md py-3.5 px-3 align-top">
                      <div className="font-medium leading-snug text-slate-900 group-hover:text-sky-900">
                        {tender.title}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                        {onLocateOnMap ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onLocateOnMap(tender);
                            }}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              isFocused
                                ? "border-sky-300 bg-sky-100 text-sky-900"
                                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
                            }`}
                          >
                            <MapPin className="h-3 w-3 text-rose-600" />
                            {tender.location} · 地圖定位
                          </button>
                        ) : (
                          <span>{tender.location}</span>
                        )}
                        <span className="truncate text-[11px] text-slate-400">
                          {tender.contractorGroup}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 align-top">
                      <div className="text-xs font-medium text-slate-800">
                        {CATEGORY_LABELS[tender.category]}
                      </div>
                      <div className="mt-1 inline-block rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                        {tender.contractType}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-right align-top">
                      <div
                        className={`tabular-nums font-semibold ${
                          !valueInfo.isDisclosed &&
                          !valueInfo.devbGroup &&
                          !tender.costRangeCode
                            ? "text-slate-500"
                            : "text-slate-900"
                        }`}
                      >
                        {valueInfo.display}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {valueInfo.basisShort} ·{" "}
                        {tender.sourceMode === "live" ? "Live 抓取" : "基準資料"}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 align-top">
                      {tender.noticeType === "forecast" ? (
                        <>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-800 ring-1 ring-inset ring-violet-200 tabular-nums">
                              {tender.forecastQuarter ?? "未來 4 季"}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                            {tender.pwpItemNo
                              ? `PWP ${tender.pwpItemNo}`
                              : "暫定日期（未刊憲）"}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="tabular-nums text-xs font-medium text-slate-700">
                            {formatDateShort(tender.closingDate)}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                countdown.urgency === "critical"
                                  ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                                  : countdown.urgency === "warning"
                                  ? "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200"
                                  : countdown.urgency === "closed"
                                  ? "bg-slate-100 text-slate-500"
                                  : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                              }`}
                            >
                              {tender.status === "Awarded"
                                ? "已批出"
                                : countdown.label}
                            </span>
                          </div>
                        </>
                      )}
                    </td>

                    <td className="py-3.5 pl-2 pr-5 text-right align-middle">
                      <ChevronRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-600" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </>
      )}
    </section>
  );
}

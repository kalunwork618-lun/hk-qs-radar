"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, ExternalLink, LineChart } from "lucide-react";
import { CostIndexSeries, IndexSourceGroup } from "@/types/radar";

interface IndexTrendChartProps {
  series: CostIndexSeries[];
  months: string[];
}

type TabKey = "KEY" | IndexSourceGroup;

const TABS: { key: TabKey; label: string }[] = [
  { key: "KEY", label: "綜合重點指標 (基期=100)" },
  { key: "CSD_E052", label: "C&SD 建築材料指數" },
  { key: "ARCHSD_BPI", label: "ArchSD BPI 投標指數" },
  { key: "CSD_LABOUR_INDEX", label: "公營工資成本指數" },
  { key: "CIC_WAGE", label: "工人每日平均薪金" },
];

const KEY_SERIES_IDS = [
  "archsd-bpi",
  "csd-labour-bc",
  "csd-e052-rebar",
  "csd-e052-concrete",
  "cic-wage-barbender",
];

export function IndexTrendChart({ series, months }: IndexTrendChartProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("KEY");
  const [normalized, setNormalized] = useState<boolean>(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());

  const visibleGroupSeries = useMemo(() => {
    if (activeTab === "KEY") {
      return series.filter((s) => KEY_SERIES_IDS.includes(s.id));
    }
    return series.filter((s) => s.sourceGroup === activeTab);
  }, [series, activeTab]);

  const activeSeries = useMemo(
    () => visibleGroupSeries.filter((s) => !hiddenIds.has(s.id)),
    [visibleGroupSeries, hiddenIds]
  );

  // Force normalized mode in "KEY" tab because units differ (Index Points vs HK$/day)
  const useNormalized = activeTab === "KEY" ? true : normalized;

  const toggleSeries = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (visibleGroupSeries.length - next.size > 1) {
        next.add(id);
      }
      return next;
    });
  };

  // Compute chart values & Y bounds
  const chartData = useMemo(() => {
    const plotted = activeSeries.map((s) => {
      const base = s.points[0]?.value || 1;
      const values = s.points.map((p) =>
        useNormalized ? Math.round((p.value / base) * 10000) / 100 : p.value
      );
      return { series: s, values };
    });

    const allVals = plotted.flatMap((p) => p.values);
    const rawMin = allVals.length > 0 ? Math.min(...allVals) : 95;
    const rawMax = allVals.length > 0 ? Math.max(...allVals) : 105;
    const pad = Math.max((rawMax - rawMin) * 0.15, useNormalized ? 1.5 : rawMax * 0.02);

    return {
      plotted,
      minY: rawMin - pad,
      maxY: rawMax + pad,
    };
  }, [activeSeries, useNormalized]);

  const width = 820;
  const height = 270;
  const padLeft = 56;
  const padRight = 22;
  const padTop = 18;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const getX = (idx: number) => {
    if (months.length <= 1) return padLeft;
    return padLeft + (idx / (months.length - 1)) * innerW;
  };

  const getY = (val: number) => {
    const span = chartData.maxY - chartData.minY || 1;
    return padTop + innerH - ((val - chartData.minY) / span) * innerH;
  };

  const yTicks = useMemo(() => {
    const count = 4;
    const ticks: number[] = [];
    const span = chartData.maxY - chartData.minY;
    for (let i = 0; i <= count; i++) {
      ticks.push(chartData.minY + (span * i) / count);
    }
    return ticks;
  }, [chartData.minY, chartData.maxY]);

  const activeHoverIdx = hoverIdx !== null ? hoverIdx : months.length - 1;

  return (
    <section
      id="cost-indices"
      aria-label="12 個月建築物料與造價指數走勢"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <LineChart className="h-4 w-4 text-[#0284C7]" />
              <h2 className="text-base font-semibold text-slate-900">
                12 個月物料價格與造價指數走勢 (Material &amp; Cost Indices)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              整合政府統計處表 615-21002／615-21001／220-20001 及建築署 BWTPI／BSTPI 即時官方數據
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab !== "KEY" && (
              <button
                type="button"
                onClick={() => setNormalized((prev) => !prev)}
                className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-all hover:bg-slate-50 active:scale-[0.98]"
              >
                {useNormalized ? "切換為原始數值" : "切換為基期=100"}
              </button>
            )}
            <Link
              href="/indices"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0B1120] px-3 py-1.5 text-xs font-semibold text-[#FBBF24] shadow-sm transition-all hover:bg-[#1E293B] active:scale-[0.98]"
            >
              開啟詳細版＆工人日薪走勢
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="no-scrollbar overflow-x-auto pb-0.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/90 p-0.5">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setHiddenIds(new Set());
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                  activeTab === tab.key
                    ? "bg-[#0B1120] text-[#FBBF24] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive SVG Chart */}
      <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {visibleGroupSeries.map((s) => {
              const isHidden = hiddenIds.has(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSeries(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-opacity ${
                    isHidden
                      ? "border-slate-200 bg-slate-100 text-slate-400 opacity-60"
                      : "border-slate-200 bg-white text-slate-700 shadow-sm"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.nameZh}
                </button>
              );
            })}
          </div>
          <div className="font-mono text-[11px] text-slate-500">
            檢視月份：<span className="font-semibold text-slate-800">{months[activeHoverIdx] ?? "-"}</span>
            {useNormalized ? "（首月 = 100）" : ""}
          </div>
        </div>

        <div
          className="w-full overflow-x-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          tabIndex={0}
          aria-label="12 個月建築造價與物料指數折線圖，可使用鍵盤左右方向鍵切換檢視月份"
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setHoverIdx((prev) =>
                Math.max(0, (prev ?? months.length - 1) - 1)
              );
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              setHoverIdx((prev) =>
                Math.min(months.length - 1, (prev ?? months.length - 1) + 1)
              );
            }
          }}
        >
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full min-w-[580px] select-none"
            role="img"
            aria-label="12 個月建築造價與物料指數折線圖"
            onMouseLeave={() => setHoverIdx(null)}
          >
            {/* Horizontal grid lines */}
            {yTicks.map((tick, idx) => {
              const y = getY(tick);
              return (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 font-mono text-[10px]"
                  >
                    {useNormalized ? tick.toFixed(1) : Math.round(tick).toLocaleString("en-HK")}
                  </text>
                </g>
              );
            })}

            {/* Base 100 reference line when normalized */}
            {useNormalized && chartData.minY <= 100 && chartData.maxY >= 100 && (
              <line
                x1={padLeft}
                y1={getY(100)}
                x2={width - padRight}
                y2={getY(100)}
                stroke="#94A3B8"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            )}

            {/* Hover vertical crosshair */}
            {months[activeHoverIdx] && (
              <line
                x1={getX(activeHoverIdx)}
                y1={padTop}
                x2={getX(activeHoverIdx)}
                y2={height - padBottom}
                stroke="#CBD5E1"
                strokeWidth={1.5}
              />
            )}

            {/* Series polylines & dots (distinct dash patterns for colorblind accessibility) */}
            {chartData.plotted.map(({ series: s, values }, seriesIdx) => {
              const pathD = values
                .map((v, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
                .join(" ");

              const activeVal = values[activeHoverIdx];
              const dashPattern =
                seriesIdx === 0
                  ? undefined
                  : seriesIdx === 1
                  ? "6 3"
                  : seriesIdx === 2
                  ? "2 3"
                  : "8 3 2 3";

              return (
                <g key={s.id}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2.25}
                    strokeDasharray={dashPattern}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {activeVal !== undefined && (
                    <circle
                      cx={getX(activeHoverIdx)}
                      cy={getY(activeVal)}
                      r={4.5}
                      fill="#FFFFFF"
                      stroke={s.color}
                      strokeWidth={2.5}
                    />
                  )}
                </g>
              );
            })}

            {/* X-axis month labels */}
            {months.map((m, idx) => (
              <text
                key={m}
                x={getX(idx)}
                y={height - 10}
                textAnchor="middle"
                className={`font-mono text-[10px] ${
                  idx === activeHoverIdx ? "fill-slate-900 font-semibold" : "fill-slate-400"
                }`}
              >
                {m.slice(2)}
              </text>
            ))}

            {/* Invisible interactive hover columns */}
            {months.map((m, idx) => {
              const colW = innerW / Math.max(1, months.length - 1);
              return (
                <rect
                  key={`hit-${m}`}
                  x={Math.max(padLeft, getX(idx) - colW / 2)}
                  y={padTop}
                  width={colW}
                  height={innerH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              );
            })}
          </svg>
        </div>

        {/* Live hover readout bar */}
        <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-slate-200/70 pt-2.5 text-xs">
          {chartData.plotted.map(({ series: s, values }) => {
            const rawVal = s.points[activeHoverIdx]?.value;
            const normVal = values[activeHoverIdx];
            return (
              <div key={`readout-${s.id}`} className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span className="text-slate-600">{s.nameZh}:</span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {rawVal?.toLocaleString("en-HK")} {s.unit}
                </span>
                {useNormalized && normVal !== undefined && (
                  <span className="tabular-nums text-[11px] text-slate-500">
                    ({normVal.toFixed(1)})
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Index Metric Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleGroupSeries.map((s) => {
          const yoyUp = s.yoyChangePct >= 0;
          const momUp = s.momChangePct >= 0;
          return (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200/80 bg-white p-3.5 transition-colors hover:border-slate-300"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.nameZh}
                  </span>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {s.sourceLabel} · {s.baseInfo}
                  </div>
                </div>
                <a
                  href={s.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`查看 ${s.nameZh} 官方來源`}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="mt-3 flex items-baseline justify-between">
                <div>
                  <span className="tabular-nums text-lg font-semibold text-slate-900">
                    {s.latestValue.toLocaleString("en-HK")}
                  </span>
                  <span className="ml-1 text-xs text-slate-500">{s.unit}</span>
                </div>

                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span className={momUp ? "text-rose-600" : "text-emerald-600"}>
                    MoM {momUp ? "+" : ""}
                    {s.momChangePct}%
                  </span>
                  <span
                    className={`inline-flex items-center rounded px-1.5 py-0.5 font-medium ${
                      yoyUp ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {yoyUp ? (
                      <ArrowUpRight className="h-3 w-3" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3" />
                    )}
                    {Math.abs(s.yoyChangePct)}% YoY
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

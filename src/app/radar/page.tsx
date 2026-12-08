import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Map as MapIcon } from "lucide-react";
import { FilterBar } from "@/components/FilterBar";
import { HarmonicWaveBackdrop } from "@/components/HarmonicWaveBackdrop";
import { Navbar } from "@/components/Navbar";
import { RadarFeedClient } from "@/components/RadarFeedClient";
import { StatsBar } from "@/components/StatsBar";
import {
  filterAndSortUpdates,
  getAllUpdates,
  getAvailableDepartments,
  getAvailableTrades,
  getRadarStats,
  normalizeSearchParams,
} from "@/lib/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "工程法規與每日新聞情報雷達",
  description:
    "即時篩選香港屋宇署（BD PNAP / PNRC）、發展局（DEVB TC(W)）技術通告及香港多媒體工程新聞，提供 QS 標書單價、VO 與 Preliminaries 實戰分析。",
};

interface RadarPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function RadarPage({ searchParams }: RadarPageProps) {
  const resolvedSearchParams = await searchParams;
  const filters = normalizeSearchParams(resolvedSearchParams);

  const allUpdates = await getAllUpdates();
  const filteredUpdates = filterAndSortUpdates(allUpdates, filters);
  const departments = getAvailableDepartments(allUpdates);
  const trades = getAvailableTrades(allUpdates);
  const stats = await getRadarStats(allUpdates);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar activeSource={filters.source ?? "all"} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 sm:px-6">
        {/* Victoria Harbour Obsidian Liquid Glass Banner */}
        <div className="lg-obsidian-banner lg-specular-edge relative overflow-hidden rounded-3xl px-5 py-6 text-white sm:px-7">
          <HarmonicWaveBackdrop density="banner" className="opacity-55" />
          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="lg-dark-pill inline-flex items-center gap-2 rounded-full px-3 py-0.5 text-[11px] font-semibold tracking-wider text-[#7DD3FC]">
                <span>HKQS PULSE · 每日法規與新聞雷達</span>
              </div>
              <h1 className="mt-2 text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-2xl">
                香港工程法規、技術通告與建造業新聞
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
                自動追蹤屋宇署（BD PNAP / PNRC）、發展局（DEVB TC(W)）及多媒體香港建造業新聞，提煉標書單價、VO 追溯力及 Preliminaries 風險分析。
              </p>
            </div>
            <Link
              href="/tenders"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-5 py-2.5 text-xs font-bold text-[#070D19] shadow-[0_10px_24px_-6px_rgba(245,158,11,0.5)] transition-all hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98]"
            >
              <MapIcon className="h-3.5 w-3.5" />
              前往公務招標 3D 地圖
            </Link>
          </div>
        </div>

        {/* Stats Bar */}
        <StatsBar stats={stats} />

        {/* Sticky Multi-Dimensional Filter Bar */}
        <Suspense
          fallback={
            <div className="lg-bar h-28 rounded-2xl p-4" />
          }
        >
          <FilterBar
            filters={filters}
            departments={departments}
            trades={trades}
            filteredCount={filteredUpdates.length}
            totalCount={allUpdates.length}
          />
        </Suspense>

        {/* Interactive Feed List + Quick Peek Drawer + Saved/Unread Filters */}
        <RadarFeedClient updates={filteredUpdates} />
      </main>

      <footer className="mt-12 border-t border-white/10 bg-[#070D19]/95 text-slate-300 backdrop-blur-xl md:pb-16">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs sm:flex-row sm:px-6">
          <span className="font-medium text-slate-200">
            HKQS <span className="text-[#FBBF24]">Pulse</span>｜港測脈搏 · 監測屋宇署 (BD)、發展局 (DEVB) 及香港工程新聞
          </span>
          <span className="text-slate-400">以上 AI 分析僅供參考，不構成法律或合約意見</span>
        </div>
      </footer>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FileSearch, Map as MapIcon } from "lucide-react";
import { FilterBar } from "@/components/FilterBar";
import { Navbar } from "@/components/Navbar";
import { StatsBar } from "@/components/StatsBar";
import { Button } from "@/components/ui/button";
import { UpdateCard } from "@/components/UpdateCard";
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
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar activeSource={filters.source ?? "all"} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 sm:px-6">
        {/* Victoria Harbour Banner */}
        <div className="rounded-2xl border border-[#1E293B] bg-gradient-to-r from-[#0B1120] via-[#0F172A] to-[#13223D] px-5 py-5 text-white shadow-md sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[#38BDF8]">
                <span>HKQS PULSE · 每日法規與新聞雷達</span>
              </div>
              <h1 className="mt-1 text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-xl">
                香港工程法規、技術通告與建造業新聞
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
                自動追蹤屋宇署（BD PNAP / PNRC）、發展局（DEVB TC(W)）及多媒體香港建造業新聞，提煉標書單價、VO 追溯力及 Preliminaries 風險分析。
              </p>
            </div>
            <Link
              href="/tenders"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0B1120] shadow-sm transition-colors hover:bg-[#FBBF24]"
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
            <div className="h-28 rounded-xl border border-slate-200 bg-white p-4 shadow-sm" />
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

        {/* Feed List */}
        <section aria-label="法例與技術更新清單" className="space-y-3.5">
          {filteredUpdates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                <FileSearch className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                找不到符合條件的更新項目
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                請嘗試更改搜尋關鍵字、放寬部門或工種篩選條件。
              </p>
              <Link href="/radar" className="mt-4 inline-block">
                <Button type="button" variant="default" size="sm">
                  重設所有篩選條件
                </Button>
              </Link>
            </div>
          ) : (
            filteredUpdates.map((update) => (
              <UpdateCard key={update.id} update={update} />
            ))
          )}
        </section>
      </main>

      <footer className="mt-12 border-t border-[#1E293B] bg-[#0F172A] text-slate-300">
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

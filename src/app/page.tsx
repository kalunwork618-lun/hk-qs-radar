import Link from "next/link";
import { Suspense } from "react";
import { FileSearch } from "lucide-react";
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

interface HomePageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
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
        {/* Compact Page Intro */}
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
            香港工程法例與技術更新雷達
          </h1>
          <p className="text-sm text-slate-600">
            自動追蹤屋宇署（BD PNAP / PNRC）、發展局（DEVB TC(W)）及每日建造業新聞，提煉香港工料測量師（QS）實戰標書與合約影響分析。
          </p>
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
              <Link href="/" className="mt-4 inline-block">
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

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>
            HK QS Radar · 監測屋宇署 (BD)、發展局 (DEVB) 及香港工程新聞
          </span>
          <span>以上 AI 分析僅供參考，不構成法律或合約意見</span>
        </div>
      </footer>
    </div>
  );
}

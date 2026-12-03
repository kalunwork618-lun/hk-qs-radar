import { Navbar } from "@/components/Navbar";

export default function TendersLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar activeSource="tenders" />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Header Skeleton */}
        <div className="h-24 animate-pulse rounded-2xl bg-[#0B1120]/90" />

        {/* 5 KPI Cards Skeleton */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>

        {/* Map Container Skeleton */}
        <div className="h-[460px] animate-pulse rounded-2xl border border-slate-200 bg-white" />

        {/* Table Skeleton */}
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </main>
    </div>
  );
}

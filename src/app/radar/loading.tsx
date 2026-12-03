import { Navbar } from "@/components/Navbar";

export default function RadarLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar activeSource="all" />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 sm:px-6">
        {/* Banner Skeleton */}
        <div className="h-28 animate-pulse rounded-2xl bg-[#0F172A]/90" />

        {/* StatsBar Skeleton */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>

        {/* FilterBar Skeleton */}
        <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />

        {/* Cards Skeleton */}
        <div className="space-y-3.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-xl border border-slate-200 border-l-4 border-l-slate-300 bg-white p-5"
            />
          ))}
        </div>
      </main>
    </div>
  );
}

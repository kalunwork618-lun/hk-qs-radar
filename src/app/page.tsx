import { DashboardClient } from "@/components/DashboardClient";
import {
  getIndices,
  getLastSyncAt,
  getSyncLogs,
  getTenders,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const tenders = getTenders();
  const indices = getIndices();
  const syncLogs = getSyncLogs();
  const lastSyncAt = getLastSyncAt();

  const months = indices[0]?.points.map((p) => p.month) ?? [];
  const bpi = indices.find((s) => s.id === "archsd-bpi");
  const rebar = indices.find((s) => s.id === "csd-e052-rebar");
  const barBender = indices.find((s) => s.id === "cic-wage-barbender");

  return (
    <DashboardClient
      initialTenders={tenders}
      initialIndices={indices}
      initialMonths={months}
      initialIndexSummary={{
        archsdBpiLatest: bpi?.latestValue ?? 0,
        archsdBpiYoyPct: bpi?.yoyChangePct ?? 0,
        rebarLatest: rebar?.latestValue ?? 0,
        rebarYoyPct: rebar?.yoyChangePct ?? 0,
        barBenderWageLatest: barBender?.latestValue ?? 0,
        barBenderWageYoyPct: barBender?.yoyChangePct ?? 0,
      }}
      initialSyncLogs={syncLogs}
      initialLastSyncAt={lastSyncAt}
    />
  );
}

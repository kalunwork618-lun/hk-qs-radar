import type { Metadata } from "next";
import { TendersDashboardClient } from "@/components/TendersDashboardClient";
import {
  getIndices,
  getLastSyncAt,
  getSyncLogs,
  getTenders,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "公務招標與造價指數雷達",
  description:
    "追蹤香港七大工務部門（ArchSD、DevB、HA、DSD、CEDD、HyD、WSD）最新招標公告、截標倒數、追蹤清單、CSV 匯出及 12 個月建築物料與造價指數走勢。",
};

export default function TendersPage() {
  const tenders = getTenders();
  const indices = getIndices();
  const syncLogs = getSyncLogs();
  const lastSyncAt = getLastSyncAt();

  const months = indices[0]?.points.map((p) => p.month) ?? [];
  const bpi = indices.find((s) => s.id === "archsd-bpi");
  const rebar = indices.find((s) => s.id === "csd-e052-rebar");
  const barBender = indices.find((s) => s.id === "cic-wage-barbender");

  return (
    <TendersDashboardClient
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

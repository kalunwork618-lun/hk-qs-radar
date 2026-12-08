import type { Metadata } from "next";
import { TendersDashboardClient } from "@/components/TendersDashboardClient";
import { getLastSyncAt, getSyncLogs, getTenders } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "公務工程招標與 3D 地圖雷達",
  description:
    "追蹤香港七大工務部門（ArchSD、DevB、HA、DSD、CEDD、HyD、WSD）現正招標公告、未來 4 季招標預報、精準工地範圍 3D 地圖定位、截標倒數及 CSV 匯出。",
};

export default function TendersPage() {
  const tenders = getTenders();
  const syncLogs = getSyncLogs();
  const lastSyncAt = getLastSyncAt();

  return (
    <TendersDashboardClient
      initialTenders={tenders}
      initialSyncLogs={syncLogs}
      initialLastSyncAt={lastSyncAt}
    />
  );
}

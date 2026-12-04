import type { Metadata } from "next";
import { IndicesDashboardClient } from "@/components/IndicesDashboardClient";
import { getIndices, getLastSyncAt, getSyncLogs } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "12 個月物料價格、造價指數與工人每日薪金走勢（詳細版）",
  description:
    "整合建築署 BWTPI / BSTPI 投標價格指數、政府統計處表 615-21002 建築材料成本指數、表 615-21001 公營工程工資指數及表 220-20001 每月建築工人平均每日工資走勢。",
};

export default function IndicesPage() {
  const indices = getIndices();
  const syncLogs = getSyncLogs();
  const lastSyncAt = getLastSyncAt();

  return (
    <IndicesDashboardClient
      initialIndices={indices}
      initialSyncLogs={syncLogs}
      initialLastSyncAt={lastSyncAt}
    />
  );
}

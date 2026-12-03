import { NextResponse } from "next/server";
import {
  getIndices,
  getLastSyncAt,
  getSyncLogs,
  getTenders,
  getUptimeSeconds,
} from "@/lib/store";
import { HealthApiResponse } from "@/types/radar";

export const dynamic = "force-dynamic";

export async function GET() {
  const tenders = getTenders();
  const indices = getIndices();
  const logs = getSyncLogs();

  const payload: HealthApiResponse = {
    status: "ok",
    service: "hk-qs-radar",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
    uptimeSeconds: getUptimeSeconds(),
    region: process.env.VERCEL_REGION ?? "local",
    counts: {
      tenders: tenders.length,
      bookmarkedTenders: tenders.filter((t) => t.bookmarked).length,
      indexSeries: indices.length,
      syncRuns: logs.length,
    },
    lastSyncAt: getLastSyncAt(),
    lastSyncStatus: logs[0]?.status ?? "none",
  };

  return NextResponse.json(payload, { status: 200 });
}

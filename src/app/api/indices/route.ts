import { NextRequest, NextResponse } from "next/server";
import { getIndices, getLastSyncAt } from "@/lib/store";
import { IndicesApiResponse, IndexSourceGroup } from "@/types/radar";

export const dynamic = "force-dynamic";

const VALID_GROUPS: IndexSourceGroup[] = [
  "CSD_E052",
  "ARCHSD_BPI",
  "CSD_LABOUR_INDEX",
  "CIC_WAGE",
];

export async function GET(request: NextRequest) {
  const sourceParam = request.nextUrl.searchParams.get("source")?.toUpperCase();
  const allSeries = getIndices();

  const filteredSeries =
    sourceParam && VALID_GROUPS.includes(sourceParam as IndexSourceGroup)
      ? allSeries.filter((s) => s.sourceGroup === sourceParam)
      : allSeries;

  const months = allSeries[0]?.points.map((p) => p.month) ?? [];
  const bpi = allSeries.find((s) => s.id === "archsd-bpi");
  const rebar = allSeries.find((s) => s.id === "csd-e052-rebar");
  const barBender = allSeries.find((s) => s.id === "cic-wage-barbender");

  const payload: IndicesApiResponse = {
    series: filteredSeries,
    months,
    lastSyncAt: getLastSyncAt(),
    summary: {
      archsdBpiLatest: bpi?.latestValue ?? 0,
      archsdBpiYoyPct: bpi?.yoyChangePct ?? 0,
      rebarLatest: rebar?.latestValue ?? 0,
      rebarYoyPct: rebar?.yoyChangePct ?? 0,
      barBenderWageLatest: barBender?.latestValue ?? 0,
      barBenderWageYoyPct: barBender?.yoyChangePct ?? 0,
    },
  };

  return NextResponse.json(payload, { status: 200 });
}

import { NextRequest, NextResponse } from "next/server";
import {
  computeTenderSummary,
  extractTenderFacets,
  filterAndSortTenders,
  parseTenderFilterSearchParams,
} from "@/lib/filters";
import { getLastSyncAt, getTenders } from "@/lib/store";
import { TendersApiResponse } from "@/types/radar";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const allTenders = getTenders();
  const filters = parseTenderFilterSearchParams(request.nextUrl.searchParams);
  const filtered = filterAndSortTenders(allTenders, filters);

  const payload: TendersApiResponse = {
    items: filtered,
    total: filtered.length,
    summary: computeTenderSummary(allTenders),
    facets: extractTenderFacets(allTenders),
    lastSyncAt: getLastSyncAt(),
  };

  return NextResponse.json(payload, { status: 200 });
}

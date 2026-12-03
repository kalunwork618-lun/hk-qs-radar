import { NextRequest, NextResponse } from "next/server";
import {
  filterAndSortTenders,
  parseTenderFilterSearchParams,
} from "@/lib/filters";
import { serializeTendersToUtf8BomCsv } from "@/lib/format";
import { getLastSyncAt, getTenders } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const format = (searchParams.get("format") ?? "csv").toLowerCase();
  const filters = parseTenderFilterSearchParams(searchParams);
  const items = filterAndSortTenders(getTenders(), filters);
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === "json") {
    const body = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        lastSyncAt: getLastSyncAt(),
        total: items.length,
        items,
      },
      null,
      2
    );

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="hk-qs-radar-tenders-${dateStamp}.json"`,
      },
    });
  }

  const csvWithBom = serializeTendersToUtf8BomCsv(items);
  return new NextResponse(csvWithBom, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hk-qs-radar-tenders-${dateStamp}.csv"`,
    },
  });
}

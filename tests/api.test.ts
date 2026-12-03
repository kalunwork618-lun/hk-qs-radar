import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getIndices } from "@/app/api/indices/route";
import { GET as getSync, POST as postSync } from "@/app/api/sync/route";
import { POST as postBookmark } from "@/app/api/tenders/[id]/bookmark/route";
import { GET as getExport } from "@/app/api/tenders/export/route";
import { GET as getTenders } from "@/app/api/tenders/route";
import { resetStoreForTests } from "@/lib/store";

describe("Part A REST API route handlers", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("GET /api/health returns ok status and entity counts", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("hk-qs-radar");
    expect(body.counts.tenders).toBeGreaterThan(0);
    expect(body.counts.indexSeries).toBe(9);
  });

  it("GET /api/tenders supports department & keyword query filters", async () => {
    const req = new NextRequest("http://localhost:3000/api/tenders?department=CEDD&q=古洞北");
    const res = await getTenders(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(1);
    expect(body.items[0].tenderRef).toBe("NE/2026/03");
    expect(body.summary.totalTenders).toBeGreaterThan(1);
  });

  it("POST /api/tenders/[id]/bookmark toggles and returns 404 for unknown ID", async () => {
    const toggleReq = new NextRequest(
      "http://localhost:3000/api/tenders/ha-2026-0142/bookmark",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmarked: true }),
      }
    );

    const res = await postBookmark(toggleReq, {
      params: Promise.resolve({ id: "ha-2026-0142" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.tender.bookmarked).toBe(true);

    const missingRes = await postBookmark(toggleReq, {
      params: Promise.resolve({ id: "non-existent-id" }),
    });
    expect(missingRes.status).toBe(404);
  });

  it("GET /api/tenders/export returns UTF-8 BOM CSV and JSON formats", async () => {
    const csvReq = new NextRequest(
      "http://localhost:3000/api/tenders/export?format=csv&department=ArchSD"
    );
    const csvRes = await getExport(csvReq);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvText = await csvRes.text();
    expect(csvText.startsWith("\uFEFF")).toBe(true);
    expect(csvText).toContain("SS N504");

    const jsonReq = new NextRequest(
      "http://localhost:3000/api/tenders/export?format=json&department=WSD"
    );
    const jsonRes = await getExport(jsonReq);
    expect(jsonRes.status).toBe(200);
    const jsonBody = await jsonRes.json();
    expect(jsonBody.total).toBeGreaterThan(0);
    expect(jsonBody.items.every((i: { department: string }) => i.department === "WSD")).toBe(
      true
    );
  });

  it("GET /api/indices filters by source group and includes summary", async () => {
    const req = new NextRequest("http://localhost:3000/api/indices?source=CSD_E052");
    const res = await getIndices(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.series.length).toBe(4);
    expect(body.months.length).toBe(12);
    expect(body.summary.archsdBpiLatest).toBeGreaterThan(0);
  });

  it("POST /api/sync runs fallback sync, logs execution, and preserves bookmarks", async () => {
    // Bookmark a tender first
    await postBookmark(
      new NextRequest("http://localhost:3000/api/tenders/hyd-2026-11/bookmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmarked: true }),
      }),
      { params: Promise.resolve({ id: "hyd-2026-11" }) }
    );

    const syncReq = new NextRequest("http://localhost:3000/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "fallback", targets: ["tenders", "indices"] }),
    });
    const syncRes = await postSync(syncReq);
    expect(syncRes.status).toBe(200);
    const syncBody = await syncRes.json();
    expect(syncBody.latestRun.tendersSynced).toBeGreaterThan(0);
    expect(syncBody.latestRun.indicesSynced).toBe(9);
    expect(syncBody.logs.length).toBeGreaterThanOrEqual(2);

    // Verify GET /api/sync returns logs
    const logsRes = await getSync(new NextRequest("http://localhost:3000/api/sync"));
    expect(logsRes.status).toBe(200);

    // Verify bookmark persisted across sync
    const tendersRes = await getTenders(
      new NextRequest("http://localhost:3000/api/tenders?bookmarked=true")
    );
    const tendersBody = await tendersRes.json();
    expect(
      tendersBody.items.some((t: { id: string }) => t.id === "hyd-2026-11")
    ).toBe(true);
  });
});

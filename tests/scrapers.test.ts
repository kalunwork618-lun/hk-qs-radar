import { describe, expect, it } from "vitest";
import { INDEX_SOURCE_ADAPTERS } from "@/lib/scrapers/index-adapters";
import { runPartASync } from "@/lib/scrapers/sync-engine";
import { TENDER_SOURCE_ADAPTERS } from "@/lib/scrapers/tender-adapters";
import { FetchLike } from "@/lib/scrapers/types";

describe("Part A scraper adapters & sync engine", () => {
  it("registers all 7 HK department tender adapters and 3 cost index adapters", () => {
    expect(TENDER_SOURCE_ADAPTERS.map((a) => a.department)).toEqual([
      "ArchSD",
      "DevB",
      "HA",
      "DSD",
      "CEDD",
      "HyD",
      "WSD",
    ]);
    expect(INDEX_SOURCE_ADAPTERS.map((a) => a.sourceGroup)).toEqual([
      "CSD_E052",
      "ARCHSD_BPI",
      "CIC_WAGE",
    ]);
  });

  it("runs fallback sync cleanly and returns 12-month index series", async () => {
    const output = await runPartASync({
      mode: "fallback",
      triggeredBy: "manual",
    });

    expect(output.tenders).not.toBeNull();
    expect(output.tenders!.length).toBeGreaterThanOrEqual(10);
    expect(output.indices).not.toBeNull();
    expect(output.indices!.length).toBe(9);
    expect(output.indices!.every((s) => s.points.length === 12)).toBe(true);
    expect(output.log.status).toBe("fallback");
    expect(output.log.results.length).toBe(10);
  });

  it("parses live HTML tenders and C&SD JSON when remote endpoints respond", async () => {
    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.includes("censtatd.gov.hk")) {
        return new Response(
          JSON.stringify({
            dataSet: [
              { ITEM_DESC: "High tensile steel bars (10-40mm)", figure: "5820" },
              { ITEM_DESC: "Ordinary Portland Cement", figure: "1210" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("archsd.gov.hk/tc/tenders")) {
        return new Response(
          `<html><body>
            <a href="/tenders/ss-n601.html">SS N601 啟德體育園附屬市政大樓建築工程招標公告</a>
            <a href="/tenders/tc-n990.html">TC N990 新界西政府建築物定期維修合約</a>
          </body></html>`,
          { status: 200, headers: { "Content-Type": "text/html" } }
        );
      }

      return new Response("Service Unavailable", { status: 503 });
    };

    const output = await runPartASync({
      mode: "live",
      triggeredBy: "manual",
      fetchImpl: mockFetch,
    });

    expect(output.log.status).toBe("partial");
    expect(output.log.liveSuccessCount).toBe(2);
    expect(output.log.fallbackCount).toBe(8);

    const archsdLive = output.tenders!.filter(
      (t) => t.department === "ArchSD" && t.sourceMode === "live"
    );
    expect(archsdLive.length).toBe(2);
    expect(archsdLive[0].tenderRef).toBe("SS N601");

    const rebarSeries = output.indices!.find((s) => s.id === "csd-e052-rebar");
    expect(rebarSeries?.sourceMode).toBe("live");
    expect(rebarSeries?.latestValue).toBe(5820);
  });
});

import { describe, expect, it } from "vitest";
import { buildBaselineTenders } from "@/data/baseline-tenders";
import {
  computeTenderSummary,
  extractTenderFacets,
  filterAndSortTenders,
} from "@/lib/filters";

describe("tender filters and KPI summary", () => {
  const refDate = new Date("2026-12-01T00:00:00Z");
  const dataset = buildBaselineTenders(refDate);

  it("covers all 7 Hong Kong public works departments in baseline data", () => {
    const facets = extractTenderFacets(dataset);
    expect(facets.departments).toEqual(
      expect.arrayContaining(["ArchSD", "DevB", "HA", "DSD", "CEDD", "HyD", "WSD"])
    );
  });

  it("filters by keyword, department, contractType, and bookmarked flag", () => {
    const byDept = filterAndSortTenders(dataset, { department: "DSD" });
    expect(byDept.length).toBeGreaterThan(0);
    expect(byDept.every((t) => t.department === "DSD")).toBe(true);

    const byKeyword = filterAndSortTenders(dataset, { q: "啟德" });
    expect(byKeyword.length).toBe(1);
    expect(byKeyword[0].tenderRef).toBe("SS N504");

    const byContract = filterAndSortTenders(dataset, { contractType: "NEC4 TSC" });
    expect(byContract.length).toBeGreaterThan(0);
    expect(byContract.every((t) => t.contractType === "NEC4 TSC")).toBe(true);

    const bookmarked = filterAndSortTenders(dataset, { bookmarked: true });
    expect(bookmarked.length).toBeGreaterThan(0);
    expect(bookmarked.every((t) => t.bookmarked)).toBe(true);
  });

  it("sorts tenders by valueDesc and closingSoon", () => {
    const byValueDesc = filterAndSortTenders(dataset, { sort: "valueDesc" });
    for (let i = 1; i < byValueDesc.length; i++) {
      expect(byValueDesc[i - 1].estimatedValueHKD).toBeGreaterThanOrEqual(
        byValueDesc[i].estimatedValueHKD
      );
    }

    const byClosing = filterAndSortTenders(dataset, { sort: "closingSoon" });
    expect(["Open", "Closing Soon"]).toContain(byClosing[0].status);
  });

  it("computes accurate KPI summary metrics", () => {
    const summary = computeTenderSummary(dataset);
    expect(summary.totalTenders).toBe(dataset.length);
    expect(summary.openCount).toBeGreaterThan(0);
    expect(summary.closingSoonCount).toBeGreaterThan(0);
    expect(summary.totalEstimatedValueHKD).toBeGreaterThan(0);
  });
});

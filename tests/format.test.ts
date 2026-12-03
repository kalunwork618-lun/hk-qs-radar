import { describe, expect, it } from "vitest";
import { buildBaselineTenders } from "@/data/baseline-tenders";
import {
  formatHKDMillions,
  getClosingCountdown,
  serializeTendersToUtf8BomCsv,
} from "@/lib/format";

describe("format utilities", () => {
  it("computes closing countdown urgency accurately", () => {
    const now = new Date("2026-12-01T00:00:00Z");

    const critical = getClosingCountdown("2026-12-03T12:00:00+08:00", now);
    expect(critical.urgency).toBe("critical");
    expect(critical.daysRemaining).toBe(3);

    const warning = getClosingCountdown("2026-12-07T12:00:00+08:00", now);
    expect(warning.urgency).toBe("warning");

    const normal = getClosingCountdown("2026-12-20T12:00:00+08:00", now);
    expect(normal.urgency).toBe("normal");

    const closed = getClosingCountdown("2026-11-28T12:00:00+08:00", now);
    expect(closed.urgency).toBe("closed");
    expect(closed.label).toBe("已截標");
  });

  it("formats HKD millions and billions cleanly", () => {
    expect(formatHKDMillions(485)).toBe("HK$485M");
    expect(formatHKDMillions(1280)).toBe("HK$1.28B");
    expect(formatHKDMillions(3680)).toBe("HK$3.68B");
  });

  it("serializes tenders to UTF-8 BOM CSV with proper headers and escaping", () => {
    const tenders = buildBaselineTenders(new Date("2026-12-01T00:00:00Z")).slice(0, 2);
    const csv = serializeTendersToUtf8BomCsv(tenders);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines.length).toBe(3); // 1 header + 2 rows
    expect(lines[0]).toContain("標書編號 (Tender Ref)");
    expect(lines[1]).toContain(tenders[0].tenderRef);
    expect(lines[1]).toContain("ArchSD");
  });
});

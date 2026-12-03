/**
 * Unified Data Access Layer for HK QS Radar Frontend (Part B).
 *
 * Phase 1 reads JSON files from `data/output/` (`updates.json` + `mock_updates.json`).
 * All public functions are async so Phase 2 can swap the implementation to Supabase
 * without changing any Server Components or pages.
 */

import fs from "node:fs";
import path from "node:path";
import { STANDARD_TRADES } from "@/lib/config";
import {
  RadarStats,
  SortOption,
  SourceType,
  UpdateFilterParams,
  UpdateRecord,
} from "@/types/update";

const OUTPUT_DIR = path.join(process.cwd(), "data", "output");
const LIVE_UPDATES_FILE = path.join(OUTPUT_DIR, "updates.json");
const MOCK_UPDATES_FILE = path.join(OUTPUT_DIR, "mock_updates.json");
const PIPELINE_META_FILE = path.join(OUTPUT_DIR, "pipeline_meta.json");

function safeReadJsonArray(filePath: string): UpdateRecord[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UpdateRecord[]) : [];
  } catch {
    return [];
  }
}

function safeReadLastUpdated(): string {
  try {
    if (fs.existsSync(PIPELINE_META_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PIPELINE_META_FILE, "utf-8")) as {
        last_updated_at?: string;
      };
      if (parsed.last_updated_at) return parsed.last_updated_at;
    }
    if (fs.existsSync(LIVE_UPDATES_FILE)) {
      return fs.statSync(LIVE_UPDATES_FILE).mtime.toISOString();
    }
    if (fs.existsSync(MOCK_UPDATES_FILE)) {
      return fs.statSync(MOCK_UPDATES_FILE).mtime.toISOString();
    }
  } catch {
    // Fallback below
  }
  return new Date().toISOString();
}

/**
 * Load all updates from `data/output/`.
 * Uses `updates.json` produced by Part A pipeline if available, falling back to `mock_updates.json`.
 */
export async function getAllUpdates(): Promise<UpdateRecord[]> {
  const liveUpdates = safeReadJsonArray(LIVE_UPDATES_FILE);
  const mockUpdates = safeReadJsonArray(MOCK_UPDATES_FILE);

  const combined = liveUpdates.length > 0 ? liveUpdates : mockUpdates;

  return [...combined].sort((a, b) =>
    b.publish_date.localeCompare(a.publish_date)
  );
}

export async function getUpdateById(id: string): Promise<UpdateRecord | null> {
  const all = await getAllUpdates();
  return all.find((item) => item.id === id) ?? null;
}

export function getAvailableDepartments(updates: UpdateRecord[]): string[] {
  const unique = Array.from(new Set(updates.map((u) => u.department).filter(Boolean)));
  const priority = ["BD", "DEVB", "新聞"];
  return unique.sort((a, b) => {
    const ia = priority.indexOf(a);
    const ib = priority.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, "zh-Hant");
  });
}

export function getAvailableTrades(updates: UpdateRecord[]): string[] {
  const fromData = new Set<string>();
  for (const item of updates) {
    for (const trade of item.trades) {
      if (trade.trim()) fromData.add(trade.trim());
    }
  }

  const ordered: string[] = [];
  for (const std of STANDARD_TRADES) {
    if (fromData.has(std)) {
      ordered.push(std);
      fromData.delete(std);
    }
  }
  for (const remaining of Array.from(fromData)) {
    ordered.push(remaining);
  }
  return ordered;
}

export function filterAndSortUpdates(
  updates: UpdateRecord[],
  params: UpdateFilterParams
): UpdateRecord[] {
  const query = (params.q ?? "").trim().toLowerCase();
  const source = params.source ?? "all";
  const dept = (params.dept ?? "").trim();
  const trade = (params.trade ?? "").trim();
  const sort: SortOption = params.sort ?? "publish_desc";

  const filtered = updates.filter((item) => {
    if (source !== "all" && item.source_type !== source) {
      return false;
    }
    if (dept && dept !== "ALL" && item.department !== dept) {
      return false;
    }
    if (trade && trade !== "ALL" && !item.trades.includes(trade)) {
      return false;
    }
    if (query) {
      const haystack = [
        item.title,
        item.ref_no,
        item.department,
        item.doc_type,
        item.qs_analysis.plain_summary,
        item.trades.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sort === "effective_asc") {
      // Items with upcoming/defined effective_date appear first, nearest date first; nulls last
      if (a.effective_date && b.effective_date) {
        return a.effective_date.localeCompare(b.effective_date);
      }
      if (a.effective_date && !b.effective_date) return -1;
      if (!a.effective_date && b.effective_date) return 1;
      return b.publish_date.localeCompare(a.publish_date);
    }

    // Default: newest publish_date first
    return b.publish_date.localeCompare(a.publish_date);
  });
}

export async function getRadarStats(updates: UpdateRecord[]): Promise<RadarStats> {
  const latestPublishDate = updates[0]?.publish_date ?? new Date().toISOString().slice(0, 10);
  const referenceMs = Date.parse(`${latestPublishDate}T23:59:59+08:00`);
  const sevenDaysMs = 7 * 86_400_000;

  let weeklyGovCount = 0;
  let todayNewsCount = 0;

  for (const item of updates) {
    const itemMs = Date.parse(`${item.publish_date}T12:00:00+08:00`);
    if (
      item.source_type === "government" &&
      !Number.isNaN(itemMs) &&
      referenceMs - itemMs <= sevenDaysMs
    ) {
      weeklyGovCount += 1;
    }
    if (item.source_type === "news" && item.publish_date === latestPublishDate) {
      todayNewsCount += 1;
    }
  }

  // If no news exactly on latestPublishDate, count news within 3 days so stats stay informative
  if (todayNewsCount === 0) {
    todayNewsCount = updates.filter(
      (item) =>
        item.source_type === "news" &&
        referenceMs - Date.parse(`${item.publish_date}T12:00:00+08:00`) <= 3 * 86_400_000
    ).length;
  }

  return {
    lastUpdatedAt: safeReadLastUpdated(),
    weeklyGovCount,
    todayNewsCount,
    totalCount: updates.length,
  };
}

export function normalizeSearchParams(raw: {
  [key: string]: string | string[] | undefined;
}): UpdateFilterParams {
  const pick = (key: string): string | undefined => {
    const val = raw[key];
    if (Array.isArray(val)) return val[0];
    return val;
  };

  const sourceRaw = pick("source");
  const source: "all" | SourceType =
    sourceRaw === "government" || sourceRaw === "news" ? sourceRaw : "all";

  const sortRaw = pick("sort");
  const sort: SortOption =
    sortRaw === "effective_asc" ? "effective_asc" : "publish_desc";

  return {
    q: pick("q") ?? "",
    source,
    dept: pick("dept") ?? "ALL",
    trade: pick("trade") ?? "ALL",
    sort,
  };
}

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildBaselineForecasts } from "@/data/baseline-forecasts";
import { buildBaselineIndices } from "@/data/baseline-indices";
import { buildBaselineTenders } from "@/data/baseline-tenders";
import {
  CostIndexSeries,
  SyncRunLog,
  TenderItem,
} from "@/types/radar";
import { RunSyncOptions, runPartASync } from "./scrapers/sync-engine";

const STORE_SCHEMA_VERSION = 6;
const VALID_VALUE_BASES = new Set<string>([
  "official",
  "devb_cost_range",
  "devb_group_band",
  "undisclosed",
]);

interface RadarStoreState {
  schemaVersion: number;
  tenders: TenderItem[];
  indices: CostIndexSeries[];
  syncLogs: SyncRunLog[];
  lastSyncAt: string;
  bootedAt: number;
}

const MAX_SYNC_LOGS = 20;

function getStoreFilePath(): string {
  return (
    process.env.HK_QS_RADAR_STORE_PATH ??
    path.join(os.tmpdir(), "hk-qs-radar-store-v6.json")
  );
}

function createInitialState(): RadarStoreState {
  const now = new Date();
  const nowIso = now.toISOString();
  const currentTenders = buildBaselineTenders(now);
  const forecastTenders = buildBaselineForecasts(now);
  const tenders = [...currentTenders, ...forecastTenders];
  const indices = buildBaselineIndices(now);

  const bootstrapLog: SyncRunLog = {
    runId: "sync-bootstrap",
    triggeredBy: "bootstrap",
    requestedMode: "fallback",
    startedAt: nowIso,
    completedAt: nowIso,
    durationMs: 12,
    status: "fallback",
    tendersSynced: currentTenders.length,
    forecastsSynced: forecastTenders.length,
    indicesSynced: indices.length,
    liveSuccessCount: 0,
    fallbackCount: 16,
    results: [
      {
        adapterId: "bootstrap-seed",
        adapterName: "離線基準資料初始化 (7 工務部門招標 + 未來 4 季預報 + 3 指數群組)",
        target: "tenders",
        sourceCode: "ALL",
        mode: "fallback",
        ok: true,
        recordCount: tenders.length + indices.length,
        durationMs: 12,
        message: "系統冷啟動完成，將自動觸發即時政府網站數據同步",
        endpoint: "local://baseline",
        fetchedAt: nowIso,
      },
    ],
  };

  return {
    schemaVersion: STORE_SCHEMA_VERSION,
    tenders,
    indices,
    syncLogs: [bootstrapLog],
    lastSyncAt: nowIso,
    bootedAt: Date.now(),
  };
}

declare global {
  // eslint-disable-next-line no-var
  var __hkQsRadarStore: RadarStoreState | undefined;
}

function tryLoadFromDisk(): RadarStoreState | null {
  try {
    const filePath = getStoreFilePath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<RadarStoreState>;
    if (
      parsed.schemaVersion !== STORE_SCHEMA_VERSION ||
      !Array.isArray(parsed.tenders) ||
      !Array.isArray(parsed.indices)
    ) {
      return null;
    }
    const hasValidTenders = parsed.tenders.every((item) => {
      if (item === null || typeof item !== "object") return false;
      const t = item as Partial<TenderItem>;
      return (
        typeof t.valueBasis === "string" &&
        VALID_VALUE_BASES.has(t.valueBasis) &&
        (t.noticeType === "current" || t.noticeType === "forecast")
      );
    });
    if (!hasValidTenders) {
      return null;
    }
    return {
      schemaVersion: STORE_SCHEMA_VERSION,
      tenders: parsed.tenders,
      indices: parsed.indices,
      syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
      lastSyncAt: typeof parsed.lastSyncAt === "string" ? parsed.lastSyncAt : new Date().toISOString(),
      bootedAt: typeof parsed.bootedAt === "number" ? parsed.bootedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function trySaveToDisk(state: RadarStoreState): void {
  try {
    const filePath = getStoreFilePath();
    fs.writeFileSync(filePath, JSON.stringify(state), "utf-8");
  } catch {
    // Ignore disk persistence failures on read-only environments
  }
}

function getState(): RadarStoreState {
  if (!globalThis.__hkQsRadarStore) {
    globalThis.__hkQsRadarStore = tryLoadFromDisk() ?? createInitialState();
    trySaveToDisk(globalThis.__hkQsRadarStore);
  }
  return globalThis.__hkQsRadarStore;
}

export function resetStoreForTests(): void {
  globalThis.__hkQsRadarStore = createInitialState();
  trySaveToDisk(globalThis.__hkQsRadarStore);
}

export function getTenders(): TenderItem[] {
  return getState().tenders;
}

export function getIndices(): CostIndexSeries[] {
  return getState().indices;
}

export function getSyncLogs(): SyncRunLog[] {
  return getState().syncLogs;
}

export function getLastSyncAt(): string {
  return getState().lastSyncAt;
}

export function getUptimeSeconds(): number {
  return Math.max(0, Math.floor((Date.now() - getState().bootedAt) / 1000));
}

export function toggleTenderBookmark(
  tenderId: string,
  explicitValue?: boolean
): { tender: TenderItem; bookmarkedCount: number } | null {
  const state = getState();
  const idx = state.tenders.findIndex((t) => t.id === tenderId);
  if (idx === -1) return null;

  const current = state.tenders[idx];
  const nextBookmarked =
    typeof explicitValue === "boolean" ? explicitValue : !current.bookmarked;

  const updated: TenderItem = {
    ...current,
    bookmarked: nextBookmarked,
    updatedAt: new Date().toISOString(),
  };

  state.tenders[idx] = updated;
  trySaveToDisk(state);

  const bookmarkedCount = state.tenders.filter((t) => t.bookmarked).length;
  return { tender: updated, bookmarkedCount };
}

export async function executeAndPersistSync(
  options: RunSyncOptions = {}
): Promise<SyncRunLog> {
  const state = getState();
  const existingBookmarks = new Set(
    state.tenders.filter((t) => t.bookmarked).map((t) => t.id)
  );

  const output = await runPartASync(options);

  const existingCurrent = state.tenders.filter((t) => t.noticeType !== "forecast");
  const existingForecasts = state.tenders.filter((t) => t.noticeType === "forecast");

  const nextCurrent =
    output.tenders && output.tenders.length > 0
      ? output.tenders.map((item) => ({
          ...item,
          bookmarked: existingBookmarks.has(item.id) || item.bookmarked,
        }))
      : existingCurrent;

  const nextForecasts =
    output.forecasts && output.forecasts.length > 0
      ? output.forecasts.map((item) => ({
          ...item,
          bookmarked: existingBookmarks.has(item.id) || item.bookmarked,
        }))
      : existingForecasts;

  state.tenders = [...nextCurrent, ...nextForecasts];

  if (output.indices && output.indices.length > 0) {
    state.indices = output.indices;
  }

  state.lastSyncAt = output.log.completedAt;
  state.syncLogs = [output.log, ...state.syncLogs].slice(0, MAX_SYNC_LOGS);
  trySaveToDisk(state);

  return output.log;
}

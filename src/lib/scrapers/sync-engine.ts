import crypto from "node:crypto";
import {
  AdapterSyncResult,
  CostIndexSeries,
  DataSourceMode,
  SyncRunLog,
  SyncTarget,
  TenderItem,
} from "@/types/radar";
import { FORECAST_SOURCE_ADAPTERS } from "./forecast-adapters";
import { enrichTendersWithOfficialGeocoding } from "./hk-geocoder";
import { INDEX_SOURCE_ADAPTERS } from "./index-adapters";
import { TENDER_SOURCE_ADAPTERS } from "./tender-adapters";
import { FetchLike, IndexSourceAdapter, TenderSourceAdapter } from "./types";

export interface RunSyncOptions {
  mode?: DataSourceMode;
  targets?: SyncTarget[];
  triggeredBy?: SyncRunLog["triggeredBy"];
  timeoutMs?: number;
  fetchImpl?: FetchLike;
  referenceDate?: Date;
  tenderAdapters?: TenderSourceAdapter[];
  forecastAdapters?: TenderSourceAdapter[];
  indexAdapters?: IndexSourceAdapter[];
}

export interface RunSyncOutput {
  tenders: TenderItem[] | null;
  forecasts: TenderItem[] | null;
  indices: CostIndexSeries[] | null;
  log: SyncRunLog;
}

export async function runPartASync(options: RunSyncOptions = {}): Promise<RunSyncOutput> {
  const startedMs = Date.now();
  const refDate = options.referenceDate ?? new Date();
  const startedAt = refDate.toISOString();
  const requestedMode: DataSourceMode = options.mode ?? "live";
  const targets: SyncTarget[] =
    options.targets && options.targets.length > 0
      ? options.targets
      : ["tenders", "forecasts", "indices"];

  const tenderAdapters = options.tenderAdapters ?? TENDER_SOURCE_ADAPTERS;
  const forecastAdapters = options.forecastAdapters ?? FORECAST_SOURCE_ADAPTERS;
  const indexAdapters = options.indexAdapters ?? INDEX_SOURCE_ADAPTERS;

  const adapterResults: AdapterSyncResult[] = [];

  const [rawSyncedTenders, rawSyncedForecasts, syncedIndices] = await Promise.all([
    targets.includes("tenders")
      ? Promise.all(
          tenderAdapters.map(async (adapter) => {
            const outcome = await adapter.fetchTenders({
              mode: requestedMode,
              timeoutMs: options.timeoutMs,
              fetchImpl: options.fetchImpl,
              referenceDate: refDate,
            });

            adapterResults.push({
              adapterId: adapter.id,
              adapterName: adapter.name,
              target: "tenders",
              sourceCode: adapter.department,
              mode: outcome.mode,
              ok: outcome.ok,
              recordCount: outcome.items.length,
              durationMs: outcome.durationMs,
              message: outcome.message,
              endpoint: outcome.endpoint,
              fetchedAt: new Date().toISOString(),
            });

            return outcome.items;
          })
        ).then((chunks) => chunks.flat())
      : Promise.resolve(null),

    targets.includes("forecasts")
      ? Promise.all(
          forecastAdapters.map(async (adapter) => {
            const outcome = await adapter.fetchTenders({
              mode: requestedMode,
              timeoutMs: options.timeoutMs,
              fetchImpl: options.fetchImpl,
              referenceDate: refDate,
            });

            adapterResults.push({
              adapterId: adapter.id,
              adapterName: adapter.name,
              target: "forecasts",
              sourceCode: adapter.department,
              mode: outcome.mode,
              ok: outcome.ok,
              recordCount: outcome.items.length,
              durationMs: outcome.durationMs,
              message: outcome.message,
              endpoint: outcome.endpoint,
              fetchedAt: new Date().toISOString(),
            });

            return outcome.items;
          })
        ).then((chunks) => chunks.flat())
      : Promise.resolve(null),

    targets.includes("indices")
      ? Promise.all(
          indexAdapters.map(async (adapter) => {
            const outcome = await adapter.fetchIndices({
              mode: requestedMode,
              timeoutMs: options.timeoutMs,
              fetchImpl: options.fetchImpl,
              referenceDate: refDate,
            });

            adapterResults.push({
              adapterId: adapter.id,
              adapterName: adapter.name,
              target: "indices",
              sourceCode: adapter.sourceGroup,
              mode: outcome.mode,
              ok: outcome.ok,
              recordCount: outcome.items.length,
              durationMs: outcome.durationMs,
              message: outcome.message,
              endpoint: outcome.endpoint,
              fetchedAt: new Date().toISOString(),
            });

            return outcome.items;
          })
        ).then((chunks) => chunks.flat())
      : Promise.resolve(null),
  ]);

  // Enrich any unmatched site-specific tenders via official HK OGCIO ALS / LandsD API
  const [syncedTenders, syncedForecasts] = await Promise.all([
    rawSyncedTenders
      ? enrichTendersWithOfficialGeocoding(rawSyncedTenders, {
          mode: requestedMode,
          timeoutMs: options.timeoutMs ? Math.min(options.timeoutMs, 2200) : 2200,
          fetchImpl: options.fetchImpl,
        })
      : Promise.resolve(null),
    rawSyncedForecasts
      ? enrichTendersWithOfficialGeocoding(rawSyncedForecasts, {
          mode: requestedMode,
          timeoutMs: options.timeoutMs ? Math.min(options.timeoutMs, 2200) : 2200,
          fetchImpl: options.fetchImpl,
        })
      : Promise.resolve(null),
  ]);

  const completedAt = new Date().toISOString();
  const durationMs = Math.max(1, Date.now() - startedMs);
  const liveSuccessCount = adapterResults.filter((r) => r.mode === "live" && r.ok).length;
  const fallbackCount = adapterResults.filter((r) => r.mode === "fallback").length;

  let status: SyncRunLog["status"] = "fallback";
  if (liveSuccessCount === adapterResults.length && adapterResults.length > 0) {
    status = "success";
  } else if (liveSuccessCount > 0) {
    status = "partial";
  }

  const log: SyncRunLog = {
    runId: `sync-${crypto.randomUUID().slice(0, 8)}`,
    triggeredBy: options.triggeredBy ?? "manual",
    requestedMode,
    startedAt,
    completedAt,
    durationMs,
    status,
    tendersSynced: syncedTenders?.length ?? 0,
    forecastsSynced: syncedForecasts?.length ?? 0,
    indicesSynced: syncedIndices?.length ?? 0,
    liveSuccessCount,
    fallbackCount,
    results: adapterResults,
  };

  return {
    tenders: syncedTenders,
    forecasts: syncedForecasts,
    indices: syncedIndices,
    log,
  };
}

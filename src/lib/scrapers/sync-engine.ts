import crypto from "node:crypto";
import {
  AdapterSyncResult,
  CostIndexSeries,
  DataSourceMode,
  SyncRunLog,
  SyncTarget,
  TenderItem,
} from "@/types/radar";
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
  indexAdapters?: IndexSourceAdapter[];
}

export interface RunSyncOutput {
  tenders: TenderItem[] | null;
  indices: CostIndexSeries[] | null;
  log: SyncRunLog;
}

export async function runPartASync(options: RunSyncOptions = {}): Promise<RunSyncOutput> {
  const startedMs = Date.now();
  const refDate = options.referenceDate ?? new Date();
  const startedAt = refDate.toISOString();
  const requestedMode: DataSourceMode = options.mode ?? "live";
  const targets: SyncTarget[] =
    options.targets && options.targets.length > 0 ? options.targets : ["tenders", "indices"];

  const tenderAdapters = options.tenderAdapters ?? TENDER_SOURCE_ADAPTERS;
  const indexAdapters = options.indexAdapters ?? INDEX_SOURCE_ADAPTERS;

  const adapterResults: AdapterSyncResult[] = [];
  let syncedTenders: TenderItem[] | null = null;
  let syncedIndices: CostIndexSeries[] | null = null;

  if (targets.includes("tenders")) {
    const outcomes = await Promise.all(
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
    );

    syncedTenders = outcomes.flat();
  }

  if (targets.includes("indices")) {
    const outcomes = await Promise.all(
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
    );

    syncedIndices = outcomes.flat();
  }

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
    indicesSynced: syncedIndices?.length ?? 0,
    liveSuccessCount,
    fallbackCount,
    results: adapterResults,
  };

  return {
    tenders: syncedTenders,
    indices: syncedIndices,
    log,
  };
}

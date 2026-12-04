import { NextRequest, NextResponse } from "next/server";
import {
  executeAndPersistSync,
  getIndices,
  getLastSyncAt,
  getSyncLogs,
  getTenders,
} from "@/lib/store";
import { DataSourceMode, SyncApiResponse, SyncTarget } from "@/types/radar";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  // Support Vercel Cron invocation via GET when x-vercel-cron header is present
  const isVercelCron = request.headers.get("x-vercel-cron") === "1";
  if (isVercelCron) {
    const run = await executeAndPersistSync({
      mode: "live",
      triggeredBy: "cron",
    });
    const logs = getSyncLogs();
    const payload: SyncApiResponse = {
      lastSyncAt: getLastSyncAt(),
      logs,
      latestRun: run,
      tenders: getTenders(),
      indices: getIndices(),
    };
    return NextResponse.json(payload, { status: 200 });
  }

  const logs = getSyncLogs();
  const payload: SyncApiResponse = {
    lastSyncAt: getLastSyncAt(),
    logs,
    latestRun: logs[0] ?? null,
  };
  return NextResponse.json(payload, { status: 200 });
}

export async function POST(request: NextRequest) {
  let mode: DataSourceMode = "live";
  let targets: SyncTarget[] = ["tenders", "forecasts", "indices"];

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as {
        mode?: unknown;
        targets?: unknown;
      };

      if (body.mode === "fallback" || body.mode === "live") {
        mode = body.mode;
      }

      if (Array.isArray(body.targets)) {
        const validTargets = body.targets.filter(
          (t): t is SyncTarget =>
            t === "tenders" || t === "forecasts" || t === "indices"
        );
        if (validTargets.length > 0) {
          targets = validTargets;
        }
      }
    }
  } catch {
    // Use defaults if body is empty
  }

  const run = await executeAndPersistSync({
    mode,
    targets,
    triggeredBy: "manual",
  });

  const logs = getSyncLogs();
  const payload: SyncApiResponse = {
    lastSyncAt: getLastSyncAt(),
    logs,
    latestRun: run,
    tenders: getTenders(),
    indices: getIndices(),
  };

  return NextResponse.json(payload, { status: 200 });
}

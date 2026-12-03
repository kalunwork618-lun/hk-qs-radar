import { runPartASync } from "./sync-engine";

async function main() {
  const modeArg = process.argv.includes("--fallback") ? "fallback" : "live";
  console.log(`[HK QS Radar] Running Part A sync (mode=${modeArg})...`);

  const result = await runPartASync({
    mode: modeArg,
    triggeredBy: "manual",
  });

  console.log(
    JSON.stringify(
      {
        runId: result.log.runId,
        status: result.log.status,
        durationMs: result.log.durationMs,
        tendersSynced: result.log.tendersSynced,
        indicesSynced: result.log.indicesSynced,
        liveSuccessCount: result.log.liveSuccessCount,
        fallbackCount: result.log.fallbackCount,
        adapters: result.log.results.map((r) => ({
          id: r.adapterId,
          mode: r.mode,
          records: r.recordCount,
          durationMs: r.durationMs,
          message: r.message,
        })),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[HK QS Radar] Sync failed:", err);
  process.exit(1);
});

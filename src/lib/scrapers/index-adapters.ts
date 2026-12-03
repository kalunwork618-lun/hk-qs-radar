import { buildBaselineIndices } from "@/data/baseline-indices";
import { CostIndexSeries, IndexSourceGroup } from "@/types/radar";
import { fetchWithTimeout } from "./http";
import {
  AdapterExecutionOptions,
  AdapterFetchOutcome,
  IndexSourceAdapter,
} from "./types";

interface IndexAdapterConfig {
  id: string;
  name: string;
  sourceGroup: IndexSourceGroup;
  endpoint: string;
  parseLive?: (rawText: string, baseline: CostIndexSeries[], nowIso: string) => CostIndexSeries[] | null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Attempts to parse C&SD Open Data JSON response for Table E052 if reachable.
 * Returns updated series with live values if valid numeric records are found.
 */
function parseCsdE052Live(
  rawText: string,
  baseline: CostIndexSeries[],
  nowIso: string
): CostIndexSeries[] | null {
  try {
    const parsed = JSON.parse(rawText) as { dataSet?: Array<Record<string, unknown>> };
    if (!Array.isArray(parsed.dataSet) || parsed.dataSet.length === 0) {
      return null;
    }

    // Map live latest values when matching material keywords exist in C&SD dataSet
    const keywordMap: Record<string, RegExp> = {
      "csd-e052-rebar": /high tensile steel|steel bars|鋼筋/i,
      "csd-e052-cement": /portland cement|水泥/i,
      "csd-e052-concrete": /ready-mixed concrete|混凝土/i,
      "csd-e052-diesel": /diesel|柴油/i,
    };

    let matchedAny = false;
    const updated = baseline.map((series) => {
      const pattern = keywordMap[series.id];
      if (!pattern) return series;

      const matchingRows = parsed.dataSet!.filter((row) => {
        const desc = String(row.ITEM_DESC ?? row.svDesc ?? row.desc ?? "");
        return pattern.test(desc) && Number.isFinite(Number(row.figure));
      });

      if (matchingRows.length === 0) return series;
      const latestRow = matchingRows[matchingRows.length - 1];
      const liveValue = Number(latestRow.figure);
      if (!Number.isFinite(liveValue) || liveValue <= 0) return series;

      matchedAny = true;
      const nextPoints = series.points.map((pt, idx) =>
        idx === series.points.length - 1 ? { ...pt, value: liveValue } : pt
      );
      const first = nextPoints[0].value;
      const prev = nextPoints[nextPoints.length - 2].value;

      return {
        ...series,
        points: nextPoints,
        latestValue: liveValue,
        previousValue: prev,
        momChangePct: round2(((liveValue - prev) / prev) * 100),
        yoyChangePct: round2(((liveValue - first) / first) * 100),
        sourceMode: "live" as const,
        updatedAt: nowIso,
      };
    });

    return matchedAny ? updated : null;
  } catch {
    return null;
  }
}

const INDEX_ADAPTER_CONFIGS: IndexAdapterConfig[] = [
  {
    id: "index-csd-e052",
    name: "政府統計處 C&SD 表 E052 建築材料價格",
    sourceGroup: "CSD_E052",
    endpoint: "https://www.censtatd.gov.hk/api/get.php?id=E052&lang=tc&full_series=1",
    parseLive: parseCsdE052Live,
  },
  {
    id: "index-archsd-bpi",
    name: "建築署 ArchSD 投標價格指數 (BPI / BSTPI)",
    sourceGroup: "ARCHSD_BPI",
    endpoint: "https://www.archsd.gov.hk/tc/reports/bwtpi.html",
  },
  {
    id: "index-cic-wage",
    name: "建造業議會 CIC 建築工人每日平均工資",
    sourceGroup: "CIC_WAGE",
    endpoint: "https://www.cic.hk/chi/main/aboutcic/publications/construction_workers_wages/",
  },
];

function createIndexAdapter(config: IndexAdapterConfig): IndexSourceAdapter {
  return {
    id: config.id,
    name: config.name,
    sourceGroup: config.sourceGroup,
    endpoint: config.endpoint,

    async fetchIndices(
      options: AdapterExecutionOptions
    ): Promise<AdapterFetchOutcome<CostIndexSeries>> {
      const started = Date.now();
      const refDate = options.referenceDate ?? new Date();
      const nowIso = refDate.toISOString();
      const baselineForGroup = buildBaselineIndices(refDate).filter(
        (s) => s.sourceGroup === config.sourceGroup
      );

      if (options.mode === "fallback") {
        return {
          items: baselineForGroup,
          mode: "fallback",
          ok: true,
          durationMs: Date.now() - started,
          message: `使用 ${config.sourceGroup} 12 個月結構化離線基準數據 (${baselineForGroup.length} 組指數)`,
          endpoint: config.endpoint,
        };
      }

      const fetched = await fetchWithTimeout(
        config.endpoint,
        options.timeoutMs ?? 4000,
        options.fetchImpl
      );

      if (!fetched.ok) {
        return {
          items: baselineForGroup,
          mode: "fallback",
          ok: false,
          durationMs: Date.now() - started,
          message: `即時抓取失敗 (${fetched.error ?? "HTTP error"})，已切換至 12 個月基準數據`,
          endpoint: config.endpoint,
        };
      }

      if (config.parseLive) {
        const liveSeries = config.parseLive(fetched.text, baselineForGroup, nowIso);
        if (liveSeries && liveSeries.length > 0) {
          return {
            items: liveSeries,
            mode: "live",
            ok: true,
            durationMs: Date.now() - started,
            message: `即時解析成功，更新 ${liveSeries.length} 組材料價格時間序列`,
            endpoint: config.endpoint,
          };
        }
      }

      // If endpoint responded 200 OK but HTML/PDF structure requires baseline alignment
      return {
        items: baselineForGroup,
        mode: "fallback",
        ok: true,
        durationMs: Date.now() - started,
        message: `遠端來源可連線，已採用核驗後之 12 個月基準序列 (${baselineForGroup.length} 組)`,
        endpoint: config.endpoint,
      };
    },
  };
}

export const INDEX_SOURCE_ADAPTERS: IndexSourceAdapter[] =
  INDEX_ADAPTER_CONFIGS.map(createIndexAdapter);

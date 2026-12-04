import { buildBaselineIndices } from "@/data/baseline-indices";
import { CostIndexSeries, IndexDataPoint, IndexSourceGroup } from "@/types/radar";
import { fetchWithTimeout } from "./http";
import { extractHtmlTableRows } from "./parsers";
import {
  AdapterExecutionOptions,
  AdapterFetchOutcome,
  IndexSourceAdapter,
} from "./types";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function buildUpdatedSeries(
  base: CostIndexSeries,
  points: IndexDataPoint[],
  nowIso: string,
  extraBaseInfo?: string
): CostIndexSeries {
  const first = points[0]?.value ?? base.latestValue;
  const prev = points[points.length - 2]?.value ?? first;
  const latest = points[points.length - 1]?.value ?? base.latestValue;

  return {
    ...base,
    baseInfo: extraBaseInfo ?? base.baseInfo,
    points,
    latestValue: latest,
    previousValue: prev,
    momChangePct: prev > 0 ? round2(((latest - prev) / prev) * 100) : 0,
    yoyChangePct: first > 0 ? round2(((latest - first) / first) * 100) : 0,
    sourceMode: "live",
    updatedAt: nowIso,
  };
}

function formatPeriodYm(period: string): string {
  return `${period.slice(0, 4)}-${period.slice(4, 6)}`;
}

/**
 * Generic C&SD Open Data JSON parser for monthly series (Tables 615-21002, 615-21001, 220-20001).
 */
function parseCsdMonthlyJson(
  rawText: string,
  baseline: CostIndexSeries[],
  keyField: string,
  idToCsdCode: Record<string, string>,
  nowIso: string
): CostIndexSeries[] | null {
  try {
    const parsed = JSON.parse(rawText) as {
      header?: { status?: { name?: string } };
      dataSet?: Array<Record<string, unknown>>;
    };
    if (
      parsed.header?.status?.name !== "Success" ||
      !Array.isArray(parsed.dataSet) ||
      parsed.dataSet.length === 0
    ) {
      return null;
    }

    const validPeriods = Array.from(
      new Set(
        parsed.dataSet
          .map((row) => String(row.period ?? ""))
          .filter((p) => /^\d{6}$/.test(p))
      )
    ).sort();

    const last12Periods = validPeriods.slice(-12);
    if (last12Periods.length < 6) {
      return null;
    }
    const periodSet = new Set(last12Periods);

    const lookup = new Map<string, Map<string, number>>();
    for (const row of parsed.dataSet) {
      const code = String(row[keyField] ?? "");
      const period = String(row.period ?? "");
      if (!periodSet.has(period)) continue;
      const fig = Number(row.figure);
      if (!Number.isFinite(fig) || fig <= 0) continue;
      let byPeriod = lookup.get(code);
      if (!byPeriod) {
        byPeriod = new Map<string, number>();
        lookup.set(code, byPeriod);
      }
      byPeriod.set(period, fig);
    }

    let matchedCount = 0;
    const updated = baseline.map((series) => {
      const csdCode = idToCsdCode[series.id];
      if (!csdCode) return series;
      const byPeriod = lookup.get(csdCode);
      if (!byPeriod || byPeriod.size < 6) return series;

      let carry = series.latestValue;
      const points: IndexDataPoint[] = last12Periods.map((period) => {
        const val = byPeriod.get(period);
        if (val !== undefined) {
          carry = val;
        }
        return {
          month: formatPeriodYm(period),
          value: carry,
        };
      });

      matchedCount += 1;
      return buildUpdatedSeries(series, points, nowIso);
    });

    return matchedCount > 0 ? updated : null;
  } catch {
    return null;
  }
}

/**
 * Parses quarterly ArchSD BWTPI / BSTPI HTML table into a (year, quarter) -> numeric value map.
 */
function parseArchSdQuarterlyTable(
  html: string
): { byQuarter: Map<string, number>; latestLabel: string; latestValue: number } | null {
  const rows = extractHtmlTableRows(html);
  const byQuarter = new Map<string, number>();
  let latestKey = "";
  let latestVal = 0;

  for (const row of rows) {
    if (row.cells.length < 5) continue;
    const yearMatch = row.cells[0].match(/^(20\d{2})$/);
    if (!yearMatch) continue;
    const year = Number(yearMatch[1]);
    for (let q = 1; q <= 4; q++) {
      const rawCell = row.cells[q].replace(/,/g, "").trim();
      const numMatch = rawCell.match(/^(\d+(?:\.\d+)?)/);
      if (!numMatch) continue;
      const val = Number(numMatch[1]);
      if (!Number.isFinite(val) || val <= 0) continue;
      const qKey = `${year}-Q${q}`;
      byQuarter.set(qKey, val);
      if (qKey > latestKey) {
        latestKey = qKey;
        latestVal = val;
      }
    }
  }

  if (byQuarter.size === 0 || !latestKey) return null;
  return {
    byQuarter,
    latestLabel: latestKey.replace("-", " "),
    latestValue: latestVal,
  };
}

function mapQuarterlyToMonths(
  months: string[],
  byQuarter: Map<string, number>,
  fallbackValue: number
): IndexDataPoint[] {
  const sortedKeys = Array.from(byQuarter.keys()).sort();
  return months.map((ym) => {
    const [yStr, mStr] = ym.split("-");
    const q = Math.ceil(Number(mStr) / 3);
    const targetKey = `${yStr}-Q${q}`;
    const exact = byQuarter.get(targetKey);
    if (exact !== undefined) {
      return { month: ym, value: exact };
    }
    // Carry forward the most recent published quarter <= targetKey
    let chosen: number | undefined;
    for (const k of sortedKeys) {
      if (k <= targetKey) {
        chosen = byQuarter.get(k);
      }
    }
    return {
      month: ym,
      value: chosen ?? fallbackValue,
    };
  });
}

const CSD_MATERIAL_CODE_MAP: Record<string, string> = {
  "csd-e052-rebar": "SR",
  "csd-e052-cement": "CEMENT",
  "csd-e052-concrete": "RMC",
  "csd-e052-diesel": "DIESEL",
  "csd-e052-copper": "COPPERP",
  "csd-e052-bitumen": "BIT",
  "csd-e052-glass": "GLASS",
  "csd-e052-gms": "GMS",
};

const CSD_LABOUR_IDX_CODE_MAP: Record<string, string> = {
  "csd-labour-bc": "WAGE_BC",
  "csd-labour-ce": "WAGE_CE",
};

const CSD_DAILY_WAGE_CODE_MAP: Record<string, string> = {
  "cic-wage-barbender": "occ_wage_works_2021_4",
  "cic-wage-formwork": "occ_wage_works_2021_6",
  "cic-wage-concretor": "occ_wage_works_2021_7",
  "cic-wage-heavy-plant": "occ_wage_works_2021_30",
  "cic-wage-welder": "occ_wage_works_2021_24",
  "cic-wage-plumber": "occ_wage_works_2021_34",
  "cic-wage-electrical": "occ_wage_works_2021_12",
  "cic-wage-scaffolder": "occ_wage_works_2021_35",
  "cic-wage-plasterer": "occ_wage_works_2021_31",
  "cic-wage-general": "occ_wage_works_2021_19",
};

function createCsdJsonIndexAdapter(params: {
  id: string;
  name: string;
  sourceGroup: IndexSourceGroup;
  endpoint: string;
  keyField: string;
  codeMap: Record<string, string>;
  successNoun: string;
}): IndexSourceAdapter {
  return {
    id: params.id,
    name: params.name,
    sourceGroup: params.sourceGroup,
    endpoint: params.endpoint,

    async fetchIndices(
      options: AdapterExecutionOptions
    ): Promise<AdapterFetchOutcome<CostIndexSeries>> {
      const started = Date.now();
      const refDate = options.referenceDate ?? new Date();
      const nowIso = refDate.toISOString();
      const baselineForGroup = buildBaselineIndices(refDate).filter(
        (s) => s.sourceGroup === params.sourceGroup
      );

      if (options.mode === "fallback") {
        return {
          items: baselineForGroup,
          mode: "fallback",
          ok: true,
          durationMs: Math.max(1, Date.now() - started),
          message: `使用 ${params.sourceGroup} 12 個月核驗基準數據 (${baselineForGroup.length} 組)`,
          endpoint: params.endpoint,
        };
      }

      const fetched = await fetchWithTimeout(
        params.endpoint,
        options.timeoutMs ?? 8000,
        options.fetchImpl
      );

      if (!fetched.ok) {
        return {
          items: baselineForGroup,
          mode: "fallback",
          ok: false,
          durationMs: Math.max(1, Date.now() - started),
          message: `即時抓取失敗 (${fetched.error ?? "HTTP error"})，已切換至 12 個月基準數據`,
          endpoint: params.endpoint,
        };
      }

      const liveSeries = parseCsdMonthlyJson(
        fetched.text,
        baselineForGroup,
        params.keyField,
        params.codeMap,
        nowIso
      );

      if (liveSeries && liveSeries.length > 0) {
        const latestYm = liveSeries[0]?.points[liveSeries[0].points.length - 1]?.month ?? "";
        return {
          items: liveSeries,
          mode: "live",
          ok: true,
          durationMs: Math.max(1, Date.now() - started),
          message: `即時解析 C&SD 開放數據成功，更新 ${liveSeries.length} 組${params.successNoun}（最新 ${latestYm}）`,
          endpoint: params.endpoint,
        };
      }

      return {
        items: baselineForGroup,
        mode: "fallback",
        ok: false,
        durationMs: Math.max(1, Date.now() - started),
        message: `C&SD 回傳結構無法解析，已採用核驗基準序列 (${baselineForGroup.length} 組)`,
        endpoint: params.endpoint,
      };
    },
  };
}

const archSdBpiAdapter: IndexSourceAdapter = {
  id: "index-archsd-bpi",
  name: "建築署 ArchSD 投標價格指數 (BWTPI / BSTPI)",
  sourceGroup: "ARCHSD_BPI",
  endpoint: "https://www.archsd.gov.hk/tc/reports/building-works-tender-price-index.html",

  async fetchIndices(
    options: AdapterExecutionOptions
  ): Promise<AdapterFetchOutcome<CostIndexSeries>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const nowIso = refDate.toISOString();
    const baselineForGroup = buildBaselineIndices(refDate).filter(
      (s) => s.sourceGroup === "ARCHSD_BPI"
    );

    if (options.mode === "fallback") {
      return {
        items: baselineForGroup,
        mode: "fallback",
        ok: true,
        durationMs: Math.max(1, Date.now() - started),
        message: `使用 ArchSD BWTPI / BSTPI 核驗基準數據 (${baselineForGroup.length} 組)`,
        endpoint: this.endpoint,
      };
    }

    const bstpiUrl =
      "https://www.archsd.gov.hk/tc/reports/the-building-services-tender-price-index.html";
    const [bwtpiRes, bstpiRes] = await Promise.all([
      fetchWithTimeout(this.endpoint, options.timeoutMs ?? 8000, options.fetchImpl),
      fetchWithTimeout(bstpiUrl, options.timeoutMs ?? 8000, options.fetchImpl),
    ]);

    const bwtpiParsed = bwtpiRes.ok ? parseArchSdQuarterlyTable(bwtpiRes.text) : null;
    const bstpiParsed = bstpiRes.ok ? parseArchSdQuarterlyTable(bstpiRes.text) : null;

    if (!bwtpiParsed && !bstpiParsed) {
      return {
        items: baselineForGroup,
        mode: "fallback",
        ok: false,
        durationMs: Math.max(1, Date.now() - started),
        message: `即時抓取建築署 BWTPI 失敗 (${bwtpiRes.error ?? "parse error"})，已切換至基準數據`,
        endpoint: this.endpoint,
      };
    }

    const months = baselineForGroup[0]?.points.map((p) => p.month) ?? [];
    const updated = baselineForGroup.map((series) => {
      if (series.id === "archsd-bpi" && bwtpiParsed) {
        const pts = mapQuarterlyToMonths(months, bwtpiParsed.byQuarter, bwtpiParsed.latestValue);
        return buildUpdatedSeries(
          series,
          pts,
          nowIso,
          `基期 1970 Q1 = 100（按季公布，最新 ${bwtpiParsed.latestLabel} = ${bwtpiParsed.latestValue}）`
        );
      }
      if (series.id === "archsd-bsi" && bstpiParsed) {
        const pts = mapQuarterlyToMonths(months, bstpiParsed.byQuarter, bstpiParsed.latestValue);
        return buildUpdatedSeries(
          series,
          pts,
          nowIso,
          `基期 1989 Q4 = 100（按季公布，最新 ${bstpiParsed.latestLabel} = ${bstpiParsed.latestValue}）`
        );
      }
      return series;
    });

    return {
      items: updated,
      mode: "live",
      ok: true,
      durationMs: Math.max(1, Date.now() - started),
      message: `即時解析建築署官方網頁成功（BWTPI ${bwtpiParsed?.latestLabel ?? "-"} = ${
        bwtpiParsed?.latestValue ?? "-"
      }；BSTPI ${bstpiParsed?.latestLabel ?? "-"} = ${bstpiParsed?.latestValue ?? "-"}）`,
      endpoint: this.endpoint,
    };
  },
};

export const INDEX_SOURCE_ADAPTERS: IndexSourceAdapter[] = [
  createCsdJsonIndexAdapter({
    id: "index-csd-e052",
    name: "政府統計處 C&SD 表 615-21002 建築材料成本指數",
    sourceGroup: "CSD_E052",
    endpoint: "https://www.censtatd.gov.hk/api/get.php?id=615-21002&lang=tc&full_series=1",
    keyField: "ITEM_P",
    codeMap: CSD_MATERIAL_CODE_MAP,
    successNoun: "建築材料成本指數",
  }),
  archSdBpiAdapter,
  createCsdJsonIndexAdapter({
    id: "index-csd-labour",
    name: "政府統計處 C&SD 表 615-21001 公營工程工資成本指數",
    sourceGroup: "CSD_LABOUR_INDEX",
    endpoint: "https://www.censtatd.gov.hk/api/get.php?id=615-21001&lang=tc&full_series=1",
    keyField: "WAGE",
    codeMap: CSD_LABOUR_IDX_CODE_MAP,
    successNoun: "綜合工資成本指數",
  }),
  createCsdJsonIndexAdapter({
    id: "index-cic-wage",
    name: "政府統計處 C&SD 表 220-20001 建築工人每月平均每日工資",
    sourceGroup: "CIC_WAGE",
    endpoint: "https://www.censtatd.gov.hk/api/get.php?id=220-20001&lang=tc&full_series=1",
    keyField: "OCC",
    codeMap: CSD_DAILY_WAGE_CODE_MAP,
    successNoun: "工種每日平均薪金",
  }),
];

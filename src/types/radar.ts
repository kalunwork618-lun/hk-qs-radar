export type DepartmentCode =
  | "ArchSD"
  | "DevB"
  | "HA"
  | "DSD"
  | "CEDD"
  | "HyD"
  | "WSD";

export type TenderCategory =
  | "Building"
  | "Civil"
  | "E&M"
  | "Maintenance"
  | "Term Contract"
  | "Slope & Geotech"
  | "Waterworks";

export type ContractType =
  | "NEC4 ECC"
  | "NEC4 TSC"
  | "GCC Lump Sum"
  | "GCC Remeasurement"
  | "Design & Build";

export type TenderNoticeType = "current" | "forecast";

export type DevbCostRangeCode = "M1" | "M2" | "M3" | "M4" | "M5";

export type TenderStatus =
  | "Open"
  | "Closing Soon"
  | "Closed"
  | "Awarded"
  | "Forecast";

export type DataSourceMode = "live" | "fallback";

export type TenderValueBasis =
  | "official"
  | "devb_cost_range"
  | "devb_group_band"
  | "undisclosed";

export type TenderGeoPrecision =
  | "exact_site"
  | "corridor"
  | "district"
  | "territory";

export interface TenderCoordinates {
  lat: number;
  lng: number;
  districtZh: string;
  isTerritoryWide?: boolean;
  precision?: TenderGeoPrecision;
  siteNameZh?: string;
  /** Closed GeoJSON LinearRing of [lng, lat] vertices representing the highlighted Site Area. */
  sitePolygon?: Array<[number, number]>;
  /** Approximate site area in hectares (for QS spatial reference). */
  siteAreaHa?: number;
  geocodedBy?: "curated_site" | "landsd_api" | "district_match" | "dept_hq";
}

export interface TenderItem {
  id: string;
  tenderRef: string;
  title: string;
  titleEn: string;
  department: DepartmentCode;
  departmentNameZh: string;
  category: TenderCategory;
  contractType: ContractType;
  noticeType: TenderNoticeType;
  status: TenderStatus;
  publishDate: string; // ISO date string YYYY-MM-DD
  closingDate: string; // ISO datetime string YYYY-MM-DDTHH:mm:ss+08:00 (or end-of-quarter for forecasts)
  forecastQuarter?: string; // e.g. "2026 Q4", "2027 Q1", "2026/12 – 2027/05"
  pwpItemNo?: string; // e.g. "4429DS"
  costRangeCode?: DevbCostRangeCode;
  estimatedValueHKD: number | null; // Officially published value in HK$ millions, or null when undisclosed
  valueBasis: TenderValueBasis;
  contractorGroup: string;
  location: string;
  coordinates?: TenderCoordinates;
  contactOfficer: string;
  sourceUrl: string;
  summary: string;
  keyScope: string[];
  bookmarked: boolean;
  sourceMode: DataSourceMode;
  updatedAt: string;
}

export type IndexSourceGroup =
  | "CSD_E052"
  | "ARCHSD_BPI"
  | "CSD_LABOUR_INDEX"
  | "CIC_WAGE";

export interface IndexDataPoint {
  month: string; // YYYY-MM
  value: number;
}

export interface CostIndexSeries {
  id: string;
  code: string;
  nameZh: string;
  nameEn: string;
  sourceGroup: IndexSourceGroup;
  sourceLabel: string;
  unit: string;
  baseInfo: string;
  color: string;
  points: IndexDataPoint[]; // 12-month chronological series
  latestValue: number;
  previousValue: number;
  momChangePct: number;
  yoyChangePct: number;
  sourceUrl: string;
  sourceMode: DataSourceMode;
  updatedAt: string;
}

export type SyncTarget = "tenders" | "forecasts" | "indices";

export interface AdapterSyncResult {
  adapterId: string;
  adapterName: string;
  target: SyncTarget;
  sourceCode: string;
  mode: DataSourceMode;
  ok: boolean;
  recordCount: number;
  durationMs: number;
  message: string;
  endpoint: string;
  fetchedAt: string;
}

export interface SyncRunLog {
  runId: string;
  triggeredBy: "manual" | "cron" | "bootstrap";
  requestedMode: "live" | "fallback";
  startedAt: string;
  completedAt: string;
  durationMs: number;
  status: "success" | "partial" | "fallback";
  tendersSynced: number;
  forecastsSynced?: number;
  indicesSynced: number;
  liveSuccessCount: number;
  fallbackCount: number;
  results: AdapterSyncResult[];
}

export interface TenderFilterParams {
  q?: string;
  noticeType?: TenderNoticeType | "ALL";
  forecastQuarter?: string | "ALL";
  department?: DepartmentCode | "ALL";
  category?: TenderCategory | "ALL";
  status?: TenderStatus | "ALL";
  contractType?: ContractType | "ALL";
  bookmarked?: boolean;
  sort?: "closingSoon" | "latest" | "valueDesc" | "valueAsc";
}

export interface TenderSummaryKpi {
  totalTenders: number;
  currentCount: number;
  forecastCount: number;
  forecastM5Count: number;
  openCount: number;
  closingSoonCount: number;
  bookmarkedCount: number;
  totalEstimatedValueHKD: number;
  disclosedValueCount: number;
  groupCOpenCount: number;
  liveSourceCount: number;
}

export interface TendersApiResponse {
  items: TenderItem[];
  total: number;
  summary: TenderSummaryKpi;
  facets: {
    departments: DepartmentCode[];
    categories: TenderCategory[];
    statuses: TenderStatus[];
    contractTypes: ContractType[];
  };
  lastSyncAt: string;
}

export interface IndicesApiResponse {
  series: CostIndexSeries[];
  months: string[];
  lastSyncAt: string;
  summary: {
    archsdBpiLatest: number;
    archsdBpiYoyPct: number;
    rebarLatest: number;
    rebarYoyPct: number;
    barBenderWageLatest: number;
    barBenderWageYoyPct: number;
  };
}

export interface SyncApiResponse {
  lastSyncAt: string;
  logs: SyncRunLog[];
  latestRun: SyncRunLog | null;
  tenders?: TenderItem[];
  indices?: CostIndexSeries[];
}

export interface HealthApiResponse {
  status: "ok";
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  region: string;
  counts: {
    tenders: number;
    bookmarkedTenders: number;
    indexSeries: number;
    syncRuns: number;
  };
  lastSyncAt: string;
  lastSyncStatus: SyncRunLog["status"] | "none";
}

export const DEPARTMENT_LABELS: Record<DepartmentCode, { zh: string; en: string }> = {
  ArchSD: { zh: "建築署", en: "Architectural Services Department" },
  DevB: { zh: "發展局", en: "Development Bureau" },
  HA: { zh: "房屋委員會／房屋署", en: "Housing Authority / Housing Department" },
  DSD: { zh: "渠務署", en: "Drainage Services Department" },
  CEDD: { zh: "土木工程拓展署", en: "Civil Engineering and Development Department" },
  HyD: { zh: "路政署", en: "Highways Department" },
  WSD: { zh: "水務署", en: "Water Supplies Department" },
};

export const CATEGORY_LABELS: Record<TenderCategory, string> = {
  Building: "建築工程",
  Civil: "土木工程",
  "E&M": "機電工程",
  Maintenance: "維修保養",
  "Term Contract": "定期合約",
  "Slope & Geotech": "斜坡及岩土",
  Waterworks: "水務工程",
};

export const STATUS_LABELS: Record<TenderStatus, string> = {
  Open: "招標中",
  "Closing Soon": "即將截標",
  Closed: "已截標",
  Awarded: "已批出",
  Forecast: "招標預報",
};

export const DEVB_COST_RANGE_LABELS: Record<
  DevbCostRangeCode,
  { range: string; descZh: string; sortValue: number }
> = {
  M1: {
    range: "≤ HK$100M",
    descZh: "DEVB M1 級（估計造價 1 億元或以下）",
    sortValue: 100,
  },
  M2: {
    range: "HK$100M – $200M",
    descZh: "DEVB M2 級（估計造價 1 億至 2 億元）",
    sortValue: 200,
  },
  M3: {
    range: "HK$200M – $300M",
    descZh: "DEVB M3 級（估計造價 2 億至 3 億元）",
    sortValue: 300,
  },
  M4: {
    range: "HK$300M – $400M",
    descZh: "DEVB M4 級（估計造價 3 億至 4 億元）",
    sortValue: 400,
  },
  M5: {
    range: "> HK$400M",
    descZh: "DEVB M5 級（估計造價 4 億元以上）",
    sortValue: 450,
  },
};

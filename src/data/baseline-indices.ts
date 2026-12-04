import { CostIndexSeries, IndexDataPoint, IndexSourceGroup } from "@/types/radar";

/**
 * Verified 12-month official Hong Kong Census & Statistics Department (C&SD)
 * and Architectural Services Department (ArchSD) reference window (2025-09 to 2026-08).
 * Used as verified baseline before live C&SD / ArchSD sync updates the series.
 */
export const VERIFIED_BASELINE_MONTHS: string[] = [
  "2025-09",
  "2025-10",
  "2025-11",
  "2025-12",
  "2026-01",
  "2026-02",
  "2026-03",
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface IndexSeriesSeed {
  id: string;
  code: string;
  nameZh: string;
  nameEn: string;
  sourceGroup: IndexSourceGroup;
  sourceLabel: string;
  unit: string;
  baseInfo: string;
  color: string;
  values: number[]; // exactly 12 chronological points aligned to VERIFIED_BASELINE_MONTHS
  sourceUrl: string;
}

const INDEX_SEEDS: IndexSeriesSeed[] = [
  // 1. C&SD Table 615-21002: Index numbers of the costs of materials used in public sector construction projects
  {
    id: "csd-e052-rebar",
    code: "615-21002-SR",
    nameZh: "鋼筋成本指數",
    nameEn: "Steel Reinforcement Cost Index (C&SD 615-21002)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 615-21002",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營建築工程）",
    color: "#0284C7",
    values: [69.2, 69.1, 68.8, 68.9, 70.1, 69.9, 71.9, 73.9, 75.0, 75.0, 74.4, 73.9],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002",
  },
  {
    id: "csd-e052-cement",
    code: "615-21002-CEMENT",
    nameZh: "波特蘭水泥 (普通)",
    nameEn: "Ordinary Portland Cement Cost Index (C&SD 615-21002)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 615-21002",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營建築工程）",
    color: "#2563EB",
    values: [108.3, 107.9, 107.9, 107.7, 103.8, 103.8, 103.0, 103.2, 103.2, 103.2, 103.6, 103.1],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002",
  },
  {
    id: "csd-e052-concrete",
    code: "615-21002-RMC",
    nameZh: "預拌混凝土成本指數",
    nameEn: "Ready-Mixed Concrete Cost Index (C&SD 615-21002)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 615-21002",
    unit: "指數點",
    baseInfo: "基期 2025年4月 = 100（公營建築工程）",
    color: "#0891B2",
    values: [98.0, 98.8, 96.1, 96.7, 96.5, 97.3, 97.2, 97.3, 96.4, 94.6, 94.1, 93.1],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002",
  },
  {
    id: "csd-e052-diesel",
    code: "615-21002-DIESEL",
    nameZh: "柴油成本指數",
    nameEn: "Diesel Fuel Cost Index (C&SD 615-21002)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 615-21002",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營建築工程）",
    color: "#64748B",
    values: [154.3, 155.4, 157.5, 158.7, 157.9, 159.2, 177.7, 196.6, 177.9, 172.5, 188.8, 196.5],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002",
  },
  {
    id: "csd-e052-copper",
    code: "615-21002-COPPERP",
    nameZh: "銅喉成本指數",
    nameEn: "Copper Pipes Cost Index (C&SD 615-21002)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 615-21002",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營建築工程）",
    color: "#EA580C",
    values: [116.3, 118.0, 118.6, 120.9, 132.1, 134.9, 134.3, 145.4, 146.9, 146.9, 146.9, 150.0],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002",
  },
  {
    id: "csd-e052-bitumen",
    code: "615-21002-BIT",
    nameZh: "瀝青成本指數",
    nameEn: "Bitumen Cost Index (C&SD 615-21002)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 615-21002",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營建築工程）",
    color: "#334155",
    values: [121.3, 123.1, 123.8, 123.6, 122.5, 122.7, 122.5, 122.7, 123.8, 123.5, 122.5, 123.6],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002",
  },
  {
    id: "csd-e052-glass",
    code: "615-21002-GLASS",
    nameZh: "玻璃成本指數",
    nameEn: "Glass Cost Index (C&SD 615-21002)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 615-21002",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營建築工程）",
    color: "#0EA5E9",
    values: [124.2, 124.2, 124.2, 124.2, 124.2, 126.3, 126.3, 124.2, 124.2, 124.2, 124.2, 124.2],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002",
  },
  {
    id: "csd-e052-gms",
    code: "615-21002-GMS",
    nameZh: "鍍鋅軟鋼成本指數",
    nameEn: "Galvanised Mild Steel Cost Index (C&SD 615-21002)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 615-21002",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營建築工程）",
    color: "#6366F1",
    values: [86.1, 85.7, 85.7, 85.7, 87.9, 88.7, 88.9, 92.8, 93.3, 93.3, 93.3, 93.3],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21002",
  },

  // 2. ArchSD Building Works Tender Price Index (BWTPI / BPI) & BSTPI
  {
    id: "archsd-bpi",
    code: "ARCHSD-BWTPI",
    nameZh: "建築署建築工程投標價格指數 (BWTPI / BPI)",
    nameEn: "ArchSD Building Works Tender Price Index (BWTPI)",
    sourceGroup: "ARCHSD_BPI",
    sourceLabel: "建築署 ArchSD BWTPI",
    unit: "指數點",
    baseInfo: "基期 1970 Q1 = 100（按季公布，最新 2026 Q2 = 1836）",
    color: "#D97706",
    values: [1855, 1836, 1836, 1836, 1836, 1836, 1836, 1836, 1836, 1836, 1836, 1836],
    sourceUrl: "https://www.archsd.gov.hk/tc/reports/building-works-tender-price-index.html",
  },
  {
    id: "archsd-bsi",
    code: "ARCHSD-BSTPI",
    nameZh: "建築署屋宇設備投標價格指數 (BSTPI)",
    nameEn: "ArchSD Building Services Tender Price Index (BSTPI)",
    sourceGroup: "ARCHSD_BPI",
    sourceLabel: "建築署 ArchSD BSTPI",
    unit: "指數點",
    baseInfo: "基期 1989 Q4 = 100（按季公布，最新 2026 Q2 = 278）",
    color: "#F59E0B",
    values: [281, 277, 277, 277, 277, 277, 277, 278, 278, 278, 278, 278],
    sourceUrl: "https://www.archsd.gov.hk/tc/reports/the-building-services-tender-price-index.html",
  },

  // 3. C&SD Table 615-21001: Costs of Labour Index (公營建築工程工資成本指數)
  {
    id: "csd-labour-bc",
    code: "615-21001-BC",
    nameZh: "綜合工資指數 (建築合約)",
    nameEn: "Composite Labour Cost Index - Building Contracts (C&SD 615-21001)",
    sourceGroup: "CSD_LABOUR_INDEX",
    sourceLabel: "政府統計處表 615-21001",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營建築合約）",
    color: "#10B981",
    values: [112.3, 111.9, 111.3, 110.9, 110.9, 110.8, 111.6, 111.4, 111.7, 112.1, 112.4, 112.4],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21001",
  },
  {
    id: "csd-labour-ce",
    code: "615-21001-CE",
    nameZh: "綜合工資指數 (土木工程合約)",
    nameEn: "Composite Labour Cost Index - Civil Engineering (C&SD 615-21001)",
    sourceGroup: "CSD_LABOUR_INDEX",
    sourceLabel: "政府統計處表 615-21001",
    unit: "指數點",
    baseInfo: "基期 2021年4月 = 100（公營土木工程合約）",
    color: "#0D9488",
    values: [116.5, 117.3, 117.2, 116.7, 117.2, 116.1, 117.5, 117.9, 117.8, 117.1, 117.5, 117.8],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=615-21001",
  },

  // 4. C&SD Table 220-20001: Monthly Average Daily Wages of Workers Engaged in Public Sector Construction Projects
  {
    id: "cic-wage-barbender",
    code: "220-20001-BARBENDER",
    nameZh: "鋼筋屈紮工 (紮鐵工)",
    nameEn: "Bar Bender and Fixer (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#059669",
    values: [2310.3, 2298.3, 2287.9, 2278.6, 2286.8, 2293.2, 2303.7, 2326.4, 2347.8, 2351.7, 2369.3, 2353.4],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-formwork",
    code: "220-20001-FORMWORK",
    nameZh: "木模板工 (釘板工)",
    nameEn: "Carpenter (Formwork) (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#0D9488",
    values: [1979.0, 1930.9, 1899.6, 1900.6, 1915.5, 1921.4, 1938.4, 1935.4, 1960.1, 1954.3, 1974.9, 1954.9],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-concretor",
    code: "220-20001-CONCRETOR",
    nameZh: "混凝土工 (落石屎)",
    nameEn: "Concretor (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#0284C7",
    values: [1795.2, 1785.2, 1779.4, 1790.3, 1779.0, 1795.9, 1794.9, 1805.2, 1811.2, 1819.4, 1810.2, 1838.8],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-heavy-plant",
    code: "220-20001-PLANT-HVY",
    nameZh: "機械設備操作工 (重型)",
    nameEn: "Plant & Equipment Operator (Heavy) (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#7C3AED",
    values: [1665.0, 1668.4, 1666.0, 1657.4, 1667.9, 1674.9, 1656.9, 1672.8, 1679.3, 1677.1, 1682.8, 1667.3],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-welder",
    code: "220-20001-WELDER",
    nameZh: "結構鋼材焊接工",
    nameEn: "Structural Steel Welder (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#DC2626",
    values: [1626.4, 1597.5, 1623.7, 1652.0, 1676.1, 1685.7, 1695.3, 1716.9, 1744.4, 1733.6, 1658.2, 1648.1],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-plumber",
    code: "220-20001-PLUMBER",
    nameZh: "水喉工",
    nameEn: "Plumber (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#2563EB",
    values: [1575.7, 1566.1, 1542.4, 1539.8, 1525.1, 1507.8, 1519.5, 1531.0, 1536.5, 1531.2, 1538.8, 1531.9],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-electrical",
    code: "220-20001-ELEC",
    nameZh: "電氣裝配工 (包括電工)",
    nameEn: "Electrical Fitter (incl. Electrician) (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#4F46E5",
    values: [1437.4, 1433.7, 1431.4, 1416.7, 1406.5, 1396.3, 1415.4, 1407.7, 1416.3, 1440.5, 1451.2, 1469.3],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-scaffolder",
    code: "220-20001-SCAFFOLD",
    nameZh: "棚架工",
    nameEn: "Scaffolder (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#D97706",
    values: [1463.9, 1490.1, 1469.1, 1474.9, 1450.7, 1433.6, 1463.5, 1467.9, 1451.2, 1467.1, 1451.4, 1461.7],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-plasterer",
    code: "220-20001-PLASTERER",
    nameZh: "批盪工",
    nameEn: "Plasterer (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#DB2777",
    values: [1430.4, 1402.2, 1399.5, 1409.4, 1392.3, 1411.8, 1392.7, 1357.2, 1334.8, 1327.1, 1310.0, 1321.0],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
  {
    id: "cic-wage-general",
    code: "220-20001-GENERAL",
    nameZh: "普通工人 (雜工)",
    nameEn: "General Workers (C&SD 220-20001)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "政府統計處表 220-20001",
    unit: "HK$/日",
    baseInfo: "公營建築工程總承建商申報平均每日工資",
    color: "#64748B",
    values: [1209.5, 1216.2, 1208.3, 1199.4, 1206.1, 1197.3, 1214.8, 1214.7, 1218.6, 1218.2, 1224.8, 1224.0],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=220-20001",
  },
];

export function buildBaselineIndices(referenceDate = new Date()): CostIndexSeries[] {
  const months = VERIFIED_BASELINE_MONTHS;
  const nowIso = referenceDate.toISOString();

  return INDEX_SEEDS.map((seed) => {
    const points: IndexDataPoint[] = months.map((month, idx) => ({
      month,
      value: seed.values[idx],
    }));

    const first = points[0].value;
    const prev = points[points.length - 2].value;
    const latest = points[points.length - 1].value;

    const momChangePct = round2(((latest - prev) / prev) * 100);
    const yoyChangePct = round2(((latest - first) / first) * 100);

    return {
      id: seed.id,
      code: seed.code,
      nameZh: seed.nameZh,
      nameEn: seed.nameEn,
      sourceGroup: seed.sourceGroup,
      sourceLabel: seed.sourceLabel,
      unit: seed.unit,
      baseInfo: seed.baseInfo,
      color: seed.color,
      points,
      latestValue: latest,
      previousValue: prev,
      momChangePct,
      yoyChangePct,
      sourceUrl: seed.sourceUrl,
      sourceMode: "fallback",
      updatedAt: nowIso,
    };
  });
}

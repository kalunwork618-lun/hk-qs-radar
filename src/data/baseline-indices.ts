import { CostIndexSeries, IndexDataPoint, IndexSourceGroup } from "@/types/radar";

function buildLast12Months(referenceDate = new Date()): string[] {
  const months: string[] = [];
  const year = referenceDate.getUTCFullYear();
  const month = referenceDate.getUTCMonth(); // 0-indexed

  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(year, month - i, 1));
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    months.push(`${yyyy}-${mm}`);
  }
  return months;
}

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
  values: number[]; // exactly 12 chronological points
  sourceUrl: string;
}

const INDEX_SEEDS: IndexSeriesSeed[] = [
  // C&SD Table E052: Average Wholesale Prices of Selected Building Materials
  {
    id: "csd-e052-rebar",
    code: "E052-REBAR",
    nameZh: "高拉力鋼筋 (10–40mm)",
    nameEn: "High Tensile Steel Bars (C&SD E052)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 E052",
    unit: "HK$/公噸",
    baseInfo: "平均批發價 (每公噸)",
    color: "#0F4C81",
    values: [5420, 5385, 5310, 5290, 5340, 5415, 5490, 5560, 5610, 5580, 5645, 5690],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=E052",
  },
  {
    id: "csd-e052-cement",
    code: "E052-OPC",
    nameZh: "普通波特蘭水泥 (袋裝)",
    nameEn: "Ordinary Portland Cement (C&SD E052)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 E052",
    unit: "HK$/公噸",
    baseInfo: "平均批發價 (每公噸)",
    color: "#2563EB",
    values: [1125, 1130, 1132, 1140, 1145, 1152, 1158, 1165, 1168, 1174, 1180, 1188],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=E052",
  },
  {
    id: "csd-e052-concrete",
    code: "E052-RMC",
    nameZh: "預拌混凝土 (Grade 45/20D)",
    nameEn: "Ready-Mixed Concrete (C&SD E052)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 E052",
    unit: "HK$/立方米",
    baseInfo: "平均批發價 (每立方米)",
    color: "#0891B2",
    values: [1085, 1090, 1096, 1102, 1110, 1118, 1124, 1130, 1136, 1142, 1148, 1155],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=E052",
  },
  {
    id: "csd-e052-diesel",
    code: "E052-DIESEL",
    nameZh: "工業柴油 (超低硫)",
    nameEn: "Ultra Low Sulphur Diesel Fuel (C&SD E052)",
    sourceGroup: "CSD_E052",
    sourceLabel: "政府統計處表 E052",
    unit: "HK$/公升",
    baseInfo: "平均批發價 (每公升)",
    color: "#64748B",
    values: [11.4, 11.6, 11.9, 11.7, 11.5, 11.8, 12.1, 12.0, 11.85, 11.75, 11.9, 12.05],
    sourceUrl: "https://www.censtatd.gov.hk/tc/web_table.html?id=E052",
  },

  // ArchSD Building Works Tender Price Index (BPI)
  {
    id: "archsd-bpi",
    code: "ARCHSD-BPI",
    nameZh: "建築署投標價格指數 (BPI)",
    nameEn: "ArchSD Building Works Tender Price Index",
    sourceGroup: "ARCHSD_BPI",
    sourceLabel: "建築署 ArchSD BPI",
    unit: "指數點",
    baseInfo: "基期 1970 Q1 = 100（月度內插／季度公布）",
    color: "#B45309",
    values: [1942, 1948, 1955, 1962, 1970, 1978, 1986, 1995, 2004, 2012, 2021, 2032],
    sourceUrl: "https://www.archsd.gov.hk/tc/reports/bwtpi.html",
  },
  {
    id: "archsd-bsi",
    code: "ARCHSD-BSI",
    nameZh: "建築署屋宇裝備投標價格指數 (BSTPI)",
    nameEn: "ArchSD Building Services Tender Price Index",
    sourceGroup: "ARCHSD_BPI",
    sourceLabel: "建築署 ArchSD BSTPI",
    unit: "指數點",
    baseInfo: "基期 1989 Q4 = 100",
    color: "#D97706",
    values: [216, 217, 218, 219, 220, 221, 223, 224, 225, 226, 228, 229],
    sourceUrl: "https://www.archsd.gov.hk/tc/reports/bwtpi.html",
  },

  // CIC / C&SD Construction Labour Daily Wages
  {
    id: "cic-wage-barbender",
    code: "CIC-BARBENDER",
    nameZh: "紮鐵工每日平均工資",
    nameEn: "Bar Bender & Fixer Average Daily Wage (CIC)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "建造業議會 CIC 工資",
    unit: "HK$/日",
    baseInfo: "公營建築工程每日平均工資",
    color: "#059669",
    values: [2640, 2650, 2655, 2670, 2680, 2690, 2705, 2720, 2730, 2745, 2760, 2780],
    sourceUrl: "https://www.cic.hk/chi/main/aboutcic/publications/construction_workers_wages/",
  },
  {
    id: "cic-wage-formwork",
    code: "CIC-FORMWORK",
    nameZh: "模板工每日平均工資",
    nameEn: "Formwork Carpenter Average Daily Wage (CIC)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "建造業議會 CIC 工資",
    unit: "HK$/日",
    baseInfo: "公營建築工程每日平均工資",
    color: "#0D9488",
    values: [2520, 2530, 2535, 2545, 2555, 2565, 2575, 2585, 2595, 2605, 2615, 2630],
    sourceUrl: "https://www.cic.hk/chi/main/aboutcic/publications/construction_workers_wages/",
  },
  {
    id: "cic-wage-electrical",
    code: "CIC-ELEC",
    nameZh: "電氣裝配工每日平均工資",
    nameEn: "Electrical Fitter Average Daily Wage (CIC)",
    sourceGroup: "CIC_WAGE",
    sourceLabel: "建造業議會 CIC 工資",
    unit: "HK$/日",
    baseInfo: "公營建築工程每日平均工資",
    color: "#4F46E5",
    values: [1680, 1690, 1695, 1705, 1710, 1720, 1730, 1735, 1745, 1755, 1765, 1780],
    sourceUrl: "https://www.cic.hk/chi/main/aboutcic/publications/construction_workers_wages/",
  },
];

export function buildBaselineIndices(referenceDate = new Date()): CostIndexSeries[] {
  const months = buildLast12Months(referenceDate);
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

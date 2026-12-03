import { DepartmentCode, TenderCoordinates, TenderItem } from "@/types/radar";

interface HkPlaceRule {
  keywords: string[];
  lat: number;
  lng: number;
  districtZh: string;
  isTerritoryWide?: boolean;
}

/**
 * Curated Hong Kong districts, new development areas, and public works corridors.
 * Ordered from most specific landmarks/NDAs to broader regions.
 */
const HK_PLACE_RULES: HkPlaceRule[] = [
  // Specific major public works sites & NDAs
  { keywords: ["啟德", "kai tak"], lat: 22.3275, lng: 114.2055, districtZh: "九龍城 · 啟德" },
  { keywords: ["古洞北", "古洞", "kwu tung"], lat: 22.5138, lng: 114.1045, districtZh: "北區 · 古洞北" },
  { keywords: ["新田", "河套", "san tin", "lok ma chau"], lat: 22.5092, lng: 114.0755, districtZh: "元朗 · 新田／河套" },
  { keywords: ["洪水橋", "廈村", "hung shui kiu"], lat: 22.4352, lng: 113.9975, districtZh: "元朗 · 洪水橋" },
  { keywords: ["掃管笏", "大欖涌", "so kwun wat", "tai lam"], lat: 22.3712, lng: 114.0008, districtZh: "屯門 · 掃管笏" },
  { keywords: ["女婆山", "沙田污水", "sha tin sewage"], lat: 22.3982, lng: 114.2156, districtZh: "沙田 · 女婆山岩洞" },
  { keywords: ["摩士公園", "黃大仙", "wong tai sin"], lat: 22.3418, lng: 114.1932, districtZh: "黃大仙區" },
  { keywords: ["將軍澳", "調景嶺", "137 區", "tseung kwan o"], lat: 22.2775, lng: 114.2748, districtZh: "西貢 · 將軍澳" },
  { keywords: ["東涌", "tung chung"], lat: 22.2932, lng: 113.9518, districtZh: "離島 · 東涌東" },
  { keywords: ["打鼓嶺", "坪輋", "ta kwu ling"], lat: 22.5365, lng: 114.1565, districtZh: "北區 · 打鼓嶺" },
  { keywords: ["上水", "粉嶺", "sheung shui", "fanling"], lat: 22.4995, lng: 114.1325, districtZh: "北區 · 上水／粉嶺" },
  { keywords: ["深水埗", "長沙灣", "石硤尾", "sham shui po", "cheung sha wan"], lat: 22.3348, lng: 114.1592, districtZh: "深水埗區" },
  { keywords: ["屯門", "tuen mun"], lat: 22.4112, lng: 113.9788, districtZh: "屯門區" },
  { keywords: ["西貢", "sai kung"], lat: 22.3818, lng: 114.2712, districtZh: "西貢區" },
  { keywords: ["沙田", "馬鞍山", "sha tin", "ma on shan"], lat: 22.3814, lng: 114.1888, districtZh: "沙田區" },
  { keywords: ["觀塘", "九龍灣", "kwun tong", "kowloon bay"], lat: 22.3132, lng: 114.2258, districtZh: "觀塘區" },
  { keywords: ["元朗", "天水圍", "yuen long", "tin shui wai"], lat: 22.4445, lng: 114.0222, districtZh: "元朗區" },
  { keywords: ["大埔", "tai po"], lat: 22.4508, lng: 114.1642, districtZh: "大埔區" },
  { keywords: ["荃灣", "tsuen wan"], lat: 22.3707, lng: 114.1113, districtZh: "荃灣區" },
  { keywords: ["葵青", "葵涌", "青衣", "kwai chung", "tsing yi"], lat: 22.3548, lng: 114.1265, districtZh: "葵青區" },
  { keywords: ["油尖旺", "旺角", "尖沙咀", "九龍西", "kowloon west", "yau tsim mong"], lat: 22.3193, lng: 114.1694, districtZh: "九龍西" },
  { keywords: ["九龍東", "九龍", "kowloon"], lat: 22.3264, lng: 114.1865, districtZh: "九龍區" },
  { keywords: ["大嶼山", "赤鱲角", "機場", "lantau", "airport"], lat: 22.2885, lng: 113.9385, districtZh: "大嶼山" },
  { keywords: ["中環", "金鐘", "灣仔", "central", "admiralty", "wan chai"], lat: 22.2804, lng: 114.1658, districtZh: "中西區／灣仔" },
  { keywords: ["柴灣", "筲箕灣", "東區", "chai wan", "eastern"], lat: 22.2768, lng: 114.2262, districtZh: "港島東區" },
  { keywords: ["香港仔", "南區", "aberdeen", "southern"], lat: 22.2478, lng: 114.1558, districtZh: "港島南區" },
  { keywords: ["香港島", "港島", "hong kong island"], lat: 22.2792, lng: 114.1715, districtZh: "香港島" },
  { keywords: ["離島", "islands"], lat: 22.2615, lng: 114.0285, districtZh: "離島區" },
  { keywords: ["新界東", "nt east"], lat: 22.4152, lng: 114.2125, districtZh: "新界東" },
  { keywords: ["新界北", "北部都會區", "north new territories", "northern metropolis"], lat: 22.5055, lng: 114.1185, districtZh: "新界北" },
  { keywords: ["新界西", "nt west"], lat: 22.4125, lng: 114.0155, districtZh: "新界西" },
];

/**
 * Fallback headquarters / regional office anchor per department when a tender is territory-wide.
 */
const DEPARTMENT_HQ_COORDS: Record<DepartmentCode, TenderCoordinates> = {
  DevB: { lat: 22.2809, lng: 114.1656, districtZh: "金鐘 · 政府總部（全港跨部門）", isTerritoryWide: true },
  ArchSD: { lat: 22.2782, lng: 114.1642, districtZh: "金鐘 · 建築署總部（全港）", isTerritoryWide: true },
  HA: { lat: 22.3178, lng: 114.1812, districtZh: "何文田 · 房委會總部（全港）", isTerritoryWide: true },
  DSD: { lat: 22.2798, lng: 114.1731, districtZh: "灣仔 · 渠務署總部（全港）", isTerritoryWide: true },
  CEDD: { lat: 22.3188, lng: 114.1782, districtZh: "何文田 · 土木工程拓展署（全港）", isTerritoryWide: true },
  HyD: { lat: 22.3196, lng: 114.1795, districtZh: "何文田 · 路政署總部（全港）", isTerritoryWide: true },
  WSD: { lat: 22.2804, lng: 114.1734, districtZh: "灣仔 · 水務署總部（全港）", isTerritoryWide: true },
};

/**
 * Automatically resolves accurate Hong Kong WGS-84 coordinates for any TenderItem,
 * using explicit coordinates first, then matching HK landmarks/districts from location & title,
 * and finally falling back to the department HQ coordinate for territory-wide contracts.
 */
export function resolveTenderCoordinates(tender: TenderItem): TenderCoordinates {
  if (tender.coordinates) {
    return tender.coordinates;
  }

  const combined = `${tender.location} ${tender.title} ${tender.titleEn}`.toLowerCase();
  for (const rule of HK_PLACE_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw.toLowerCase()))) {
      return {
        lat: rule.lat,
        lng: rule.lng,
        districtZh: rule.districtZh,
        isTerritoryWide: rule.isTerritoryWide,
      };
    }
  }

  return DEPARTMENT_HQ_COORDS[tender.department] ?? {
    lat: 22.3193,
    lng: 114.1694,
    districtZh: "香港特別行政區",
    isTerritoryWide: true,
  };
}

/**
 * Adds tiny deterministic radial spacing (~250m) if multiple tenders share identical coordinates
 * so every pin remains individually clickable on the Hong Kong map.
 */
export function resolveAllTenderPins(
  tenders: TenderItem[]
): Array<{ tender: TenderItem; coords: TenderCoordinates; lat: number; lng: number }> {
  const bucketCounts = new Map<string, number>();

  return tenders.map((tender) => {
    const coords = resolveTenderCoordinates(tender);
    const key = `${coords.lat.toFixed(3)},${coords.lng.toFixed(3)}`;
    const idx = bucketCounts.get(key) ?? 0;
    bucketCounts.set(key, idx + 1);

    if (idx === 0) {
      return { tender, coords, lat: coords.lat, lng: coords.lng };
    }

    const angle = (idx * 137.5 * Math.PI) / 180;
    const radius = 0.0028 * Math.ceil(idx / 6);
    return {
      tender,
      coords,
      lat: coords.lat + Math.sin(angle) * radius,
      lng: coords.lng + Math.cos(angle) * radius,
    };
  });
}

export const HK_MAP_DEFAULT_CENTER: [number, number] = [22.352, 114.135];
export const HK_MAP_DEFAULT_ZOOM = 11;

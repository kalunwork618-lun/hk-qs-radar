import {
  DepartmentCode,
  TenderCoordinates,
  TenderGeoPrecision,
  TenderItem,
} from "@/types/radar";

const METERS_PER_DEG_LAT = 111_320;

/**
 * Generates a closed GeoJSON LinearRing ([lng, lat][]) representing a realistically oriented
 * rectangular site boundary centered at (lat, lng).
 */
export function createRectSitePolygon(
  lat: number,
  lng: number,
  widthMeters: number,
  heightMeters: number,
  bearingDeg = 0
): Array<[number, number]> {
  const rad = (bearingDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);

  const halfW = widthMeters / 2;
  const halfH = heightMeters / 2;
  const corners: Array<[number, number]> = [
    [-halfW, halfH],
    [halfW, halfH],
    [halfW, -halfH],
    [-halfW, -halfH],
  ];

  const ring: Array<[number, number]> = corners.map(([x, y]) => {
    const rx = x * cosR - y * sinR;
    const ry = x * sinR + y * cosR;
    const ptLng = Number((lng + rx / metersPerDegLng).toFixed(6));
    const ptLat = Number((lat + ry / METERS_PER_DEG_LAT).toFixed(6));
    return [ptLng, ptLat];
  });

  ring.push(ring[0]);
  return ring;
}

/**
 * Generates a closed GeoJSON LinearRing ([lng, lat][]) buffering a linear infrastructure
 * alignment (highway, bridge, transit corridor) given centerline points in [lat, lng].
 */
export function createCorridorPolygon(
  centerline: Array<[number, number]>,
  halfWidthMeters: number
): Array<[number, number]> {
  if (centerline.length < 2) {
    const [lat, lng] = centerline[0] ?? [22.3193, 114.1694];
    return createRectSitePolygon(lat, lng, halfWidthMeters * 2, halfWidthMeters * 2, 0);
  }

  const refLat = centerline[0][0];
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.cos((refLat * Math.PI) / 180);

  const leftSide: Array<[number, number]> = [];
  const rightSide: Array<[number, number]> = [];

  for (let i = 0; i < centerline.length; i++) {
    const prev = centerline[Math.max(0, i - 1)];
    const next = centerline[Math.min(centerline.length - 1, i + 1)];
    const dx = (next[1] - prev[1]) * metersPerDegLng;
    const dy = (next[0] - prev[0]) * METERS_PER_DEG_LAT;
    const len = Math.hypot(dx, dy) || 1;
    // Perpendicular unit vector in meters
    const nx = -dy / len;
    const ny = dx / len;

    const [lat, lng] = centerline[i];
    const leftLng = Number((lng + (nx * halfWidthMeters) / metersPerDegLng).toFixed(6));
    const leftLat = Number((lat + (ny * halfWidthMeters) / METERS_PER_DEG_LAT).toFixed(6));
    const rightLng = Number((lng - (nx * halfWidthMeters) / metersPerDegLng).toFixed(6));
    const rightLat = Number((lat - (ny * halfWidthMeters) / METERS_PER_DEG_LAT).toFixed(6));

    leftSide.push([leftLng, leftLat]);
    rightSide.push([rightLng, rightLat]);
  }

  const ring = [...leftSide, ...rightSide.reverse()];
  ring.push(ring[0]);
  return ring;
}

/**
 * Computes [[minLng, minLat], [maxLng, maxLat]] bounding box for a GeoJSON ring.
 */
export function computePolygonBounds(
  polygon: Array<[number, number]>
): [[number, number], [number, number]] {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  for (const [lng, lat] of polygon) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function getGeoPrecisionMeta(precision?: TenderGeoPrecision): {
  labelZh: string;
  shortZh: string;
  tone: "emerald" | "sky" | "slate" | "amber";
} {
  switch (precision) {
    case "exact_site":
      return { labelZh: "精準工地位置", shortZh: "精準工地", tone: "emerald" };
    case "corridor":
      return { labelZh: "工程走廊範圍", shortZh: "工程走廊", tone: "sky" };
    case "district":
      return { labelZh: "分區合約範圍", shortZh: "分區合約", tone: "slate" };
    case "territory":
    default:
      return { labelZh: "全港性／部門總部", shortZh: "全港性合約", tone: "amber" };
  }
}

interface HkExactSiteRule {
  /** Keywords matched against whitespace-stripped lowercase combined text (tenderRef + location + title + titleEn) */
  keywords: string[];
  lat: number;
  lng: number;
  districtZh: string;
  siteNameZh: string;
  precision: "exact_site" | "corridor";
  sitePolygon: Array<[number, number]>;
  siteAreaHa: number;
}

/**
 * Google Maps-verified Hong Kong public works site registry with pinpoint WGS-84
 * building/facility coordinates (!3d/!4d pins) and scaled Site Area / Corridor polygons.
 * Ordered from most specific site/facility to broader development areas.
 */
const HK_EXACT_SITE_RULES: HkExactSiteRule[] = [
  // ---- ArchSD Exact Facilities (Google Maps Verified) ----
  {
    keywords: ["摩士公園(三號公園)", "摩士公園三號公園", "4號足球場", "morsepark(parkno.3)", "rfp801"],
    lat: 22.338063,
    lng: 114.191962,
    districtZh: "黃大仙 · 摩士公園（三號公園）",
    siteNameZh: "橫頭磡鳳舞街40號 · 摩士公園（三號公園）4號足球場",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.338063, 114.191962, 115, 80, -14),
    siteAreaHa: 0.92,
  },
  {
    keywords: ["摩士公園", "morsepark"],
    lat: 22.339386,
    lng: 114.190437,
    districtZh: "黃大仙 · 摩士公園",
    siteNameZh: "橫頭磡鳳舞街40號 · 摩士公園（三號公園）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.339386, 114.190437, 185, 125, -14),
    siteAreaHa: 2.31,
  },
  {
    keywords: ["沙頭角口岸", "沙頭角管制站", "shataukokcontrolpoint", "ssr504"],
    lat: 22.550075,
    lng: 114.227872,
    districtZh: "北區 · 沙頭角口岸",
    siteNameZh: "沙頭角邊境管制站（沙頭角口岸重建用地）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.550075, 114.227872, 240, 175, 25),
    siteAreaHa: 4.2,
  },
  {
    keywords: ["葵涌醫院", "kwaichunghospital", "ssr506"],
    lat: 22.342909,
    lng: 114.133673,
    districtZh: "葵青 · 葵涌醫院",
    siteNameZh: "新界葵涌醫院路3-15號 · 葵涌醫院重建範圍",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.342909, 114.133673, 270, 195, 18),
    siteAreaHa: 5.27,
  },
  {
    keywords: ["北盛街公廁", "大埔北盛街", "pakshingstreet", "rfp807"],
    lat: 22.44931,
    lng: 114.163034,
    districtZh: "大埔 · 北盛街",
    siteNameZh: "大埔北盛街公廁連浴室地盤",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.44931, 114.163034, 34, 24, 15),
    siteAreaHa: 0.08,
  },
  {
    keywords: ["八鄉少年警訊", "少年警訊永久活動中心", "jpc@patheung", "rfp806"],
    lat: 22.456473,
    lng: 114.098171,
    districtZh: "元朗八鄉 · 少訊中心",
    siteNameZh: "八鄉粉錦公路123號 · 少年警訊永久活動中心暨綜合訓練營",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.456473, 114.098171, 200, 145, 30),
    siteAreaHa: 2.9,
  },
  {
    keywords: ["長洲山頂道公廁", "長洲山頂道", "cheungchaupeakroad", "rfp803"],
    lat: 22.207435,
    lng: 114.0304,
    districtZh: "離島 · 長洲山頂道",
    siteNameZh: "長洲山頂道58Y號 · 公廁及浴室地盤",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.207435, 114.0304, 30, 22, 10),
    siteAreaHa: 0.07,
  },
  {
    keywords: ["古洞北第29區", "kwutungnortharea29", "ssr501"],
    lat: 22.502736,
    lng: 114.102425,
    districtZh: "北區 · 古洞北第29區",
    siteNameZh: "古洞北新發展區第29區（近古洞站）· 聯用綜合大樓用地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.502736, 114.102425, 175, 140, 12),
    siteAreaHa: 2.45,
  },
  {
    keywords: ["第57b區垃圾收集站", "東涌新市鎮擴展第57b區", "area57b", "ssp509"],
    lat: 22.297489,
    lng: 113.958868,
    districtZh: "離島 · 東涌東第57B區",
    siteNameZh: "東涌新市鎮擴展（東）第57B區（近東涌東站）· 垃圾收集站",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.297489, 113.958868, 72, 52, 20),
    siteAreaHa: 0.37,
  },
  {
    keywords: ["東涌東第89區", "第89區", "東涌新市鎮擴展區（東）新建30班小學", "area89"],
    lat: 22.2962,
    lng: 113.9574,
    districtZh: "離島 · 東涌東第89區",
    siteNameZh: "東涌新市鎮擴展（東）第89區 · 小學校舍用地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.2962, 113.9574, 95, 75, 18),
    siteAreaHa: 0.71,
  },
  {
    keywords: ["啟德第1f區", "啟德發展區新社區綜合大樓", "kaitakarea1f"],
    lat: 22.331046,
    lng: 114.198096,
    districtZh: "九龍城 · 啟德第1F區",
    siteNameZh: "九龍啟德發展區第1F區 · 社區綜合大樓用地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.331046, 114.198096, 125, 95, -28),
    siteAreaHa: 1.19,
  },

  // ---- CEDD Exact Sites & NDAs (Google Maps Verified) ----
  {
    keywords: ["水口教育中心", "shuihaueducationcentre", "is/2026/01"],
    lat: 22.221824,
    lng: 113.914155,
    districtZh: "大嶼山 · 水口村",
    siteNameZh: "大嶼山南水口村 · 水口教育中心用地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.221824, 113.914155, 74, 54, 25),
    siteAreaHa: 0.4,
  },
  {
    keywords: ["荔枝窩碼頭", "laichiwopier", "cv/2026/06"],
    lat: 22.5297,
    lng: 114.262935,
    districtZh: "北區 · 荔枝窩碼頭",
    siteNameZh: "新界北區印洲塘 · 荔枝窩碼頭及海事工地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.5297, 114.262935, 92, 54, 40),
    siteAreaHa: 0.5,
  },
  {
    keywords: ["新慶路及康寶路", "新慶路", "康寶路", "sanhingroad", "cv/2026/04"],
    lat: 22.417746,
    lng: 113.979034,
    districtZh: "屯門 · 新慶路及康寶路",
    siteNameZh: "屯門新慶路及康寶路 · 工地平整及基建發展區",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.417746, 113.979034, 400, 280, 12),
    siteAreaHa: 11.2,
  },
  {
    keywords: ["屯門第54區", "tuenmunarea54"],
    lat: 22.41524,
    lng: 113.977126,
    districtZh: "屯門 · 第54區地盤",
    siteNameZh: "屯門第54區第3及4A號地盤（近欣田邨）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.41524, 113.977126, 220, 160, 15),
    siteAreaHa: 3.52,
  },
  {
    keywords: ["古洞南設立農業園", "古洞南農業園", "農業園第二期", "agriculturalparkphase2"],
    lat: 22.475814,
    lng: 114.100219,
    districtZh: "北區 · 古洞南農業園",
    siteNameZh: "古洞南蕉徑 · 農業園第二期首階段用地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.475814, 114.100219, 450, 330, -15),
    siteAreaHa: 14.85,
  },
  {
    keywords: ["古洞北新發展區", "古洞北", "kwutungnorth"],
    lat: 22.5038,
    lng: 114.104,
    districtZh: "北區 · 古洞北新發展區",
    siteNameZh: "北部都會區 · 古洞北新發展區工地範圍",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.5038, 114.104, 480, 340, 10),
    siteAreaHa: 16.3,
  },
  {
    keywords: ["新田科技城第一期第一階段(西)", "新田科技城", "santintechnopole", "nd/2026/04"],
    lat: 22.503153,
    lng: 114.081909,
    districtZh: "元朗 · 新田科技城（西）",
    siteNameZh: "北部都會區 · 新田科技城第一期第一階段（西）發展區",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.503153, 114.081909, 650, 520, 22),
    siteAreaHa: 33.8,
  },
  {
    keywords: ["天水圍西交匯處", "tinshuiwaiwestinterchange", "yl/2024/05"],
    lat: 22.440663,
    lng: 113.998739,
    districtZh: "元朗 · 天水圍西交匯處",
    siteNameZh: "元朗公路／洪天路 · 天水圍西交匯處重建工地（元朗南第二期）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.440663, 113.998739, 320, 230, 25),
    siteAreaHa: 7.36,
  },
  {
    keywords: ["將軍澳第67區", "橫跨唐賢街", "唐賢街", "area67", "ed/2026/01"],
    lat: 22.304233,
    lng: 114.256255,
    districtZh: "將軍澳 · 第67區（唐賢街）",
    siteNameZh: "將軍澳唐賢街30號 · 第67區聯用綜合大樓及行人天橋工地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.304233, 114.256255, 145, 115, 22),
    siteAreaHa: 1.67,
  },

  // ---- DevB Exact Sites (Google Maps Verified) ----
  {
    keywords: ["青衣先進建造業產業大樓", "先進建造業產業大樓", "青強街", "wt-002-25"],
    lat: 22.328684,
    lng: 114.092346,
    districtZh: "青衣南 · 青強街17號",
    siteNameZh: "青衣南青強街17號 · 先進建造業產業大樓用地（約3公頃）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.328684, 114.092346, 200, 150, -30),
    siteAreaHa: 3.0,
  },

  // ---- DSD Exact Treatment Plants & Pumping Stations (Google Maps Verified) ----
  {
    keywords: ["石湖墟淨水設施", "石湖墟污水處理廠", "shekwuhui", "de/2025/13", "de/2026/13", "de/2026/03"],
    lat: 22.511347,
    lng: 114.120206,
    districtZh: "北區上水 · 石湖墟淨水設施",
    siteNameZh: "上水祝運街 · 石湖墟淨水設施／污水處理廠",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.511347, 114.120206, 350, 290, -22),
    siteAreaHa: 10.15,
  },
  {
    keywords: ["水圍雨水泵房", "shuiwaistormwater", "de/2025/12"],
    lat: 22.445514,
    lng: 114.061316,
    districtZh: "元朗錦田 · 水圍雨水泵房",
    siteNameZh: "元朗錦田水頭／水尾村 · 水圍雨水泵房",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.445514, 114.061316, 48, 36, 5),
    siteAreaHa: 0.17,
  },
  {
    keywords: ["大埔污水處理廠", "taiposewagetreatmentworks", "de/2026/10", "de/2026/14"],
    lat: 22.457005,
    lng: 114.190604,
    districtZh: "大埔工業邨 · 大埔污水處理廠",
    siteNameZh: "大埔工業邨大貴街7號 · 大埔污水處理廠",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.457005, 114.190604, 420, 340, -18),
    siteAreaHa: 14.3,
  },
  {
    keywords: ["大埔大元污水泵房", "大元污水泵房", "taiyuen", "de/2026/12"],
    lat: 22.455165,
    lng: 114.172828,
    districtZh: "大埔 · 大元污水泵房",
    siteNameZh: "大埔汀角路／大元邨旁 · 大元污水泵房（3期及4期）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.455165, 114.172828, 52, 38, 12),
    siteAreaHa: 0.2,
  },
  {
    keywords: ["長沙灣污水泵房", "cheungshawansewagepumping", "de/2026/02"],
    lat: 22.331238,
    lng: 114.152008,
    districtZh: "深水埗 · 長沙灣污水泵房",
    siteNameZh: "長沙灣英華街8號 · 渠務大樓／長沙灣污水泵房",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.331238, 114.152008, 70, 52, -32),
    siteAreaHa: 0.36,
  },
  {
    keywords: ["亞公角污水泵房", "ahkungkok", "de/2025/06"],
    lat: 22.401625,
    lng: 114.215743,
    districtZh: "沙田馬鞍山 · 亞公角污水泵房",
    siteNameZh: "沙田亞公角村 · 亞公角污水泵房",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.401625, 114.215743, 54, 40, 38),
    siteAreaHa: 0.22,
  },
  {
    keywords: ["搬遷沙田污水處理廠往岩洞", "沙田污水處理廠搬遷往岩洞", "女婆山岩洞", "女婆山", "dc/2026/05"],
    lat: 22.404392,
    lng: 114.221745,
    districtZh: "沙田 · 女婆山岩洞工地",
    siteNameZh: "沙田女婆山岩洞 · 搬遷沙田污水處理廠工地範圍",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.404392, 114.221745, 420, 320, 25),
    siteAreaHa: 13.4,
  },
  {
    keywords: ["元朗南淨水設施", "yuenlongsoutheffluent", "dc/2026/03"],
    lat: 22.426945,
    lng: 114.022556,
    districtZh: "元朗南 · 淨水設施用地",
    siteNameZh: "元朗南公庵路 · 元朗南淨水設施工地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.426945, 114.022556, 210, 155, -10),
    siteAreaHa: 3.26,
  },
  {
    keywords: ["葵涌、土瓜灣和將軍澳基本污水處理廠", "土瓜灣基本污水處理廠", "dc/2026/07"],
    lat: 22.311647,
    lng: 114.191569,
    districtZh: "土瓜灣／葵涌／將軍澳 · 污水處理廠",
    siteNameZh: "土瓜灣基本污水處理廠（連同葵涌及將軍澳廠）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.311647, 114.191569, 130, 90, 20),
    siteAreaHa: 1.17,
  },

  // ---- HyD Exact Bridges, Interchanges & Engineering Corridors (Google Maps Verified) ----
  {
    keywords: ["青龍大橋", "青龍頭交匯處", "tsinglungbridge", "hy/2026/13"],
    lat: 22.345,
    lng: 114.0418,
    districtZh: "荃灣／大嶼山 · 十一號幹線青龍大橋",
    siteNameZh: "十一號幹線 · 青龍頭交匯處至北大嶼山青龍大橋走線",
    precision: "corridor",
    sitePolygon: createCorridorPolygon(
      [
        [22.363111, 114.047314],
        [22.3545, 114.0445],
        [22.345, 114.0418],
        [22.3352, 114.0388],
        [22.325465, 114.035934],
      ],
      115
    ),
    siteAreaHa: 88.0,
  },
  {
    keywords: ["北大嶼山交匯處", "northlantauinterchange"],
    lat: 22.325465,
    lng: 114.035934,
    districtZh: "北大嶼山 · 十一號幹線交匯處",
    siteNameZh: "十一號幹線 · 北大嶼山交匯處工地（竹篙灣公路）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.325465, 114.035934, 380, 240, -20),
    siteAreaHa: 9.12,
  },
  {
    keywords: ["掃管笏連接路", "掃管笏", "sokwunwatlink"],
    lat: 22.3697,
    lng: 114.0106,
    districtZh: "屯門 · 十一號幹線掃管笏連接路",
    siteNameZh: "十一號幹線 · 掃管笏至大欖涌連接路及高架橋走線",
    precision: "corridor",
    sitePolygon: createCorridorPolygon(
      [
        [22.375344, 113.998572],
        [22.3716, 114.0068],
        [22.3678, 114.0148],
        [22.364121, 114.02271],
      ],
      95
    ),
    siteAreaHa: 54.0,
  },
  {
    keywords: ["東九龍智慧綠色集體運輸系統", "東九龍智慧綠色", "smartandgreenmasstransitsystemineastkowloon", "hyrd1/2026"],
    lat: 22.319488,
    lng: 114.231916,
    districtZh: "東九龍 · 智慧綠色集體運輸系統走線",
    siteNameZh: "彩虹東 → 彩雲 → 順利 → 順安 → 秀茂坪 → 寶達 → 馬游塘 → 藍田北 → 油塘東",
    precision: "corridor",
    sitePolygon: createCorridorPolygon(
      [
        [22.336083, 114.205614], // 彩虹邨
        [22.33468, 114.215703], // 彩雲邨
        [22.33201, 114.224837], // 順利邨
        [22.319488, 114.231916], // 秀茂坪
        [22.317542, 114.236892], // 寶達邨
        [22.310666, 114.240532], // 藍田北／藍田公園
        [22.29811, 114.23697], // 油塘站
      ],
      85
    ),
    siteAreaHa: 118.0,
  },
  {
    keywords: ["北都公路(新田段)–北段", "北都公路(新田段)-北段", "北都公路（新田段）—北段", "新田段)–北段"],
    lat: 22.5048,
    lng: 114.0938,
    districtZh: "北部都會區 · 北都公路新田段（北段）",
    siteNameZh: "北都公路（新田段）北段 · 新田至古洞北走線",
    precision: "corridor",
    sitePolygon: createCorridorPolygon(
      [
        [22.5055, 114.0865],
        [22.5048, 114.0938],
        [22.502736, 114.102425],
      ],
      85
    ),
    siteAreaHa: 30.5,
  },
  {
    keywords: ["北都公路(新田段)–中段", "北都公路(新田段)-中段", "北都公路（新田段）—中段", "新田段)–中段"],
    lat: 22.503153,
    lng: 114.081909,
    districtZh: "北部都會區 · 北都公路新田段（中段）",
    siteNameZh: "北都公路（新田段）中段 · 新田科技城段走線",
    precision: "corridor",
    sitePolygon: createCorridorPolygon(
      [
        [22.4995, 114.0755],
        [22.503153, 114.081909],
        [22.5055, 114.0865],
      ],
      85
    ),
    siteAreaHa: 28.0,
  },
  {
    keywords: ["北都公路(新田段)–南段", "北都公路(新田段)-南段", "北都公路（新田段）—南段", "新田段)–南段"],
    lat: 22.4915,
    lng: 114.0675,
    districtZh: "北部都會區 · 北都公路新田段（南段）",
    siteNameZh: "北都公路（新田段）南段 · 牛潭尾至新田走線",
    precision: "corridor",
    sitePolygon: createCorridorPolygon(
      [
        [22.484, 114.0605],
        [22.4915, 114.0675],
        [22.4995, 114.0755],
      ],
      85
    ),
    siteAreaHa: 29.0,
  },
  {
    keywords: ["沙田小瀝源路行人斜道", "小瀝源路", "siulekyuenroad", "hy/2026/14"],
    lat: 22.383736,
    lng: 114.209159,
    districtZh: "沙田 · 小瀝源路行人斜道",
    siteNameZh: "沙田小瀝源路行人斜道工程走廊",
    precision: "corridor",
    sitePolygon: createCorridorPolygon(
      [
        [22.3822, 114.2068],
        [22.383736, 114.209159],
        [22.3854, 114.2116],
      ],
      30
    ),
    siteAreaHa: 3.6,
  },
  {
    keywords: ["香港佛教醫院", "仁濟醫院", "發祥街", "健康東街至百福道", "hy/2026/09"],
    lat: 22.335633,
    lng: 114.188383,
    districtZh: "九龍樂富 · 香港佛教醫院等行人通道",
    siteNameZh: "樂富杏林街10號 · 香港佛教醫院行人通道上蓋（連仁濟醫院／發祥街）",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.335633, 114.188383, 125, 88, -12),
    siteAreaHa: 1.1,
  },

  // ---- WSD Exact Water Treatment Works, Desalination Plant & Pumping Stations (Google Maps Verified) ----
  {
    keywords: ["水務署九龍灣大樓", "九龍灣大樓", "wsdkbbc2601"],
    lat: 22.317985,
    lng: 114.213261,
    districtZh: "九龍灣 · 水務署九龍灣大樓",
    siteNameZh: "九龍灣大業里11號 · 水務署九龍灣大樓",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.317985, 114.213261, 74, 58, 22),
    siteAreaHa: 0.43,
  },
  {
    keywords: ["將軍澳海水化淡廠", "將軍澳第137區", "第137區", "tseungkwano137"],
    lat: 22.270006,
    lng: 114.274778,
    districtZh: "將軍澳 · 第137區海水化淡廠",
    siteNameZh: "將軍澳第137區 · 將軍澳海水化淡廠用地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.270006, 114.274778, 360, 280, -15),
    siteAreaHa: 10.08,
  },
  {
    keywords: ["屯門食水抽水站", "tuenmunfreshwaterpumping", "15/wsd/26"],
    lat: 22.407992,
    lng: 113.981526,
    districtZh: "屯門 · 屯門濾水廠／食水抽水站",
    siteNameZh: "屯門青盈路／屯門濾水廠旁 · 屯門食水抽水站",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.407992, 113.981526, 80, 58, 12),
    siteAreaHa: 0.46,
  },
  {
    keywords: ["屯門海水抽水站", "tuenmunsaltwaterpumping"],
    lat: 22.373067,
    lng: 113.963018,
    districtZh: "屯門 · 屯門海水抽水站",
    siteNameZh: "屯門望后石／海榮路 · 水務署屯門海水抽水站",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.373067, 113.963018, 66, 48, -15),
    siteAreaHa: 0.32,
  },
  {
    keywords: ["荃灣濾水廠", "tsuenwanwatertreatmentworks"],
    lat: 22.373787,
    lng: 114.128607,
    districtZh: "荃灣 · 荃灣濾水廠",
    siteNameZh: "荃灣城門道 · 荃灣濾水廠原地重置用地",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.373787, 114.128607, 240, 190, 20),
    siteAreaHa: 4.56,
  },
  {
    keywords: ["荃灣海水抽水站", "tsuenwansaltwaterpumping"],
    lat: 22.369836,
    lng: 114.10871,
    districtZh: "荃灣海旁 · 荃灣海水抽水站",
    siteNameZh: "荃灣海興路海旁 · 荃灣海水抽水站",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.369836, 114.10871, 52, 40, -35),
    siteAreaHa: 0.21,
  },
  {
    keywords: ["九龍南二號海水抽水站", "九龍南二號", "16/wsd/26"],
    lat: 22.30318,
    lng: 114.156248,
    districtZh: "油麻地西九龍 · 九龍南二號海水抽水站",
    siteNameZh: "西九龍海旁 · 水務署南九龍海水抽水站",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.30318, 114.156248, 60, 44, 8),
    siteAreaHa: 0.26,
  },
  {
    keywords: ["大環海水抽水站", "taiwansaltwaterpumping", "14/wsd/26"],
    lat: 22.30411,
    lng: 114.192633,
    districtZh: "紅磡 · 大環海水抽水站",
    siteNameZh: "紅磡環海街 · 大環海水抽水站",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.30411, 114.192633, 54, 40, 30),
    siteAreaHa: 0.22,
  },
  {
    keywords: ["鴨脷洲海水抽水站", "apleichausaltwaterpumping"],
    lat: 22.236964,
    lng: 114.153354,
    districtZh: "港島南區 · 鴨脷洲海水抽水站",
    siteNameZh: "鴨脷洲利南道海旁 · 鴨脷洲海水抽水站",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.236964, 114.153354, 52, 38, -25),
    siteAreaHa: 0.2,
  },
  {
    keywords: ["沙田鹹水增壓抽水站", "沙田鹹水", "shatinsaltwaterbooster"],
    lat: 22.409711,
    lng: 114.214495,
    districtZh: "沙田 · 沙田海傍海水／鹹水抽水站",
    siteNameZh: "沙田海傍 · 水務署沙田鹹水抽水站",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.409711, 114.214495, 52, 40, 35),
    siteAreaHa: 0.21,
  },
  {
    keywords: ["銀鑛灣濾水廠", "銀礦灣濾水廠", "silverminebaywatertreatment", "5/wsd/26"],
    lat: 22.26315,
    lng: 113.998079,
    districtZh: "大嶼山梅窩 · 銀鑛灣濾水廠",
    siteNameZh: "大嶼山梅窩嶼南道 · 銀鑛灣濾水廠",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.26315, 113.998079, 130, 95, 15),
    siteAreaHa: 1.24,
  },

  // ---- HA Exact Housing Estates (Google Maps Verified) ----
  {
    keywords: ["西環邨", "saiwanestate", "ha-12918"],
    lat: 22.281291,
    lng: 114.126168,
    districtZh: "堅尼地城 · 西環邨",
    siteNameZh: "堅尼地城加惠民道 · 西環邨清拆重建範圍",
    precision: "exact_site",
    sitePolygon: createRectSitePolygon(22.281291, 114.126168, 135, 82, -18),
    siteAreaHa: 1.11,
  },
];

interface HkDistrictRule {
  keywords: string[];
  lat: number;
  lng: number;
  districtZh: string;
}

/**
 * Broader Hong Kong district / regional fallback centroids for term contracts,
 * maintenance districts, and multi-site regional frameworks.
 */
const HK_DISTRICT_RULES: HkDistrictRule[] = [
  { keywords: ["啟德", "kaitak"], lat: 22.3275, lng: 114.2055, districtZh: "九龍城 · 啟德" },
  { keywords: ["洪水橋", "廈村", "hungshuikiu"], lat: 22.4352, lng: 113.9975, districtZh: "元朗 · 洪水橋" },
  { keywords: ["新田", "河套", "santin", "lokmachau"], lat: 22.5032, lng: 114.0819, districtZh: "元朗 · 新田／河套" },
  { keywords: ["將軍澳", "調景嶺", "tseungkwano"], lat: 22.3042, lng: 114.2563, districtZh: "西貢 · 將軍澳" },
  { keywords: ["東涌", "tungchung"], lat: 22.2975, lng: 113.9589, districtZh: "離島 · 東涌" },
  { keywords: ["打鼓嶺", "坪輋", "takwuling"], lat: 22.5365, lng: 114.1565, districtZh: "北區 · 打鼓嶺" },
  { keywords: ["上水", "粉嶺", "sheungshui", "fanling"], lat: 22.4995, lng: 114.1325, districtZh: "北區 · 上水／粉嶺" },
  { keywords: ["黃大仙", "wongtaisin"], lat: 22.3418, lng: 114.1932, districtZh: "黃大仙區" },
  { keywords: ["深水埗", "長沙灣", "石硤尾", "shamshuipo", "cheungshawan"], lat: 22.3348, lng: 114.1592, districtZh: "深水埗區" },
  { keywords: ["屯門", "tuenmun"], lat: 22.3908, lng: 113.9725, districtZh: "屯門區" },
  { keywords: ["西貢", "saikung"], lat: 22.3818, lng: 114.2712, districtZh: "西貢區" },
  { keywords: ["沙田", "馬鞍山", "shatin", "maonshan"], lat: 22.3814, lng: 114.1888, districtZh: "沙田區" },
  { keywords: ["觀塘", "九龍灣", "kwuntong", "kowloonbay"], lat: 22.3132, lng: 114.2258, districtZh: "觀塘區" },
  { keywords: ["元朗", "天水圍", "yuenlong", "tinshuiwai"], lat: 22.4445, lng: 114.0222, districtZh: "元朗區" },
  { keywords: ["大埔", "taipo"], lat: 22.4508, lng: 114.1642, districtZh: "大埔區" },
  { keywords: ["荃灣", "tsuenwan"], lat: 22.3707, lng: 114.1113, districtZh: "荃灣區" },
  { keywords: ["葵青", "葵涌", "青衣", "kwaichung", "tsingyi"], lat: 22.3548, lng: 114.1265, districtZh: "葵青區" },
  { keywords: ["油尖旺", "旺角", "尖沙咀", "九龍西", "kowloonwest", "yautsimmong"], lat: 22.3193, lng: 114.1694, districtZh: "九龍西" },
  { keywords: ["九龍東", "九龍", "kowloon"], lat: 22.3264, lng: 114.1865, districtZh: "九龍區" },
  { keywords: ["大嶼山", "赤鱲角", "機場", "lantau", "airport"], lat: 22.2885, lng: 113.9385, districtZh: "大嶼山" },
  { keywords: ["中環", "金鐘", "灣仔", "central", "admiralty", "wanchai"], lat: 22.2804, lng: 114.1658, districtZh: "中西區／灣仔" },
  { keywords: ["柴灣", "筲箕灣", "東區", "chaiwan", "eastern"], lat: 22.2768, lng: 114.2262, districtZh: "港島東區" },
  { keywords: ["香港仔", "南區", "aberdeen", "southern"], lat: 22.2478, lng: 114.1558, districtZh: "港島南區" },
  { keywords: ["香港島", "港島", "hongkongisland"], lat: 22.2792, lng: 114.1715, districtZh: "香港島" },
  { keywords: ["離島", "islands"], lat: 22.2615, lng: 114.0285, districtZh: "離島區" },
  { keywords: ["新界東", "nteast"], lat: 22.4152, lng: 114.2125, districtZh: "新界東" },
  { keywords: ["新界北", "北部都會區", "northnewterritories", "northernmetropolis"], lat: 22.5038, lng: 114.104, districtZh: "新界北" },
  { keywords: ["新界西", "ntwest"], lat: 22.4125, lng: 114.0155, districtZh: "新界西" },
];

/**
 * Fallback headquarters / regional office anchor per department when a tender is territory-wide.
 */
const DEPARTMENT_HQ_COORDS: Record<DepartmentCode, TenderCoordinates> = {
  DevB: {
    lat: 22.2809,
    lng: 114.1656,
    districtZh: "金鐘 · 政府總部（全港跨部門）",
    siteNameZh: "金鐘添美道2號 · 發展局（全港性合約）",
    isTerritoryWide: true,
    precision: "territory",
    geocodedBy: "dept_hq",
  },
  ArchSD: {
    lat: 22.2782,
    lng: 114.1642,
    districtZh: "金鐘 · 建築署總部（全港）",
    siteNameZh: "金鐘道66號 · 建築署總部（全港性合約）",
    isTerritoryWide: true,
    precision: "territory",
    geocodedBy: "dept_hq",
  },
  HA: {
    lat: 22.3178,
    lng: 114.1812,
    districtZh: "何文田 · 房委會總部（全港）",
    siteNameZh: "何文田佛光街33號 · 房委會總部（全港公營房屋地盤）",
    isTerritoryWide: true,
    precision: "territory",
    geocodedBy: "dept_hq",
  },
  DSD: {
    lat: 22.2798,
    lng: 114.1731,
    districtZh: "灣仔 · 渠務署總部（全港）",
    siteNameZh: "灣仔告士打道5號 · 渠務署總部（全港性合約）",
    isTerritoryWide: true,
    precision: "territory",
    geocodedBy: "dept_hq",
  },
  CEDD: {
    lat: 22.3188,
    lng: 114.1782,
    districtZh: "何文田 · 土木工程拓展署（全港）",
    siteNameZh: "何文田公主道101號 · 土木工程拓展署大樓（全港性合約）",
    isTerritoryWide: true,
    precision: "territory",
    geocodedBy: "dept_hq",
  },
  HyD: {
    lat: 22.3196,
    lng: 114.1795,
    districtZh: "何文田 · 路政署總部（全港）",
    siteNameZh: "何文田忠孝街88號 · 路政署總部（全港性合約）",
    isTerritoryWide: true,
    precision: "territory",
    geocodedBy: "dept_hq",
  },
  WSD: {
    lat: 22.2804,
    lng: 114.1734,
    districtZh: "灣仔 · 水務署總部（全港）",
    siteNameZh: "灣仔告士打道7號 · 水務署總部（全港性合約）",
    isTerritoryWide: true,
    precision: "territory",
    geocodedBy: "dept_hq",
  },
};

/**
 * Automatically resolves Google Maps-verified Hong Kong WGS-84 coordinates and Site Area polygons:
 *  1. Always checks our Google Maps-verified HK_EXACT_SITE_RULES first (upgrading any stale cached coords).
 *  2. Preserves live LandsD/ALS server-geocoded exact coordinates for newly discovered sites.
 *  3. Falls back to district centroid for regional term/framework contracts.
 *  4. Falls back to department HQ anchor for territory-wide contracts.
 */
export function resolveTenderCoordinates(tender: TenderItem): TenderCoordinates {
  const combinedCompact = `${tender.tenderRef} ${tender.location} ${tender.title} ${tender.titleEn}`
    .toLowerCase()
    .replace(/\s+/g, "");

  for (const rule of HK_EXACT_SITE_RULES) {
    if (rule.keywords.some((kw) => combinedCompact.includes(kw.toLowerCase().replace(/\s+/g, "")))) {
      return {
        lat: rule.lat,
        lng: rule.lng,
        districtZh: rule.districtZh,
        siteNameZh: rule.siteNameZh,
        isTerritoryWide: false,
        precision: rule.precision,
        sitePolygon: rule.sitePolygon,
        siteAreaHa: rule.siteAreaHa,
        geocodedBy: "curated_site",
      };
    }
  }

  // Preserve live LandsD / OGCIO ALS geocoder result for newly scraped sites not in curated registry
  if (tender.coordinates?.geocodedBy === "landsd_api") {
    return {
      ...tender.coordinates,
      precision: tender.coordinates.precision ?? "exact_site",
      sitePolygon:
        tender.coordinates.sitePolygon ??
        createRectSitePolygon(tender.coordinates.lat, tender.coordinates.lng, 90, 65, 0),
      siteAreaHa: tender.coordinates.siteAreaHa ?? 0.59,
    };
  }

  for (const rule of HK_DISTRICT_RULES) {
    if (rule.keywords.some((kw) => combinedCompact.includes(kw.toLowerCase().replace(/\s+/g, "")))) {
      return {
        lat: rule.lat,
        lng: rule.lng,
        districtZh: rule.districtZh,
        isTerritoryWide: false,
        precision: "district",
        geocodedBy: "district_match",
      };
    }
  }

  return (
    DEPARTMENT_HQ_COORDS[tender.department] ?? {
      lat: 22.3193,
      lng: 114.1694,
      districtZh: "香港特別行政區",
      isTerritoryWide: true,
      precision: "territory",
      geocodedBy: "dept_hq",
    }
  );
}

/**
 * Resolves map pins while preserving exact site locations:
 * - Exact-site / corridor tenders stay directly inside their true Site Area (max ~22m micro-offset
 *   only when multiple contracts occur at the exact same facility, e.g. Shek Wu Hui STW).
 * - District / territory-wide tenders sharing a centroid get a modest ~130m radial separation
 *   so every pin remains individually clickable.
 */
export function resolveAllTenderPins(
  tenders: TenderItem[]
): Array<{ tender: TenderItem; coords: TenderCoordinates; lat: number; lng: number }> {
  const bucketCounts = new Map<string, number>();

  return tenders.map((tender) => {
    const coords = resolveTenderCoordinates(tender);
    const isExact =
      coords.precision === "exact_site" || coords.precision === "corridor";

    const key = isExact
      ? `${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`
      : `${coords.lat.toFixed(3)},${coords.lng.toFixed(3)}`;
    const idx = bucketCounts.get(key) ?? 0;
    bucketCounts.set(key, idx + 1);

    if (idx === 0) {
      return { tender, coords, lat: coords.lat, lng: coords.lng };
    }

    const angle = (idx * 137.5 * Math.PI) / 180;
    const stepDeg = isExact ? 0.0002 : 0.0012;
    const radius = stepDeg * Math.ceil(idx / 6);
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

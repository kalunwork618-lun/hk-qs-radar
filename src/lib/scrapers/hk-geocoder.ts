import { createRectSitePolygon, resolveTenderCoordinates } from "@/lib/hk-geo";
import { TenderCoordinates, TenderItem } from "@/types/radar";
import { FetchLike } from "./types";

const TERRITORY_OR_TERM_PATTERN =
  /定期合約|框架合約|全香港|全港|跨部門|各區|長遠防治山泥傾瀉|共六個月|屋邨管理處|水錶|遙控影像|顧問|外展支援|樣本|公共照明|植物護養|園境綠化|太陽能光伏|水管工程\s*[–-]\s*(?:新界|九龍|香港)/;

const FACILITY_QUERY_PATTERNS: RegExp[] = [
  // Street address with number e.g. 葵涌醫院路3-15號, 鳳舞街40號
  /[\u4e00-\u9fff]{2,8}(?:道|街|路|里)\d+(?:[-–]\d+)?[A-Za-z]?號/,
  // Specific public works building / facility / estate / pier / plant
  /[\u4e00-\u9fff0-9A-Za-z（）()]{2,16}(?:醫院|公園|公廁及浴室|公廁|污水處理廠|淨水設施|濾水廠|海水化淡廠|抽水站|污水泵房|雨水泵房|泵房|碼頭|口岸|管制站|政府合署|市政大廈|體育館|游泳池|運動場|足球場|遊樂場|教育中心|活動中心|聯用綜合大樓|綜合大樓|辦公大樓|產業大樓|大樓|警署|消防局|學校|小學|中學|宿舍|邨|大橋|交匯處)/,
];

/**
 * Normalizes PDF/HTML spacing artifacts between Chinese characters.
 */
function compactCjk(text: string): string {
  return text
    .replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts a clean HK facility/address search query from a tender title for official
 * Hong Kong Government geocoding (OGCIO ALS / LandsD GeoData).
 */
export function extractHkGeocodeQuery(tender: TenderItem): string | null {
  const title = compactCjk(tender.title);
  if (!title || TERRITORY_OR_TERM_PATTERN.test(title)) {
    return null;
  }

  for (const pattern of FACILITY_QUERY_PATTERNS) {
    const match = title.match(pattern);
    if (match?.[0]) {
      const cleaned = match[0]
        .replace(/^(?:設計及建造|建造|重建|翻修|改善|更換|升級|為|於|在|連接|橫跨|搬遷)/, "")
        .trim();
      if (cleaned.length >= 3) {
        return cleaned;
      }
    }
  }

  return null;
}

/**
 * Converts Hong Kong 1980 Grid (Easting x, Northing y in meters) to WGS-84 (lat, lng).
 * Uses the LandsD official Transverse Mercator inverse + HK80-to-WGS84 datum shift
 * (accurate to ~2m across Hong Kong).
 */
export function hk1980ToWgs84(
  easting: number,
  northing: number
): { lat: number; lng: number } {
  // International 1924 (Hayford) ellipsoid used by HK1980 Grid
  const a = 6378388.0;
  const f = 1 / 297.0;
  const e2 = 2 * f - f * f;
  const e4 = e2 * e2;
  const e6 = e4 * e2;

  const lat0 = (22.312133333333334 * Math.PI) / 180; // 22° 18' 43.68" N
  const lng0 = (114.17855555555556 * Math.PI) / 180; // 114° 10' 42.80" E
  const n0 = 819069.8;
  const e0 = 836694.05;
  const m0 = 2468395.723;

  const A0 = 1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256;
  const A2 = (3 / 8) * (e2 + e4 / 4 + (15 * e6) / 128);
  const A4 = (15 / 256) * (e4 + (3 * e6) / 4);

  const M = m0 + (northing - n0);
  // Iterative footpoint latitude
  let phi = M / (a * A0);
  for (let i = 0; i < 6; i++) {
    const fVal =
      a * (A0 * phi - A2 * Math.sin(2 * phi) + A4 * Math.sin(4 * phi)) - M;
    const fDeriv =
      a * (A0 - 2 * A2 * Math.cos(2 * phi) + 4 * A4 * Math.cos(4 * phi));
    phi -= fVal / fDeriv;
  }

  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const tanP = Math.tan(phi);
  const nu = a / Math.sqrt(1 - e2 * sinP * sinP);
  const rho = (a * (1 - e2)) / Math.pow(1 - e2 * sinP * sinP, 1.5);
  const psi = nu / rho;
  const dE = easting - e0;

  const latHk80Rad =
    phi -
    (tanP / (2 * rho * nu)) * dE * dE +
    (tanP / (24 * rho * Math.pow(nu, 3))) *
      (5 + 3 * tanP * tanP + psi - 9 * psi * tanP * tanP) *
      Math.pow(dE, 4);

  const lngHk80Rad =
    lng0 +
    dE / (nu * cosP) -
    (Math.pow(dE, 3) / (6 * Math.pow(nu, 3) * cosP)) * (psi + 2 * tanP * tanP);

  // Official HK80 -> WGS84 datum shift (~ -5.5" lat, +8.8" lng)
  const latWgs84 = (latHk80Rad * 180) / Math.PI - 5.5 / 3600;
  const lngWgs84 = (lngHk80Rad * 180) / Math.PI + 8.8 / 3600;

  return {
    lat: Number(latWgs84.toFixed(6)),
    lng: Number(lngWgs84.toFixed(6)),
  };
}

function isValidHkCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 22.15 &&
    lat <= 22.58 &&
    lng >= 113.82 &&
    lng <= 114.45
  );
}

interface AlsGeocodeResult {
  lat: number;
  lng: number;
  nameZh: string;
  districtZh?: string;
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs: number,
  fetchImpl?: FetchLike
): Promise<unknown | null> {
  const fn = fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fn(url, {
      headers: {
        Accept: "application/json",
        "Accept-Language": "zh-HK,zh-Hant;q=0.9,en;q=0.8",
        "User-Agent": "HK-QS-Radar/1.0 (+https://hk-qs-radar.vercel.app)",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Queries official Hong Kong OGCIO Address Lookup Service (als.gov.hk) first,
 * then falls back to LandsD GeoData Location Search (geodata.gov.hk).
 */
async function queryOfficialHkGeocoder(
  query: string,
  timeoutMs: number,
  fetchImpl?: FetchLike
): Promise<AlsGeocodeResult | null> {
  // 1. Try OGCIO Address Lookup Service (returns WGS-84 directly)
  const alsUrl = `https://www.als.gov.hk/lookup?q=${encodeURIComponent(query)}&n=1`;
  const alsData = (await fetchJsonWithTimeout(alsUrl, timeoutMs, fetchImpl)) as {
    SuggestedAddress?: Array<{
      Address?: {
        PremisesAddress?: {
          ChiPremisesAddress?: {
            ChiDistrict?: { DcDistrict?: string };
            ChiStreet?: { StreetName?: string; BuildingNoFrom?: string };
            BuildingName?: string;
          };
          GeospatialInformation?:
            | { Latitude?: string | number; Longitude?: string | number }
            | Array<{ Latitude?: string | number; Longitude?: string | number }>;
        };
      };
    }>;
  } | null;

  const firstSuggested = alsData?.SuggestedAddress?.[0]?.Address?.PremisesAddress;
  if (firstSuggested) {
    const geoRaw = Array.isArray(firstSuggested.GeospatialInformation)
      ? firstSuggested.GeospatialInformation[0]
      : firstSuggested.GeospatialInformation;
    const lat = Number(geoRaw?.Latitude);
    const lng = Number(geoRaw?.Longitude);
    if (isValidHkCoord(lat, lng)) {
      const chi = firstSuggested.ChiPremisesAddress;
      const building = chi?.BuildingName?.trim();
      const street = chi?.ChiStreet?.StreetName
        ? `${chi.ChiStreet.StreetName}${chi.ChiStreet.BuildingNoFrom ? `${chi.ChiStreet.BuildingNoFrom}號` : ""}`
        : "";
      const nameZh = building || street || query;
      return {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        nameZh,
        districtZh: chi?.ChiDistrict?.DcDistrict,
      };
    }
  }

  // 2. Fallback to LandsD GeoData Location Search API (HK1980 Grid -> WGS-84)
  const landsUrl = `https://geodata.gov.hk/gs/api/v1.0.0/locationSearch?q=${encodeURIComponent(query)}`;
  const landsData = (await fetchJsonWithTimeout(landsUrl, timeoutMs, fetchImpl)) as
    | Array<{
        x?: number;
        y?: number;
        nameZH?: string;
        addressZH?: string;
        districtZH?: string;
      }>
    | null;

  const firstLands = Array.isArray(landsData) ? landsData[0] : null;
  if (firstLands && typeof firstLands.x === "number" && typeof firstLands.y === "number") {
    const { lat, lng } = hk1980ToWgs84(firstLands.x, firstLands.y);
    if (isValidHkCoord(lat, lng)) {
      const label = [firstLands.nameZH, firstLands.addressZH]
        .filter(Boolean)
        .join(" · ");
      return {
        lat,
        lng,
        nameZh: label || query,
        districtZh: firstLands.districtZH,
      };
    }
  }

  return null;
}

/**
 * Enriches a batch of TenderItems during server-side sync by calling official HK Government
 * geocoding APIs ONLY for specific-site tenders that did not already match our curated
 * HK_EXACT_SITE_RULES registry. Safe & fast in offline/test environments.
 */
export async function enrichTendersWithOfficialGeocoding(
  items: TenderItem[],
  options: {
    mode?: "live" | "fallback";
    timeoutMs?: number;
    fetchImpl?: FetchLike;
    maxLookups?: number;
  } = {}
): Promise<TenderItem[]> {
  if (items.length === 0) return items;

  // Always normalize coordinates through our upgraded curated resolver first
  const resolved = items.map((item) => {
    const coords = resolveTenderCoordinates(item);
    return {
      ...item,
      location:
        (item.location === "香港特別行政區" || item.location === "香港房屋委員會地盤／屋邨") &&
        !coords.isTerritoryWide
          ? coords.siteNameZh ?? coords.districtZh
          : item.location,
      coordinates: coords,
    };
  });

  if (options.mode === "fallback") {
    return resolved;
  }

  const timeoutMs = Math.min(options.timeoutMs ?? 2200, 2500);
  const maxLookups = options.maxLookups ?? 12;
  const queryCache = new Map<string, Promise<AlsGeocodeResult | null>>();

  // Pick only items that still lack exact_site/corridor precision and have an extractable facility query
  const candidates: Array<{ index: number; query: string }> = [];
  for (let i = 0; i < resolved.length; i++) {
    const item = resolved[i];
    if (
      item.coordinates?.precision === "exact_site" ||
      item.coordinates?.precision === "corridor"
    ) {
      continue;
    }
    const query = extractHkGeocodeQuery(item);
    if (query) {
      candidates.push({ index: i, query });
      if (candidates.length >= maxLookups) break;
    }
  }

  if (candidates.length === 0) {
    return resolved;
  }

  // Run up to 4 lookups concurrently
  const CONCURRENCY = 4;
  for (let start = 0; start < candidates.length; start += CONCURRENCY) {
    const batch = candidates.slice(start, start + CONCURRENCY);
    await Promise.all(
      batch.map(async ({ index, query }) => {
        let lookupPromise = queryCache.get(query);
        if (!lookupPromise) {
          lookupPromise = queryOfficialHkGeocoder(query, timeoutMs, options.fetchImpl);
          queryCache.set(query, lookupPromise);
        }
        const hit = await lookupPromise;
        if (!hit) return;

        const existing = resolved[index];
        const coords: TenderCoordinates = {
          lat: hit.lat,
          lng: hit.lng,
          districtZh: hit.districtZh || existing.coordinates?.districtZh || query,
          siteNameZh: hit.nameZh,
          isTerritoryWide: false,
          precision: "exact_site",
          sitePolygon: createRectSitePolygon(hit.lat, hit.lng, 85, 65, 0),
          siteAreaHa: 0.55,
          geocodedBy: "landsd_api",
        };
        resolved[index] = {
          ...existing,
          location:
            existing.location === "香港特別行政區" ? hit.nameZh : existing.location,
          coordinates: coords,
        };
      })
    );
  }

  return resolved;
}

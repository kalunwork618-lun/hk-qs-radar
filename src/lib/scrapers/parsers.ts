import {
  ContractType,
  DevbCostRangeCode,
  TenderCategory,
  TenderStatus,
} from "@/types/radar";
import { stripHtmlTags } from "./http";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatIsoDate(year: number, month: number, day: number, timeStr: string): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}T${timeStr}+08:00`;
}

export function parseHkDateToIso(
  rawInput: string,
  defaultTime = "12:00:00"
): string | null {
  const raw = stripHtmlTags(rawInput)
    .replace(/\u3000/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!raw) return null;

  let timeStr = defaultTime;
  const amPmMatch = raw.match(/\b(AM|PM)\s*(\d{1,2}):(\d{2})\b/i);
  if (amPmMatch) {
    let hr = Number(amPmMatch[2]);
    const min = Number(amPmMatch[3]);
    if (amPmMatch[1].toUpperCase() === "PM" && hr < 12) hr += 12;
    if (amPmMatch[1].toUpperCase() === "AM" && hr === 12) hr = 0;
    timeStr = `${pad2(hr)}:${pad2(min)}:00`;
  } else {
    const time24 = raw.match(/\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/);
    if (time24) {
      const hr = Number(time24[1]);
      const min = Number(time24[2]);
      const sec = Number(time24[3] ?? "0");
      if (hr <= 23 && min <= 59) {
        timeStr = `${pad2(hr)}:${pad2(min)}:${pad2(sec)}`;
      }
    } else if (/中午|正午/.test(raw)) {
      timeStr = "12:00:00";
    }
  }

  // 1. YYYY/M/D or YYYY-M-D
  const ymd = raw.match(/\b(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\b/);
  if (ymd) {
    return formatIsoDate(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]), timeStr);
  }

  // 2. Chinese date: 2027年1月22日
  const zhYmd = raw.match(/(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (zhYmd) {
    return formatIsoDate(Number(zhYmd[1]), Number(zhYmd[2]), Number(zhYmd[3]), timeStr);
  }

  // 3. DD/MM/YYYY or DD-MM-YYYY
  const dmy = raw.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (dmy) {
    return formatIsoDate(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]), timeStr);
  }

  return null;
}

export function parseHkDateYmd(rawInput: string): string | null {
  const iso = parseHkDateToIso(rawInput);
  return iso ? iso.slice(0, 10) : null;
}

export function deriveTenderStatus(
  closingIso: string,
  refDate: Date = new Date()
): TenderStatus {
  const closingMs = Date.parse(closingIso);
  if (Number.isNaN(closingMs)) return "Open";
  const diffMs = closingMs - refDate.getTime();
  if (diffMs < 0) return "Closed";
  if (diffMs <= 7 * 86_400_000) return "Closing Soon";
  return "Open";
}

export function extractContractorGroupFromText(
  rawText: string,
  fallback = "以官方招標公告為準"
): string {
  const text = rawText.replace(/\s+/g, " ").trim();
  if (!text) return fallback;

  // 1. Specialist / non-ABC categories first so they don't misclassify
  if (/投標資格預審|資格預審|prequalified|DBOPQT|DBO\s*\(PQT\)/i.test(text)) {
    return "Specialist / Prequalified Tenderers (DBO / PQ)";
  }
  if (/專門承造商名冊|專門名冊|Specialist\s+Contractors|ELME|LANP|GROU|LANS|PUMP|INDU|ELEC/i.test(text)) {
    if (/斜坡|擋土牆|山泥傾瀉|LANP|Landslip/i.test(text)) {
      return "Specialist — Landslip Preventive / Remedial Works (LANP)";
    }
    if (/污水處理廠|隔篩廠|機電裝置|ELME/i.test(text)) {
      return "Specialist — E&M Works for Sewage Treatment (ELME)";
    }
    if (/場地勘探|GROU|Ground Investigation/i.test(text)) {
      const roman = text.match(/\bGroup\s*(I{1,3})\b|第\s*(I{1,3}|一|二|三)\s*組/i);
      const grp = roman?.[1] || roman?.[2] ? ` (${roman[1] || roman[2]})` : "";
      return `Specialist — Ground Investigation${grp}`;
    }
    if (/抽水機|PUMP|pumping/i.test(text)) {
      return "Specialist — Supply & Installation of Pumping Plant (PUMP)";
    }
    if (/綠化|園境|LANS|Landscape/i.test(text)) {
      return "Specialist — Landscaping Works (LANS)";
    }
    if (/電氣|照明|INDU|ELEC|Electrical/i.test(text)) {
      return "Specialist — Electrical & Mechanical Installations";
    }
    return "Specialist — Public Works Approved List";
  }

  // 2. Housing Authority list
  if (/房屋委員會|房委會|\bHA List\b|\bNW[12]\b/i.test(text)) {
    if (/建築（新工程）|New Works/i.test(text)) {
      return "HA List — Building (New Works)";
    }
    if (/屋宇裝備|Building Services/i.test(text)) {
      return "HA List — Building Services";
    }
    if (/保養|Maintenance/i.test(text)) {
      return "HA List — Building Maintenance & Improvement";
    }
    return "HA List — Approved Contractors";
  }

  // 3. DEVB Approved Contractors for Public Works (Group A / B / C)
  let groupLetter: "A" | "B" | "C" | null = null;
  if (/丙組|\bGroup\s*(?:A\s*&\s*C|B\s*&\s*C|B&C|C)\b|乙組及丙組/i.test(text)) {
    groupLetter = "C";
  } else if (/乙組|\bGroup\s*(?:A\s*&\s*B|A&B|B)\b|甲組及乙組/i.test(text)) {
    groupLetter = "B";
  } else if (/甲組|\bGroup\s*A\b/i.test(text)) {
    groupLetter = "A";
  }

  if (groupLetter) {
    const confirmed = /經確認者|經確認|\(Confirmed\)|Confirmed/i.test(text)
      ? " (Confirmed)"
      : "";
    const dnb = /設計及建造|\(D&B\)|Design\s*&\s*Build/i.test(text) ? " (D&B)" : "";

    let cat = "Public Works";
    if (/道路及渠務|Roads?\s*(?:&|and)\s*Drainage|\bRD\b/i.test(text)) {
      cat = "Roads & Drainage";
    } else if (/地盤平整|Site Formation|\bSF\b/i.test(text)) {
      cat = "Site Formation";
    } else if (/海港|Port Works|\bPW\b/i.test(text)) {
      cat = "Port Works";
    } else if (/水務|Waterworks|\bWW\b/i.test(text)) {
      cat = "Waterworks";
    } else if (/建築|Buildings?|\bBD\b/i.test(text)) {
      cat = "Buildings";
    }
    return `Group ${groupLetter}${confirmed}${dnb} — ${cat}`;
  }

  return fallback;
}

export function inferCategoryFromText(
  text: string,
  defaultCategory: TenderCategory
): TenderCategory {
  if (/定期合約|定期服務|\bTerm\s*Contract\b|\bNEC4?\s*TSC\b|\bTC\s*[A-Z]\d+/i.test(text)) {
    return "Term Contract";
  }
  if (/保養|維修|護養|Maintenance|Minor Works/i.test(text)) {
    return "Maintenance";
  }
  if (/斜坡|山泥傾瀉|擋土牆|勘探|Slope|Landslip|Ground Investigation|\bGE\//i.test(text)) {
    return "Slope & Geotech";
  }
  if (/水務|水管|濾水廠|配水庫|海水|食水|抽水站|Water|Mains|Reservoir|\bWSD\b/i.test(text)) {
    return "Waterworks";
  }
  if (/機電|電氣|照明|升降機|泵|污水處理廠|E&M|Electrical|Mechanical|Pumping|Lighting|ELME|\bDE\//i.test(text)) {
    return "E&M";
  }
  if (/道路|天橋|隧道|碼頭|地盤平整|雨水|渠|排水|幹線|Civil|Road|Bridge|Drainage|Sewerage|Site Formation|Pier/i.test(text)) {
    return "Civil";
  }
  if (/建築|大樓|大廈|房屋|學校|醫院|公廁|Building|Housing|Hospital|School|\bSS\s*[A-Z]\d+/i.test(text)) {
    return "Building";
  }
  return defaultCategory;
}

export function inferContractTypeFromText(text: string): ContractType {
  if (/Design\s*(?:&|and)\s*Build|設計及建造|設計及施工|\(D&B\)/i.test(text)) {
    return "Design & Build";
  }
  if (/\bTSC\b|Term\s*Service\s*Contract|定期服務合約|定期合約/i.test(text)) {
    return "NEC4 TSC";
  }
  if (/Remeasurement|重新量度/i.test(text)) {
    return "GCC Remeasurement";
  }
  if (/\bGCC\b|一般條款|房委會/i.test(text) && !/NEC/i.test(text)) {
    return "GCC Lump Sum";
  }
  return "NEC4 ECC";
}

export interface HtmlTableRow {
  cells: string[];
  hrefs: string[];
}

export function extractHtmlTableRows(html: string): HtmlTableRow[] {
  const rows: HtmlTableRow[] = [];
  const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;

  while ((trMatch = trRegex.exec(html)) !== null) {
    const trBody = trMatch[1];
    const cells: string[] = [];
    const cellRegex = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cellRegex.exec(trBody)) !== null) {
      cells.push(stripHtmlTags(cMatch[1]));
    }
    if (cells.length === 0) continue;

    const hrefs: string[] = [];
    const hrefRegex = /href=["']([^"']+)["']/gi;
    let hMatch: RegExpExecArray | null;
    while ((hMatch = hrefRegex.exec(trBody)) !== null) {
      const h = hMatch[1].trim();
      if (h && !h.startsWith("#") && !h.startsWith("javascript:")) {
        hrefs.push(h);
      }
    }

    rows.push({ cells, hrefs });
  }

  return rows;
}

const QUARTER_END_DATES: Record<number, { month: number; day: number }> = {
  1: { month: 3, day: 31 },
  2: { month: 6, day: 30 },
  3: { month: 9, day: 30 },
  4: { month: 12, day: 31 },
};

export function normalizeForecastQuarter(
  rawInput: string
): { quarter: string; sortClosingIso: string } | null {
  const compact = stripHtmlTags(rawInput).replace(/\s+/g, "");
  if (!compact) return null;

  // Match "2026Q4", "2026Q4*", "2027Q1", "2026年第4季", "2027年第1季"
  const qMatch =
    compact.match(/(20\d{2})Q([1-4])/i) ??
    compact.match(/(20\d{2})年第?([1-4])季/);
  if (qMatch) {
    const year = Number(qMatch[1]);
    const q = Number(qMatch[2]);
    const end = QUARTER_END_DATES[q];
    if (end) {
      return {
        quarter: `${year} Q${q}`,
        sortClosingIso: `${year}-${pad2(end.month)}-${pad2(end.day)}T12:00:00+08:00`,
      };
    }
  }

  // Match HA 6-month windows like "2026年12月1日至2027年5月31日", "2026年12月至2027年5月", or "2026年7月至12月"
  const rangeMatch = compact.match(
    /(20\d{2})年(\d{1,2})月(?:\d{1,2}日)?(?:至|-|－)(?:(20\d{2})年)?(\d{1,2})月(?:\d{1,2}日)?/
  );
  if (rangeMatch) {
    const startYear = Number(rangeMatch[1]);
    const startMonth = Number(rangeMatch[2]);
    const endYear = rangeMatch[3] ? Number(rangeMatch[3]) : startYear;
    const endMonth = Number(rangeMatch[4]);
    return {
      quarter: `${startYear}/${pad2(startMonth)} – ${endYear}/${pad2(endMonth)}`,
      sortClosingIso: `${startYear}-${pad2(startMonth)}-28T12:00:00+08:00`,
    };
  }

  return null;
}

export function extractCostRangeCode(rawInput: string): DevbCostRangeCode | undefined {
  const compact = rawInput.replace(/\s+/g, "").toUpperCase();
  const m = compact.match(/\bM([1-5])\b/) ?? compact.match(/M([1-5])/);
  if (m) {
    return `M${m[1]}` as DevbCostRangeCode;
  }
  return undefined;
}

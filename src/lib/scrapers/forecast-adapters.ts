import { getDocumentProxy } from "unpdf";
import { buildBaselineForecasts } from "@/data/baseline-forecasts";
import { detectDevbContractorGroup } from "@/lib/format";
import { resolveTenderCoordinates } from "@/lib/hk-geo";
import {
  DEPARTMENT_LABELS,
  DepartmentCode,
  TenderItem,
} from "@/types/radar";
import { fetchBufferWithTimeout, fetchWithTimeout, stripHtmlTags } from "./http";
import {
  extractContractorGroupFromText,
  extractCostRangeCode,
  inferCategoryFromText,
  inferContractTypeFromText,
  normalizeForecastQuarter,
  parseHkDateYmd,
} from "./parsers";
import {
  AdapterExecutionOptions,
  AdapterFetchOutcome,
  FetchLike,
  TenderSourceAdapter,
} from "./types";

interface PdfToken {
  str: string;
  x: number;
  y: number;
}

interface ParsedPdfForecastRow {
  pwpItemNo?: string;
  tenderRef: string;
  title: string;
  titleEn: string;
  forecastQuarter: string;
  sortClosingIso: string;
  groupText: string;
  costRangeCode?: ReturnType<typeof extractCostRangeCode>;
  contactOfficer: string;
}

function groupLineTokens(items: PdfToken[]): Array<{ y: number; items: PdfToken[] }> {
  const lines: Array<{ y: number; items: PdfToken[] }> = [];
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - it.y) <= 3) {
      last.items.push(it);
    } else {
      lines.push({ y: it.y, items: [it] });
    }
  }
  return lines;
}

function cleanSpaces(arr: string[]): string {
  return arr.join(" ").replace(/\s+/g, " ").trim();
}

function isReadableText(str: string): boolean {
  const compact = str.replace(/\s+/g, "");
  if (compact.length < 6) return false;
  let validChars = 0;
  for (const ch of compact) {
    const code = ch.charCodeAt(0);
    const isAsciiPrintable = code >= 32 && code <= 126;
    const isCjk = code >= 0x4e00 && code <= 0x9fff;
    const isCjkPunct =
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef) ||
      code === 0x2013 ||
      code === 0x2014;
    if (isAsciiPrintable || isCjk || isCjkPunct) {
      validChars += 1;
    }
  }
  return validChars / compact.length >= 0.85;
}

function splitTitleBlock(rawTitleBlock: string, dept: DepartmentCode, rowIdx: number): {
  tenderRef: string;
  titleZh: string;
  titleEn: string;
} {
  const normalized = rawTitleBlock
    .replace(/\s+/g, " ")
    .replace(
      /\b([A-Z0-9]{1,5})\s*\/\s*(\d{2,4}|[A-Z]{2,4})\s*\/\s*(\d(?:\s*\d)?[A-Z0-9]*)/g,
      (_, a: string, b: string, c: string) => `${a}/${b}/${c.replace(/\s+/g, "")}`
    )
    .trim();
  const zhMarker = normalized.match(/合約編號\s*[:：]?\s*([^\s]+)\s*([\s\S]*)$/);
  const enMatch = normalized.match(
    /C\s*o\s*n\s*t\s*r\s*a\s*c\s*t\s*N\s*o\.?\s*[:：]?\s*([^\s]+)\s*([\s\S]*?)(?=合約編號|$)/i
  );

  let rawRef = "";
  if (enMatch?.[1]) {
    rawRef = enMatch[1].replace(/\s+/g, "");
  } else if (zhMarker?.[1]) {
    rawRef = zhMarker[1].replace(/\s+/g, "");
  }

  let titleEn = (enMatch?.[2] ?? "")
    .replace(/合約編號[\s\S]*$/i, "")
    .trim();
  let titleZh = (zhMarker?.[2] ?? "").trim();

  // Handle CEDD spacing artifacts around slashes like "CV /2026/04" -> capture whole ref if split
  if (rawRef === "CV" || rawRef === "GE" || rawRef === "YL" || rawRef === "NE" || rawRef === "ND" || rawRef === "ED") {
    const fullRefMatch = normalized.match(/\b([A-Z]{2}\s*\/\s*20\d{2}\s*\/\s*\d{2})\b/i);
    if (fullRefMatch) {
      rawRef = fullRefMatch[1].replace(/\s+/g, "");
    }
  }

  // Extract contract no prefixes like "SS" + "R504" when tokenized with a space
  const ssTcMatch = normalized.match(/合約編號\s*[:：]?\s*((?:SS|TC|RF)\s*[A-Z]\d{3,4})/i);
  if (ssTcMatch) {
    rawRef = ssTcMatch[1].replace(/\s+/g, " ").trim();
    titleZh = normalized
      .slice((zhMarker?.index ?? 0) + `合約編號`.length)
      .replace(/^[\s:：]*((?:SS|TC|RF)\s*[A-Z]\d{3,4})\s*/i, "")
      .trim();
  }

  // When PDF row omits "合約編號" before Chinese text (e.g., CEDD Contract No. xxx), split English & Chinese cleanly
  if (!titleZh && titleEn) {
    const bilingualSplit = titleEn.match(
      /^([\x00-\x7F\u2013\u2014]+?)\s*([\u4e00-\u9fff][\s\S]*)$/
    );
    if (bilingualSplit) {
      titleEn = bilingualSplit[1].trim();
      titleZh = bilingualSplit[2].trim();
    } else {
      titleZh = titleEn;
    }
  }
  if (!titleEn && titleZh) {
    titleEn = titleZh;
  }

  if (!rawRef || rawRef === "-" || rawRef === "待定" || /^(?:TBC|x{2,})$/i.test(rawRef)) {
    rawRef = `${dept}-FC-${rowIdx + 1}`;
  }

  // Strip stray leading "( " or "/" from neighboring column spillover
  titleZh = titleZh.replace(/^[/:：)\s]+/, "").trim();
  titleEn = titleEn.replace(/^[/:：)\s]+/, "").trim();

  return { tenderRef: rawRef, titleZh: titleZh || normalized, titleEn: titleEn || normalized };
}

async function parseDevbForecastPdf(
  buffer: Uint8Array,
  dept: DepartmentCode
): Promise<ParsedPdfForecastRow[]> {
  const pdf = await getDocumentProxy(buffer);
  const results: ParsedPdfForecastRow[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const rawItems: PdfToken[] = [];

    for (const it of tc.items) {
      if ("str" in it && typeof it.str === "string" && it.str.trim()) {
        rawItems.push({
          str: it.str,
          x: Math.round(it.transform[4]),
          y: Math.round(it.transform[5]),
        });
      }
    }

    const headerAnchor =
      rawItems.find((i) => /Contract\s*No\.\s*&/i.test(i.str)) ??
      rawItems.find((i) => /Probable/i.test(i.str));
    const headerTop = headerAnchor?.y ?? 755;
    const headerItems = rawItems.filter(
      (i) => i.y <= headerTop + 6 && i.y >= headerTop - 62
    );
    const headerBottomY =
      Math.min(
        headerTop - 42,
        ...headerItems
          .filter((i) => /編號|電話|造價|組別|日期/.test(i.str))
          .map((i) => i.y)
      ) - 6;

    const pwpH = headerItems.find((i) => /^PWP$/i.test(i.str.trim()));
    const titleH = headerItems.find((i) => /Contract\s*No\.\s*&/i.test(i.str));
    const dateH = headerItems.find((i) => /Probable/i.test(i.str));
    const groupH = headerItems.find((i) => /Works|Category/i.test(i.str));
    const costH = headerItems.find((i) => /Range of/i.test(i.str));
    const contactH = headerItems.find((i) => /Name and Tel/i.test(i.str));

    const contractNoXs = rawItems
      .filter(
        (i) =>
          i.y < headerBottomY &&
          /^C\s*o\s*n\s*t\s*r\s*a\s*c\s*t\s*N\s*o/i.test(i.str.trim()) &&
          !/&/.test(i.str)
      )
      .map((i) => i.x);
    const minContractX =
      contractNoXs.length > 0 ? Math.min(...contractNoXs) : undefined;
    const titleStartX = minContractX
      ? Math.max(58, minContractX - 6)
      : titleH
      ? Math.max(58, (pwpH?.x ?? 36) + 32)
      : 65;
    const dateStartX = dateH ? dateH.x - 14 : 300;
    const groupStartX = groupH ? groupH.x - 18 : 390;
    const costStartX = costH ? costH.x - 10 : 458;
    const contactStartX = contactH ? contactH.x - 10 : 502;

    const bodyItems = rawItems.filter(
      (i) =>
        i.y < headerBottomY &&
        !/^(?:Civil Engineering(?: and Development Department)?|Drainage Services(?: Department)?|Highways(?: Department)?|Water Supplies(?: Department)?|Architectural Services(?: Department)?|Department|FORECAST OF.*|招標預報.*|\d{4}\s*Q\d\s*TO.*|\d{4}\s*年.*第.*季至.*|土木工程拓展署|渠務署|路政署|水務署|建築署)$/i.test(
          i.str.trim()
        )
    );

    const titleLines = groupLineTokens(
      bodyItems.filter((i) => i.x >= titleStartX - 2 && i.x < dateStartX)
    );
    const anchorYs: number[] = [];
    for (const ln of titleLines) {
      const joined = ln.items.map((x) => x.str).join("").replace(/\s+/g, "");
      if (/ContractNo\.?[:：]?/i.test(joined) && !/ContractNo\.?&Title/i.test(joined)) {
        if (anchorYs.length === 0 || Math.abs(anchorYs[anchorYs.length - 1] - ln.y) > 22) {
          anchorYs.push(ln.y);
        }
      }
    }

    for (let idx = 0; idx < anchorYs.length; idx++) {
      const ay = anchorYs[idx];
      const topY = idx === 0 ? headerBottomY : Math.min(anchorYs[idx - 1] - 10, ay + 14);
      const botY = idx === anchorYs.length - 1 ? 20 : anchorYs[idx + 1] + 14;
      const band = bodyItems
        .filter((i) => i.y <= topY && i.y > botY)
        .sort((a, b) => b.y - a.y || a.x - b.x);

      const cols: [string[], string[], string[], string[], string[], string[]] = [
        [],
        [],
        [],
        [],
        [],
        [],
      ];
      for (const it of band) {
        if (it.x < titleStartX) cols[0].push(it.str);
        else if (it.x < dateStartX) cols[1].push(it.str);
        else if (it.x < groupStartX) cols[2].push(it.str);
        else if (it.x < costStartX) cols[3].push(it.str);
        else if (it.x < contactStartX) cols[4].push(it.str);
        else cols[5].push(it.str);
      }

      const rawPwp = cleanSpaces(cols[0])
        .replace(/\b(\d)\s+(\d{3}[A-Z]{2})/g, "$1$2")
        .replace(/\s*-\s*(\d+)\b/g, "-$1");
      const rawTitle = cleanSpaces(cols[1]);
      const rawQuarter = cleanSpaces(cols[2]);
      const rawGroup = cleanSpaces(cols[3]).replace(/^(?:Tender\s*)?(?:工程類別及|准許投標|最低組別)+\s*/gi, "");
      const rawCost = cleanSpaces(cols[4]);
      const rawContact = cleanSpaces(cols[5]).replace(/^(?:土木工程拓展署|渠務署|路政署|水務署|建築署)\s*/g, "");

      if (!rawTitle || !isReadableText(rawTitle)) continue;

      const { tenderRef, titleZh, titleEn } = splitTitleBlock(rawTitle, dept, results.length);
      const qInfo = normalizeForecastQuarter(rawQuarter) ?? {
        quarter: "未來 4 季（待定）",
        sortClosingIso: "2027-06-30T12:00:00+08:00",
      };
      const costRangeCode = extractCostRangeCode(rawCost);

      results.push({
        pwpItemNo: rawPwp && rawPwp !== "-" ? rawPwp : undefined,
        tenderRef,
        title: titleZh,
        titleEn,
        forecastQuarter: qInfo.quarter,
        sortClosingIso: qInfo.sortClosingIso,
        groupText: rawGroup,
        costRangeCode,
        contactOfficer: rawContact || `${DEPARTMENT_LABELS[dept].zh}招標預報聯絡人`,
      });
    }
  }

  return results;
}

function toForecastTenderItem(
  parsed: ParsedPdfForecastRow,
  dept: DepartmentCode,
  pdfUrl: string,
  nowIso: string,
  pubYmd: string,
  idx: number
): TenderItem {
  const contractorGroup = extractContractorGroupFromText(
    parsed.groupText,
    parsed.groupText || "以官方招標預報為準"
  );
  const devbGroup = detectDevbContractorGroup(contractorGroup);
  const hasCostRange = Boolean(parsed.costRangeCode);

  const item: TenderItem = {
    id: `forecast-${dept.toLowerCase()}-${parsed.tenderRef.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
    tenderRef: parsed.tenderRef,
    pwpItemNo: parsed.pwpItemNo,
    title: parsed.title,
    titleEn: parsed.titleEn,
    department: dept,
    departmentNameZh: DEPARTMENT_LABELS[dept].zh,
    category: inferCategoryFromText(`${parsed.tenderRef} ${parsed.title} ${parsed.groupText}`, "Civil"),
    contractType: inferContractTypeFromText(`${parsed.title} ${parsed.titleEn} ${parsed.groupText}`),
    noticeType: "forecast",
    status: "Forecast",
    publishDate: pubYmd,
    closingDate: parsed.sortClosingIso,
    forecastQuarter: parsed.forecastQuarter,
    costRangeCode: parsed.costRangeCode,
    estimatedValueHKD: null,
    valueBasis: hasCostRange
      ? "devb_cost_range"
      : devbGroup
      ? "devb_group_band"
      : "undisclosed",
    contractorGroup,
    location: "香港特別行政區",
    contactOfficer: parsed.contactOfficer,
    sourceUrl: pdfUrl,
    summary: `發展局／${DEPARTMENT_LABELS[dept].zh}招標預報：暫定 ${parsed.forecastQuarter} 招標${parsed.pwpItemNo ? `（工務計劃編號 ${parsed.pwpItemNo}）` : ""}。`,
    keyScope: [
      `暫定招標日期：${parsed.forecastQuarter}`,
      parsed.costRangeCode
        ? `DEVB 估計造價級別：${parsed.costRangeCode}`
        : "估計造價級別：請參閱官方 PDF",
      `准許投標組別／資格：${contractorGroup}`,
    ],
    bookmarked: false,
    sourceMode: "live",
    updatedAt: nowIso,
  };

  const coords = resolveTenderCoordinates(item);
  return {
    ...item,
    location: coords.isTerritoryWide
      ? item.location
      : coords.siteNameZh ?? coords.districtZh,
    coordinates: coords,
  };
}

async function discoverLatestPdfUrl(
  pageUrl: string,
  fallbackPdfUrl: string,
  hrefHint: RegExp,
  timeoutMs: number,
  fetchImpl?: FetchLike
): Promise<string> {
  const pageRes = await fetchWithTimeout(pageUrl, timeoutMs, fetchImpl);
  if (!pageRes.ok || !pageRes.text) return fallbackPdfUrl;

  const pdfMatches = Array.from(
    pageRes.text.matchAll(/href=["']([^"']+\.pdf(?:\?[^"']*)?)["']/gi)
  ).map((m) => m[1]);

  const preferred =
    pdfMatches.find((h) => hrefHint.test(h)) ??
    pdfMatches.find((h) => /forecast|Q[1-4]|預報/i.test(h));

  if (!preferred) return fallbackPdfUrl;
  try {
    return new URL(preferred, pageUrl).toString();
  } catch {
    return fallbackPdfUrl;
  }
}

interface PdfForecastConfig {
  id: string;
  name: string;
  department: DepartmentCode;
  pageUrl: string;
  fallbackPdfUrl: string;
  hrefHint: RegExp;
}

const PDF_FORECAST_CONFIGS: PdfForecastConfig[] = [
  {
    id: "forecast-archsd",
    name: "建築署 ArchSD 工程招標預報 (PDF)",
    department: "ArchSD",
    pageUrl: "https://www.archsd.gov.hk/tc/newforecastworks.html",
    fallbackPdfUrl:
      "https://www.archsd.gov.hk/media/tenders-notices/Q4-2026_to_Q3-2027_en_tc.pdf",
    hrefHint: /tenders-notices\/.*Q\d/i,
  },
  {
    id: "forecast-cedd",
    name: "土木工程拓展署 CEDD 招標預報 (PDF)",
    department: "CEDD",
    pageUrl: "https://www.cedd.gov.hk/tc/tender-notices/contracts/forecast-of-invitations-to-tender/index.html",
    fallbackPdfUrl:
      "https://www.cedd.gov.hk/filemanager/eng/content_286/Forecast%20of%20Invitation%20to%20Tender_202610_r2.pdf",
    hrefHint: /Forecast.*Tender/i,
  },
  {
    id: "forecast-dsd",
    name: "渠務署 DSD 工程招標預報 (PDF)",
    department: "DSD",
    pageUrl: "https://www.dsd.gov.hk/TC/Tender_Notices/Forecast_of_Invitation_to_DSD_Tenders/index.html",
    fallbackPdfUrl:
      "https://www.dsd.gov.hk/uploads/page/TenderNotices/AllProjects/Forecast%20of%20Tenders/Forecast%20of%20Tenders%20for%20WDs%20(DSD)_Q42026%20to%20Q32027_r1_TC.pdf",
    hrefHint: /Forecast.*DSD|Forecast.*Tenders/i,
  },
  {
    id: "forecast-hyd",
    name: "路政署 HyD 預計招標工程合約 (PDF)",
    department: "HyD",
    pageUrl: "https://www.hyd.gov.hk/tc/tender_notices/contracts/forecast_of_invitation/index.html",
    fallbackPdfUrl:
      "https://www.hyd.gov.hk/tc/tender_notices/contracts/forecast_of_invitation/doc/HyD.pdf",
    hrefHint: /HyD\.pdf|forecast/i,
  },
  {
    id: "forecast-wsd",
    name: "水務署 WSD 工程招標預報 (PDF)",
    department: "WSD",
    pageUrl: "https://www.wsd.gov.hk/tc/tenders-contracts-and-consultancies/contracts/index.html",
    fallbackPdfUrl:
      "https://www.wsd.gov.hk/filemanager/tc/content_1919/Forecast_of_Invitation_to_Tender_2026Q4_to_2027Q3_WSD_Eng_T_Chin.pdf",
    hrefHint: /Forecast_of_Invitation_to_Tender/i,
  },
];

function createPdfForecastAdapter(cfg: PdfForecastConfig): TenderSourceAdapter {
  return {
    id: cfg.id,
    name: cfg.name,
    department: cfg.department,
    endpoint: cfg.pageUrl,

    async fetchTenders(
      options: AdapterExecutionOptions
    ): Promise<AdapterFetchOutcome<TenderItem>> {
      const started = Date.now();
      const refDate = options.referenceDate ?? new Date();
      const baseline = buildBaselineForecasts(refDate).filter(
        (t) => t.department === cfg.department
      );

      if (options.mode === "fallback") {
        return {
          items: baseline,
          mode: "fallback",
          ok: true,
          durationMs: Math.max(1, Date.now() - started),
          message: `使用 ${cfg.department} 招標預報離線基準資料 (${baseline.length} 筆)`,
          endpoint: cfg.fallbackPdfUrl,
        };
      }

      const timeoutMs = options.timeoutMs ?? 8000;
      const pdfUrl = await discoverLatestPdfUrl(
        cfg.pageUrl,
        cfg.fallbackPdfUrl,
        cfg.hrefHint,
        Math.min(4500, timeoutMs),
        options.fetchImpl
      );

      const pdfRes = await fetchBufferWithTimeout(pdfUrl, timeoutMs, options.fetchImpl);
      if (!pdfRes.ok || pdfRes.buffer.length === 0) {
        return {
          items: baseline,
          mode: "fallback",
          ok: false,
          durationMs: Math.max(1, Date.now() - started),
          message: `下載 ${cfg.department} 招標預報 PDF 失敗 (${pdfRes.error ?? "error"})，已切換至基準預報`,
          endpoint: pdfUrl,
        };
      }

      try {
        const parsedRows = await parseDevbForecastPdf(pdfRes.buffer, cfg.department);
        if (parsedRows.length === 0) {
          return {
            items: baseline,
            mode: "fallback",
            ok: false,
            durationMs: Math.max(1, Date.now() - started),
            message: `${cfg.department} 預報 PDF 未能抽取有效文字，已切換至基準預報`,
            endpoint: pdfUrl,
          };
        }

        const nowIso = refDate.toISOString();
        const pubYmd = nowIso.slice(0, 10);
        const deduped: TenderItem[] = [];
        const seen = new Set<string>();

        for (const row of parsedRows) {
          const key = `${row.tenderRef}|${row.title.slice(0, 24)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          deduped.push(
            toForecastTenderItem(row, cfg.department, pdfUrl, nowIso, pubYmd, deduped.length)
          );
          if (deduped.length >= 15) break;
        }

        return {
          items: deduped,
          mode: "live",
          ok: true,
          durationMs: Math.max(1, Date.now() - started),
          message: `即時解析官方招標預報 PDF 成功 (${deduped.length} 項未來工程)`,
          endpoint: pdfUrl,
        };
      } catch (err) {
        return {
          items: baseline,
          mode: "fallback",
          ok: false,
          durationMs: Math.max(1, Date.now() - started),
          message: `${cfg.department} 預報 PDF 解析異常 (${err instanceof Error ? err.message : "error"})，已切換至基準預報`,
          endpoint: pdfUrl,
        };
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 6. Housing Authority Forecast Programs (from bptender_tc.json)
// ---------------------------------------------------------------------------
interface HaBpItem {
  desp?: string;
  ref?: string;
  filePath?: string;
  issueDate?: string;
  deadLineDate?: string;
  key?: string;
}

const HA_WORKS_FORECAST_REGEX =
  /共[六6]個月.*(?:建築|工程|保養|屋宇裝備)|建築（新工程）.*合約|設計及建造合約|分區定期保養合約|樓宇保養工程合約|屋宇裝備工程合約/i;

const haForecastAdapter: TenderSourceAdapter = {
  id: "forecast-ha",
  name: "房委會 HA 六個月招標預報 (bptender_tc.json)",
  department: "HA",
  endpoint: "https://www.housingauthority.gov.hk/json/bp-tender/bptender_tc.json",

  async fetchTenders(
    options: AdapterExecutionOptions
  ): Promise<AdapterFetchOutcome<TenderItem>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const baseline = buildBaselineForecasts(refDate).filter((t) => t.department === "HA");

    if (options.mode === "fallback") {
      return {
        items: baseline,
        mode: "fallback",
        ok: true,
        durationMs: Math.max(1, Date.now() - started),
        message: `使用 HA 招標預報離線基準資料 (${baseline.length} 筆)`,
        endpoint: this.endpoint,
      };
    }

    const res = await fetchWithTimeout(
      this.endpoint,
      options.timeoutMs ?? 6000,
      options.fetchImpl
    );
    if (!res.ok) {
      return {
        items: baseline,
        mode: "fallback",
        ok: false,
        durationMs: Math.max(1, Date.now() - started),
        message: `房委會預報 API 連線失敗 (${res.error ?? "HTTP error"})，已切換至基準預報`,
        endpoint: this.endpoint,
      };
    }

    try {
      const parsed = JSON.parse(res.text) as { bpTenderList?: HaBpItem[] };
      const list = Array.isArray(parsed.bpTenderList) ? parsed.bpTenderList : [];
      const worksPrograms = list.filter((it) => {
        const title = stripHtmlTags((it.desp ?? "").replace(/<br>/gi, " "));
        return title && HA_WORKS_FORECAST_REGEX.test(title);
      });

      if (worksPrograms.length === 0) {
        return {
          items: baseline,
          mode: "fallback",
          ok: false,
          durationMs: Math.max(1, Date.now() - started),
          message: "房委會 JSON 暫未發現建築／工程預報公告，已切換至基準預報",
          endpoint: this.endpoint,
        };
      }

      const nowIso = refDate.toISOString();
      const items: TenderItem[] = worksPrograms.slice(0, 10).map((it, idx) => {
        const title = stripHtmlTags((it.desp ?? "").replace(/<br>/gi, " "));
        const qInfo = normalizeForecastQuarter(title) ?? {
          quarter: "未來六個月",
          sortClosingIso: "2027-05-31T12:00:00+08:00",
        };
        const pubYmd = parseHkDateYmd(it.issueDate ?? "") ?? nowIso.slice(0, 10);
        const ref = `HA-FC-${it.key ?? idx + 1}`;
        const contractorGroup = extractContractorGroupFromText(
          `房屋委員會 ${title}`,
          "HA List — Approved Contractors"
        );
        const sourceUrl = it.filePath
          ? new URL(it.filePath, "https://www.housingauthority.gov.hk").toString()
          : "https://www.housingauthority.gov.hk/tc/business-partnerships/tenders/index.html";

        const baseItem: TenderItem = {
          id: `forecast-ha-${it.key ?? idx + 1}`,
          tenderRef: ref,
          title,
          titleEn: title,
          department: "HA",
          departmentNameZh: DEPARTMENT_LABELS.HA.zh,
          category: inferCategoryFromText(title, "Building"),
          contractType: inferContractTypeFromText(title),
          noticeType: "forecast",
          status: "Forecast",
          publishDate: pubYmd,
          closingDate: qInfo.sortClosingIso,
          forecastQuarter: qInfo.quarter,
          estimatedValueHKD: null,
          valueBasis: "undisclosed",
          contractorGroup,
          location: "全港房委會公營房屋地盤",
          contactOfficer: "房屋署發展及建築處工料測量及採購組",
          sourceUrl,
          summary: `香港房屋委員會半年期工程招標預報（發佈日期 ${pubYmd}），涵蓋期 ${qInfo.quarter}。`,
          keyScope: [
            `預報招標時段：${qInfo.quarter}`,
            "預審合格承建商將另行按個別合約獲正式邀請落標",
          ],
          bookmarked: false,
          sourceMode: "live",
          updatedAt: nowIso,
        };

        return {
          ...baseItem,
          coordinates: resolveTenderCoordinates(baseItem),
        };
      });

      return {
        items,
        mode: "live",
        ok: true,
        durationMs: Math.max(1, Date.now() - started),
        message: `即時讀取房委會 JSON 成功 (${items.length} 項六個月工程招標預報)`,
        endpoint: this.endpoint,
      };
    } catch {
      return {
        items: baseline,
        mode: "fallback",
        ok: false,
        durationMs: Math.max(1, Date.now() - started),
        message: "房委會預報 JSON 解析失敗，已切換至基準預報",
        endpoint: this.endpoint,
      };
    }
  },
};

export const FORECAST_SOURCE_ADAPTERS: TenderSourceAdapter[] = [
  ...PDF_FORECAST_CONFIGS.map(createPdfForecastAdapter),
  haForecastAdapter,
];

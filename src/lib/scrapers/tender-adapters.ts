import zlib from "node:zlib";
import { buildBaselineTenders } from "@/data/baseline-tenders";
import { detectDevbContractorGroup } from "@/lib/format";
import { resolveTenderCoordinates } from "@/lib/hk-geo";
import {
  DEPARTMENT_LABELS,
  DepartmentCode,
  TenderItem,
} from "@/types/radar";
import { fetchWithTimeout, stripHtmlTags } from "./http";
import {
  deriveTenderStatus,
  extractContractorGroupFromText,
  extractHtmlTableRows,
  inferCategoryFromText,
  inferContractTypeFromText,
  parseHkDateToIso,
  parseHkDateYmd,
} from "./parsers";
import {
  AdapterExecutionOptions,
  AdapterFetchOutcome,
  FetchLike,
  TenderSourceAdapter,
} from "./types";

function cleanEscapedText(raw: string): string {
  const unescaped = raw
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;/gi, " ")
    .replace(/\\\//g, "/");
  return stripHtmlTags(unescaped);
}

function makeSlug(prefix: string, ref: string, fallbackIdx: number): string {
  const safe = ref.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${prefix}-${safe || `item-${fallbackIdx}`}`;
}

function finalizeItem(item: TenderItem): TenderItem {
  const coords = resolveTenderCoordinates(item);
  const isGenericLocation =
    item.location === "香港特別行政區" ||
    item.location === "香港房屋委員會地盤／屋邨";
  return {
    ...item,
    location:
      isGenericLocation && !coords.isTerritoryWide
        ? coords.siteNameZh ?? coords.districtZh
        : item.location,
    coordinates: coords,
  };
}

function sortCurrentLiveItems(items: TenderItem[]): TenderItem[] {
  return [...items].sort((a, b) => {
    const aOpen = a.status === "Open" || a.status === "Closing Soon";
    const bOpen = b.status === "Open" || b.status === "Closing Soon";
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    if (aOpen) {
      return Date.parse(a.closingDate) - Date.parse(b.closingDate);
    }
    return Date.parse(b.closingDate) - Date.parse(a.closingDate);
  });
}

async function fetchDetailMetadata(
  url: string,
  timeoutMs: number,
  fetchImpl?: FetchLike
): Promise<{
  contractorGroup?: string;
  summary?: string;
  contactOfficer?: string;
}> {
  if (!url || url.toLowerCase().endsWith(".pdf")) return {};
  const res = await fetchWithTimeout(url, timeoutMs, fetchImpl);
  if (!res.ok || !res.text) return {};
  const text = stripHtmlTags(res.text);

  const groupMatch = text.match(
    /(?:認可公共工程(?:物料供應商及專門)?承[建造]商名[冊册][\s\S]{0,160}|現採用選擇性招標[\s\S]{0,160})/
  );
  const contractorGroup = groupMatch
    ? extractContractorGroupFromText(groupMatch[0], "")
    : extractContractorGroupFromText(text, "");

  const scopeMatch = text.match(
    /(?:工程主要包括|合約工程範圍包括|服務主要包括|工程預計於)[^。]{10,220}。/
  );
  const contactMatch = text.match(
    /(?:如有查詢，請聯絡|聯絡)[:：\s]*([^\n。]{6,90})/
  );

  return {
    contractorGroup: contractorGroup || undefined,
    summary: scopeMatch ? scopeMatch[0].trim() : undefined,
    contactOfficer: contactMatch ? contactMatch[1].trim() : undefined,
  };
}

function makeFallbackOutcome(
  dept: DepartmentCode,
  endpoint: string,
  started: number,
  refDate: Date,
  ok: boolean,
  message: string
): AdapterFetchOutcome<TenderItem> {
  const items = buildBaselineTenders(refDate).filter((t) => t.department === dept);
  return {
    items,
    mode: "fallback",
    ok,
    durationMs: Math.max(1, Date.now() - started),
    message,
    endpoint,
  };
}

// ---------------------------------------------------------------------------
// 1. ArchSD — Official PSI JSON (tender.json + ca3m-tc.json)
// ---------------------------------------------------------------------------
interface ArchSdTenderRow {
  Reference?: string;
  Subject?: string;
  Contact?: string;
  "Closing date/time"?: string;
  Remarks?: string;
}

interface ArchSdAwardedRow {
  招標編號?: string;
  項目?: string;
  批出日期?: string;
  承造商名稱及地址?: string;
  "價值 (港幣)"?: string;
}

const archsdAdapter: TenderSourceAdapter = {
  id: "tender-archsd",
  name: "建築署 ArchSD 招標及批出 JSON",
  department: "ArchSD",
  endpoint: "https://www.archsd.gov.hk/tc/psi/tender.json",

  async fetchTenders(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<TenderItem>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const timeoutMs = options.timeoutMs ?? 6500;

    if (options.mode === "fallback") {
      return makeFallbackOutcome(
        "ArchSD",
        this.endpoint,
        started,
        refDate,
        true,
        "使用 ArchSD 結構化離線基準資料"
      );
    }

    const [tenderRes, awardedRes] = await Promise.all([
      fetchWithTimeout("https://www.archsd.gov.hk/tc/psi/tender.json", timeoutMs, options.fetchImpl),
      fetchWithTimeout("https://www.archsd.gov.hk/tc/psi/ca3m-tc.json", timeoutMs, options.fetchImpl),
    ]);

    if (!tenderRes.ok) {
      return makeFallbackOutcome(
        "ArchSD",
        this.endpoint,
        started,
        refDate,
        false,
        `即時連線失敗 (${tenderRes.error ?? "HTTP error"})，已切換至離線基準資料`
      );
    }

    const nowIso = refDate.toISOString();
    const liveItems: TenderItem[] = [];

    try {
      const sanitized = tenderRes.text.trim().replace(/\}\s*\{/g, "},{");
      const rows = JSON.parse(sanitized) as ArchSdTenderRow[];
      const deduped = new Map<string, { row: ArchSdTenderRow; closingIso: string; ref: string; pwp?: string }>();

      for (const row of rows) {
        const rawRef = cleanEscapedText(row.Reference ?? "");
        const title = cleanEscapedText(row.Subject ?? "");
        const closingIso = parseHkDateToIso(row["Closing date/time"] ?? "");
        if (!title || !closingIso) continue;

        const pwpMatch = rawRef.match(/工務計劃編號\s*([A-Z0-9\s及]+)/i);
        const cleanRef =
          rawRef
            .replace(/^合約編號\s*/i, "")
            .replace(/\s*\(工務計劃編號[\s\S]*$/i, "")
            .trim() || rawRef;

        const existing = deduped.get(cleanRef);
        if (!existing || Date.parse(closingIso) > Date.parse(existing.closingIso)) {
          deduped.set(cleanRef, {
            row,
            closingIso,
            ref: cleanRef,
            pwp: pwpMatch?.[1]?.trim(),
          });
        }
      }

      const sorted = Array.from(deduped.values()).sort((a, b) => {
        const aOpen = Date.parse(a.closingIso) >= refDate.getTime();
        const bOpen = Date.parse(b.closingIso) >= refDate.getTime();
        if (aOpen !== bOpen) return aOpen ? -1 : 1;
        return aOpen
          ? Date.parse(a.closingIso) - Date.parse(b.closingIso)
          : Date.parse(b.closingIso) - Date.parse(a.closingIso);
      });

      for (const entry of sorted.slice(0, 6)) {
        const title = cleanEscapedText(entry.row.Subject ?? "");
        const remarks = cleanEscapedText(entry.row.Remarks ?? "");
        const contactRaw = cleanEscapedText(entry.row.Contact ?? "");
        const contactMatch = contactRaw.match(/如有查詢，請聯絡[:：]\s*([^電傳]{4,60})/);
        const contractorGroup = extractContractorGroupFromText(remarks, "以官方招標公告為準");
        const devbGroup = detectDevbContractorGroup(contractorGroup);

        liveItems.push(
          finalizeItem({
            id: makeSlug("archsd-live", entry.ref, liveItems.length),
            tenderRef: entry.ref,
            pwpItemNo: entry.pwp,
            title,
            titleEn: title,
            department: "ArchSD",
            departmentNameZh: DEPARTMENT_LABELS.ArchSD.zh,
            category: inferCategoryFromText(`${entry.ref} ${title}`, "Building"),
            contractType: inferContractTypeFromText(`${entry.ref} ${title}`),
            noticeType: "current",
            status: deriveTenderStatus(entry.closingIso, refDate),
            publishDate: entry.closingIso.slice(0, 10),
            closingDate: entry.closingIso,
            estimatedValueHKD: null,
            valueBasis: devbGroup ? "devb_group_band" : "undisclosed",
            contractorGroup,
            location: "香港特別行政區",
            contactOfficer: contactMatch?.[1]?.trim() || "建築署工料測量處",
            sourceUrl: "https://www.archsd.gov.hk/tc/tenders-notices/works.html",
            summary: remarks
              ? remarks.slice(0, 180)
              : `即時擷取自建築署 PSI 招標數據 (tender.json)。`,
            keyScope: ["資料直接來自建築署 data.gov.hk / PSI 開放 JSON"],
            bookmarked: false,
            sourceMode: "live",
            updatedAt: nowIso,
          })
        );
      }
    } catch {
      return makeFallbackOutcome(
        "ArchSD",
        this.endpoint,
        started,
        refDate,
        false,
        "ArchSD JSON 解析異常，已切換至基準資料"
      );
    }

    if (awardedRes.ok && awardedRes.text) {
      try {
        const sanitizedAward = awardedRes.text.trim().replace(/\[\s*,/g, "[");
        const parsedAward = JSON.parse(sanitizedAward) as Array<{ content?: ArchSdAwardedRow[] }>;
        const awardRows = Array.isArray(parsedAward?.[0]?.content)
          ? parsedAward[0].content.filter((r) => r && r.招標編號 && r.項目)
          : [];

        const sortedAwards = awardRows
          .map((r) => ({
            r,
            awardIso: parseHkDateToIso(r.批出日期 ?? "") ?? "2025-01-01T12:00:00+08:00",
          }))
          .sort((a, b) => Date.parse(b.awardIso) - Date.parse(a.awardIso));

        for (const { r, awardIso } of sortedAwards.slice(0, 3)) {
          const ref = cleanEscapedText(r.招標編號 ?? "");
          const title = cleanEscapedText(r.項目 ?? "");
          const rawVal = Number(String(r["價值 (港幣)"] ?? "").replace(/[^0-9.]/g, ""));
          const valMillions =
            Number.isFinite(rawVal) && rawVal > 0
              ? Math.round((rawVal / 1_000_000) * 100) / 100
              : null;
          const contractor = cleanEscapedText(r.承造商名稱及地址 ?? "");

          liveItems.push(
            finalizeItem({
              id: makeSlug("archsd-award", ref, liveItems.length),
              tenderRef: ref,
              title,
              titleEn: title,
              department: "ArchSD",
              departmentNameZh: DEPARTMENT_LABELS.ArchSD.zh,
              category: inferCategoryFromText(`${ref} ${title}`, "Building"),
              contractType: inferContractTypeFromText(`${ref} ${title}`),
              noticeType: "current",
              status: "Awarded",
              publishDate: awardIso.slice(0, 10),
              closingDate: awardIso,
              estimatedValueHKD: valMillions,
              valueBasis: valMillions ? "official" : "undisclosed",
              contractorGroup: contractor ? `中標承建商：${contractor.split(",")[0]}` : "以官方批出合約公告為準",
              location: "香港特別行政區",
              contactOfficer: "建築署工料測量處",
              sourceUrl:
                "https://www.archsd.gov.hk/tc/tenders-notices/works/contracts-awarded-in-the-past-three-months.html",
              summary: contractor
                ? `已批出合約（批出日期 ${awardIso.slice(0, 10)}）· 中標承建商：${contractor}`
                : `已批出合約（批出日期 ${awardIso.slice(0, 10)}）`,
              keyScope: ["官方批出合約實價（來自建築署 ca3m-tc.json）"],
              bookmarked: false,
              sourceMode: "live",
              updatedAt: nowIso,
            })
          );
        }
      } catch {
        // Non-fatal if awarded feed parses poorly
      }
    }

    if (liveItems.length === 0) {
      return makeFallbackOutcome(
        "ArchSD",
        this.endpoint,
        started,
        refDate,
        false,
        "ArchSD 暫無有效招標項目，已切換至基準資料"
      );
    }

    return {
      items: liveItems,
      mode: "live",
      ok: true,
      durationMs: Math.max(1, Date.now() - started),
      message: `即時抓取成功，解析 ${liveItems.length} 份 ArchSD 招標與已批出合約`,
      endpoint: this.endpoint,
    };
  },
};

// ---------------------------------------------------------------------------
// 2. CEDD — HTML Table + Parallel Detail Page Enrichment
// ---------------------------------------------------------------------------
const ceddAdapter: TenderSourceAdapter = {
  id: "tender-cedd",
  name: "土木工程拓展署 CEDD 招標公告",
  department: "CEDD",
  endpoint: "https://www.cedd.gov.hk/tc/tender-notices/contracts/tender-notices/index.html",

  async fetchTenders(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<TenderItem>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const timeoutMs = options.timeoutMs ?? 6000;

    if (options.mode === "fallback") {
      return makeFallbackOutcome(
        "CEDD",
        this.endpoint,
        started,
        refDate,
        true,
        "使用 CEDD 結構化離線基準資料"
      );
    }

    const res = await fetchWithTimeout(this.endpoint, timeoutMs, options.fetchImpl);
    if (!res.ok) {
      return makeFallbackOutcome(
        "CEDD",
        this.endpoint,
        started,
        refDate,
        false,
        `即時連線失敗 (${res.error ?? "HTTP error"})，已切換至離線基準資料`
      );
    }

    const rows = extractHtmlTableRows(res.text).filter(
      (r) => r.cells.length >= 3 && /合約編號|\/20\d{2}\//i.test(r.cells[0])
    );

    if (rows.length === 0) {
      return makeFallbackOutcome(
        "CEDD",
        this.endpoint,
        started,
        refDate,
        false,
        "CEDD 網頁未見標準招標表格，已切換至離線基準資料"
      );
    }

    const nowIso = refDate.toISOString();
    const picked = rows.slice(0, 6);
    const details = await Promise.all(
      picked.map((r) => {
        const href = r.hrefs[0] ? new URL(r.hrefs[0], this.endpoint).toString() : "";
        return fetchDetailMetadata(href, 3500, options.fetchImpl).then((meta) => ({
          meta,
          url: href || this.endpoint,
        }));
      })
    );

    const items: TenderItem[] = [];
    for (let i = 0; i < picked.length; i++) {
      const [rawRef, title, rawClosing] = picked[i].cells;
      const cleanRef = rawRef.replace(/^合約編號[:：\s]*/i, "").trim();
      const closingIso =
        parseHkDateToIso(rawClosing) ??
        new Date(refDate.getTime() + 14 * 86_400_000).toISOString();
      const { meta, url } = details[i];
      const contractorGroup = meta.contractorGroup || "以官方招標公告為準";
      const devbGroup = detectDevbContractorGroup(contractorGroup);

      items.push(
        finalizeItem({
          id: makeSlug("cedd-live", cleanRef, i),
          tenderRef: cleanRef,
          title,
          titleEn: title,
          department: "CEDD",
          departmentNameZh: DEPARTMENT_LABELS.CEDD.zh,
          category: inferCategoryFromText(`${cleanRef} ${title}`, "Civil"),
          contractType: inferContractTypeFromText(title),
          noticeType: "current",
          status: deriveTenderStatus(closingIso, refDate),
          publishDate: refDate.toISOString().slice(0, 10),
          closingDate: closingIso,
          estimatedValueHKD: null,
          valueBasis: devbGroup ? "devb_group_band" : "undisclosed",
          contractorGroup,
          location: "香港特別行政區",
          contactOfficer: meta.contactOfficer || "土木工程拓展署招標組",
          sourceUrl: url,
          summary: meta.summary || `即時擷取自土木工程拓展署現正招標網頁 (${cleanRef})。`,
          keyScope: ["資料即時解析自 CEDD 招標公告及詳細條款頁"],
          bookmarked: false,
          sourceMode: "live",
          updatedAt: nowIso,
        })
      );
    }

    return {
      items: sortCurrentLiveItems(items),
      mode: "live",
      ok: true,
      durationMs: Math.max(1, Date.now() - started),
      message: `即時抓取成功，解析 ${items.length} 份 CEDD 現正招標公告`,
      endpoint: this.endpoint,
    };
  },
};

// ---------------------------------------------------------------------------
// 3. DSD — Compressed Current Tender JSON JS Bundle (zlib raw inflate)
// ---------------------------------------------------------------------------
interface DsdRawItem {
  id?: number;
  title?: string;
  reference_no?: string;
  link?: string;
  deadline?: string;
  begin_date?: string;
  end_date?: string;
}

const dsdAdapter: TenderSourceAdapter = {
  id: "tender-dsd",
  name: "渠務署 DSD 壓縮招標數據",
  department: "DSD",
  endpoint: "https://www.dsd.gov.hk/assets/js/TC/currenttender-data-compress.js",

  async fetchTenders(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<TenderItem>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const timeoutMs = options.timeoutMs ?? 6000;

    if (options.mode === "fallback") {
      return makeFallbackOutcome(
        "DSD",
        this.endpoint,
        started,
        refDate,
        true,
        "使用 DSD 結構化離線基準資料"
      );
    }

    const res = await fetchWithTimeout(this.endpoint, timeoutMs, options.fetchImpl);
    if (!res.ok) {
      return makeFallbackOutcome(
        "DSD",
        this.endpoint,
        started,
        refDate,
        false,
        `即時連線失敗 (${res.error ?? "HTTP error"})，已切換至離線基準資料`
      );
    }

    try {
      const m = res.text.match(/currentTenderData\s*=\s*'([^']+)'/);
      if (!m) {
        throw new Error("Missing currentTenderData payload");
      }
      const inflated = zlib.inflateRawSync(Buffer.from(m[1], "base64")).toString("utf-8");
      const rawRows = JSON.parse(inflated) as DsdRawItem[];
      const withDates = rawRows
        .map((r) => {
          const closingIso =
            parseHkDateToIso(r.end_date ?? "") ?? parseHkDateToIso(r.deadline ?? "");
          return { r, closingIso };
        })
        .filter((x): x is { r: DsdRawItem; closingIso: string } =>
          Boolean(x.closingIso && x.r.title)
        )
        .sort((a, b) => {
          const aOpen = Date.parse(a.closingIso) >= refDate.getTime();
          const bOpen = Date.parse(b.closingIso) >= refDate.getTime();
          if (aOpen !== bOpen) return aOpen ? -1 : 1;
          return aOpen
            ? Date.parse(a.closingIso) - Date.parse(b.closingIso)
            : Date.parse(b.closingIso) - Date.parse(a.closingIso);
        });

      const picked = withDates.slice(0, 6);
      if (picked.length === 0) {
        return makeFallbackOutcome(
          "DSD",
          this.endpoint,
          started,
          refDate,
          false,
          "DSD 數據未包含有效招標項目，已切換至離線基準資料"
        );
      }

      const detailBase = "https://www.dsd.gov.hk/TC/Tender_Notices/Current_Tenders/";
      const details = await Promise.all(
        picked.map(({ r }) => {
          const detailUrl = r.link ? new URL(r.link, detailBase).toString() : detailBase + "index.html";
          return fetchDetailMetadata(detailUrl, 3500, options.fetchImpl).then((meta) => ({
            meta,
            detailUrl,
          }));
        })
      );

      const nowIso = refDate.toISOString();
      const items: TenderItem[] = picked.map(({ r, closingIso }, i) => {
        const ref = (r.reference_no ?? `DSD-${r.id ?? i}`).replace(/^Contract No\.?\s*/i, "").trim();
        const title = cleanEscapedText(r.title ?? "");
        const pubYmd = parseHkDateYmd(r.begin_date ?? "") ?? closingIso.slice(0, 10);
        const { meta, detailUrl } = details[i];
        const contractorGroup = meta.contractorGroup || "以官方招標公告為準";
        const devbGroup = detectDevbContractorGroup(contractorGroup);

        return finalizeItem({
          id: makeSlug("dsd-live", `${ref}-${r.id ?? i}`, i),
          tenderRef: ref,
          title,
          titleEn: title,
          department: "DSD",
          departmentNameZh: DEPARTMENT_LABELS.DSD.zh,
          category: inferCategoryFromText(`${ref} ${title}`, "Civil"),
          contractType: inferContractTypeFromText(title),
          noticeType: "current",
          status: deriveTenderStatus(closingIso, refDate),
          publishDate: pubYmd,
          closingDate: closingIso,
          estimatedValueHKD: null,
          valueBasis: devbGroup ? "devb_group_band" : "undisclosed",
          contractorGroup,
          location: "香港特別行政區",
          contactOfficer: meta.contactOfficer || "渠務署合約顧問及招標組",
          sourceUrl: detailUrl,
          summary: meta.summary || `即時擷取自渠務署官方招標數據 (${ref})。`,
          keyScope: ["資料即時解壓並解析自渠務署官方數據庫"],
          bookmarked: false,
          sourceMode: "live",
          updatedAt: nowIso,
        });
      });

      return {
        items,
        mode: "live",
        ok: true,
        durationMs: Math.max(1, Date.now() - started),
        message: `即時抓取成功，解析 ${items.length} 份 DSD 最新招標公告`,
        endpoint: this.endpoint,
      };
    } catch (err) {
      return makeFallbackOutcome(
        "DSD",
        this.endpoint,
        started,
        refDate,
        false,
        `DSD 數據解析失敗 (${err instanceof Error ? err.message : "error"})，已切換至離線基準資料`
      );
    }
  },
};

// ---------------------------------------------------------------------------
// 4. HyD — Prequalifications & Tender Notices Table + Detail Enrichment
// ---------------------------------------------------------------------------
const hydAdapter: TenderSourceAdapter = {
  id: "tender-hyd",
  name: "路政署 HyD 預審及招標公告",
  department: "HyD",
  endpoint: "https://www.hyd.gov.hk/tc/tender_notices/contracts/prequalifications_and_tender_notices/index.html",

  async fetchTenders(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<TenderItem>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const timeoutMs = options.timeoutMs ?? 6000;

    if (options.mode === "fallback") {
      return makeFallbackOutcome(
        "HyD",
        this.endpoint,
        started,
        refDate,
        true,
        "使用 HyD 結構化離線基準資料"
      );
    }

    const res = await fetchWithTimeout(this.endpoint, timeoutMs, options.fetchImpl);
    if (!res.ok) {
      return makeFallbackOutcome(
        "HyD",
        this.endpoint,
        started,
        refDate,
        false,
        `即時連線失敗 (${res.error ?? "HTTP error"})，已切換至離線基準資料`
      );
    }

    const rows = extractHtmlTableRows(res.text)
      .filter((r) => r.cells.length >= 4 && /\d{4}/.test(r.cells[0]) && /\d{4}/.test(r.cells[1]))
      .map((r) => {
        const pubYmd = parseHkDateYmd(r.cells[0]) ?? refDate.toISOString().slice(0, 10);
        const closingIso = parseHkDateToIso(r.cells[1]);
        const ref = r.cells[2].trim();
        const title = r.cells[3].trim();
        const href = r.hrefs[0] ? new URL(r.hrefs[0], this.endpoint).toString() : this.endpoint;
        return { pubYmd, closingIso, ref, title, href };
      })
      .filter((x): x is { pubYmd: string; closingIso: string; ref: string; title: string; href: string } =>
        Boolean(x.closingIso && x.title)
      )
      .sort((a, b) => {
        const aOpen = Date.parse(a.closingIso) >= refDate.getTime();
        const bOpen = Date.parse(b.closingIso) >= refDate.getTime();
        if (aOpen !== bOpen) return aOpen ? -1 : 1;
        return aOpen
          ? Date.parse(a.closingIso) - Date.parse(b.closingIso)
          : Date.parse(b.closingIso) - Date.parse(a.closingIso);
      });

    if (rows.length === 0) {
      return makeFallbackOutcome(
        "HyD",
        this.endpoint,
        started,
        refDate,
        false,
        "HyD 網頁未見標準招標表格，已切換至離線基準資料"
      );
    }

    const picked = rows.slice(0, 6);
    const details = await Promise.all(
      picked.map((r) => fetchDetailMetadata(r.href, 3500, options.fetchImpl))
    );

    const nowIso = refDate.toISOString();
    const items: TenderItem[] = picked.map((r, i) => {
      const meta = details[i];
      const contractorGroup = meta.contractorGroup || "以官方招標公告為準";
      const devbGroup = detectDevbContractorGroup(contractorGroup);

      return finalizeItem({
        id: makeSlug("hyd-live", r.ref, i),
        tenderRef: r.ref,
        title: r.title,
        titleEn: r.title,
        department: "HyD",
        departmentNameZh: DEPARTMENT_LABELS.HyD.zh,
        category: inferCategoryFromText(`${r.ref} ${r.title}`, "Civil"),
        contractType: inferContractTypeFromText(r.title),
        noticeType: "current",
        status: deriveTenderStatus(r.closingIso, refDate),
        publishDate: r.pubYmd,
        closingDate: r.closingIso,
        estimatedValueHKD: null,
        valueBasis: devbGroup ? "devb_group_band" : "undisclosed",
        contractorGroup,
        location: "香港特別行政區",
        contactOfficer: meta.contactOfficer || "路政署主要工程／市區辦事處",
        sourceUrl: r.href,
        summary: meta.summary || `即時擷取自路政署招標及預審公告網頁 (${r.ref})。`,
        keyScope: ["資料即時解析自路政署公告列表及詳細條款頁"],
        bookmarked: false,
        sourceMode: "live",
        updatedAt: nowIso,
      });
    });

    return {
      items,
      mode: "live",
      ok: true,
      durationMs: Math.max(1, Date.now() - started),
      message: `即時抓取成功，解析 ${items.length} 份 HyD 招標及預審公告`,
      endpoint: this.endpoint,
    };
  },
};

// ---------------------------------------------------------------------------
// 5. WSD — Contracts Tender Table + Detail Enrichment
// ---------------------------------------------------------------------------
const wsdAdapter: TenderSourceAdapter = {
  id: "tender-wsd",
  name: "水務署 WSD 合約招標告示",
  department: "WSD",
  endpoint: "https://www.wsd.gov.hk/tc/tenders-contracts-and-consultancies/contracts/tender/index.html",

  async fetchTenders(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<TenderItem>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const timeoutMs = options.timeoutMs ?? 6000;

    if (options.mode === "fallback") {
      return makeFallbackOutcome(
        "WSD",
        this.endpoint,
        started,
        refDate,
        true,
        "使用 WSD 結構化離線基準資料"
      );
    }

    const res = await fetchWithTimeout(this.endpoint, timeoutMs, options.fetchImpl);
    if (!res.ok) {
      return makeFallbackOutcome(
        "WSD",
        this.endpoint,
        started,
        refDate,
        false,
        `即時連線失敗 (${res.error ?? "HTTP error"})，已切換至離線基準資料`
      );
    }

    const parsedRows = extractHtmlTableRows(res.text)
      .filter((r) => r.cells.length >= 4 && /20\d{2}年/.test(r.cells[0]))
      .map((r) => {
        const pubYmd = parseHkDateYmd(r.cells[0]) ?? refDate.toISOString().slice(0, 10);
        const ref = r.cells[1].trim();
        const title = r.cells[2].replace(/\s+/g, " ").trim();
        const closingIso = parseHkDateToIso(r.cells[3]);
        const href = r.hrefs[0] ? new URL(r.hrefs[0], this.endpoint).toString() : this.endpoint;
        return { pubYmd, ref, title, closingIso, href };
      })
      .filter((x): x is { pubYmd: string; ref: string; title: string; closingIso: string; href: string } =>
        Boolean(x.closingIso && x.title && x.ref)
      );

    // Filter out non-engineering catering/security admin notices when engineering/works notices exist
    const worksRows = parsedRows.filter(
      (r) => !/飯堂|保安員|控制室提供支援人員|資料儲存系統/.test(r.title)
    );
    const pool = (worksRows.length > 0 ? worksRows : parsedRows).sort((a, b) => {
      const aOpen = Date.parse(a.closingIso) >= refDate.getTime();
      const bOpen = Date.parse(b.closingIso) >= refDate.getTime();
      if (aOpen !== bOpen) return aOpen ? -1 : 1;
      return aOpen
        ? Date.parse(a.closingIso) - Date.parse(b.closingIso)
        : Date.parse(b.closingIso) - Date.parse(a.closingIso);
    });

    if (pool.length === 0) {
      return makeFallbackOutcome(
        "WSD",
        this.endpoint,
        started,
        refDate,
        false,
        "WSD 網頁未見有效招標紀錄，已切換至離線基準資料"
      );
    }

    const picked = pool.slice(0, 6);
    const details = await Promise.all(
      picked.map((r) => fetchDetailMetadata(r.href, 3500, options.fetchImpl))
    );

    const nowIso = refDate.toISOString();
    const items: TenderItem[] = picked.map((r, i) => {
      const meta = details[i];
      const contractorGroup = meta.contractorGroup || "以官方招標公告為準";
      const devbGroup = detectDevbContractorGroup(contractorGroup);

      return finalizeItem({
        id: makeSlug("wsd-live", r.ref, i),
        tenderRef: r.ref,
        title: r.title,
        titleEn: r.title,
        department: "WSD",
        departmentNameZh: DEPARTMENT_LABELS.WSD.zh,
        category: inferCategoryFromText(`${r.ref} ${r.title}`, "Waterworks"),
        contractType: inferContractTypeFromText(r.title),
        noticeType: "current",
        status: deriveTenderStatus(r.closingIso, refDate),
        publishDate: r.pubYmd,
        closingDate: r.closingIso,
        estimatedValueHKD: null,
        valueBasis: devbGroup ? "devb_group_band" : "undisclosed",
        contractorGroup,
        location: "香港特別行政區",
        contactOfficer: meta.contactOfficer || "水務署工程採購組",
        sourceUrl: r.href,
        summary: meta.summary || `即時擷取自水務署合約招標告示網頁 (${r.ref})。`,
        keyScope: ["資料即時解析自水務署招標告示及詳細頁"],
        bookmarked: false,
        sourceMode: "live",
        updatedAt: nowIso,
      });
    });

    return {
      items,
      mode: "live",
      ok: true,
      durationMs: Math.max(1, Date.now() - started),
      message: `即時抓取成功，解析 ${items.length} 份 WSD 招標告示`,
      endpoint: this.endpoint,
    };
  },
};

// ---------------------------------------------------------------------------
// 6. HA — Official Business Partnerships Tender JSON (current items only)
// ---------------------------------------------------------------------------
interface HaBpTenderItem {
  desp?: string;
  ref?: string;
  filePath?: string;
  issueDate?: string;
  deadLineDate?: string;
  key?: string;
}

const HA_FORECAST_PROGRAM_REGEX =
  /共[六6]個月|建築（新工程）.*合約|設計及建造合約|分區定期保養合約|樓宇保養工程合約|屋宇裝備工程合約|屋邨潔淨|屋邨護衞|商業樓宇物業代管|停車場管理/i;

const haAdapter: TenderSourceAdapter = {
  id: "tender-ha",
  name: "房委會 HA 招標 JSON (bptender_tc.json)",
  department: "HA",
  endpoint: "https://www.housingauthority.gov.hk/json/bp-tender/bptender_tc.json",

  async fetchTenders(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<TenderItem>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const timeoutMs = options.timeoutMs ?? 6000;

    if (options.mode === "fallback") {
      return makeFallbackOutcome(
        "HA",
        this.endpoint,
        started,
        refDate,
        true,
        "使用 HA 結構化離線基準資料"
      );
    }

    const res = await fetchWithTimeout(this.endpoint, timeoutMs, options.fetchImpl);
    if (!res.ok) {
      return makeFallbackOutcome(
        "HA",
        this.endpoint,
        started,
        refDate,
        false,
        `即時連線失敗 (${res.error ?? "HTTP error"})，已切換至離線基準資料`
      );
    }

    try {
      const parsed = JSON.parse(res.text) as { bpTenderList?: HaBpTenderItem[] };
      const list = Array.isArray(parsed.bpTenderList) ? parsed.bpTenderList : [];

      const nonForecast = list.filter((it) => {
        const title = cleanEscapedText(it.desp ?? "");
        return title && !HA_FORECAST_PROGRAM_REGEX.test(title);
      });

      const engineeringPreferred = nonForecast.filter(
        (it) => !/僱員門診|牙齒保健/i.test(cleanEscapedText(it.desp ?? ""))
      );
      const chosen = engineeringPreferred.length > 0 ? engineeringPreferred : nonForecast;

      if (chosen.length === 0) {
        return makeFallbackOutcome(
          "HA",
          this.endpoint,
          started,
          refDate,
          false,
          "房委會目前僅刊載六個月期招標預報，現正個別招標暫採用基準資料"
        );
      }

      const nowIso = refDate.toISOString();
      const items: TenderItem[] = chosen.slice(0, 6).map((it, idx) => {
        const title = cleanEscapedText(it.desp ?? "");
        const ref =
          it.ref && it.ref.trim() && it.ref.trim() !== "-"
            ? it.ref.trim()
            : `HA-${it.key ?? idx + 1}`;
        const pubYmd = parseHkDateYmd(it.issueDate ?? "") ?? refDate.toISOString().slice(0, 10);
        const closingIso =
          parseHkDateToIso(it.deadLineDate ?? "", "10:00:00") ??
          new Date(refDate.getTime() + 14 * 86_400_000).toISOString();
        const url = it.filePath
          ? new URL(it.filePath, "https://www.housingauthority.gov.hk").toString()
          : "https://www.housingauthority.gov.hk/tc/business-partnerships/tenders/index.html";

        return finalizeItem({
          id: makeSlug("ha-live", ref, idx),
          tenderRef: ref,
          title,
          titleEn: title,
          department: "HA",
          departmentNameZh: DEPARTMENT_LABELS.HA.zh,
          category: inferCategoryFromText(`${ref} ${title}`, "Building"),
          contractType: inferContractTypeFromText(title),
          noticeType: "current",
          status: deriveTenderStatus(closingIso, refDate),
          publishDate: pubYmd,
          closingDate: closingIso,
          estimatedValueHKD: null,
          valueBasis: "undisclosed",
          contractorGroup: "HA List — Approved Contractors",
          location: "香港房屋委員會地盤／屋邨",
          contactOfficer: "房屋署發展及建築處採購組",
          sourceUrl: url,
          summary: `即時擷取自香港房屋委員會商業夥伴招標 API (bptender_tc.json)。`,
          keyScope: ["請點擊官方 PDF 招標公告查閱領取文件詳情"],
          bookmarked: false,
          sourceMode: "live",
          updatedAt: nowIso,
        });
      });

      return {
        items: sortCurrentLiveItems(items),
        mode: "live",
        ok: true,
        durationMs: Math.max(1, Date.now() - started),
        message: `即時抓取成功，解析 ${items.length} 份房委會個別招標公告`,
        endpoint: this.endpoint,
      };
    } catch {
      return makeFallbackOutcome(
        "HA",
        this.endpoint,
        started,
        refDate,
        false,
        "房委會 bptender JSON 解析失敗，已切換至離線基準資料"
      );
    }
  },
};

// ---------------------------------------------------------------------------
// 7. DEVB — Official Tender Notices Portal
// ---------------------------------------------------------------------------
const devbAdapter: TenderSourceAdapter = {
  id: "tender-devb",
  name: "發展局 DevB 招標及批出公告",
  department: "DevB",
  endpoint: "https://www.devb.gov.hk/tc/tender_notices/index.html",

  async fetchTenders(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<TenderItem>> {
    const started = Date.now();
    const refDate = options.referenceDate ?? new Date();
    const timeoutMs = options.timeoutMs ?? 6000;

    if (options.mode === "fallback") {
      return makeFallbackOutcome(
        "DevB",
        this.endpoint,
        started,
        refDate,
        true,
        "使用 DevB 結構化離線基準資料"
      );
    }

    const res = await fetchWithTimeout(this.endpoint, timeoutMs, options.fetchImpl);
    if (!res.ok) {
      return makeFallbackOutcome(
        "DevB",
        this.endpoint,
        started,
        refDate,
        false,
        `即時連線失敗 (${res.error ?? "HTTP error"})，已切換至離線基準資料`
      );
    }

    const linkRegex = /<a\b[^>]*href=["']([^"']+\.pdf)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const nowIso = refDate.toISOString();
    const items: TenderItem[] = [];
    const seen = new Set<string>();
    let match: RegExpExecArray | null;

    while ((match = linkRegex.exec(res.text)) !== null) {
      const href = match[1].trim();
      const title = stripHtmlTags(match[2]);
      if (!title || seen.has(href)) continue;
      seen.add(href);

      const isAward = /Award_Of_Tender|批出的招標/i.test(`${href} ${title}`);
      const refMatch =
        href.match(/(WT[-_]\d{3}[-_]\d{2}|20\d{2}\d{4}[A-Z]?)/i) ??
        title.match(/\b([A-Z]{2,4}[-/]\d{2,4}[-/]\d{2})\b/);
      const tenderRef = refMatch
        ? refMatch[1].replace(/_/g, "-").toUpperCase()
        : `DEVB-${items.length + 1}`;

      const dateFromHref = href.match(/(20\d{2})(\d{2})(\d{2})/);
      const inferDate = dateFromHref
        ? `${dateFromHref[1]}-${dateFromHref[2]}-${dateFromHref[3]}`
        : tenderRef.includes("25")
        ? "2026-01-23"
        : "2026-06-01";
      const closingIso = `${inferDate}T12:00:00+08:00`;
      const resolvedUrl = new URL(href, this.endpoint).toString();

      items.push(
        finalizeItem({
          id: makeSlug("devb-live", tenderRef, items.length),
          tenderRef,
          title,
          titleEn: title,
          department: "DevB",
          departmentNameZh: DEPARTMENT_LABELS.DevB.zh,
          category: inferCategoryFromText(title, "Building"),
          contractType: inferContractTypeFromText(title),
          noticeType: "current",
          status: isAward ? "Awarded" : deriveTenderStatus(closingIso, refDate),
          publishDate: inferDate,
          closingDate: closingIso,
          estimatedValueHKD: null,
          valueBasis: "undisclosed",
          contractorGroup: "以發展局官方招標／批出公告為準",
          location: "香港特別行政區",
          contactOfficer: "發展局（工務科）招標組",
          sourceUrl: resolvedUrl,
          summary: `即時擷取自發展局官方招標公告網頁（${isAward ? "已批出合約文件" : "招標公告 PDF"}）。`,
          keyScope: ["請開啟官方 PDF 查閱招標／批出完整條款"],
          bookmarked: false,
          sourceMode: "live",
          updatedAt: nowIso,
        })
      );
    }

    if (items.length === 0) {
      return makeFallbackOutcome(
        "DevB",
        this.endpoint,
        started,
        refDate,
        false,
        "DevB 招標網頁未解析到公告連結，已切換至離線基準資料"
      );
    }

    return {
      items: sortCurrentLiveItems(items),
      mode: "live",
      ok: true,
      durationMs: Math.max(1, Date.now() - started),
      message: `即時抓取成功，解析 ${items.length} 份 DevB 官方招標與批出公告`,
      endpoint: this.endpoint,
    };
  },
};

export const TENDER_SOURCE_ADAPTERS: TenderSourceAdapter[] = [
  archsdAdapter,
  ceddAdapter,
  dsdAdapter,
  hydAdapter,
  wsdAdapter,
  haAdapter,
  devbAdapter,
];

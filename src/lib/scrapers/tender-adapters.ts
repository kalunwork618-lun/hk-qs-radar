import { buildBaselineTenders } from "@/data/baseline-tenders";
import { detectDevbContractorGroup } from "@/lib/format";
import { resolveTenderCoordinates } from "@/lib/hk-geo";
import {
  DEPARTMENT_LABELS,
  DepartmentCode,
  TenderCategory,
  TenderItem,
} from "@/types/radar";
import { extractTenderAnchors, fetchWithTimeout } from "./http";
import {
  AdapterExecutionOptions,
  AdapterFetchOutcome,
  TenderSourceAdapter,
} from "./types";

interface DepartmentAdapterConfig {
  id: string;
  name: string;
  department: DepartmentCode;
  endpoint: string;
  defaultCategory: TenderCategory;
  refPattern: RegExp;
}

const DEPARTMENT_ADAPTER_CONFIGS: DepartmentAdapterConfig[] = [
  {
    id: "tender-archsd",
    name: "建築署 ArchSD 招標公告",
    department: "ArchSD",
    endpoint: "https://www.archsd.gov.hk/tc/tenders/tender-notices.html",
    defaultCategory: "Building",
    refPattern: /\b(?:SS|TC)\s?[A-Z]\d{3,4}\b/i,
  },
  {
    id: "tender-devb",
    name: "發展局 DevB 工務電子招標",
    department: "DevB",
    endpoint: "https://www.devb.gov.hk/tc/construction_sector_matters/tender_notices/index.html",
    defaultCategory: "Building",
    refPattern: /\bDEVB\/[A-Z0-9/-]+\b/i,
  },
  {
    id: "tender-ha",
    name: "房委會／房屋署 HA 招標公告",
    department: "HA",
    endpoint: "https://www.housingauthority.gov.hk/tc/business-partnerships/tenders/index.html",
    defaultCategory: "Building",
    refPattern: /\b(?:HA|20\d{2})\d{4,}\b/i,
  },
  {
    id: "tender-dsd",
    name: "渠務署 DSD 招標公告",
    department: "DSD",
    endpoint: "https://www.dsd.gov.hk/TC/Tender_Notices/Current_Tenders/index.html",
    defaultCategory: "Civil",
    refPattern: /\bDC\/\d{4}\/\d{2}\b/i,
  },
  {
    id: "tender-cedd",
    name: "土木工程拓展署 CEDD 招標公告",
    department: "CEDD",
    endpoint: "https://www.cedd.gov.hk/tc/tender-notices/contracts/index.html",
    defaultCategory: "Civil",
    refPattern: /\b(?:NE|ND|GE|KL|ED|YL|CV)\/\d{4}\/\d{2}\b/i,
  },
  {
    id: "tender-hyd",
    name: "路政署 HyD 招標公告",
    department: "HyD",
    endpoint: "https://www.hyd.gov.hk/tc/tender_notices/contracts/index.html",
    defaultCategory: "Civil",
    refPattern: /\bHY\/\d{4}\/\d{2}\b/i,
  },
  {
    id: "tender-wsd",
    name: "水務署 WSD 招標公告",
    department: "WSD",
    endpoint: "https://www.wsd.gov.hk/tc/tenders-contracts-and-consultancies/tenders/index.html",
    defaultCategory: "Waterworks",
    refPattern: /\b\d{1,2}\/WSD\/\d{2}\b/i,
  },
];

function createDepartmentTenderAdapter(config: DepartmentAdapterConfig): TenderSourceAdapter {
  return {
    id: config.id,
    name: config.name,
    department: config.department,
    endpoint: config.endpoint,

    async fetchTenders(
      options: AdapterExecutionOptions
    ): Promise<AdapterFetchOutcome<TenderItem>> {
      const started = Date.now();
      const refDate = options.referenceDate ?? new Date();
      const baselineForDept = buildBaselineTenders(refDate).filter(
        (t) => t.department === config.department
      );

      if (options.mode === "fallback") {
        return {
          items: baselineForDept,
          mode: "fallback",
          ok: true,
          durationMs: Date.now() - started,
          message: `使用 ${config.department} 結構化離線基準資料 (${baselineForDept.length} 份標書)`,
          endpoint: config.endpoint,
        };
      }

      const fetched = await fetchWithTimeout(
        config.endpoint,
        options.timeoutMs ?? 4000,
        options.fetchImpl
      );

      if (!fetched.ok) {
        return {
          items: baselineForDept,
          mode: "fallback",
          ok: false,
          durationMs: Date.now() - started,
          message: `即時連線失敗 (${fetched.error ?? "HTTP error"})，已自動切換至離線基準資料`,
          endpoint: config.endpoint,
        };
      }

      const anchors = extractTenderAnchors(fetched.text, config.endpoint);
      if (anchors.length === 0) {
        return {
          items: baselineForDept,
          mode: "fallback",
          ok: true,
          durationMs: Date.now() - started,
          message: `成功連線至 ${config.department} 網站，但未偵測到標準標書結構，已採用基準資料補充`,
          endpoint: config.endpoint,
        };
      }

      const nowIso = refDate.toISOString();
      const closingDefault = new Date(refDate.getTime() + 14 * 86400_000)
        .toISOString()
        .slice(0, 10);

      const liveItems: TenderItem[] = anchors.slice(0, 4).map((anchor, index) => {
        const refMatch = anchor.title.match(config.refPattern);
        const tenderRef =
          refMatch?.[0] ?? `${config.department.toUpperCase()}/LIVE/${refDate.getUTCFullYear()}/${index + 1}`;
        const slug = `${config.department.toLowerCase()}-live-${index + 1}-${tenderRef
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")}`;
        const detectedGroup = detectDevbContractorGroup(anchor.title);

        const liveItem: TenderItem = {
          id: slug,
          tenderRef,
          title: anchor.title,
          titleEn: anchor.title,
          department: config.department,
          departmentNameZh: DEPARTMENT_LABELS[config.department].zh,
          category: config.defaultCategory,
          contractType: "NEC4 ECC",
          status: "Open",
          publishDate: refDate.toISOString().slice(0, 10),
          closingDate: `${closingDefault}T12:00:00+08:00`,
          estimatedValueHKD: null,
          valueBasis: detectedGroup ? "devb_group_band" : "undisclosed",
          contractorGroup: detectedGroup
            ? `Group ${detectedGroup} — Public Works`
            : "以官方招標公告為準",
          location: "香港特別行政區",
          contactOfficer: `${DEPARTMENT_LABELS[config.department].zh}招標組`,
          sourceUrl: anchor.href,
          summary: `即時擷取自 ${DEPARTMENT_LABELS[config.department].zh} 官方招標網頁。`,
          keyScope: ["請參閱官方招標公告原文及標書文件"],
          bookmarked: false,
          sourceMode: "live",
          updatedAt: nowIso,
        };
        const coords = resolveTenderCoordinates(liveItem);
        return {
          ...liveItem,
          location: coords.districtZh,
          coordinates: coords,
        };
      });

      return {
        items: liveItems,
        mode: "live",
        ok: true,
        durationMs: Date.now() - started,
        message: `即時抓取成功，解析 ${liveItems.length} 份最新標書公告`,
        endpoint: config.endpoint,
      };
    },
  };
}

export const TENDER_SOURCE_ADAPTERS: TenderSourceAdapter[] =
  DEPARTMENT_ADAPTER_CONFIGS.map(createDepartmentTenderAdapter);

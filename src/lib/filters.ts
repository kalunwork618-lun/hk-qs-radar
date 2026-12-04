import { detectDevbContractorGroup, getTenderValueInfo } from "@/lib/format";
import {
  ContractType,
  DepartmentCode,
  TenderCategory,
  TenderFilterParams,
  TenderItem,
  TenderStatus,
  TenderSummaryKpi,
} from "@/types/radar";

export function parseTenderFilterSearchParams(
  searchParams: URLSearchParams
): TenderFilterParams {
  const q = searchParams.get("q") ?? undefined;
  const department =
    (searchParams.get("department") as DepartmentCode | "ALL" | null) ?? "ALL";
  const category =
    (searchParams.get("category") as TenderCategory | "ALL" | null) ?? "ALL";
  const status =
    (searchParams.get("status") as TenderStatus | "ALL" | null) ?? "ALL";
  const contractType =
    (searchParams.get("contractType") as ContractType | "ALL" | null) ?? "ALL";
  const noticeParam = searchParams.get("noticeType");
  const noticeType: TenderFilterParams["noticeType"] =
    noticeParam === "current" || noticeParam === "forecast" ? noticeParam : "ALL";
  const forecastQuarter = searchParams.get("forecastQuarter") ?? "ALL";
  const bookmarkedParam = searchParams.get("bookmarked");
  const bookmarked = bookmarkedParam === "true" || bookmarkedParam === "1";
  const sortParam = searchParams.get("sort");
  const sort: TenderFilterParams["sort"] =
    sortParam === "latest" || sortParam === "valueDesc" || sortParam === "valueAsc"
      ? sortParam
      : "closingSoon";

  return {
    q,
    noticeType,
    forecastQuarter,
    department,
    category,
    status,
    contractType,
    bookmarked: bookmarked ? true : undefined,
    sort,
  };
}

export function filterAndSortTenders(
  tenders: TenderItem[],
  params: TenderFilterParams
): TenderItem[] {
  const query = (params.q ?? "").trim().toLowerCase();

  const filtered = tenders.filter((item) => {
    if (params.noticeType && params.noticeType !== "ALL" && item.noticeType !== params.noticeType) {
      return false;
    }
    if (
      params.forecastQuarter &&
      params.forecastQuarter !== "ALL" &&
      item.forecastQuarter !== params.forecastQuarter
    ) {
      return false;
    }
    if (params.department && params.department !== "ALL" && item.department !== params.department) {
      return false;
    }
    if (params.category && params.category !== "ALL" && item.category !== params.category) {
      return false;
    }
    if (params.status && params.status !== "ALL" && item.status !== params.status) {
      return false;
    }
    if (
      params.contractType &&
      params.contractType !== "ALL" &&
      item.contractType !== params.contractType
    ) {
      return false;
    }
    if (params.bookmarked === true && !item.bookmarked) {
      return false;
    }
    if (query) {
      const haystack = [
        item.tenderRef,
        item.pwpItemNo ?? "",
        item.forecastQuarter ?? "",
        item.costRangeCode ?? "",
        item.title,
        item.titleEn,
        item.department,
        item.departmentNameZh,
        item.location,
        item.contractType,
        item.contractorGroup,
        item.summary,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const sortBy = params.sort ?? "closingSoon";

  return [...filtered].sort((a, b) => {
    if (sortBy === "valueDesc" || sortBy === "valueAsc") {
      const av = getTenderValueInfo(a).sortValue;
      const bv = getTenderValueInfo(b).sortValue;
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return sortBy === "valueDesc" ? bv - av : av - bv;
    }
    if (sortBy === "latest") {
      return Date.parse(b.publishDate) - Date.parse(a.publishDate);
    }

    // Default: closingSoon — active current tenders first; forecasts sort chronologically by target quarter date
    const aActive = a.status === "Open" || a.status === "Closing Soon";
    const bActive = b.status === "Open" || b.status === "Closing Soon";
    if (aActive !== bActive) {
      return aActive ? -1 : 1;
    }
    const diff = Date.parse(a.closingDate) - Date.parse(b.closingDate);
    if (diff !== 0) return diff;
    return `${a.department}:${a.tenderRef}`.localeCompare(`${b.department}:${b.tenderRef}`);
  });
}

export function computeTenderSummary(tenders: TenderItem[]): TenderSummaryKpi {
  let currentCount = 0;
  let forecastCount = 0;
  let forecastM5Count = 0;
  let openCount = 0;
  let closingSoonCount = 0;
  let bookmarkedCount = 0;
  let totalEstimatedValueHKD = 0;
  let disclosedValueCount = 0;
  let groupCOpenCount = 0;
  let liveSourceCount = 0;

  for (const t of tenders) {
    if (t.noticeType === "forecast") {
      forecastCount += 1;
      if (
        t.costRangeCode
          ? t.costRangeCode === "M5"
          : detectDevbContractorGroup(t.contractorGroup) === "C"
      ) {
        forecastM5Count += 1;
      }
    } else {
      currentCount += 1;
      if (t.status === "Open" || t.status === "Closing Soon") {
        openCount += 1;
        if (
          t.valueBasis === "official" &&
          t.estimatedValueHKD !== null &&
          t.estimatedValueHKD > 0
        ) {
          totalEstimatedValueHKD += t.estimatedValueHKD;
          disclosedValueCount += 1;
        }
        if (detectDevbContractorGroup(t.contractorGroup) === "C") {
          groupCOpenCount += 1;
        }
      }
      if (t.status === "Closing Soon") {
        closingSoonCount += 1;
      }
    }

    if (t.bookmarked) {
      bookmarkedCount += 1;
    }
    if (t.sourceMode === "live") {
      liveSourceCount += 1;
    }
  }

  return {
    totalTenders: tenders.length,
    currentCount,
    forecastCount,
    forecastM5Count,
    openCount,
    closingSoonCount,
    bookmarkedCount,
    totalEstimatedValueHKD,
    disclosedValueCount,
    groupCOpenCount,
    liveSourceCount,
  };
}

export function extractTenderFacets(tenders: TenderItem[]): {
  departments: DepartmentCode[];
  categories: TenderCategory[];
  statuses: TenderStatus[];
  contractTypes: ContractType[];
} {
  const departments = Array.from(new Set(tenders.map((t) => t.department)));
  const categories = Array.from(new Set(tenders.map((t) => t.category)));
  const statuses = Array.from(new Set(tenders.map((t) => t.status)));
  const contractTypes = Array.from(new Set(tenders.map((t) => t.contractType)));

  return { departments, categories, statuses, contractTypes };
}

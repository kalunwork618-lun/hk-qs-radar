import {
  CATEGORY_LABELS,
  DEVB_COST_RANGE_LABELS,
  STATUS_LABELS,
  TenderItem,
} from "@/types/radar";

export interface CountdownInfo {
  daysRemaining: number;
  label: string;
  urgency: "critical" | "warning" | "normal" | "closed";
}

export function getClosingCountdown(
  closingDateIso: string,
  now: Date = new Date()
): CountdownInfo {
  const targetMs = Date.parse(closingDateIso);
  if (Number.isNaN(targetMs)) {
    return { daysRemaining: 0, label: "日期未定", urgency: "normal" };
  }

  const diffMs = targetMs - now.getTime();
  const days = Math.ceil(diffMs / 86_400_000);

  if (diffMs <= 0) {
    return {
      daysRemaining: days,
      label: "已截標",
      urgency: "closed",
    };
  }

  if (days <= 3) {
    return {
      daysRemaining: days,
      label: `剩餘 ${days} 天`,
      urgency: "critical",
    };
  }

  if (days <= 7) {
    return {
      daysRemaining: days,
      label: `剩餘 ${days} 天`,
      urgency: "warning",
    };
  }

  return {
    daysRemaining: days,
    label: `剩餘 ${days} 天`,
    urgency: "normal",
  };
}

export function formatHKDMillions(valueInMillions: number): string {
  if (valueInMillions >= 1000) {
    return `HK$${(valueInMillions / 1000).toFixed(2)}B`;
  }
  return `HK$${valueInMillions.toLocaleString("en-HK")}M`;
}

export type DevbContractorGroup = "A" | "B" | "C";

export function detectDevbContractorGroup(
  contractorGroup: string
): DevbContractorGroup | null {
  if (!contractorGroup) return null;
  if (/\b(?:Specialist|HA List|Consultants?)\b/i.test(contractorGroup)) {
    return null;
  }
  if (/\bGroup\s*C\b|丙組/i.test(contractorGroup)) return "C";
  if (/\bGroup\s*B\b|乙組/i.test(contractorGroup)) return "B";
  if (/\bGroup\s*A\b|甲組/i.test(contractorGroup)) return "A";
  return null;
}

export interface TenderValueDisplayInfo {
  display: string;
  compactDisplay: string;
  basisLabel: string;
  basisShort: string;
  isDisclosed: boolean;
  devbGroup: DevbContractorGroup | null;
  sortValue: number | null;
}

export function getTenderValueInfo(
  tender: Pick<
    TenderItem,
    "estimatedValueHKD" | "contractorGroup" | "status" | "valueBasis" | "costRangeCode"
  >
): TenderValueDisplayInfo {
  const devbGroup = detectDevbContractorGroup(tender.contractorGroup);

  if (
    tender.valueBasis === "official" &&
    tender.estimatedValueHKD !== null &&
    Number.isFinite(tender.estimatedValueHKD) &&
    tender.estimatedValueHKD > 0
  ) {
    const formatted = formatHKDMillions(tender.estimatedValueHKD);
    return {
      display: formatted,
      compactDisplay: formatted,
      basisLabel:
        tender.status === "Awarded"
          ? "官方批出合約金額"
          : "官方公開預算（立法會／部門文件）",
      basisShort: tender.status === "Awarded" ? "已批出實數" : "官方預算",
      isDisclosed: true,
      devbGroup,
      sortValue: tender.estimatedValueHKD,
    };
  }

  if (tender.costRangeCode && DEVB_COST_RANGE_LABELS[tender.costRangeCode]) {
    const meta = DEVB_COST_RANGE_LABELS[tender.costRangeCode];
    return {
      display: meta.range,
      compactDisplay: `${tender.costRangeCode} ${meta.range}`,
      basisLabel: meta.descZh,
      basisShort: `DEVB 預報 ${tender.costRangeCode}`,
      isDisclosed: false,
      devbGroup,
      sortValue: meta.sortValue,
    };
  }

  if (devbGroup === "C") {
    return {
      display: "> HK$400M",
      compactDisplay: "> HK$400M",
      basisLabel: "DEVB Group C 法定區間（官方未公開實價）",
      basisShort: "DEVB 丙組區間",
      isDisclosed: false,
      devbGroup: "C",
      sortValue: 401,
    };
  }

  if (devbGroup === "B") {
    return {
      display: "≤ HK$400M",
      compactDisplay: "≤ HK$400M",
      basisLabel: "DEVB Group B 法定區間（官方未公開實價）",
      basisShort: "DEVB 乙組區間",
      isDisclosed: false,
      devbGroup: "B",
      sortValue: 400,
    };
  }

  if (devbGroup === "A") {
    return {
      display: "≤ HK$150M",
      compactDisplay: "≤ HK$150M",
      basisLabel: "DEVB Group A 法定區間（官方未公開實價）",
      basisShort: "DEVB 甲組區間",
      isDisclosed: false,
      devbGroup: "A",
      sortValue: 150,
    };
  }

  const isSpecialist = /\bSpecialist\b/i.test(tender.contractorGroup);
  const isHaList = /\bHA List\b/i.test(tender.contractorGroup);

  return {
    display: "官方未公開",
    compactDisplay: "未公開",
    basisLabel: isSpecialist
      ? "專門承造商名冊（限額按工種而異）"
      : isHaList
      ? "房委會名冊（請參閱官方公告）"
      : "政府招標公告未公開預算",
    basisShort: isSpecialist
      ? "專門名冊"
      : isHaList
      ? "房委會名冊"
      : "見官方原文",
    isDisclosed: false,
    devbGroup: null,
    sortValue: null,
  };
}

export function formatDateShort(isoString: string): string {
  if (!isoString) return "-";
  return isoString.slice(0, 10);
}

export function formatDateTimeHK(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes tenders into RFC 4180 CSV prefixed with UTF-8 BOM (\uFEFF)
 * so Microsoft Excel opens Traditional Chinese characters cleanly.
 */
export function serializeTendersToUtf8BomCsv(tenders: TenderItem[]): string {
  const headers = [
    "標書編號 (Tender Ref)",
    "公告類型",
    "部門 (Dept)",
    "工程名稱 (中文)",
    "Project Title (EN)",
    "工程類別",
    "合約形式",
    "狀態",
    "工程規模 / 金額參考",
    "金額依據",
    "發佈 / 預報日期",
    "截標日期 / 暫定季度",
    "地點",
    "承建商組別",
    "已追蹤",
    "資料模式",
    "官方連結",
  ];

  const rows = tenders.map((t) => {
    const valueInfo = getTenderValueInfo(t);
    return [
      t.tenderRef,
      t.noticeType === "forecast" ? "招標預報" : "現正招標",
      `${t.department} (${t.departmentNameZh})`,
      t.title,
      t.titleEn,
      CATEGORY_LABELS[t.category] ?? t.category,
      t.contractType,
      STATUS_LABELS[t.status] ?? t.status,
      valueInfo.display,
      valueInfo.basisLabel,
      t.publishDate,
      t.noticeType === "forecast" && t.forecastQuarter
        ? t.forecastQuarter
        : formatDateShort(t.closingDate),
      t.location,
      t.contractorGroup,
      t.bookmarked ? "是" : "否",
      t.sourceMode === "live" ? "Live" : "Fallback",
      t.sourceUrl,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
}

import { CATEGORY_LABELS, STATUS_LABELS, TenderItem } from "@/types/radar";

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
    "部門 (Dept)",
    "工程名稱 (中文)",
    "Project Title (EN)",
    "工程類別",
    "合約形式",
    "狀態",
    "估計工程金額 (HK$M)",
    "招標日期",
    "截標日期",
    "地點",
    "承建商組別",
    "已追蹤",
    "資料模式",
    "官方連結",
  ];

  const rows = tenders.map((t) =>
    [
      t.tenderRef,
      `${t.department} (${t.departmentNameZh})`,
      t.title,
      t.titleEn,
      CATEGORY_LABELS[t.category] ?? t.category,
      t.contractType,
      STATUS_LABELS[t.status] ?? t.status,
      t.estimatedValueHKD,
      t.publishDate,
      formatDateShort(t.closingDate),
      t.location,
      t.contractorGroup,
      t.bookmarked ? "是" : "否",
      t.sourceMode === "live" ? "Live" : "Fallback",
      t.sourceUrl,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return `\uFEFF${[headers.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
}

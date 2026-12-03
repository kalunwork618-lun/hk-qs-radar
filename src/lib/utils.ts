import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface EffectiveDateStatus {
  label: string;
  isUpcomingSoon: boolean;
  daysUntil: number | null;
}

/**
 * Evaluates whether an effective_date is upcoming within 45 days so the UI can highlight it.
 */
export function getEffectiveDateStatus(
  effectiveDate: string | null,
  referenceDate: Date = new Date()
): EffectiveDateStatus {
  if (!effectiveDate) {
    return { label: "未列明生效日", isUpcomingSoon: false, daysUntil: null };
  }

  const parsed = Date.parse(`${effectiveDate}T00:00:00+08:00`);
  if (Number.isNaN(parsed)) {
    return { label: effectiveDate, isUpcomingSoon: false, daysUntil: null };
  }

  const diffDays = Math.ceil((parsed - referenceDate.getTime()) / 86_400_000);
  if (diffDays < 0) {
    return { label: `已於 ${effectiveDate} 生效`, isUpcomingSoon: false, daysUntil: diffDays };
  }
  if (diffDays === 0) {
    return { label: `今日生效 (${effectiveDate})`, isUpcomingSoon: true, daysUntil: 0 };
  }
  if (diffDays <= 45) {
    return {
      label: `即將生效 · ${effectiveDate}（${diffDays} 日後）`,
      isUpcomingSoon: true,
      daysUntil: diffDays,
    };
  }
  return { label: `生效日：${effectiveDate}`, isUpcomingSoon: false, daysUntil: diffDays };
}

export function formatHkDateTime(isoString: string): string {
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

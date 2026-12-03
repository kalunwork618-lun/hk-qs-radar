import { UpdateRecord } from "@/types/update";

/**
 * Formats an UpdateRecord into a concise, copy-ready HK QS briefing
 * suitable for pasting directly into WhatsApp, Microsoft Teams, or Email.
 */
export function formatQsBriefText(update: UpdateRecord): string {
  const deptLabel =
    update.department === "BD"
      ? "屋宇署 (BD)"
      : update.department === "DEVB"
      ? "發展局 (DEVB)"
      : update.department;

  const lines: string[] = [
    `【HKQS Pulse｜港測脈搏 實戰簡報】`,
    `[${deptLabel}] ${update.ref_no} — ${update.title}`,
    `發佈日期：${update.publish_date}${
      update.effective_date ? ` ｜ 生效日期：${update.effective_date}` : ""
    }`,
    update.trades.length > 0 ? `受影響工種：${update.trades.join("、")}` : "",
    ``,
    `1. 白話重點：`,
    update.qs_analysis.plain_summary,
    ``,
    `2. 標書報價影響 (Tender Pricing)：`,
    update.qs_analysis.tender_impact,
    ``,
    `3. 現有合約與 VO 影響 (Contract / VO / CE)：`,
    update.qs_analysis.contract_vo_impact,
    ``,
    `4. 地盤 Preliminaries 與分判風險：`,
    update.qs_analysis.preliminaries_risk,
    ``,
    `官方原文：${update.original_url}`,
    `（以上 AI 分析僅供參考，不構成法律或合約意見）`,
  ];

  return lines.filter((line, idx, arr) => {
    if (line !== "") return true;
    return arr[idx - 1] !== "";
  }).join("\n");
}

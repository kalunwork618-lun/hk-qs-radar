"""
AI Analyzer for HK QS Radar.

Supports both OpenAI (`OPENAI_API_KEY`) and Anthropic (`ANTHROPIC_API_KEY`) APIs,
forcing output into the unified Part A JSON schema in Hong Kong written Chinese
with standard HK construction / QS English terminology.

Skips LLM analysis automatically when:
- `needs_manual_review=True` (e.g., scanned PDF with < 100 extracted chars)
- `dry_run=True` (zero LLM token cost during local verification)
"""

from __future__ import annotations

import json
import logging
import os
import re
from typing import Any, Dict, List, Optional

from config.prompts import SYSTEM_PROMPT, build_user_prompt
from src.processors.diff_engine import DiffCandidate

logger = logging.getLogger(__name__)

DEFAULT_TRADES_MAP = {
    "棚架": ["棚架", "scaffold", "竹棚", "金屬棚", "防火網"],
    "地基": ["地基", "樁", "foundation", "piling", "斜坡", "岩土"],
    "混凝土": ["混凝土", "鋼筋", "concrete", "rebar", "MiC", "組裝合成"],
    "防水": ["防水", "滲水", "waterproof", "外牆"],
    "機電": ["機電", "E&M", "消防", "升降機", "電力", "冷氣", "BSI"],
    "安全": ["安全", "safety", "職安", "智慧工地", "4S", "SSSS"],
    "Preliminaries": ["preliminaries", "地盤", "保險", "工期", "監工", "通告"],
    "合約管理": ["NEC", "GCC", "VO", "合約", "招標", "付款", "SOP", "付款保障"],
}


def infer_trades_heuristic(title: str, snippet: str) -> List[str]:
    """Infer relevant HK construction trade tags deterministically when LLM is skipped."""
    combined = f"{title} {snippet}".lower()
    matched = [
        trade
        for trade, keywords in DEFAULT_TRADES_MAP.items()
        if any(kw.lower() in combined for kw in keywords)
    ]
    return matched[:4] if matched else ["合約管理", "Preliminaries"]


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


class AIAnalyzer:
    """Generates structured HK QS analysis records using OpenAI or Anthropic."""

    def __init__(
        self,
        provider: Optional[str] = None,
        openai_model: Optional[str] = None,
        anthropic_model: Optional[str] = None,
    ) -> None:
        self.openai_api_key = os.getenv("OPENAI_API_KEY", "").strip()
        self.anthropic_api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()
        self.openai_model = openai_model or os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        self.anthropic_model = anthropic_model or os.getenv(
            "ANTHROPIC_MODEL", "claude-3-5-sonnet-latest"
        )

        if provider:
            self.provider = provider.lower()
        elif self.anthropic_api_key:
            self.provider = "anthropic"
        elif self.openai_api_key:
            self.provider = "openai"
        else:
            self.provider = "none"

    def analyze(
        self,
        candidate: DiffCandidate,
        extracted_text: str,
        *,
        needs_manual_review: bool = False,
        manual_review_reason: Optional[str] = None,
        dry_run: bool = False,
    ) -> Dict[str, Any]:
        """Build a unified schema Update record for the frontend JSON store."""
        raw = candidate.raw_item

        if needs_manual_review:
            return self._build_manual_review_record(
                candidate,
                reason=manual_review_reason
                or "官方文件為掃描版 PDF 或無法抽取足夠純文字，已跳過 AI 自動分析以避免幻覺。",
            )

        if dry_run or self.provider == "none":
            return self._build_fallback_record(
                candidate,
                extracted_text,
                is_dry_run=dry_run,
            )

        user_prompt = build_user_prompt(
            source_type=raw.source_type,
            department=raw.department,
            doc_type=raw.doc_type,
            ref_no=raw.ref_no,
            title=raw.title,
            publish_date=raw.publish_date,
            original_url=raw.original_url,
            extracted_text=extracted_text or raw.summary_snippet,
        )

        try:
            raw_llm_output = self._call_llm(user_prompt)
            parsed = json.loads(_strip_json_fences(raw_llm_output))
            return self._normalize_output(candidate, parsed)
        except Exception as exc:  # noqa: BLE001
            logger.error("LLM analysis failed for %s: %s", candidate.update_id, exc)
            return self._build_manual_review_record(
                candidate,
                reason=f"AI 分析呼叫失敗（{exc}），請直接查閱官方原文。",
            )

    def _call_llm(self, user_prompt: str) -> str:
        if self.provider == "openai":
            from openai import OpenAI

            client = OpenAI(api_key=self.openai_api_key)
            resp = client.chat.completions.create(
                model=self.openai_model,
                temperature=0.1,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
            )
            return resp.choices[0].message.content or "{}"

        if self.provider == "anthropic":
            import anthropic

            client = anthropic.Anthropic(api_key=self.anthropic_api_key)
            resp = client.messages.create(
                model=self.anthropic_model,
                max_tokens=1600,
                temperature=0.1,
                system=SYSTEM_PROMPT,
                messages=[{"role": "user", "content": user_prompt}],
            )
            blocks = [b.text for b in resp.content if getattr(b, "type", "") == "text"]
            return "\n".join(blocks)

        raise RuntimeError(f"Unsupported LLM provider: {self.provider}")

    def _normalize_output(
        self, candidate: DiffCandidate, parsed: Dict[str, Any]
    ) -> Dict[str, Any]:
        raw = candidate.raw_item
        qs = parsed.get("qs_analysis") if isinstance(parsed.get("qs_analysis"), dict) else {}
        trades = parsed.get("trades")
        if not isinstance(trades, list) or not trades:
            trades = infer_trades_heuristic(raw.title, raw.summary_snippet)

        citations = qs.get("citations")
        if not isinstance(citations, list) or not citations:
            citations = [f"{raw.ref_no} ({raw.publish_date})"]

        effective_date = parsed.get("effective_date") or raw.effective_date
        if effective_date in ("", "null", "N/A"):
            effective_date = None

        return {
            "id": candidate.update_id,
            "source_type": raw.source_type,
            "department": raw.department,
            "doc_type": raw.doc_type,
            "ref_no": raw.ref_no,
            "title": raw.title,
            "publish_date": raw.publish_date,
            "effective_date": effective_date,
            "change_type": candidate.change_type,
            "trades": [str(t) for t in trades[:5]],
            "original_url": raw.original_url,
            "content_hash": candidate.content_hash,
            "needs_manual_review": False,
            "qs_analysis": {
                "plain_summary": str(qs.get("plain_summary") or raw.title),
                "tender_impact": str(
                    qs.get("tender_impact") or "原文未列明具體報價影響，建議投標部覆核相關規格。"
                ),
                "contract_vo_impact": str(
                    qs.get("contract_vo_impact")
                    or "需按現有合約條款（GCC / NEC4）檢視是否構成 Statutory Change 或 Compensation Event。"
                ),
                "preliminaries_risk": str(
                    qs.get("preliminaries_risk")
                    or "建議評估對地盤 Preliminaries、安全監督及合規檢測的額外開支。"
                ),
                "citations": [str(c) for c in citations],
            },
        }

    def _build_manual_review_record(
        self, candidate: DiffCandidate, *, reason: str
    ) -> Dict[str, Any]:
        raw = candidate.raw_item
        return {
            "id": candidate.update_id,
            "source_type": raw.source_type,
            "department": raw.department,
            "doc_type": raw.doc_type,
            "ref_no": raw.ref_no,
            "title": raw.title,
            "publish_date": raw.publish_date,
            "effective_date": raw.effective_date,
            "change_type": candidate.change_type,
            "trades": infer_trades_heuristic(raw.title, raw.summary_snippet),
            "original_url": raw.original_url,
            "content_hash": candidate.content_hash,
            "needs_manual_review": True,
            "qs_analysis": {
                "plain_summary": f"【需人工檢視】{reason}",
                "tender_impact": "未能自動讀取文件正文，請點擊上方官方原文連結查閱最新規格及報價要求。",
                "contract_vo_impact": "未能自動判定對現有合約之追溯力或 VO 申索資格，建議 QS 直接核對原文條文。",
                "preliminaries_risk": "請直接核實原文是否涉及地盤 Preliminaries、安全設施或工期變動。",
                "citations": [f"官方原文：{raw.ref_no} ({raw.publish_date})"],
            },
        }

    def _build_fallback_record(
        self,
        candidate: DiffCandidate,
        extracted_text: str,
        *,
        is_dry_run: bool,
    ) -> Dict[str, Any]:
        raw = candidate.raw_item
        mode_tag = "[DRY-RUN 預覽]" if is_dry_run else "[未設定 LLM API Key]"
        snippet = (extracted_text or raw.summary_snippet or raw.title)[:160].strip()

        return {
            "id": candidate.update_id,
            "source_type": raw.source_type,
            "department": raw.department,
            "doc_type": raw.doc_type,
            "ref_no": raw.ref_no,
            "title": raw.title,
            "publish_date": raw.publish_date,
            "effective_date": raw.effective_date,
            "change_type": candidate.change_type,
            "trades": infer_trades_heuristic(raw.title, snippet),
            "original_url": raw.original_url,
            "content_hash": candidate.content_hash,
            "needs_manual_review": not is_dry_run,
            "qs_analysis": {
                "plain_summary": f"{mode_tag} {raw.department} 發布「{raw.title}」。{snippet}",
                "tender_impact": "請配置 OPENAI_API_KEY 或 ANTHROPIC_API_KEY 以啟用完整 QS 標書單價及規格影響分析。",
                "contract_vo_impact": "請配置 LLM API Key 以自動判定 GCC / NEC4 追溯力及 VO / CE 申索理據。",
                "preliminaries_risk": "請配置 LLM API Key 以自動識別地盤 Preliminaries 及安全開支風險。",
                "citations": [f"{raw.ref_no} ({raw.publish_date})"],
            },
        }

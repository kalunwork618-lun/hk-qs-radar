"""
AI Analyzer for HK QS Radar.

Supports:
- Google Gemini (`GEMINI_API_KEY` / `GOOGLE_API_KEY`, default `gemini-2.5-flash`, pure REST)
- Anthropic (`ANTHROPIC_API_KEY`)
- OpenAI (`OPENAI_API_KEY`)
- Zero-key Hong Kong QS rule-based analyzer fallback (never outputs developer error banners)

Skips LLM calls automatically when:
- `needs_manual_review=True` (e.g., scanned PDF with < 100 extracted chars)
- `dry_run=True` (zero LLM token cost during local verification)
"""

from __future__ import annotations

import json
import logging
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional

from config.prompts import SYSTEM_PROMPT, build_user_prompt
from src.processors.diff_engine import DiffCandidate
from src.scrapers.news_scraper import is_contract_award_news

logger = logging.getLogger(__name__)

DEFAULT_TRADES_MAP = {
    "工程中標": ["中標", "批出合約", "奪得合約", "獲批合約", "贏得合約", "承建合約", "批出五組創科用地", "批出第二期"],
    "棚架": ["棚架", "scaffold", "竹棚", "金屬棚", "防火網", "棚網", "吊船"],
    "地基": ["地基", "樁", "foundation", "piling", "斜坡", "岩土", "基坑", "隧道"],
    "混凝土": ["混凝土", "鋼筋", "concrete", "rebar", "MiC", "組裝合成", "預製"],
    "防水": ["防水", "滲水", "waterproof", "外牆", "幕牆"],
    "機電": ["機電", "E&M", "消防", "升降機", "電力", "冷氣", "BSI", "MiMEP", "排水", "水務", "污水"],
    "安全": ["安全", "safety", "職安", "智慧工地", "4S", "SSSS", "防火", "拆卸", "危險"],
    "Preliminaries": ["preliminaries", "地盤", "保險", "工期", "監工", "通告", "入伙紙", "表格", "測試報告"],
    "合約管理": ["NEC", "GCC", "VO", "合約", "招標", "付款", "SOP", "付款保障", "預算案", "基建", "北部都會區", "圍標", "搶標"],
}

_CJK_SPACE_RE = re.compile(r"(?<=[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef])\s+(?=[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef])")


def infer_trades_heuristic(title: str, snippet: str) -> List[str]:
    """Infer relevant HK construction trade tags deterministically when LLM is skipped."""
    combined = f"{title} {snippet}".lower()
    matched: List[str] = []
    if is_contract_award_news(title, snippet):
        matched.append("工程中標")
    for trade, keywords in DEFAULT_TRADES_MAP.items():
        if trade == "工程中標" or trade in matched:
            continue
        if any(kw.lower() in combined for kw in keywords):
            matched.append(trade)
    return matched[:5] if matched else ["合約管理", "Preliminaries"]


def clean_summary_snippet(raw_text: str, title: str) -> str:
    """Strip PDF page tags, placeholder prefixes, stray CJK spaces, and duplicate headline text."""
    text = raw_text or ""
    text = re.sub(r"\[(?:未設定 LLM API Key|DRY-RUN 預覽)\]\s*", "", text)
    text = re.sub(r"\[第\s*\d+\s*頁\]\s*", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    text = _CJK_SPACE_RE.sub("", text)
    clean_title = _CJK_SPACE_RE.sub("", title.strip())
    # Google News RSS descriptions often repeat the exact headline + publisher name with no body
    if clean_title and text.startswith(clean_title):
        remainder = text[len(clean_title):].lstrip(" ：:。-—·|｜")
        text = remainder
    # Also detect when snippet is essentially just the title plus a short publisher suffix
    if clean_title and text and len(text) <= len(clean_title) + 18 and clean_title[:12] in text:
        return ""
    if len(text) < 16:
        return ""
    return text[:320].strip()


def clean_news_body(raw_text: str, title: str) -> str:
    """Clean multi-paragraph article body while preserving paragraph breaks for UI rendering."""
    if not raw_text:
        return ""
    raw_paragraphs = re.split(r"\n{2,}", raw_text.strip())
    cleaned_paras: List[str] = []
    clean_title = _CJK_SPACE_RE.sub("", title.strip())
    for para in raw_paragraphs:
        p = re.sub(r"\[(?:未設定 LLM API Key|DRY-RUN 預覽)\]\s*", "", para)
        p = re.sub(r"\s+", " ", p).strip()
        p = _CJK_SPACE_RE.sub("", p)
        if clean_title and p.startswith(clean_title):
            p = p[len(clean_title):].lstrip(" ：:。-—·|｜")
        if clean_title and p and len(p) <= len(clean_title) + 18 and clean_title[:12] in p:
            continue
        if len(p) >= 20:
            cleaned_paras.append(p)
    if not cleaned_paras:
        return clean_summary_snippet(raw_text, title)
    return "\n\n".join(cleaned_paras[:4])[:1000].strip()


def build_rule_based_qs_analysis(
    *,
    source_type: str,
    department: str,
    doc_type: str,
    ref_no: str,
    title: str,
    publish_date: str,
    snippet: str,
    trades: List[str],
) -> Dict[str, Any]:
    """Generate clean, practical Hong Kong QS guidance without requiring an external LLM key."""
    cleaned_snippet = clean_summary_snippet(snippet, title)
    trade_set = set(trades)
    source_label = (
        "屋宇署 (BD)"
        if department.upper() == "BD"
        else "發展局 (DEVB)"
        if department.upper() == "DEVB"
        else "香港建造業"
    )

    if source_type == "government":
        plain_summary = (
            f"{source_label} 發布 {ref_no}「{title}」。"
            + (f"{cleaned_snippet}" if cleaned_snippet else "建議相關承建商及顧問團隊點擊官方原文查閱最新技術及合規要求。")
        )
    else:
        plain_summary = (
            cleaned_snippet
            if cleaned_snippet
            else f"焦點工程報道「{title}」，涉及香港建造業及工務項目最新動態，建議點擊原文連結查閱完整數據與細節。"
        )

    # 1. Tender Impact (標書報價影響)
    tender_points: List[str] = []
    if "工程中標" in trade_set:
        tender_points.append("可作為同類公營／基建項目中標造價基準（Benchmark Pricing），並追蹤中標總承建商及聯營體（JV）即將外判的分判工程標段（NSC / Domestic Sub-contracts）。")
    if "棚架" in trade_set or "安全" in trade_set:
        tender_points.append("覆核新標書內棚架／防火物料認證、安全智慧工地（4S）及法定安全監管開支是否已足額計入 BQ 與 Preliminaries。")
    if "機電" in trade_set:
        tender_points.append("檢視機電（E&M）及消防系統規格、法定測試及調試（T&C）單價與物料交期風險。")
    if "地基" in trade_set or "混凝土" in trade_set:
        tender_points.append("核對地基檢測、鋼筋／混凝土／組裝合成（MiC）規格及相關測試報告合規成本。")
    if "防水" in trade_set:
        tender_points.append("檢查外牆／防水物料規格、保修期及額外抽樣檢測費用。")
    if not tender_points:
        if source_type == "government":
            tender_points.append("投標部（Estimating QS）宜核對官方原文對物料規格、申報表格或驗收程序的最新要求，避免新標書漏計合規及測試費用。")
        else:
            tender_points.append("屬重點工程動態參考；投標團隊可留意其對未來工務工程量、供應鏈產能及市場承建商報價氣氛的中期影響。")

    # 2. Contract / VO Impact (現有合約與 VO 影響)
    if source_type == "government":
        contract_vo_impact = (
            "請核對原文生效日期及過渡安排，按進行中合約條款（GCC / HKIS SFBC 法定變更條款，或 NEC4 Option X2 / CE 條文）"
            "評估是否具有追溯力及是否構成 VO／CE 申索理據，並留意合約通知時限。"
        )
    elif "工程中標" in trade_set:
        contract_vo_impact = (
            "批出合約公告屬市場中標參考，對現有合約不構成 VO 或 CE；但有助分判商及顧問掌握主力總承建商手持合約量（Workload）及 NEC／傳統合約採購模式趨勢。"
        )
    else:
        contract_vo_impact = (
            "新聞報道本身不構成合約指令或法定變更（Statutory Change）；如涉及具體政府通告或法例修訂，須以相關部門正式刊憲／通告文件為合約索償依據。"
        )

    # 3. Preliminaries & Subcontracting Risk
    if "工程中標" in trade_set:
        preliminaries_risk = (
            "大型項目批出後 1 至 3 個月通常為分判招標及主力材料鎖價高峰期，建議留意同區主力承建商對技術工人、機電／結構分判產能及 Preliminaries 資源的吸納效應。"
        )
    elif "棚架" in trade_set or "安全" in trade_set:
        preliminaries_risk = (
            "重點留意地盤安全主任巡查、防火防護設施、第三方檢測及分判商安全合規責任，預防因驗收或停工整頓引致的工期延誤。"
        )
    elif "機電" in trade_set or "地基" in trade_set or "混凝土" in trade_set:
        preliminaries_risk = (
            "關注關鍵工序（地基／結構／機電驗收）的圖則審批、電子測試報告提交及地盤監工資源配置，避免影響入伙紙（OP）或分段完工節點。"
        )
    else:
        preliminaries_risk = (
            "建議商務與地盤團隊持續追蹤相關政策及地盤合規要求，評估對地盤管理開支（Preliminaries）、現金流及分判合約條款的潛在影響。"
        )

    return {
        "plain_summary": plain_summary,
        "tender_impact": " ".join(tender_points[:2]),
        "contract_vo_impact": contract_vo_impact,
        "preliminaries_risk": preliminaries_risk,
        "citations": [f"{ref_no} ({publish_date})"],
    }


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


class AIAnalyzer:
    """Generates structured HK QS analysis records using Gemini, Anthropic, OpenAI, or rule-based engine."""

    def __init__(
        self,
        provider: Optional[str] = None,
        gemini_model: Optional[str] = None,
        openai_model: Optional[str] = None,
        anthropic_model: Optional[str] = None,
    ) -> None:
        self.gemini_api_key = (
            os.getenv("GEMINI_API_KEY", "").strip()
            or os.getenv("GOOGLE_API_KEY", "").strip()
        )
        self.openai_api_key = os.getenv("OPENAI_API_KEY", "").strip()
        self.anthropic_api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()

        self.gemini_model = gemini_model or os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        self.openai_model = openai_model or os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        self.anthropic_model = anthropic_model or os.getenv(
            "ANTHROPIC_MODEL", "claude-3-5-sonnet-latest"
        )

        if provider:
            self.provider = provider.lower()
        elif self.gemini_api_key:
            self.provider = "gemini"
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
            logger.error("LLM analysis failed for %s (%s): %s", candidate.update_id, self.provider, exc)
            return self._build_fallback_record(
                candidate,
                extracted_text,
                is_dry_run=False,
            )

    def _call_llm(self, user_prompt: str) -> str:
        if self.provider == "gemini":
            return self._call_gemini(user_prompt)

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

    def _call_gemini(self, user_prompt: str) -> str:
        """Call Google Gemini REST API with JSON output mode (zero extra SDK dependencies)."""
        model = urllib.parse.quote(self.gemini_model.strip(), safe="")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        payload = {
            "system_instruction": {
                "parts": [{"text": SYSTEM_PROMPT}],
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": user_prompt}],
                }
            ],
            "generationConfig": {
                "temperature": 0.1,
                "responseMimeType": "application/json",
            },
        }
        body = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": self.gemini_api_key,
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))

        candidates = data.get("candidates") or []
        if not candidates:
            raise RuntimeError(f"Gemini returned empty candidates: {data}")
        parts = candidates[0].get("content", {}).get("parts", [])
        text = "\n".join(str(p.get("text", "")) for p in parts if isinstance(p, dict)).strip()
        if not text:
            raise RuntimeError("Gemini response contained empty text")
        return text

    def _normalize_output(
        self, candidate: DiffCandidate, parsed: Dict[str, Any]
    ) -> Dict[str, Any]:
        raw = candidate.raw_item
        qs = parsed.get("qs_analysis") if isinstance(parsed.get("qs_analysis"), dict) else {}
        trades = parsed.get("trades")
        if not isinstance(trades, list) or not trades:
            trades = infer_trades_heuristic(raw.title, raw.summary_snippet)
        else:
            trades = [str(t).strip() for t in trades if str(t).strip()]
            if is_contract_award_news(raw.title, raw.summary_snippet) and "工程中標" not in trades:
                trades = ["工程中標", *trades]

        citations = qs.get("citations")
        if not isinstance(citations, list) or not citations:
            citations = [f"{raw.ref_no} ({raw.publish_date})"]

        effective_date = parsed.get("effective_date") or raw.effective_date
        if effective_date in ("", "null", "N/A"):
            effective_date = None

        record: Dict[str, Any] = {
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
        if raw.source_type == "news":
            body_text = str(parsed.get("news_body") or "").strip() or clean_news_body(
                raw.summary_snippet, raw.title
            )
            if body_text:
                record["news_body"] = body_text
        return record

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
        snippet = extracted_text or raw.summary_snippet or raw.title
        trades = infer_trades_heuristic(raw.title, snippet)
        qs_analysis = build_rule_based_qs_analysis(
            source_type=raw.source_type,
            department=raw.department,
            doc_type=raw.doc_type,
            ref_no=raw.ref_no,
            title=raw.title,
            publish_date=raw.publish_date,
            snippet=snippet,
            trades=trades,
        )
        if is_dry_run:
            qs_analysis["plain_summary"] = f"[預覽] {qs_analysis['plain_summary']}"

        record: Dict[str, Any] = {
            "id": candidate.update_id,
            "source_type": raw.source_type,
            "department": raw.department,
            "doc_type": raw.doc_type,
            "ref_no": raw.ref_no,
            "title": raw.title,
            "publish_date": raw.publish_date,
            "effective_date": raw.effective_date,
            "change_type": candidate.change_type,
            "trades": trades,
            "original_url": raw.original_url,
            "content_hash": candidate.content_hash,
            "needs_manual_review": False,
            "qs_analysis": qs_analysis,
        }
        if raw.source_type == "news":
            cleaned_body = clean_news_body(snippet, raw.title)
            if cleaned_body:
                record["news_body"] = cleaned_body
        return record

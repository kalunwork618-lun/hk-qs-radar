"""
Hong Kong Construction & Engineering News Scraper (RSS feeds and HTML news lists).

Supports multiple HK mainstream media outlets (RTHK, Yahoo HK, SCMP, Google News HK
aggregating Ming Pao / HK01 / hket / HKEJ / Sing Tao, HK Gov Press, and CIC),
with keyword filtering, HTML tag cleanup, publisher extraction, and deduplication.
"""

from __future__ import annotations

import email.utils
import hashlib
import html as html_lib
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any, Dict, List
from urllib.parse import urljoin

from src.scrapers.base_scraper import BaseScraper, RawItem
from src.scrapers.html_table_scraper import HtmlTableScraper, extract_iso_date

try:
    import feedparser
except ImportError:  # pragma: no cover - stdlib XML fallback
    feedparser = None  # type: ignore[assignment]


def _parse_rss_date(raw_date: str) -> str:
    if not raw_date:
        return datetime.now(timezone.utc).strftime("%Y-%m-%d")
    try:
        dt = email.utils.parsedate_to_datetime(raw_date)
        return dt.strftime("%Y-%m-%d")
    except (TypeError, ValueError):
        return extract_iso_date(raw_date)


def _clean_html_text(raw: str) -> str:
    if not raw:
        return ""
    unescaped = html_lib.unescape(raw)
    no_tags = re.sub(r"<[^>]+>", " ", unescaped)
    return " ".join(no_tags.split()).strip()


def _extract_publisher_and_title(raw_title: str, explicit_source: str, fallback_doc_type: str) -> tuple[str, str]:
    """
    Google News RSS formats titles as `Headline - Publisher Name` and includes a <source> tag.
    Returns (clean_title, publisher_label).
    """
    title = _clean_html_text(raw_title)
    publisher = _clean_html_text(explicit_source)

    if publisher:
        suffix = f" - {publisher}"
        if title.endswith(suffix) and len(title) > len(suffix) + 6:
            title = title[: -len(suffix)].strip()
        return title, publisher

    # Fallback: split trailing " - 媒體名" if short and clean
    if " - " in title:
        head, tail = title.rsplit(" - ", 1)
        if 2 <= len(tail.strip()) <= 24 and len(head.strip()) >= 10:
            return head.strip(), tail.strip()

    return title, fallback_doc_type


DEFAULT_EXCLUDE_KEYWORDS = (
    "可卡因",
    "海關檢獲",
    "留學香港",
    "居家安老",
    "跨境養老",
    "樂齡友善",
    "醫美",
    "憲法日",
    "憲法精神",
    "國情認識",
    "上市制度",
    "美元資產",
    "中期選舉",
    "馬會知多少",
    "資訊保安事故",
    "駐港領事",
    "駐港領團",
    "開篷巴士",
    "資訊守護先鋒",
    "人工草",
    "artificial turf",
    "concertgoer",
    "青年工商界",
    "總商會論壇",
    "穗黃埔區",
    "輕工業",
    "與泰國",
    "腿式機械人",
    "出口管制",
    "勞顧會",
    "充電器短路",
    "ces 2027",
    "ai智算中心",
    "預算案籌備",
    "財政預算案諮詢",
    "反非法勞工",
    "東江水",
    "跨境數據",
    "教育、科技與人才",
    "campus bid",
    "駐港國際商會",
    "落實“一五”",
    "交通大致暢順",
    "交通情況會見傳媒",
    "首個工作天繁忙時段交通",
)

CONSTRUCTION_SIGNAL_KEYWORDS = (
    "工程",
    "建造",
    "建築",
    "工務",
    "地盤",
    "棚架",
    "承建商",
    "分判",
    "招標",
    "中標",
    "合約",
    "屋宇署",
    "發展局",
    "建築署",
    "房屋署",
    "房委會",
    "地政總署",
    "基建",
    "組裝合成",
    "mic",
    "mimep",
    "nec",
    "一試多證",
    "預審名單",
    "軌枕",
    "收回",
    "公頃",
    "繞道",
    "科技城",
    "產業園",
    "發電",
    "供電",
    "鐵路",
    "construction",
    "contractor",
    "infrastructure",
    "scaffold",
    "tender",
    "capital spending",
    "site safety",
    "public works",
)


_CJK_CHAR_RE = re.compile(r"[\u4e00-\u9fff]")


def is_construction_relevant(
    title: str,
    summary: str,
    keywords: List[str],
    exclude_keywords: List[str],
    require_chinese: bool = True,
) -> bool:
    """Ensure scraped news is genuinely about HK construction, QS, tenders, or infrastructure."""
    if require_chinese and len(_CJK_CHAR_RE.findall(title)) < 4:
        return False
    combined = f"{title} {summary}".lower()
    title_lower = title.lower()
    for bad in exclude_keywords:
        if bad in combined:
            return False
    if keywords:
        if not any(kw in combined for kw in keywords):
            return False
    # Also require at least one genuine construction/engineering signal in title
    return any(sig in title_lower for sig in CONSTRUCTION_SIGNAL_KEYWORDS)


class NewsScraper(BaseScraper):
    """Scrapes HK engineering news from RSS feeds or HTML news pages."""

    def scrape(self, source_config: Dict[str, Any]) -> List[RawItem]:
        scraper_type = str(source_config.get("scraper_type", "rss")).lower()
        url = str(source_config["url"])
        raw_text = self.fetch_text(url)

        if scraper_type == "rss":
            return self.parse_rss(raw_text, source_config)
        return self.parse_html_news(raw_text, source_config)

    def parse_rss(self, xml_text: str, source_config: Dict[str, Any]) -> List[RawItem]:
        source_id = str(source_config["id"])
        department = str(source_config.get("department_code", "新聞"))
        default_doc_type = str(source_config.get("doc_type", "工程新聞"))
        keywords: List[str] = [str(k).lower() for k in source_config.get("keywords", []) if str(k).strip()]
        extra_excludes = [str(k).lower() for k in source_config.get("exclude_keywords", []) if str(k).strip()]
        exclude_keywords = list(DEFAULT_EXCLUDE_KEYWORDS) + extra_excludes

        entries: List[Dict[str, str]] = []

        if feedparser is not None:
            parsed = feedparser.parse(xml_text)
            for entry in parsed.entries:
                src_obj = entry.get("source")
                src_title = ""
                if isinstance(src_obj, dict):
                    src_title = str(src_obj.get("title", ""))
                entries.append(
                    {
                        "title": str(entry.get("title", "")).strip(),
                        "link": str(entry.get("link", "")).strip(),
                        "published": str(entry.get("published", entry.get("updated", ""))),
                        "summary": str(entry.get("summary", entry.get("description", ""))).strip(),
                        "publisher": src_title,
                    }
                )
        else:
            root = ET.fromstring(xml_text)
            for item in root.findall(".//item"):
                source_el = item.find("source")
                entries.append(
                    {
                        "title": (item.findtext("title") or "").strip(),
                        "link": (item.findtext("link") or "").strip(),
                        "published": (item.findtext("pubDate") or "").strip(),
                        "summary": (item.findtext("description") or "").strip(),
                        "publisher": (source_el.text or "").strip() if source_el is not None else "",
                    }
                )

        self._last_raw_count = len(entries)

        items: List[RawItem] = []
        seen_keys = set()

        for idx, entry in enumerate(entries, start=1):
            clean_title, publisher = _extract_publisher_and_title(
                entry["title"], entry["publisher"], default_doc_type
            )
            link = entry["link"]
            summary = _clean_html_text(entry["summary"])
            if not clean_title or not link:
                continue

            if not is_construction_relevant(clean_title, summary, keywords, exclude_keywords):
                continue

            dedup_key = (clean_title.lower(), link)
            if dedup_key in seen_keys:
                continue
            seen_keys.add(dedup_key)

            pub_date = _parse_rss_date(entry["published"])
            source_prefix = re.sub(r"[^A-Z0-9]+", "", source_id.upper())[:6] or "NEWS"
            stable_tag = hashlib.sha1(
                f"{clean_title.lower()}|{link}".encode("utf-8")
            ).hexdigest()[:6].upper()
            items.append(
                RawItem(
                    source_id=source_id,
                    source_type="news",
                    department=department,
                    doc_type=publisher or default_doc_type,
                    ref_no=f"{source_prefix}-{pub_date.replace('-', '')}-{stable_tag}",
                    title=clean_title,
                    publish_date=pub_date,
                    original_url=link,
                    summary_snippet=summary[:400],
                )
            )
            if len(items) >= 20:
                break

        return items

    def parse_html_news(self, html: str, source_config: Dict[str, Any]) -> List[RawItem]:
        table_scraper = HtmlTableScraper(
            timeout=self.timeout,
            max_retries=self.max_retries,
            backoff_factor=self.backoff_factor,
        )
        raw_items = table_scraper.parse_html(html, source_config)
        self._last_raw_count = len(raw_items)
        keywords: List[str] = [str(k).lower() for k in source_config.get("keywords", []) if str(k).strip()]
        extra_excludes = [str(k).lower() for k in source_config.get("exclude_keywords", []) if str(k).strip()]
        exclude_keywords = list(DEFAULT_EXCLUDE_KEYWORDS) + extra_excludes
        base_url = str(source_config["url"])

        filtered: List[RawItem] = []
        for item in raw_items:
            # Skip undated static menu/category links (e.g. CIC sidebar labels)
            if not item.publish_date or len(item.title.strip()) < 10:
                continue
            if not is_construction_relevant(item.title, item.summary_snippet, keywords, exclude_keywords):
                continue
            item.source_type = "news"
            item.department = str(source_config.get("department_code", "新聞"))
            item.doc_type = str(source_config.get("doc_type", "工程新聞"))
            item.original_url = urljoin(base_url, item.original_url)
            stable_tag = hashlib.sha1(
                f"{item.title.lower()}|{item.original_url}".encode("utf-8")
            ).hexdigest()[:6].upper()
            item.ref_no = f"NEWS-{item.publish_date.replace('-', '')}-{stable_tag}"
            filtered.append(item)

        return filtered

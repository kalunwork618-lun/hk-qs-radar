"""
Hong Kong Construction & Engineering News Scraper (RSS feeds and HTML news lists).
Includes keyword filtering and URL/title deduplication.
"""

from __future__ import annotations

import email.utils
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
        doc_type = str(source_config.get("doc_type", "工程新聞"))
        keywords: List[str] = [str(k).lower() for k in source_config.get("keywords", [])]

        entries: List[Dict[str, str]] = []

        if feedparser is not None:
            parsed = feedparser.parse(xml_text)
            for entry in parsed.entries:
                entries.append(
                    {
                        "title": str(entry.get("title", "")).strip(),
                        "link": str(entry.get("link", "")).strip(),
                        "published": str(entry.get("published", entry.get("updated", ""))),
                        "summary": str(entry.get("summary", entry.get("description", ""))).strip(),
                    }
                )
        else:
            root = ET.fromstring(xml_text)
            for item in root.findall(".//item"):
                entries.append(
                    {
                        "title": (item.findtext("title") or "").strip(),
                        "link": (item.findtext("link") or "").strip(),
                        "published": (item.findtext("pubDate") or "").strip(),
                        "summary": (item.findtext("description") or "").strip(),
                    }
                )

        items: List[RawItem] = []
        seen_keys = set()

        for idx, entry in enumerate(entries, start=1):
            title = entry["title"]
            link = entry["link"]
            summary = entry["summary"]
            if not title or not link:
                continue

            combined_lower = f"{title} {summary}".lower()
            if keywords and not any(kw in combined_lower for kw in keywords):
                continue

            dedup_key = (title.lower(), link)
            if dedup_key in seen_keys:
                continue
            seen_keys.add(dedup_key)

            pub_date = _parse_rss_date(entry["published"])
            items.append(
                RawItem(
                    source_id=source_id,
                    source_type="news",
                    department=department,
                    doc_type=doc_type,
                    ref_no=f"NEWS-{pub_date.replace('-', '')}-{idx:02d}",
                    title=title,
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
        keywords: List[str] = [str(k).lower() for k in source_config.get("keywords", [])]
        base_url = str(source_config["url"])

        filtered: List[RawItem] = []
        for idx, item in enumerate(raw_items, start=1):
            combined = f"{item.title} {item.summary_snippet}".lower()
            if keywords and not any(kw in combined for kw in keywords):
                continue
            item.source_type = "news"
            item.department = str(source_config.get("department_code", "新聞"))
            item.doc_type = str(source_config.get("doc_type", "工程新聞"))
            item.ref_no = f"NEWS-{item.publish_date.replace('-', '')}-{idx:02d}"
            item.original_url = urljoin(base_url, item.original_url)
            filtered.append(item)

        return filtered

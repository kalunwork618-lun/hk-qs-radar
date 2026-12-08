"""
Generic HTML Table & List Scraper tailored for Hong Kong government pages:
- Buildings Department (BD): What's New, PNAP, PNRC
- Development Bureau (DEVB): Technical Circulars (Works) TC(W)
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from html.parser import HTMLParser
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urljoin

from src.scrapers.base_scraper import BaseScraper, RawItem

try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover - stdlib fallback
    BeautifulSoup = None  # type: ignore[assignment]

DEVB_TCW_DATA_JS_URL = (
    "https://www.devb.gov.hk/filemanager/technicalcirculars/list_technicalcirculars_53.js"
)

# Common HK Government reference patterns (PNAP, PNRC, TC(W), Circular Letters)
REF_NO_PATTERNS = [
    re.compile(r"\b(PNAP\s+[A-Z]{2,4}-\d+[A-Za-z]?)\b", re.IGNORECASE),
    re.compile(r"\b((?:APP|ADM|ADV)-\d+[A-Za-z]?)\b", re.IGNORECASE),
    re.compile(r"\b(PNRC\s+\d+[A-Za-z]?)\b", re.IGNORECASE),
    re.compile(r"\b(PNBI\s+\d+[A-Za-z]?)\b", re.IGNORECASE),
    re.compile(r"\b((?:DEVB\s+)?TC\(W\)\s*No\.?\s*\d+\/\d{4})\b", re.IGNORECASE),
    re.compile(r"\b(TC\(W\)\s*\d+\/\d{4})\b", re.IGNORECASE),
    re.compile(r"\b(CL\s*\d+\/\d{4})\b", re.IGNORECASE),
]

DATE_PATTERNS = [
    re.compile(r"\b((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b"),
    re.compile(r"\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})\b"),
    re.compile(r"((?:19|20)\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日"),
]

MONTH_YEAR_PATTERNS = [
    re.compile(r"((?:19|20)\d{2})\s*年\s*(\d{1,2})\s*月"),
    re.compile(r"(?<!\d)(\d{1,2})[/.]((?:19|20)\d{2})(?!\d)"),
]

URL_DATE_PATTERNS = [
    re.compile(r"/((?:19|20)\d{2})/(\d{2})(\d{2})[-_/]"),
    re.compile(r"[_-]((?:19|20)\d{2})(\d{2})(\d{2})(?:[a-z]?\.pdf|/|$)", re.IGNORECASE),
]


def extract_optional_iso_date(text: str, url: str = "") -> Optional[str]:
    """Extract YYYY-MM-DD from English/Chinese date strings or URLs; return None if undated."""
    for idx, pattern in enumerate(DATE_PATTERNS):
        match = pattern.search(text)
        if not match:
            continue
        if idx in (0, 2):
            year, month, day = int(match.group(1)), int(match.group(2)), int(match.group(3))
        else:
            day, month, year = int(match.group(1)), int(match.group(2)), int(match.group(3))
        try:
            return datetime(year, month, day).strftime("%Y-%m-%d")
        except ValueError:
            continue

    if url:
        for pattern in URL_DATE_PATTERNS:
            match = pattern.search(url)
            if not match:
                continue
            year, month, day = int(match.group(1)), int(match.group(2)), int(match.group(3))
            try:
                return datetime(year, month, day).strftime("%Y-%m-%d")
            except ValueError:
                continue

    for idx, pattern in enumerate(MONTH_YEAR_PATTERNS):
        match = pattern.search(text)
        if not match:
            continue
        if idx == 0:
            year, month = int(match.group(1)), int(match.group(2))
        else:
            month, year = int(match.group(1)), int(match.group(2))
        try:
            return datetime(year, month, 1).strftime("%Y-%m-%d")
        except ValueError:
            continue

    return None


def extract_iso_date(text: str, fallback: Optional[str] = None) -> str:
    """Extract YYYY-MM-DD from English or Chinese date strings."""
    found = extract_optional_iso_date(text)
    if found:
        return found
    return fallback or datetime.now(timezone.utc).strftime("%Y-%m-%d")


def extract_ref_no(text: str, department: str) -> str:
    """Extract official document reference number (PNAP/PNRC/TC(W)) if present."""
    for pattern in REF_NO_PATTERNS:
        match = pattern.search(text)
        if match:
            return re.sub(r"\s+", " ", match.group(1)).strip()
    return f"{department} Notice"


def classify_doc_type(ref_no: str, title: str, default_doc_type: str) -> str:
    combined = f"{ref_no} {title}".upper()
    if "PNRC" in combined:
        return "PNRC"
    if "PNAP" in combined:
        return "PNAP"
    if "TC(W)" in combined or "技術通告" in title:
        return "TC(W)"
    return default_doc_type


class _FallbackLinkTableParser(HTMLParser):
    """Minimal stdlib HTML parser extracting rows/list-items with links."""

    def __init__(self) -> None:
        super().__init__()
        self._in_row = False
        self._in_anchor = False
        self._row_texts: List[str] = []
        self._row_links: List[Tuple[str, str]] = []
        self._current_href = ""
        self._current_anchor_text: List[str] = []
        self.rows: List[Tuple[str, List[Tuple[str, str]]]] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        attr_map = dict(attrs)
        if tag in ("tr", "li"):
            self._in_row = True
            self._row_texts = []
            self._row_links = []
        elif tag == "a" and self._in_row:
            self._in_anchor = True
            self._current_href = attr_map.get("href") or ""
            self._current_anchor_text = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "a" and self._in_anchor:
            self._in_anchor = False
            label = " ".join("".join(self._current_anchor_text).split())
            if self._current_href and label:
                self._row_links.append((self._current_href, label))
        elif tag in ("tr", "li") and self._in_row:
            self._in_row = False
            row_text = " ".join("".join(self._row_texts).split())
            if self._row_links:
                self.rows.append((row_text, list(self._row_links)))

    def handle_data(self, data: str) -> None:
        if self._in_row:
            self._row_texts.append(data)
        if self._in_anchor:
            self._current_anchor_text.append(data)


class HtmlTableScraper(BaseScraper):
    """Scrapes HK Government HTML tables and announcement lists (BD / DEVB)."""

    def scrape(self, source_config: Dict[str, Any]) -> List[RawItem]:
        url = str(source_config["url"])
        html = self.fetch_text(url)
        items = self.parse_html(html, source_config)
        if items:
            return items

        # DEVB renders TC(W) circulars dynamically from list_technicalcirculars_53.js
        if "devb.gov.hk" in url.lower() and "technical_circulars" in url.lower():
            js_text = self.fetch_text(DEVB_TCW_DATA_JS_URL)
            return self.parse_devb_js(js_text, source_config)

        return items

    def parse_devb_js(self, js_text: str, source_config: Dict[str, Any]) -> List[RawItem]:
        """Parse DEVB's official `var list=[...]` JavaScript dataset for TC(W) circulars."""
        match = re.search(r"var\s+list\s*=\s*(\[[\s\S]*?\])\s*;", js_text)
        if not match:
            return []

        raw_list = json.loads(match.group(1))
        source_id = str(source_config["id"])
        department = str(source_config.get("department_code", "DEVB"))
        default_doc_type = str(source_config.get("doc_type", "TC(W)"))

        parsed_items: List[RawItem] = []
        for entry in raw_list:
            if not isinstance(entry, dict):
                continue
            circ_no = str(entry.get("CircularNumber", "")).strip()
            title = str(entry.get("Title", "")).strip()
            issue_date = extract_iso_date(str(entry.get("IssueDate", "")))
            files = entry.get("Files") or []
            if not circ_no or not title or not files:
                continue

            pdf_url = urljoin("https://www.devb.gov.hk/", str(files[0]))
            ref_no = f"DEVB TC(W) No. {circ_no}" if not circ_no.upper().startswith("TC") else circ_no
            parsed_items.append(
                RawItem(
                    source_id=source_id,
                    source_type="government",
                    department=department,
                    doc_type="TC(W)" if "TC(W)" in default_doc_type else default_doc_type,
                    ref_no=ref_no,
                    title=title,
                    publish_date=issue_date,
                    original_url=pdf_url,
                    summary_snippet=f"{ref_no} ({issue_date}) - {title}",
                    pdf_url=pdf_url if pdf_url.lower().endswith(".pdf") else None,
                )
            )

        parsed_items.sort(key=lambda x: x.publish_date, reverse=True)
        return parsed_items[:30]

    def parse_html(self, html: str, source_config: Dict[str, Any]) -> List[RawItem]:
        base_url = str(source_config["url"])
        source_id = str(source_config["id"])
        department = str(source_config.get("department_code", source_config.get("name", "GOV")))
        default_doc_type = str(source_config.get("doc_type", "通告"))

        rows: List[Tuple[str, List[Tuple[str, str]]]] = []

        if BeautifulSoup is not None:
            soup = BeautifulSoup(html, "html.parser")
            for container in soup.select("table tr, ul li, .whats-new-item, .list-item"):
                anchors = [
                    (a.get("href", "").strip(), " ".join(a.get_text(" ", strip=True).split()))
                    for a in container.find_all("a", href=True)
                ]
                anchors = [(href, text) for href, text in anchors if href and text]
                if not anchors:
                    continue
                row_text = " ".join(container.get_text(" ", strip=True).split())
                rows.append((row_text, anchors))
        else:
            parser = _FallbackLinkTableParser()
            parser.feed(html)
            rows = parser.rows

        items: List[RawItem] = []
        seen_urls = set()

        skip_undated_archive = bool(source_config.get("skip_undated_archive", False))

        for row_text, anchors in rows:
            # Prefer PDF link or substantive announcement link
            chosen_href, chosen_title = self._select_primary_anchor(anchors)
            if not chosen_href or len(chosen_title) < 6:
                continue

            # Skip navigation links
            if any(
                skip in chosen_href.lower()
                for skip in ("javascript:", "mailto:", "#", "/index.html", "sitemap")
            ):
                continue

            full_url = urljoin(base_url, chosen_href)
            if full_url in seen_urls:
                continue

            if not self._looks_like_gov_update(row_text, chosen_title, full_url):
                continue

            detected_date = extract_optional_iso_date(row_text, full_url)
            if skip_undated_archive and not detected_date:
                continue

            seen_urls.add(full_url)
            ref_no = extract_ref_no(f"{row_text} {chosen_title}", department)
            publish_date = detected_date or ""
            doc_type = classify_doc_type(ref_no, chosen_title, default_doc_type)
            pdf_url = full_url if full_url.lower().endswith(".pdf") else self._find_pdf_link(anchors, base_url)

            items.append(
                RawItem(
                    source_id=source_id,
                    source_type="government",
                    department=department,
                    doc_type=doc_type,
                    ref_no=ref_no,
                    title=chosen_title,
                    publish_date=publish_date,
                    original_url=full_url,
                    summary_snippet=row_text[:300],
                    pdf_url=pdf_url,
                )
            )
            if len(items) >= 30:
                break

        return items

    @staticmethod
    def _select_primary_anchor(anchors: List[Tuple[str, str]]) -> Tuple[str, str]:
        for href, title in anchors:
            if len(title) >= 8 and not title.lower().startswith("pdf"):
                return href, title
        return anchors[0]

    @staticmethod
    def _find_pdf_link(anchors: List[Tuple[str, str]], base_url: str) -> Optional[str]:
        for href, _ in anchors:
            if ".pdf" in href.lower():
                return urljoin(base_url, href)
        return None

    @staticmethod
    def _looks_like_gov_update(row_text: str, title: str, url: str) -> bool:
        combined = f"{row_text} {title} {url}"
        keywords = (
            "PNAP",
            "PNRC",
            "TC(W)",
            "通告",
            "作業備考",
            "修訂",
            "建築",
            "工程",
            "棚架",
            "安全",
            "地基",
            "消防",
            "MiC",
            "BIM",
            "Circular",
            "Practice Note",
            ".pdf",
        )
        return any(k.lower() in combined.lower() for k in keywords)

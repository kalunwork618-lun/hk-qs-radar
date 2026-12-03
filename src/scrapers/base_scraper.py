"""
Base scraper with retry, User-Agent, timeout, and structured health check results.
"""

from __future__ import annotations

import logging
import time
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

try:
    import requests
    from requests.adapters import HTTPAdapter
    from urllib3.util.retry import Retry
except ImportError:  # pragma: no cover - stdlib fallback when requests is absent
    requests = None  # type: ignore[assignment]
    HTTPAdapter = None  # type: ignore[assignment]
    Retry = None  # type: ignore[assignment]

logger = logging.getLogger(__name__)

DEFAULT_USER_AGENT = (
    "HK-QS-Radar/1.0 (+https://github.com/kalunwork618-lun/hk-qs-radar; "
    "Hong Kong Construction Legislation & Technical Update Monitor)"
)


@dataclass
class RawItem:
    """Normalized raw scraped item before diffing and AI analysis."""

    source_id: str
    source_type: str  # "government" | "news"
    department: str
    doc_type: str
    ref_no: str
    title: str
    publish_date: str  # YYYY-MM-DD
    original_url: str
    summary_snippet: str = ""
    effective_date: Optional[str] = None
    pdf_url: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "source_id": self.source_id,
            "source_type": self.source_type,
            "department": self.department,
            "doc_type": self.doc_type,
            "ref_no": self.ref_no,
            "title": self.title,
            "publish_date": self.publish_date,
            "original_url": self.original_url,
            "summary_snippet": self.summary_snippet,
            "effective_date": self.effective_date,
            "pdf_url": self.pdf_url,
        }


@dataclass
class ScrapeResult:
    """Structured outcome from scraping a single configured source."""

    source_id: str
    source_name: str
    url: str
    items: List[RawItem] = field(default_factory=list)
    ok: bool = True
    error: Optional[str] = None
    duration_ms: int = 0
    raw_count: int = 0
    allow_empty_after_filter: bool = False

    @property
    def is_healthy(self) -> bool:
        """Healthy if fetch succeeded and either items > 0 or general feed had raw entries."""
        if not self.ok:
            return False
        if len(self.items) > 0:
            return True
        return self.allow_empty_after_filter and self.raw_count > 0


class BaseScraper(ABC):
    """Base HTTP scraper providing retry, timeout, custom headers, and health checks."""

    def __init__(
        self,
        timeout: int = 15,
        max_retries: int = 3,
        backoff_factor: float = 0.8,
        user_agent: str = DEFAULT_USER_AGENT,
    ) -> None:
        self.timeout = timeout
        self.max_retries = max_retries
        self.backoff_factor = backoff_factor
        self.headers = {
            "User-Agent": user_agent,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-HK,zh-TW;q=0.9,en-HK;q=0.8,en;q=0.7",
        }
        self._session = self._build_session() if requests is not None else None
        self._last_raw_count = 0

    def _build_session(self) -> Any:
        session = requests.Session()
        session.headers.update(self.headers)
        retry = Retry(
            total=self.max_retries,
            read=self.max_retries,
            connect=self.max_retries,
            backoff_factor=self.backoff_factor,
            status_forcelist=(429, 500, 502, 503, 504),
            allowed_methods=("GET", "HEAD"),
        )
        adapter = HTTPAdapter(max_retries=retry)
        session.mount("http://", adapter)
        session.mount("https://", adapter)
        return session

    def fetch_text(self, url: str) -> str:
        """Fetch remote URL text with automatic retry and encoding detection."""
        if self._session is not None:
            resp = self._session.get(url, timeout=self.timeout)
            resp.raise_for_status()
            if not resp.encoding or resp.encoding.lower() == "iso-8859-1":
                resp.encoding = resp.apparent_encoding or "utf-8"
            return resp.text

        # Stdlib fallback with retry loop
        last_exc: Optional[Exception] = None
        for attempt in range(1, self.max_retries + 1):
            try:
                req = urllib.request.Request(url, headers=self.headers)
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    raw_bytes = resp.read()
                    charset = resp.headers.get_content_charset() or "utf-8"
                    return raw_bytes.decode(charset, errors="replace")
            except (urllib.error.URLError, TimeoutError, OSError) as exc:
                last_exc = exc
                if attempt < self.max_retries:
                    time.sleep(self.backoff_factor * attempt)
        raise RuntimeError(f"Failed to fetch {url}: {last_exc}") from last_exc

    def fetch_bytes(self, url: str) -> bytes:
        """Fetch raw binary bytes (used for PDF downloads)."""
        if self._session is not None:
            resp = self._session.get(url, timeout=max(self.timeout, 30))
            resp.raise_for_status()
            return resp.content

        req = urllib.request.Request(url, headers=self.headers)
        with urllib.request.urlopen(req, timeout=max(self.timeout, 30)) as resp:
            return resp.read()

    def run(self, source_config: Dict[str, Any]) -> ScrapeResult:
        """Execute scrape with standardized error handling and timing."""
        source_id = str(source_config.get("id", "unknown"))
        source_name = str(source_config.get("name", source_id))
        url = str(source_config.get("url", ""))
        allow_empty = bool(source_config.get("allow_empty_after_filter", False))
        started = time.monotonic()
        self._last_raw_count = 0

        try:
            items = self.scrape(source_config)
            duration_ms = int((time.monotonic() - started) * 1000)
            raw_count = max(self._last_raw_count, len(items))
            if len(items) == 0 and not (allow_empty and raw_count > 0):
                logger.warning("[%s] Health check failed: scraped 0 items from %s", source_id, url)
                return ScrapeResult(
                    source_id=source_id,
                    source_name=source_name,
                    url=url,
                    items=[],
                    ok=False,
                    error="Scraped 0 items (possible website layout change or empty response)",
                    duration_ms=duration_ms,
                    raw_count=raw_count,
                    allow_empty_after_filter=allow_empty,
                )
            return ScrapeResult(
                source_id=source_id,
                source_name=source_name,
                url=url,
                items=items,
                ok=True,
                duration_ms=duration_ms,
                raw_count=raw_count,
                allow_empty_after_filter=allow_empty,
            )
        except Exception as exc:  # noqa: BLE001
            duration_ms = int((time.monotonic() - started) * 1000)
            logger.error("[%s] Scrape error from %s: %s", source_id, url, exc)
            return ScrapeResult(
                source_id=source_id,
                source_name=source_name,
                url=url,
                items=[],
                ok=False,
                error=str(exc),
                duration_ms=duration_ms,
                raw_count=self._last_raw_count,
                allow_empty_after_filter=allow_empty,
            )

    @abstractmethod
    def scrape(self, source_config: Dict[str, Any]) -> List[RawItem]:
        """Parse and return RawItem entries for the given source configuration."""

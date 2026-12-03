"""
Temporary PDF Downloader & Text Extractor with Scanned-Document Detection.

Copyright & Hallucination Safeguards (Part A Spec §5):
- Downloads PDF into an ephemeral temporary file and ALWAYS deletes it immediately
  after text extraction (never persisted to the Git repository).
- Extracts text using `pdfplumber`; if extracted text has fewer than 100 characters,
  flags `needs_manual_review = True` so downstream AI skips pure-text analysis.
"""

from __future__ import annotations

import logging
import os
import tempfile
from dataclasses import dataclass
from typing import Callable, Optional

try:
    import pdfplumber
except ImportError:  # pragma: no cover - optional in offline minimal test env
    pdfplumber = None  # type: ignore[assignment]

logger = logging.getLogger(__name__)

MIN_TEXT_LENGTH_FOR_AI = 100


@dataclass
class PdfExtractionResult:
    """Outcome of extracting text from a government circular PDF."""

    text: str
    page_count: int
    needs_manual_review: bool
    reason: Optional[str] = None


class PdfExtractor:
    """Downloads a PDF temporarily, extracts text via pdfplumber, then deletes the file."""

    def __init__(self, min_text_length: int = MIN_TEXT_LENGTH_FOR_AI) -> None:
        self.min_text_length = min_text_length

    def extract_from_bytes(self, pdf_bytes: bytes) -> PdfExtractionResult:
        """Write bytes to a temp file, extract text, and immediately delete temp file."""
        tmp_path: Optional[str] = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
                tmp.write(pdf_bytes)
                tmp_path = tmp.name

            return self.extract_from_path(tmp_path)
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except OSError as exc:
                    logger.warning("Failed to delete temporary PDF %s: %s", tmp_path, exc)

    def extract_from_path(self, pdf_path: str) -> PdfExtractionResult:
        """Extract text from a local PDF path using pdfplumber."""
        if pdfplumber is None:
            logger.warning("pdfplumber is not installed; flagging PDF for manual review.")
            return PdfExtractionResult(
                text="",
                page_count=0,
                needs_manual_review=True,
                reason="pdfplumber 未安裝，無法抽取 PDF 文字",
            )

        pages_text = []
        try:
            with pdfplumber.open(pdf_path) as pdf:
                page_count = len(pdf.pages)
                for page_idx, page in enumerate(pdf.pages, start=1):
                    page_text = (page.extract_text() or "").strip()
                    if page_text:
                        pages_text.append(f"[第 {page_idx} 頁]\n{page_text}")
        except Exception as exc:  # noqa: BLE001
            logger.error("PDF extraction failed for %s: %s", pdf_path, exc)
            return PdfExtractionResult(
                text="",
                page_count=0,
                needs_manual_review=True,
                reason=f"PDF 解析失敗：{exc}",
            )

        combined = "\n\n".join(pages_text).strip()
        effective_chars = len("".join(combined.split()))

        if effective_chars < self.min_text_length:
            return PdfExtractionResult(
                text=combined,
                page_count=page_count,
                needs_manual_review=True,
                reason=(
                    f"偵測到疑似掃描版 PDF（僅抽出 {effective_chars} 字元，低於門檻 "
                    f"{self.min_text_length} 字），為避免 AI 幻覺已轉交人工檢視。"
                ),
            )

        return PdfExtractionResult(
            text=combined,
            page_count=page_count,
            needs_manual_review=False,
        )

    def download_and_extract(
        self,
        pdf_url: str,
        fetcher: Callable[[str], bytes],
    ) -> PdfExtractionResult:
        """Download PDF via provided fetcher, extract text, and clean up immediately."""
        try:
            raw_bytes = fetcher(pdf_url)
        except Exception as exc:  # noqa: BLE001
            logger.error("Failed to download PDF %s: %s", pdf_url, exc)
            return PdfExtractionResult(
                text="",
                page_count=0,
                needs_manual_review=True,
                reason=f"無法下載官方 PDF：{exc}",
            )
        return self.extract_from_bytes(raw_bytes)

#!/usr/bin/env python3
"""
HK QS Radar — Part A Automated Pipeline Entry Point.

Usage:
  python main.py --mode all
  python main.py --mode gov --dry-run
  python main.py --mode news --dry-run
"""

from __future__ import annotations

import argparse
import logging
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List

from src.notifier import AlertNotifier
from src.processors.ai_analyzer import AIAnalyzer
from src.processors.diff_engine import DiffEngine
from src.processors.pdf_extractor import PdfExtractor
from src.scrapers.base_scraper import ScrapeResult
from src.scrapers.html_table_scraper import HtmlTableScraper
from src.scrapers.news_scraper import (
    NewsScraper,
    _title_similarity,
    deduplicate_similar_news,
    extract_article_body_from_html,
    resolve_google_news_url,
)
from src.storage.json_store import JsonStore

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # pragma: no cover
    pass

try:
    import yaml
except ImportError:  # pragma: no cover - stdlib fallback for simple YAML configs
    yaml = None  # type: ignore[assignment]

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("hk-qs-radar")

ROOT_DIR = Path(__file__).resolve().parent
CONFIG_DIR = ROOT_DIR / "config"


def _fallback_parse_simple_yaml(text: str) -> Dict[str, Any]:
    """Minimal fallback parser for list-of-dicts YAML configs when PyYAML is absent."""
    result: Dict[str, Any] = {}
    top_key = ""
    current_item: Dict[str, Any] | None = None
    current_list_key: str | None = None

    for raw_line in text.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#"):
            continue

        indent = len(raw_line) - len(raw_line.lstrip(" "))

        if indent == 0 and stripped.endswith(":"):
            top_key = stripped[:-1].strip()
            result[top_key] = []
            current_item = None
            current_list_key = None
            continue

        if stripped.startswith("- ") and indent <= 2 and top_key:
            current_item = {}
            current_list_key = None
            result[top_key].append(current_item)
            rest = stripped[2:].strip()
            if ":" in rest:
                k, v = rest.split(":", 1)
                current_item[k.strip()] = _coerce_scalar(v.strip())
            continue

        if current_item is not None and stripped.startswith("- ") and current_list_key:
            current_item[current_list_key].append(_coerce_scalar(stripped[2:].strip()))
            continue

        if current_item is not None and ":" in stripped:
            k, v = stripped.split(":", 1)
            key = k.strip()
            val = v.strip()
            if val == "":
                current_item[key] = []
                current_list_key = key
            else:
                current_item[key] = _coerce_scalar(val)
                current_list_key = None

    return result


def _coerce_scalar(val: str) -> Any:
    if val == "[]":
        return []
    if (val.startswith('"') and val.endswith('"')) or (
        val.startswith("'") and val.endswith("'")
    ):
        return val[1:-1]
    lower = val.lower()
    if lower == "true":
        return True
    if lower == "false":
        return False
    return val


def load_yaml_config(path: Path) -> Dict[str, Any]:
    text = path.read_text(encoding="utf-8")
    if yaml is not None:
        loaded = yaml.safe_load(text)
        return loaded if isinstance(loaded, dict) else {}
    return _fallback_parse_simple_yaml(text)


def run_pipeline(
    *,
    mode: str = "all",
    dry_run: bool = False,
    data_dir: Path | str = ROOT_DIR / "data",
) -> Dict[str, Any]:
    """Execute Part A scraping, baseline diffing, PDF extraction, AI analysis, and alerting."""
    store = JsonStore(data_dir=data_dir)
    diff_engine = DiffEngine()
    pdf_extractor = PdfExtractor()
    analyzer = AIAnalyzer()
    notifier = AlertNotifier()
    html_scraper = HtmlTableScraper()
    news_scraper = NewsScraper()

    sources: List[Dict[str, Any]] = []
    if mode in ("gov", "all"):
        dept_cfg = load_yaml_config(CONFIG_DIR / "departments.yaml")
        for item in dept_cfg.get("departments", []):
            if item.get("enabled", True):
                item["_kind"] = "gov"
                sources.append(item)

    if mode in ("news", "all"):
        news_cfg = load_yaml_config(CONFIG_DIR / "news_sources.yaml")
        for item in news_cfg.get("news_sources", []):
            if item.get("enabled", True):
                item["_kind"] = "news"
                sources.append(item)

    logger.info(
        "Starting HK QS Radar pipeline (mode=%s, dry_run=%s, enabled_sources=%d)",
        mode,
        dry_run,
        len(sources),
    )

    unhealthy_results: List[ScrapeResult] = []
    generated_records: List[Dict[str, Any]] = []
    stats = {
        "mode": mode,
        "dry_run": dry_run,
        "sources_checked": len(sources),
        "sources_healthy": 0,
        "sources_failed": 0,
        "new_or_revised_count": 0,
        "manual_review_count": 0,
    }

    existing_news_titles: List[str] = [
        str(rec.get("title", ""))
        for rec in store.load_updates()
        if rec.get("source_type") == "news" and rec.get("title")
    ]

    for src_cfg in sources:
        scraper = html_scraper if src_cfg["_kind"] == "gov" else news_scraper
        result = scraper.run(src_cfg)

        # Health Check: if 0 items or error, do NOT overwrite baseline and record alert
        if not result.is_healthy:
            stats["sources_failed"] += 1
            unhealthy_results.append(result)
            continue

        stats["sources_healthy"] += 1
        source_id = result.source_id
        previous_baseline = store.load_baseline(source_id)
        items_to_diff = (
            deduplicate_similar_news(result.items)
            if src_cfg["_kind"] == "news"
            else result.items
        )
        candidates, next_baseline = diff_engine.diff(items_to_diff, previous_baseline)

        logger.info(
            "[%s] Scraped %d items -> %d new/revised candidates",
            source_id,
            len(items_to_diff),
            len(candidates),
        )

        cutoff_date = (datetime.now(timezone.utc) - timedelta(days=365)).strftime("%Y-%m-%d")

        for candidate in candidates:
            if (
                candidate.raw_item.source_type == "government"
                and not previous_baseline
                and candidate.raw_item.publish_date
                and candidate.raw_item.publish_date < cutoff_date
            ):
                continue

            if candidate.raw_item.source_type == "news":
                cand_title = candidate.raw_item.title
                if any(_title_similarity(cand_title, seen) >= 0.36 for seen in existing_news_titles):
                    logger.info("[%s] Skipping duplicate news story across outlets: %s", source_id, cand_title)
                    continue
                existing_news_titles.append(cand_title)

            extracted_text = candidate.raw_item.summary_snippet
            needs_manual_review = False
            manual_review_reason = None

            # Download & extract PDF only when not dry-run and a PDF URL exists
            pdf_url = candidate.raw_item.pdf_url
            if pdf_url and not dry_run:
                extraction = pdf_extractor.download_and_extract(
                    pdf_url, scraper.fetch_bytes
                )
                extracted_text = extraction.text
                needs_manual_review = extraction.needs_manual_review
                manual_review_reason = extraction.reason
                if needs_manual_review:
                    stats["manual_review_count"] += 1
            elif candidate.raw_item.source_type == "news" and not dry_run and candidate.raw_item.original_url:
                try:
                    resolved_url = candidate.raw_item.original_url
                    if "news.google.com/rss/articles/" in resolved_url:
                        resolved_url = resolve_google_news_url(resolved_url)
                        if resolved_url and "news.google.com" not in resolved_url:
                            candidate.raw_item.original_url = resolved_url
                    if "news.google.com/rss/articles/" not in resolved_url:
                        article_html = scraper.fetch_text(resolved_url)
                        body = extract_article_body_from_html(article_html)
                        if body:
                            extracted_text = body
                except Exception as exc:  # noqa: BLE001
                    logger.debug("Skipped article body fetch for %s: %s", candidate.raw_item.original_url, exc)

            record = analyzer.analyze(
                candidate,
                extracted_text,
                needs_manual_review=needs_manual_review,
                manual_review_reason=manual_review_reason,
                dry_run=dry_run,
            )
            generated_records.append(record)
            stats["new_or_revised_count"] += 1

        if not dry_run:
            store.save_baseline(source_id, next_baseline)

    if generated_records and not dry_run:
        store.upsert_updates(generated_records)

    if not dry_run:
        store.save_pipeline_meta(stats)

    if unhealthy_results:
        notifier.notify_failures(unhealthy_results, dry_run=dry_run)

    logger.info("Pipeline completed: %s", stats)
    return stats


def parse_args(argv: List[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="HK QS Radar — Hong Kong Construction Legislation & Technical Update Pipeline"
    )
    parser.add_argument(
        "--mode",
        choices=("news", "gov", "all"),
        default="all",
        help="Pipeline mode: news, gov, or all (default: all)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Run scraping and diffing without calling LLM APIs or writing baseline/output files",
    )
    return parser.parse_args(argv)


def main() -> int:
    args = parse_args()
    stats = run_pipeline(mode=args.mode, dry_run=args.dry_run)
    if args.dry_run:
        logger.info("Dry-run finished without consuming LLM quota.")
        return 0
    # Return non-zero only if ALL checked sources failed
    if stats["sources_checked"] > 0 and stats["sources_healthy"] == 0:
        logger.error("All enabled sources failed during pipeline execution.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

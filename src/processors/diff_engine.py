"""
Baseline Diff Engine & Idempotency Hash Generator.

Generates deterministic SHA-256 `content_hash` from (ref_no + publish_date + original_url)
so only genuinely new or revised items trigger PDF downloads and LLM API calls.

For undated HTML rows (`publish_date == ""`), reuses the existing baseline's
`publish_date` for the same `original_url` so unchanged documents are never
re-emitted as fake daily updates.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, replace
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

from src.scrapers.base_scraper import RawItem


def compute_content_hash(ref_no: str, publish_date: str, original_url: str) -> str:
    """Compute SHA-256 idempotency hash per Part A spec."""
    canonical = f"{ref_no.strip()}|{publish_date.strip()}|{original_url.strip()}"
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def build_update_id(department: str, ref_no: str, publish_date: str, content_hash: str) -> str:
    """Generate a URL-safe slug ID such as `bd-pnrc-85-20261203`."""
    dept_slug = re.sub(r"[^a-z0-9]+", "-", department.lower()).strip("-") or "hk"
    ref_slug = re.sub(r"[^a-z0-9]+", "-", ref_no.lower()).strip("-")
    date_compact = publish_date.replace("-", "")
    if ref_slug and ref_slug != dept_slug:
        base = f"{dept_slug}-{ref_slug}-{date_compact}"
    else:
        base = f"{dept_slug}-{date_compact}-{content_hash[:6]}"
    return re.sub(r"-{2,}", "-", base).strip("-")


@dataclass
class DiffCandidate:
    """A new or revised item identified by comparing against the baseline snapshot."""

    raw_item: RawItem
    content_hash: str
    change_type: str  # "new" | "revised"
    update_id: str


class DiffEngine:
    """Compares freshly scraped items against the stored baseline JSON."""

    def diff(
        self,
        latest_items: List[RawItem],
        baseline_records: List[Dict[str, Any]],
    ) -> Tuple[List[DiffCandidate], List[Dict[str, Any]]]:
        """
        Return:
          - candidates: list of new or revised items requiring processing
          - next_baseline: updated baseline snapshot records
        """
        existing_hashes = {str(rec.get("content_hash", "")) for rec in baseline_records}
        existing_by_url: Dict[str, Dict[str, Any]] = {
            str(rec.get("original_url", "")).strip(): rec
            for rec in baseline_records
            if rec.get("original_url")
        }
        existing_refs_by_dept = {
            (str(rec.get("department", "")).upper(), str(rec.get("ref_no", "")).upper())
            for rec in baseline_records
            if rec.get("ref_no")
        }

        today_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        candidates: List[DiffCandidate] = []
        next_baseline: List[Dict[str, Any]] = []
        seen_hashes_in_batch = set()

        for item in latest_items:
            norm_url = item.original_url.strip()
            existing_url_rec = existing_by_url.get(norm_url)

            # Stabilize undated rows against baseline so unchanged pages never re-trigger daily
            effective_date = item.publish_date.strip()
            if not effective_date:
                if existing_url_rec and existing_url_rec.get("publish_date"):
                    effective_date = str(existing_url_rec["publish_date"]).strip()
                else:
                    effective_date = today_utc

            resolved_item = (
                replace(item, publish_date=effective_date)
                if effective_date != item.publish_date
                else item
            )

            content_hash = compute_content_hash(
                resolved_item.ref_no, resolved_item.publish_date, resolved_item.original_url
            )
            if content_hash in seen_hashes_in_batch:
                continue
            seen_hashes_in_batch.add(content_hash)

            snapshot = {
                "ref_no": resolved_item.ref_no,
                "department": resolved_item.department,
                "title": resolved_item.title,
                "publish_date": resolved_item.publish_date,
                "original_url": resolved_item.original_url,
                "content_hash": content_hash,
            }
            next_baseline.append(snapshot)

            if content_hash in existing_hashes:
                continue

            # If exact URL & title already existed and item had no explicit date, skip duplicate
            if (
                not item.publish_date.strip()
                and existing_url_rec is not None
                and str(existing_url_rec.get("title", "")).strip() == resolved_item.title.strip()
            ):
                continue

            ref_key = (resolved_item.department.upper(), resolved_item.ref_no.upper())
            is_revised_title = any(
                kw in resolved_item.title.lower()
                for kw in ("修訂", "更新", "revised", "revision", "amendment", "addendum")
            )
            change_type = (
                "revised"
                if (ref_key in existing_refs_by_dept or is_revised_title)
                else "new"
            )
            update_id = build_update_id(
                resolved_item.department,
                resolved_item.ref_no,
                resolved_item.publish_date,
                content_hash,
            )

            candidates.append(
                DiffCandidate(
                    raw_item=resolved_item,
                    content_hash=content_hash,
                    change_type=change_type,
                    update_id=update_id,
                )
            )

        return candidates, next_baseline

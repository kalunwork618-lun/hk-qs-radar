"""
Independent JSON Storage Layer (Repository Interface).

Encapsulates all reads/writes to `data/baseline/` and `data/output/` so Phase 2
can swap in Supabase/PostgreSQL without touching scraper or processor modules.
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List


class BaseStore(ABC):
    """Abstract storage interface ready for future Supabase migration."""

    @abstractmethod
    def load_baseline(self, source_id: str) -> List[Dict[str, Any]]:
        """Load previous baseline snapshot for a specific source."""

    @abstractmethod
    def save_baseline(self, source_id: str, records: List[Dict[str, Any]]) -> None:
        """Persist updated baseline snapshot for a specific source."""

    @abstractmethod
    def load_updates(self) -> List[Dict[str, Any]]:
        """Load all published structured update items."""

    @abstractmethod
    def upsert_updates(self, new_records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Merge new/revised update records by content_hash/id and persist."""


class JsonStore(BaseStore):
    """Filesystem JSON implementation reading/writing data/baseline and data/output."""

    def __init__(self, data_dir: str | Path = "data") -> None:
        self.data_dir = Path(data_dir)
        self.baseline_dir = self.data_dir / "baseline"
        self.output_dir = self.data_dir / "output"
        self.baseline_dir.mkdir(parents=True, exist_ok=True)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.updates_path = self.output_dir / "updates.json"
        self.meta_path = self.output_dir / "pipeline_meta.json"

    def _baseline_path(self, source_id: str) -> Path:
        safe_id = "".join(ch if ch.isalnum() or ch in ("_", "-") else "_" for ch in source_id)
        return self.baseline_dir / f"{safe_id}.json"

    def load_baseline(self, source_id: str) -> List[Dict[str, Any]]:
        path = self._baseline_path(source_id)
        if not path.exists():
            return []
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            return data if isinstance(data, list) else []
        except (OSError, json.JSONDecodeError):
            return []

    def save_baseline(self, source_id: str, records: List[Dict[str, Any]]) -> None:
        path = self._baseline_path(source_id)
        path.write_text(
            json.dumps(records, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    def load_updates(self) -> List[Dict[str, Any]]:
        if not self.updates_path.exists():
            return []
        try:
            data = json.loads(self.updates_path.read_text(encoding="utf-8"))
            return data if isinstance(data, list) else []
        except (OSError, json.JSONDecodeError):
            return []

    def upsert_updates(self, new_records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        existing = self.load_updates()
        by_id: Dict[str, Dict[str, Any]] = {
            str(item["id"]): item for item in existing if "id" in item
        }
        seen_hashes = {
            str(item.get("content_hash", ""))
            for item in existing
            if item.get("content_hash")
        }

        for rec in new_records:
            rec_hash = str(rec.get("content_hash", ""))
            rec_id = str(rec.get("id", ""))
            if rec_hash and rec_hash in seen_hashes and rec_id in by_id:
                continue
            by_id[rec_id] = rec
            if rec_hash:
                seen_hashes.add(rec_hash)

        merged = sorted(
            by_id.values(),
            key=lambda x: (str(x.get("publish_date", "")), str(x.get("id", ""))),
            reverse=True,
        )

        self.updates_path.write_text(
            json.dumps(merged, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return merged

    def save_pipeline_meta(self, meta: Dict[str, Any]) -> None:
        payload = {
            "last_updated_at": datetime.now(timezone.utc).isoformat(),
            **meta,
        }
        self.meta_path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

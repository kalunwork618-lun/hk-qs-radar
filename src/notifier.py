"""
Anomaly & Health-Check Notifier for HK QS Radar (Module 3).

Sends alerts via Telegram Bot API and/or GitHub Issues whenever any enabled source
scrapes 0 items or fails with a network/parsing error, preventing silent scraper rot.
"""

from __future__ import annotations

import json
import logging
import os
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Dict, List

from src.scrapers.base_scraper import ScrapeResult

logger = logging.getLogger(__name__)


class AlertNotifier:
    """Dispatches scraper health alerts to Telegram and/or GitHub Issues."""

    def __init__(self) -> None:
        self.telegram_token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
        self.telegram_chat_id = os.getenv("TELEGRAM_CHAT_ID", "").strip()
        self.github_token = os.getenv("GITHUB_TOKEN", "").strip()
        self.github_repo = os.getenv("GITHUB_REPOSITORY", "").strip()

    def notify_failures(
        self,
        failures: List[ScrapeResult],
        *,
        dry_run: bool = False,
    ) -> Dict[str, bool]:
        """Send alerts for unhealthy ScrapeResult items."""
        if not failures:
            return {"telegram": False, "github_issue": False}

        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        lines = [
            f"⚠️ HK QS Radar 爬蟲健康檢查警報 ({timestamp})",
            "以下來源抓取失敗或取得 0 筆紀錄（已保留舊 Baseline，未覆寫）：",
            "",
        ]
        for res in failures:
            lines.append(
                f"- [{res.source_id}] {res.source_name}\n"
                f"  URL: {res.url}\n"
                f"  原因: {res.error or '0 items scraped'}"
            )
        message = "\n".join(lines)

        logger.warning("\n%s", message)
        if dry_run:
            logger.info("[DRY-RUN] Skipped external Telegram / GitHub Issue dispatch.")
            return {"telegram": False, "github_issue": False}

        tg_ok = self._send_telegram(message)
        gh_ok = self._create_github_issue(
            title=f"[Scraper Alert] HK QS Radar {len(failures)} 個來源抓取異常 ({timestamp})",
            body=message,
        )
        return {"telegram": tg_ok, "github_issue": gh_ok}

    def _send_telegram(self, text: str) -> bool:
        if not (self.telegram_token and self.telegram_chat_id):
            return False
        endpoint = f"https://api.telegram.org/bot{self.telegram_token}/sendMessage"
        payload = json.dumps(
            {
                "chat_id": self.telegram_chat_id,
                "text": text,
                "disable_web_page_preview": True,
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            endpoint,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return 200 <= resp.status < 300
        except (urllib.error.URLError, OSError) as exc:
            logger.error("Failed to send Telegram alert: %s", exc)
            return False

    def _create_github_issue(self, *, title: str, body: str) -> bool:
        if not (self.github_token and self.github_repo):
            return False
        endpoint = f"https://api.github.com/repos/{self.github_repo}/issues"
        payload = json.dumps(
            {
                "title": title,
                "body": body,
                "labels": ["scraper-alert"],
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            endpoint,
            data=payload,
            headers={
                "Authorization": f"Bearer {self.github_token}",
                "Accept": "application/vnd.github+json",
                "Content-Type": "application/json",
                "X-GitHub-Api-Version": "2022-11-28",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                return 200 <= resp.status < 300
        except (urllib.error.URLError, OSError) as exc:
            logger.error("Failed to create GitHub Issue alert: %s", exc)
            return False

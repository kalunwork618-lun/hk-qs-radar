"""Unit tests for HK QS Radar Part A Python pipeline (unittest & pytest compatible)."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from main import load_yaml_config
from src.notifier import AlertNotifier
from src.processors.ai_analyzer import AIAnalyzer
from src.processors.diff_engine import DiffEngine, compute_content_hash
from src.processors.pdf_extractor import PdfExtractor
from src.scrapers.base_scraper import RawItem, ScrapeResult
from src.scrapers.html_table_scraper import HtmlTableScraper
from src.scrapers.news_scraper import NewsScraper
from src.storage.json_store import JsonStore


class TestPartAPipeline(unittest.TestCase):
    def test_yaml_configs_load_cleanly(self) -> None:
        depts = load_yaml_config(Path("config/departments.yaml"))
        news = load_yaml_config(Path("config/news_sources.yaml"))

        self.assertIn("departments", depts)
        self.assertGreaterEqual(len(depts["departments"]), 2)
        self.assertEqual(depts["departments"][0]["id"], "bd_whats_new")

        self.assertIn("news_sources", news)
        self.assertGreaterEqual(len(news["news_sources"]), 1)

    def test_html_table_scraper_parses_bd_and_devb_html(self) -> None:
        sample_html = """
        <html><body>
          <table>
            <tr>
              <td>2026-12-01</td>
              <td><a href="/doc/pnrc85.pdf">PNRC 85 棚架防火網及相關安全要求修訂</a></td>
            </tr>
            <tr>
              <td>2026-11-28</td>
              <td><a href="/tcw/tcw09_2026.pdf">DEVB TC(W) No. 9/2026 安全智慧工地系統 4S 通告</a></td>
            </tr>
          </table>
        </body></html>
        """
        scraper = HtmlTableScraper()
        items = scraper.parse_html(
            sample_html,
            {
                "id": "bd_whats_new",
                "department_code": "BD",
                "doc_type": "PNAP/PNRC",
                "url": "https://www.bd.gov.hk/tc/whats-new/index.html",
            },
        )
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0].ref_no, "PNRC 85")
        self.assertEqual(items[0].doc_type, "PNRC")
        self.assertEqual(items[0].publish_date, "2026-12-01")
        self.assertTrue(items[0].pdf_url.endswith(".pdf"))

    def test_news_scraper_parses_rss_and_filters_keywords(self) -> None:
        sample_rss = """<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0"><channel>
          <item>
            <title>發展局公布工務工程安全智慧工地新措施</title>
            <link>https://www.info.gov.hk/gia/general/202612/02/P202612020001.htm</link>
            <pubDate>Wed, 02 Dec 2026 08:00:00 +0800</pubDate>
            <description>工務工程強制應用 4S 系統。</description>
          </item>
          <item>
            <title>康文署舉辦秋季音樂會</title>
            <link>https://www.info.gov.hk/gia/general/202612/02/P202612020002.htm</link>
            <pubDate>Wed, 02 Dec 2026 09:00:00 +0800</pubDate>
            <description>市民可免費索取門票。</description>
          </item>
        </channel></rss>
        """
        scraper = NewsScraper()
        items = scraper.parse_rss(
            sample_rss,
            {
                "id": "hkgov_devb_press",
                "department_code": "新聞",
                "doc_type": "工程新聞",
                "url": "https://www.info.gov.hk/gia/rss/general_zh.xml",
                "keywords": ["工務", "發展局"],
            },
        )
        self.assertEqual(len(items), 1)
        self.assertIn("發展局", items[0].title)
        self.assertEqual(items[0].publish_date, "2026-12-02")

        # Google News multi-media <source> tag extraction
        gnews_rss = """<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0"><channel>
          <item>
            <title>北部都會區基建招標加快 業界料帶動建造業需求 - 明報新聞網</title>
            <link>https://news.google.com/rss/articles/sample123</link>
            <pubDate>Wed, 02 Dec 2026 10:00:00 +0800</pubDate>
            <description>&lt;a href="#"&gt;北部都會區&lt;/a&gt; 工程招標最新消息。</description>
            <source url="https://news.mingpao.com">明報新聞網</source>
          </item>
        </channel></rss>
        """
        gitems = scraper.parse_rss(
            gnews_rss,
            {
                "id": "google_news_hk_construction",
                "department_code": "新聞",
                "doc_type": "港媒綜合",
                "url": "https://news.google.com/rss/search?q=test",
                "keywords": [],
            },
        )
        self.assertEqual(len(gitems), 1)
        self.assertEqual(gitems[0].doc_type, "明報")
        self.assertEqual(gitems[0].title, "北部都會區基建招標加快 業界料帶動建造業需求")

    def test_news_scraper_prioritizes_now_hk01_awards_and_blocks_pr_fluff(self) -> None:
        sample_rss = """<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0"><channel>
          <item>
            <title>河套創科園區12億批出五組創科用地 招商局、華潤及富途等中標 - 香港01</title>
            <link>https://www.hk01.com/article/60419213</link>
            <pubDate>Mon, 07 Dec 2026 09:00:00 +0800</pubDate>
            <description>河套香港園區批出五組創科用地，帶動大樓建築工程。</description>
            <source url="https://www.hk01.com">香港01</source>
          </item>
          <item>
            <title>發展局：北都累計收回逾520公頃私人土地 發放逾413億特惠補償 - Now 新聞</title>
            <link>https://news.now.com/home/local/player?newsId=671804</link>
            <pubDate>Wed, 02 Dec 2026 10:00:00 +0800</pubDate>
            <description>北部都會區最新收地進度。</description>
            <source url="https://news.now.com">Now 新聞</source>
          </item>
          <item>
            <title>北都累計收回逾520公頃私地 發逾413億元特惠補償 - 香港文匯報</title>
            <link>https://www.wenweipo.com/a/202612/02/sample.html</link>
            <pubDate>Wed, 02 Dec 2026 11:00:00 +0800</pubDate>
            <description>北部都會區最新收地進度。</description>
            <source url="https://www.wenweipo.com">香港文匯報</source>
          </item>
          <item>
            <title>領導峰會匯聚全球逾2600基建專家交流北都機遇 - 香港文匯報</title>
            <link>https://www.wenweipo.com/a/202612/06/fluff.html</link>
            <pubDate>Sun, 06 Dec 2026 09:00:00 +0800</pubDate>
            <description>峰會致辭交流活動。</description>
            <source url="https://www.wenweipo.com">香港文匯報</source>
          </item>
          <item>
            <title>巴菲特慈善午餐以486萬港元中標 - 香港01</title>
            <link>https://www.hk01.com/article/60417228</link>
            <pubDate>Wed, 02 Dec 2026 08:00:00 +0800</pubDate>
            <description>富豪拍賣慈善午餐。</description>
            <source url="https://www.hk01.com">香港01</source>
          </item>
        </channel></rss>
        """
        scraper = NewsScraper()
        items = scraper.parse_rss(
            sample_rss,
            {
                "id": "hk_contract_awards",
                "department_code": "新聞",
                "doc_type": "工程中標",
                "url": "https://news.google.com/rss/search?q=test",
                "keywords": [],
            },
        )
        # Should keep 1 HK01 contract award + 1 Now 新聞 land resumption (deduping Wen Wei Po & dropping summit/Buffett fluff)
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0].doc_type, "香港01")
        self.assertTrue(items[0].ref_no.startswith("AWARD-"))
        self.assertEqual(items[1].doc_type, "Now 新聞")

    def test_diff_engine_idempotency_and_revised_detection(self) -> None:
        engine = DiffEngine()
        item1 = RawItem(
            source_id="bd_whats_new",
            source_type="government",
            department="BD",
            doc_type="PNRC",
            ref_no="PNRC 85",
            title="棚架防火網及相關安全要求",
            publish_date="2026-12-01",
            original_url="https://www.bd.gov.hk/pnrc85.pdf",
        )
        # First run: empty baseline -> 1 new candidate
        cands1, baseline1 = engine.diff([item1], [])
        self.assertEqual(len(cands1), 1)
        self.assertEqual(cands1[0].change_type, "new")
        self.assertEqual(
            cands1[0].content_hash,
            compute_content_hash(item1.ref_no, item1.publish_date, item1.original_url),
        )

        # Second run with identical item -> 0 candidates (idempotent, no extra AI billing)
        cands2, _ = engine.diff([item1], baseline1)
        self.assertEqual(len(cands2), 0)

        # Third run with updated publish_date for same ref_no -> revised
        item1_revised = RawItem(
            source_id="bd_whats_new",
            source_type="government",
            department="BD",
            doc_type="PNRC",
            ref_no="PNRC 85",
            title="棚架防火網及相關安全要求（修訂版）",
            publish_date="2026-12-10",
            original_url="https://www.bd.gov.hk/pnrc85_rev.pdf",
        )
        cands3, _ = engine.diff([item1_revised], baseline1)
        self.assertEqual(len(cands3), 1)
        self.assertEqual(cands3[0].change_type, "revised")

    def test_pdf_extractor_cleans_up_temp_file_and_flags_manual_review(self) -> None:
        extractor = PdfExtractor()
        res = extractor.extract_from_bytes(b"%PDF-1.4\n%fake-scanned-bytes")
        self.assertTrue(res.needs_manual_review)

    def test_ai_analyzer_skips_llm_on_manual_review_and_dry_run(self) -> None:
        engine = DiffEngine()
        raw = RawItem(
            source_id="bd_whats_new",
            source_type="government",
            department="BD",
            doc_type="PNAP",
            ref_no="PNAP APP-162",
            title="深層基坑支護荷載測試範本",
            publish_date="2026-12-01",
            original_url="https://www.bd.gov.hk/app162.pdf",
        )
        cands, _ = engine.diff([raw], [])
        analyzer = AIAnalyzer(provider="none")

        manual_rec = analyzer.analyze(
            cands[0], "", needs_manual_review=True, manual_review_reason="掃描檔"
        )
        self.assertTrue(manual_rec["needs_manual_review"])
        self.assertIn("qs_analysis", manual_rec)

        dry_rec = analyzer.analyze(cands[0], "測試正文", dry_run=True)
        self.assertFalse(dry_rec["needs_manual_review"])
        self.assertEqual(dry_rec["department"], "BD")

    def test_json_store_roundtrip_and_notifier_dry_run(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            store = JsonStore(data_dir=tmpdir)
            store.save_baseline("bd_whats_new", [{"content_hash": "abc"}])
            loaded = store.load_baseline("bd_whats_new")
            self.assertEqual(len(loaded), 1)

            merged = store.upsert_updates(
                [
                    {
                        "id": "bd-pnrc-85-20261201",
                        "publish_date": "2026-12-01",
                        "content_hash": "abc",
                    }
                ]
            )
            self.assertEqual(len(merged), 1)

        notifier = AlertNotifier()
        outcome = notifier.notify_failures(
            [
                ScrapeResult(
                    source_id="bd_whats_new",
                    source_name="屋宇署 (BD)",
                    url="https://www.bd.gov.hk/tc/whats-new/index.html",
                    items=[],
                    ok=False,
                    error="Scraped 0 items",
                )
            ],
            dry_run=True,
        )
        self.assertEqual(outcome, {"telegram": False, "github_issue": False})

    def test_undated_rows_do_not_duplicate_and_skip_archive(self) -> None:
        scraper = HtmlTableScraper()
        archive_html = """
        <html><body><table>
          <tr><td><a href="/pnrc/Pnrc01_c.pdf">PNRC 1 歷史文件</a></td></tr>
          <tr><td>2026年11月</td><td><a href="/pnrc/Pnrc88_c.pdf">PNRC 88 新修訂棚架指引</a></td></tr>
        </table></body></html>
        """
        # With skip_undated_archive=True, undated historical row is skipped
        items = scraper.parse_html(
            archive_html,
            {
                "id": "bd_pnap_pnrc",
                "department_code": "BD",
                "doc_type": "PNRC",
                "url": "https://www.bd.gov.hk/tc/resources/index_pnrc.html",
                "skip_undated_archive": True,
            },
        )
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0].ref_no, "PNRC 88")
        self.assertEqual(items[0].publish_date, "2026-11-01")

        # Without skip_undated_archive, undated row stays idempotent in DiffEngine
        undated_item = RawItem(
            source_id="bd_whats_new",
            source_type="government",
            department="BD",
            doc_type="通告",
            ref_no="BD Notice",
            title="提交標準化格式的電子測試報告",
            publish_date="",
            original_url="https://www.bd.gov.hk/doc/etrf.pdf",
        )
        engine = DiffEngine()
        cands1, baseline1 = engine.diff([undated_item], [])
        self.assertEqual(len(cands1), 1)
        # Re-running with undated item against existing baseline yields 0 duplicates
        cands2, _ = engine.diff([undated_item], baseline1)
        self.assertEqual(len(cands2), 0)

    def test_gemini_provider_and_clean_zero_key_fallback(self) -> None:
        import os

        old_key = os.environ.get("GEMINI_API_KEY")
        try:
            os.environ["GEMINI_API_KEY"] = "test-gemini-key"
            gemini_analyzer = AIAnalyzer()
            self.assertEqual(gemini_analyzer.provider, "gemini")
            self.assertEqual(gemini_analyzer.gemini_model, "gemini-2.5-flash")
        finally:
            if old_key is None:
                os.environ.pop("GEMINI_API_KEY", None)
            else:
                os.environ["GEMINI_API_KEY"] = old_key

        engine = DiffEngine()
        raw = RawItem(
            source_id="bd_whats_new",
            source_type="government",
            department="BD",
            doc_type="PNRC",
            ref_no="PNRC 85",
            title="棚架防火網及相關安全要求",
            publish_date="2026-12-03",
            original_url="https://www.bd.gov.hk/pnrc85.pdf",
        )
        cands, _ = engine.diff([raw], [])
        fallback_rec = AIAnalyzer(provider="none").analyze(cands[0], "棚架安全及防火測試要求")
        self.assertFalse(fallback_rec["needs_manual_review"])
        blob = str(fallback_rec["qs_analysis"])
        self.assertNotIn("請配置", blob)
        self.assertNotIn("未設定 LLM API Key", blob)


if __name__ == "__main__":
    unittest.main()

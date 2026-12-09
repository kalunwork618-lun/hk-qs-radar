"""
Hong Kong Construction & Engineering News Scraper (RSS feeds and HTML news lists).

Focused exclusively on:
1. Major HK construction, regulatory, safety, and infrastructure news (重點工程新聞)
2. HK construction contract award & tender result news (工程中標新聞)

Prioritizes Now 新聞, 香港01, RTHK, 明報, 香港經濟日報, 星島日報, and HK Gov Press,
with strict PR/ceremony/non-HK filtering and cross-outlet fuzzy deduplication.
"""

from __future__ import annotations

import email.utils
import hashlib
import html as html_lib
import json
import re
import urllib.parse
import urllib.request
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


def _canonicalize_publisher(raw_publisher: str, link: str = "", fallback: str = "工程新聞") -> str:
    """Normalize publisher display names so Now 新聞 / 香港01 / RTHK render consistently."""
    pub = raw_publisher.strip()
    lower_pub = pub.lower()
    lower_link = link.lower()

    if "news.now.com" in lower_link or "now 新聞" in lower_pub or "now新聞" in lower_pub or lower_pub == "now news":
        return "Now 新聞"
    if "hk01.com" in lower_link or "香港01" in pub or lower_pub == "hk01":
        return "香港01"
    if "rthk.hk" in lower_link or "香港電台" in pub or lower_pub == "rthk":
        return "RTHK"
    if "mingpao.com" in lower_link or "明報" in pub:
        return "明報"
    if "hket.com" in lower_link or "經濟日報" in pub or "地產站" in pub:
        return "香港經濟日報"
    if "stheadline.com" in lower_link or "singtao" in lower_pub or "星島" in pub:
        return "星島日報"
    if "info.gov.hk" in lower_link or "政府資訊中心" in pub or "政府公報" in pub:
        return "政府公報"
    if "cedd.gov.hk" in lower_link:
        return "CEDD 批出合約"
    if "dsd.gov.hk" in lower_link:
        return "渠務署批出合約"
    if "archsd.gov.hk" in lower_link:
        return "建築署批出合約"
    if "housingauthority.gov.hk" in lower_link:
        return "房委會批出合約"
    if "tkww.hk" in lower_link or "大公文匯" in pub:
        return "大公文匯"
    if "wenweipo" in lower_link or "文匯報" in pub:
        return "香港文匯報"
    if "futunn" in lower_link or "富途" in pub:
        return "富途牛牛"
    if "tradingview" in lower_link or "tradingview" in lower_pub:
        return "TradingView"

    return pub or fallback


def _extract_publisher_and_title(
    raw_title: str,
    explicit_source: str,
    fallback_doc_type: str,
    link: str = "",
) -> tuple[str, str]:
    """
    Google News RSS formats titles as `Headline - Publisher Name` and includes a <source> tag.
    Returns (clean_title, canonical_publisher_label).
    """
    title = _clean_html_text(raw_title)
    publisher = _clean_html_text(explicit_source)

    if publisher:
        suffix = f" - {publisher}"
        if title.endswith(suffix) and len(title) > len(suffix) + 6:
            title = title[: -len(suffix)].strip()
        # Strip trailing pipe media suffixes like `|香港經濟日報`
        title = re.sub(r"\s*[|｜]\s*(香港經濟日報|Now 新聞|香港01|HK01|明報|星島頭條)$", "", title).strip()
        return title, _canonicalize_publisher(publisher, link, fallback_doc_type)

    # Fallback: split trailing " - 媒體名" if short and clean
    if " - " in title:
        head, tail = title.rsplit(" - ", 1)
        if 2 <= len(tail.strip()) <= 24 and len(head.strip()) >= 10:
            return head.strip(), _canonicalize_publisher(tail.strip(), link, fallback_doc_type)

    return title, _canonicalize_publisher("", link, fallback_doc_type)


# Reject PR fluff, conferences/ceremonies, non-construction news, and non-HK Mainland/Taiwan articles
DEFAULT_EXCLUDE_KEYWORDS = (
    # PR / Ceremonies / Conferences / Awards / Interviews / Training
    "峰會",
    "論壇",
    "致辭",
    "演講辭",
    "頒獎",
    "大獎",
    "嘉許",
    "揚威",
    "專訪",
    "人才培訓",
    "職專教育",
    "卓越周",
    "局長網誌",
    "通車儀式",
    "動土禮",
    "平頂儀式",
    "開幕禮",
    "慶典",
    "研討會",
    "講座",
    "博覽會",
    "時事全方位",
    "度身訂造供電",
    "充電站",
    "資本開支估算",
    # Non-HK Mainland / Taiwan / Overseas noise
    "大陸傳真",
    "兩岸",
    "udn",
    "聯合新聞網",
    "河北",
    "新疆",
    "浙江",
    "江蘇",
    "四川",
    "山東",
    "安徽",
    "湖南",
    "湖北",
    "河南",
    "福建",
    "廣東省國企",
    ".sh",
    ".sz",
    "a股",
    "人民幣",
    "巴黎聖母院",
    "羅馬",
    "考古",
    # Unrelated local / finance / crime / lifestyle noise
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
    "反黑工",
    "東江水",
    "跨境數據",
    "教育、科技與人才",
    "campus bid",
    "駐港國際商會",
    "落實“一五”",
    "交通大致暢順",
    "交通情況會見傳媒",
    "首個工作天繁忙時段交通",
    "巴菲特",
    "慈善午餐",
    "定期存款",
    "按揭貸款",
    "虛報收入",
    "詐騙房委會",
    "裝修防伏",
    "家居裝修",
    "室內設計",
    "強姦",
    "亂倫",
    "性侵",
    "非禮",
    "資料外洩",
    "暈倒",
    "唔再係藍圖",
    "收成期",
    "即日焦點",
    "籲請市民",
    "呼籲市民",
    "電台及電視台當值宣布員",
    "結業",
    "四大百貨",
    "百貨",
)

# Contract Award patterns (工程中標新聞)
CONTRACT_AWARD_PATTERNS = (
    re.compile(r"中標"),
    re.compile(r"批出.{0,12}(?:合約|工程|用地|標書|項目)"),
    re.compile(r"(?:奪得|贏得|獲批|授出|投得|承建).{0,12}(?:合約|工程|項目|標書)"),
    re.compile(r"簽訂.{0,14}(?:項目協議|工程合約)"),
    re.compile(r"簽署.{0,12}工程合約"),
)

# Construction context required alongside contract award matches (blocks e.g. Buffett lunch auctions)
CONSTRUCTION_CONTEXT_KEYWORDS = (
    "工程",
    "建造",
    "建築",
    "工務",
    "公屋",
    "公營房屋",
    "居屋",
    "簡約公屋",
    "承建商",
    "地盤",
    "基建",
    "北都",
    "北部都會區",
    "河套",
    "北環綫",
    "北環線",
    "港鐵",
    "鐵路",
    "隧道",
    "雨水排放",
    "污水",
    "避風塘",
    "斜坡",
    "醫院",
    "機場",
    "房屋署",
    "房委會",
    "建築署",
    "發展局",
    "渠務署",
    "土木工程拓展署",
    "路政署",
    "水務署",
    "創科用地",
    "交匯處",
    "聯營",
)

# High-signal major HK construction/engineering headlines (重點工程新聞)
MAJOR_ENGINEERING_SIGNALS = (
    "工務工程",
    "建築物條例",
    "屋宇署",
    "發展局",
    "建築署",
    "房屋署",
    "房委會",
    "渠務署",
    "土木工程拓展署",
    "路政署",
    "水務署",
    "承建商",
    "分判商",
    "測量師",
    "圍標",
    "搶標",
    "棚架",
    "吊船",
    "地盤",
    "組裝合成",
    "mic",
    "mimep",
    "新工程合約",
    "nec",
    "付款保障",
    "一試多證",
    "預審名單",
    "北環綫",
    "北環線",
    "簡約公屋",
    "建築成本",
    "造價",
    "預算造價",
    "收回逾",
    "收地",
    "軌枕",
    "基建招標",
    "工務招標",
    "大維修",
    "混凝土",
    "鋼筋",
    "地基",
    "樁柱",
    "建造業",
)

# Publisher priority when deduplicating multiple outlets covering the same story
PUBLISHER_PRIORITY = {
    "Now 新聞": 100,
    "香港01": 95,
    "CEDD 批出合約": 92,
    "房委會批出合約": 92,
    "渠務署批出合約": 92,
    "建築署批出合約": 92,
    "RTHK": 88,
    "明報": 84,
    "香港經濟日報": 82,
    "星島日報": 78,
    "政府公報": 75,
    "富途牛牛": 70,
    "TradingView": 68,
    "大公文匯": 65,
    "香港文匯報": 60,
}

_CJK_CHAR_RE = re.compile(r"[\u4e00-\u9fff]")


def is_contract_award_news(title: str, summary: str = "") -> bool:
    """Return True if the article reports a HK construction/engineering contract award or tender win."""
    combined = f"{title} {summary}"
    if not any(ctx in combined for ctx in CONSTRUCTION_CONTEXT_KEYWORDS):
        return False
    return any(pat.search(title) for pat in CONTRACT_AWARD_PATTERNS) or (
        any(pat.search(summary) for pat in CONTRACT_AWARD_PATTERNS)
        and any(tok in title for tok in ("合約", "中標", "批出", "項目協議", "用地"))
    )


def is_construction_relevant(
    title: str,
    summary: str,
    keywords: List[str],
    exclude_keywords: List[str],
    require_chinese: bool = True,
) -> bool:
    """
    Strict gatekeeper: only accept genuine HK major engineering news (重點工程新聞)
    OR HK construction contract award news (工程中標新聞).
    """
    if require_chinese and len(_CJK_CHAR_RE.findall(title)) < 4:
        return False
    combined = f"{title} {summary}".lower()
    title_lower = title.lower()

    for bad in exclude_keywords:
        if bad and bad in combined:
            return False

    if keywords:
        if not any(kw in combined for kw in keywords):
            return False

    if is_contract_award_news(title, summary):
        return True

    return any(sig in title_lower for sig in MAJOR_ENGINEERING_SIGNALS)


def _cjk_bigrams(text: str) -> set[str]:
    chars = _CJK_CHAR_RE.findall(text)
    if len(chars) < 2:
        return set(chars)
    return {chars[i] + chars[i + 1] for i in range(len(chars) - 1)}


def _title_similarity(a: str, b: str) -> float:
    ga = _cjk_bigrams(a)
    gb = _cjk_bigrams(b)
    if not ga or not gb:
        return 0.0
    union = ga | gb
    if not union:
        return 0.0
    inter = len(ga & gb)
    jaccard = inter / len(union)
    min_len = min(len(ga), len(gb))
    overlap = (inter / min_len) if min_len >= 8 else 0.0
    return max(jaccard, overlap)


def deduplicate_similar_news(items: List[RawItem], threshold: float = 0.36) -> List[RawItem]:
    """
    Deduplicate multiple media outlets reporting the exact same HK engineering event,
    preserving the highest-priority publisher (Now 新聞 > 香港01 > RTHK > 明報 > ...).
    """
    ranked = sorted(
        items,
        key=lambda item: (
            PUBLISHER_PRIORITY.get(item.doc_type, 50),
            item.publish_date,
        ),
        reverse=True,
    )
    kept: List[RawItem] = []
    for candidate in ranked:
        if any(_title_similarity(candidate.title, existing.title) >= threshold for existing in kept):
            continue
        kept.append(candidate)

    # Restore chronological order (newest first)
    kept.sort(key=lambda item: (item.publish_date, PUBLISHER_PRIORITY.get(item.doc_type, 50)), reverse=True)
    return kept


class NewsScraper(BaseScraper):
    """Scrapes HK major engineering & contract award news from RSS feeds or HTML news pages."""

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

        for entry in entries:
            link = entry["link"]
            clean_title, publisher = _extract_publisher_and_title(
                entry["title"], entry["publisher"], default_doc_type, link=link
            )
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
            is_award = is_contract_award_news(clean_title, summary)
            source_prefix = (
                "AWARD"
                if is_award
                else (re.sub(r"[^A-Z0-9]+", "", source_id.upper())[:6] or "NEWS")
            )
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
            if len(items) >= 6:
                break

        return deduplicate_similar_news(items)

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
            if not item.publish_date or len(item.title.strip()) < 10:
                continue
            if not is_construction_relevant(item.title, item.summary_snippet, keywords, exclude_keywords):
                continue
            item.source_type = "news"
            item.department = str(source_config.get("department_code", "新聞"))
            item.doc_type = _canonicalize_publisher(
                str(source_config.get("doc_type", "工程新聞")),
                link=urljoin(base_url, item.original_url),
            )
            item.original_url = urljoin(base_url, item.original_url)
            is_award = is_contract_award_news(item.title, item.summary_snippet)
            prefix = "AWARD" if is_award else "NEWS"
            stable_tag = hashlib.sha1(
                f"{item.title.lower()}|{item.original_url}".encode("utf-8")
            ).hexdigest()[:6].upper()
            item.ref_no = f"{prefix}-{item.publish_date.replace('-', '')}-{stable_tag}"
            filtered.append(item)

        return deduplicate_similar_news(filtered)


def resolve_google_news_url(gnews_url: str, timeout: int = 10) -> str:
    """Resolve an opaque news.google.com/rss/articles/... URL to its direct publisher URL."""
    if not gnews_url or "news.google.com" not in gnews_url:
        return gnews_url
    m = re.search(r"/articles/([^?]+)", gnews_url)
    if not m:
        return gnews_url
    article_id = m.group(1)
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
        ),
    }
    try:
        req = urllib.request.Request(
            f"https://news.google.com/rss/articles/{article_id}",
            headers=headers,
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            page_html = resp.read().decode("utf-8", errors="ignore")
        sg_m = re.search(r'data-n-a-sg="([^"]+)"', page_html)
        ts_m = re.search(r'data-n-a-ts="([^"]+)"', page_html)
        if not (sg_m and ts_m):
            return gnews_url
        sg, ts = sg_m.group(1), ts_m.group(1)
        payload = [
            [
                [
                    "Fbv4je",
                    (
                        '["garturlreq",[["zh-HK","HK",["FINANCE_TOP_INDICES","WEB_TEST_1_0_0"],'
                        'null,null,1,1,"HK:zh-Hant",null,180,null,null,null,null,null,0,null,null,'
                        '[1608992183,723341000]],"zh-HK","HK",1,[2,3,4,8],1,0,"655000234",0,0,null,0],'
                        f'"{article_id}",{ts},"{sg}"]'
                    ),
                    None,
                    "generic",
                ]
            ]
        ]
        data = ("f.req=" + urllib.parse.quote(json.dumps(payload))).encode("utf-8")
        post_req = urllib.request.Request(
            "https://news.google.com/_/DotsSplashUi/data/batchexecute",
            data=data,
            headers={
                **headers,
                "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
                "Referer": "https://news.google.com/",
            },
            method="POST",
        )
        with urllib.request.urlopen(post_req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", errors="ignore")
        for line in body.splitlines():
            if "garturlres" in line:
                outer = json.loads(line)
                inner = json.loads(outer[0][2])
                if (
                    isinstance(inner, list)
                    and len(inner) >= 2
                    and isinstance(inner[1], str)
                    and inner[1].startswith("http")
                ):
                    return inner[1]
    except Exception:  # noqa: BLE001
        return gnews_url
    return gnews_url


def _strip_publisher_boilerplate(text: str) -> str:
    """Remove leading outlet navigation/byline chrome (e.g. HK01, TKWW, Now News prefix)."""
    cleaned = text.strip()
    # HK01: "在Google 追蹤《香港01》 ... 撰文：... 更新：... 在Google 追蹤《香港01》 <lead>"
    if "在Google 追蹤《香港01》" in cleaned:
        cleaned = cleaned.rsplit("在Google 追蹤《香港01》", 1)[-1].strip()
    # TKWW: "分享至 今日大公 >> ... 字號 小 標準 大 超大 分享 <lead>"
    if "字號 小 標準 大 超大 分享" in cleaned:
        cleaned = cleaned.rsplit("字號 小 標準 大 超大 分享", 1)[-1].strip()
    # Leading share chrome
    cleaned = re.sub(r"^(?:分享至|分享)\s+", "", cleaned).strip()
    return cleaned


def extract_article_body_from_html(html_text: str, max_paragraphs: int = 3) -> str:
    """Extract clean lead Chinese paragraphs from a news article HTML page."""
    if not html_text:
        return ""
    cleaned = re.sub(
        r"(?is)<(?:script|style|noscript|header|footer|nav)[^>]*>.*?</(?:script|style|noscript|header|footer|nav)>",
        " ",
        html_text,
    )
    paragraphs: List[str] = []
    skip_phrases = (
        "版權所有",
        "私隱政策",
        "免責聲明",
        "登入",
        "註冊",
        "訂閱",
        "cookie",
        "copyright",
        "請先登入",
        "相關新聞",
        "延伸閱讀",
        "下載香港01",
        "緊貼新聞資訊",
        "並不支援你正使用的瀏覽器",
        "前往我的賬戶",
        "pccwmedia",
    )

    # Now News embeds article paragraphs inside <div class="newsLeading"> (after a browser-warning header)
    now_match = re.search(
        r'(?is)<div[^>]+class=["\'][^"\']*newsLeading[^"\']*["\'][^>]*>(.*?)</div>\s*</div>',
        cleaned,
    )
    search_html = now_match.group(1) if now_match else cleaned

    # First check RTHK's <div class="itemFullText"> where paragraphs are separated by <br>
    rthk_match = re.search(r'(?is)<div[^>]+class=["\'][^"\']*itemFullText[^"\']*["\'][^>]*>(.*?)</div>', search_html)
    if rthk_match:
        for chunk in re.split(r"(?i)<br\s*/?>", rthk_match.group(1)):
            text = _strip_publisher_boilerplate(_clean_html_text(chunk))
            if len(_CJK_CHAR_RE.findall(text)) < 20:
                continue
            if text not in paragraphs:
                paragraphs.append(text)
            if len(paragraphs) >= max_paragraphs:
                return "\n\n".join(paragraphs)

    for raw_p in re.findall(r"(?is)<p[^>]*>(.*?)</p>", search_html):
        text = _strip_publisher_boilerplate(_clean_html_text(raw_p))
        if len(_CJK_CHAR_RE.findall(text)) < 25:
            continue
        low = text.lower()
        if any(bad in low for bad in skip_phrases):
            continue
        if text not in paragraphs:
            paragraphs.append(text)
        if len(paragraphs) >= max_paragraphs:
            break
    if paragraphs:
        return "\n\n".join(paragraphs)

    meta_match = re.search(
        r'(?is)<meta[^>]+(?:property=["\']og:description["\']|name=["\']description["\'])[^>]+content=["\']([^"\']+)["\']',
        html_text,
    )
    if meta_match:
        desc = _strip_publisher_boilerplate(_clean_html_text(meta_match.group(1)))
        if len(_CJK_CHAR_RE.findall(desc)) >= 20:
            return desc
    return ""

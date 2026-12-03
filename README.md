# 香港工程法例與技術更新雷達 (HK QS Radar) — 第一階段

專為香港工料測量師（Quantity Surveyors）而設的自動化工程法例、技術通告及建造業新聞雷達，包含：
- **Part A（後端自動化數據管線）**：Python + GitHub Actions，每日 HKT 08:00 自動監測屋宇署（BD What's New / PNAP / PNRC）、發展局（DEVB 工務技術通告 TC(W)）及香港工程新聞，透過 Baseline Diff 防重複計費、抽 PDF 文字（含掃描檔偵測與暫存檔即時刪除）並呼叫 OpenAI / Anthropic 生成香港 QS 實戰分析 JSON。
- **Part B（前端網站介面）**：Next.js (App Router + TypeScript) + Tailwind CSS + shadcn/ui + Lucide React，直接讀取 `data/output/` JSON（預留日後無痛切換 Supabase），提供 URL Query 同步多維篩選及 `/updates/[id]` 詳情頁（含 `IS_PAYWALL_ENABLED` 預留付費牆開關）。

---

## 專案結構

```text
hk-qs-radar/
├── .github/workflows/daily_pipeline.yml   # 每日 HKT 08:00 (00:00 UTC) 自動執行
├── config/
│   ├── departments.yaml                   # 政府部門監測設定（BD / DEVB）
│   ├── news_sources.yaml                  # 多媒體工程新聞設定（RTHK / SCMP / Yahoo 香港 / Google News 港媒聚合 / 政府公報 / CIC）
│   └── prompts.py                         # 香港 QS 專用 AI System / User Prompt
├── src/
│   ├── scrapers/                          # Python 爬蟲模組（base / html_table / news）
│   ├── processors/                        # Python 處理模組（diff_engine / pdf_extractor / ai_analyzer）
│   ├── storage/json_store.py              # 獨立 JSON 儲存層（預留日後轉 DB 接口）
│   ├── notifier.py                        # 0 筆或異常抓取警報（Telegram / GitHub Issue）
│   ├── app/                               # Next.js App Router 頁面（首頁 + /updates/[id]）
│   ├── components/                        # 前端元件 + shadcn/ui 基礎元件
│   ├── lib/                               # data.ts 讀檔篩選封裝 + config.ts (IS_PAYWALL_ENABLED)
│   └── types/update.ts                    # 統一資料結構 TypeScript 型別
├── data/
│   ├── baseline/                          # 上次抓取基準快照（Diff 用）
│   └── output/
│       └── mock_updates.json              # 6 筆香港工程測試數據（含 1 筆掃描檔 manual review）
├── tests/test_pipeline.py                 # Part A Python 單元測試
├── main.py                                # Part A CLI 入口（--mode all/gov/news --dry-run）
├── requirements.txt                       # Python 相依套件
├── package.json                           # Next.js 前端相依套件
└── vercel.json                            # Vercel 香港區域（hkg1）部署設定
```

---

## Part A：本地測試與 GitHub Actions 設定

```bash
# 安裝 Python 相依套件
pip install -r requirements.txt

# 執行單元測試
python3 -m unittest discover -s tests -v

# 本地 Dry-Run（實測抓取 BD / DEVB / 新聞與 Diff，不消耗任何 AI API 額度）
python3 main.py --mode all --dry-run

# 正式執行（需設定 OPENAI_API_KEY 或 ANTHROPIC_API_KEY）
python3 main.py --mode all
```

### GitHub Secrets 設定（用於每日自動化管線）
在 GitHub Repo 的 **Settings → Secrets and variables → Actions** 加入：
- `OPENAI_API_KEY` 或 `ANTHROPIC_API_KEY`（二選一即可）
- `TELEGRAM_BOT_TOKEN` 與 `TELEGRAM_CHAT_ID`（選填，用於爬蟲異常警報；同時亦支援自動建立 GitHub Issue）

---

## Part B：前端本地開發與 Vercel 部署

```bash
npm install
npm run dev
```

開啟 `http://localhost:3000` 即可預覽首頁與 `/updates/[id]` 詳情頁；直接將本儲存庫匯入 [Vercel](https://vercel.com/new/import?s=https://github.com/kalunwork618-lun/hk-qs-radar) 即可零成本上線。

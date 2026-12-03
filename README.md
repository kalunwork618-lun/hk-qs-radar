# HK QS Radar（香港工料測量招標及造價雷達 · Phase 1）

全端 **Next.js (App Router + TypeScript + Tailwind CSS)** 應用，專為香港工料測量師（Quantity Surveyors）設計，整合公務工程招標雷達（Part A 資料擷取與 REST API）及互動式儀表板（Part B Web Dashboard），並針對 **Vercel** 部署最佳化。

## 核心功能

### Part A — 資料擷取引擎與後端 REST API
- **七大香港公務工程部門招標追蹤**：
  - `ArchSD`（建築署）、`DevB`（發展局）、`HA`（房委會／房屋署）、`DSD`（渠務署）、`CEDD`（土木工程拓展署）、`HyD`（路政署）、`WSD`（水務署）
  - 採用統一的 `TenderSourceAdapter` 介面，支援即時抓取政府招標網頁，並於離線、超時或版面變動時自動切換至結構化離線基準資料（Fallback）。
- **建築物料價格與工資／造價指數**：
  - 政府統計處 **C&SD Table E052**（高拉力鋼筋、普通波特蘭水泥、預拌混凝土、工業柴油）
  - 建築署 **ArchSD BPI / BSTPI** 投標價格指數
  - 建造業議會 **CIC 建築工人每日平均工資**（紮鐵工、模板工、電氣裝配工）
- **REST API 端點**：
  - `GET /api/health` — 系統健康狀態、資料統計與最近同步狀態
  - `GET /api/tenders` — 支援 `q`、`department`、`category`、`status`、`contractType`、`bookmarked`、`sort` 查詢
  - `POST / PATCH /api/tenders/[id]/bookmark` — 切換或設定標書追蹤狀態
  - `GET /api/tenders/export` — 支援 `format=csv`（附 **UTF-8 BOM**，Excel 開啟繁體中文不亂碼）及 `format=json`
  - `GET /api/indices` — 12 個月造價與物料指數序列，支援 `source=CSD_E052|ARCHSD_BPI|CIC_WAGE`
  - `GET / POST /api/sync` — 查詢 Part A 同步日誌、手動觸發 Live / Fallback 同步，並支援 Vercel Cron 排程

### Part B — Web 儀表板
- **KPI 總覽**：進行中公務招標數、7 天內截標警示（可一鍵篩選）、追蹤清單數、估計工程總值（HK$）及最新 ArchSD BPI 指數。
- **招標雷達列表**：關鍵字搜尋、部門／類別／狀態／合約形式（NEC4 ECC / NEC4 TSC / GCC / Design & Build）篩選、截標倒數警示、追蹤星標、標書詳情 Modal、UTF-8 BOM CSV 及 JSON 匯出。
- **12 個月物料與造價指數走勢圖**：互動式 SVG 折線圖，支援分組切換、基期=100 正規化比較、圖例開關與即時滑鼠懸停數值檢視。
- **Part A 同步日誌與手動觸發面板**：顯示各 Adapter 執行模式（`live` / `fallback`）、耗時、筆數與歷史同步紀錄。

## 本地開發與測試

```bash
# 安裝相依套件
npm install

# 啟動開發伺服器
npm run dev

# 執行型別檢查
npm run typecheck

# 執行 Vitest 單元與 API 測試
npm test

# 執行生產環境建置驗證
npm run build

# 手動執行 Part A CLI 爬蟲同步
npm run sync:run
```

## Vercel 部署

專案已包含 [`vercel.json`](./vercel.json)，預設部署區域為香港（`hkg1`），並已設定工作日定時觸發 `/api/sync`（`0 1 * * 1-5` UTC，即香港時間上午 9:00）。直接將本儲存庫連接至 Vercel 即可一鍵部署。

import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  FileCheck2,
  HardHat,
  LineChart,
  Map as MapIcon,
  Newspaper,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { HarmonicWaveBackdrop } from "@/components/HarmonicWaveBackdrop";
import { Navbar } from "@/components/Navbar";
import { getAllUpdates, getRadarStats } from "@/lib/data";
import { computeTenderSummary } from "@/lib/filters";
import { getIndices, getTenders } from "@/lib/store";
import { formatHkDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const COVERAGE_SOURCES = [
  { label: "屋宇署 BD", sub: "PNAP / PNRC / 通告" },
  { label: "發展局 DEVB", sub: "TC(W) 工務技術通告" },
  { label: "七大工務部門", sub: "ArchSD / CEDD / DSD / HA / HyD / WSD" },
  { label: "地政總署 LandsD", sub: "官方 3D 互動工地地圖" },
  { label: "政府統計處 & CIC", sub: "物料價 / BPI / 工人日薪指數" },
  { label: "香港多媒體新聞", sub: "RTHK / SCMP / 港媒綜合" },
];

export default async function LandingPage() {
  const allUpdates = await getAllUpdates();
  const stats = await getRadarStats(allUpdates);
  const latestUpdates = allUpdates.slice(0, 3);

  const tenders = getTenders();
  const tenderSummary = computeTenderSummary(tenders);
  const indices = getIndices();
  const bpi = indices.find((s) => s.id === "archsd-bpi");

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar activeSource="home" />

      {/* 1. Hero Section — Victoria Harbour Obsidian + 3D Harmonic Wave + Liquid Glass Preview */}
      <section className="relative isolate overflow-hidden border-b border-white/15 bg-gradient-to-b from-[#060B16] via-[#0B1528] to-[#11223E] text-white">
        <HarmonicWaveBackdrop density="hero" className="opacity-75" />

        {/* Subtle luminous optical halos */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#38BDF8]/15 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-16 h-80 w-80 rounded-full bg-[#F59E0B]/15 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070D19]/85 via-transparent to-[#060B16]/40"
        />

        <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:py-20">
          {/* Left: Brand Value Proposition & Primary CTAs */}
          <div className="lg:col-span-7">
            <div className="lg-dark-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1">
              <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#7DD3FC]">
                HKQS PULSE · 港測脈搏 · FOR HONG KONG QUANTITY SURVEYORS
              </p>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-[#F8FAFC] sm:text-4xl lg:text-[44px] lg:leading-[1.16]">
              每日 3 分鐘，掌握影響香港工程造價與合約的
              <span className="bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#38BDF8] bg-clip-text text-transparent">
                法規脈搏
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              自動監測屋宇署（BD）、發展局（DEVB）、七大工務招標及香港多媒體工程新聞。透過香港 QS 視角實戰分析，迅速識別
              <strong className="font-semibold text-white">標書報價影響</strong>、
              <strong className="font-semibold text-white">現有合約 VO／CE 追溯力</strong>與
              <strong className="font-semibold text-white">地盤 Preliminaries 風險</strong>。
            </p>

            {/* Primary & Secondary Liquid Glass Action Buttons */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/radar"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-6 py-3 text-sm font-bold text-[#070D19] shadow-[0_12px_28px_-6px_rgba(245,158,11,0.5)] transition-all hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98]"
              >
                <span>免費進入情報雷達</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/tenders"
                className="lg-dark-pill inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-[#BAE6FD] transition-all hover:-translate-y-0.5 hover:border-[#38BDF8]/60 hover:bg-white/15 hover:text-white active:scale-[0.98]"
              >
                <MapIcon className="h-4 w-4 text-[#38BDF8]" />
                <span>開啟公務招標 3D 地圖</span>
              </Link>

              <Link
                href="/indices"
                className="lg-dark-pill inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-slate-200 transition-all hover:-translate-y-0.5 hover:border-[#FBBF24]/50 hover:bg-white/15 hover:text-[#FDE68A] active:scale-[0.98]"
              >
                <LineChart className="h-4 w-4 text-[#FBBF24]" />
                <span>造價與日薪指數</span>
              </Link>
            </div>

            {/* Live Key Metrics Row in Frosted Obsidian Glass Capsules */}
            <div className="mt-8 grid grid-cols-3 gap-3">
              <div className="lg-dark-pill rounded-2xl px-4 py-3.5">
                <div className="font-mono text-xl font-bold text-[#FBBF24] tabular-nums sm:text-2xl">
                  {stats.weeklyGovCount} 份
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">
                  本週 BD / DEVB 更新
                </div>
              </div>
              <div className="lg-dark-pill rounded-2xl px-4 py-3.5">
                <div className="font-mono text-xl font-bold text-[#38BDF8] tabular-nums sm:text-2xl">
                  {tenderSummary.openCount} 份
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">
                  進行中招標（{tenderSummary.groupCOpenCount} 份 &gt;HK$400M）
                </div>
              </div>
              <div className="lg-dark-pill rounded-2xl px-4 py-3.5">
                <div className="font-mono text-xl font-bold text-[#34D399] tabular-nums sm:text-2xl">
                  {bpi ? bpi.latestValue.toLocaleString("en-HK") : "2,032"}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">
                  ArchSD BPI 投標指數
                </div>
              </div>
            </div>
          </div>

          {/* Right: Real Live Pulse Preview Card in Frosted Liquid Glass */}
          <div className="lg:col-span-5">
            <div className="lg-dark-surface lg-specular-edge rounded-3xl p-5">
              <div className="flex items-center justify-between border-b border-white/15 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
                  <span className="text-xs font-bold tracking-wide text-white">
                    實時監測脈搏 · 最新更新
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[11px] text-slate-300 tabular-nums">
                  <Clock className="h-3 w-3 text-[#FBBF24]" />
                  {formatHkDateTime(stats.lastUpdatedAt)}
                </span>
              </div>

              <div className="mt-3.5 space-y-2.5">
                {latestUpdates.map((item) => (
                  <Link
                    key={item.id}
                    href={`/updates/${encodeURIComponent(item.id)}`}
                    className="group block rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#38BDF8]/55 hover:bg-white/[0.11]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            item.department === "BD"
                              ? "bg-sky-400/20 text-[#7DD3FC]"
                              : item.department === "DEVB"
                              ? "bg-indigo-400/20 text-indigo-200"
                              : "bg-emerald-400/20 text-emerald-200"
                          }`}
                        >
                          {item.department}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#FBBF24]">
                          {item.ref_no}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {item.publish_date}
                      </span>
                    </div>
                    <h2 className="mt-1.5 line-clamp-1 text-xs font-semibold text-slate-100 group-hover:text-white sm:text-sm">
                      {item.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-300/85">
                      {item.qs_analysis.plain_summary}
                    </p>
                  </Link>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3">
                <span className="text-[11px] text-slate-400">
                  每日 HKT 08:00 自動抓取並比對 Baseline
                </span>
                <Link
                  href="/radar"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FBBF24] transition-colors hover:text-[#FDE68A]"
                >
                  查看全部 {stats.totalCount} 則
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Authoritative Sources Coverage Strip — Frosted Glass Pills */}
      <section
        aria-label="涵蓋香港官方與媒體來源"
        className="border-b border-white/60 bg-white/35 backdrop-blur-md"
      >
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {COVERAGE_SOURCES.map((src) => (
              <div
                key={src.label}
                className="lg-card lg-card-interactive rounded-2xl px-3.5 py-3"
              >
                <div className="text-xs font-bold text-[#0B1120]">{src.label}</div>
                <div className="mt-0.5 truncate text-[11px] text-slate-600">
                  {src.sub}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Three Practical HK QS Role Scenarios — Luminous Frosted Glass Cards */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#D97706]">
            BUILT FOR HK QUANTITY SURVEYORS
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0B1120] sm:text-3xl">
            不再逐個政府網頁翻查 PDF，直接對準造價與合約痛點
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            針對香港顧問行、大判、發展商及分判商 QS 日常最耗時的三個場景度身訂造。
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Scenario 1: Estimating / Tender QS */}
          <div className="lg-card lg-card-interactive rounded-3xl border-t-4 border-t-[#F59E0B] p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-200/80 bg-amber-50/80 text-[#D97706] shadow-inner">
              <Calculator className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-[#0B1120]">
              投標部（Estimating QS）
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              新通告一出即掌握阻燃棚網、4S 智慧工地、MiMEP 及先進材料對 BQ 單價與 Preliminaries
              的實際造價影響，避免投標漏計新法定合規開支。
            </p>
            <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#F59E0B]" />
                BQ 單價與測試費預算提示
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#F59E0B]" />
                12 個月 C&amp;SD 鋼筋／混凝土／工人日薪走勢
              </li>
            </ul>
          </div>

          {/* Scenario 2: Project / Contract QS */}
          <div className="lg-card lg-card-interactive rounded-3xl border-t-4 border-t-[#0284C7] p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-sky-200/80 bg-sky-50/80 text-[#0284C7] shadow-inner">
              <Scale className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-[#0B1120]">
              合約部（Project QS）
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              即時判定新法規對進行中 GCC、HKIS SFBC 及 NEC4 合約有否追溯力、是否構成 Statutory
              Change 或 Compensation Event（CE），附原文段號方便撰寫書信。
            </p>
            <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0284C7]" />
                VO / EOT / CE 索償理據拆解
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0284C7]" />
                掃描版 PDF 自動標記人工覆核，杜絕幻覺
              </li>
            </ul>
          </div>

          {/* Scenario 3: Commercial Manager / Director */}
          <div className="lg-card lg-card-interactive rounded-3xl border-t-4 border-t-[#10B981] p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-200/80 bg-emerald-50/80 text-emerald-700 shadow-inner">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-[#0B1120]">
              商務經理 / 管理層
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              一覽全港七大工務部門招標分佈、截標倒數及地政總署 3D 互動工地地圖，配搭多媒體工程新聞與一鍵
              Excel（UTF-8 BOM）匯出作每週商務會議匯報。
            </p>
            <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                全港 3D 招標地圖＋工地一鍵定位
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                每日多媒體港聞（RTHK / SCMP / 港媒聚合）
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 4. Dual Core Product Showcase — Frosted Glass Panels */}
      <section className="py-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Module 1: Legislation & News AI Analysis */}
            <div className="lg-card flex flex-col overflow-hidden rounded-3xl">
              <div className="lg-obsidian-banner lg-specular-edge px-6 py-5 text-white">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#FBBF24]">
                  <FileCheck2 className="h-4 w-4" />
                  核心模組一 · 法規與每日新聞雷達
                </div>
                <h3 className="mt-1.5 text-lg font-bold">
                  AI 四格香港 QS 實戰拆解
                </h3>
                <p className="mt-1 text-xs text-slate-300">
                  每份 BD / DEVB 通告及工程新聞自動轉化為結構化商業決策卡
                </p>
              </div>

              <div className="flex flex-1 flex-col justify-between p-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="lg-pill-light rounded-2xl p-3.5">
                    <div className="text-xs font-bold text-[#0B1120]">
                      01 · 白話重點懶人包
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      三句內直說法例或新聞核心改動與生效日。
                    </p>
                  </div>
                  <div className="lg-pill-light rounded-2xl p-3.5">
                    <div className="text-xs font-bold text-[#0284C7]">
                      02 · 標書報價影響
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      點出 BQ 單價、物料規格與檢測費變動幅度。
                    </p>
                  </div>
                  <div className="lg-pill-light rounded-2xl p-3.5">
                    <div className="text-xs font-bold text-indigo-700">
                      03 · 現有合約與 VO 影響
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      分析 GCC / NEC4 追溯力及分判商 VO 申索風險。
                    </p>
                  </div>
                  <div className="lg-pill-light rounded-2xl p-3.5">
                    <div className="text-xs font-bold text-[#D97706]">
                      04 · Preliminaries 風險
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      預警安全開支、工期瓶頸與分判合規責任。
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200/60 pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                    附官方原文連結與段號引用
                  </span>
                  <Link
                    href="/radar"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0B1120] transition-colors hover:text-[#D97706]"
                  >
                    進入法規與新聞雷達
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Module 2: Tenders 3D Map & Cost Indices */}
            <div className="lg-card flex flex-col overflow-hidden rounded-3xl">
              <div className="lg-obsidian-banner lg-specular-edge px-6 py-5 text-white">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                  <MapIcon className="h-4 w-4" />
                  核心模組二 · 公務招標與造價指數
                </div>
                <h3 className="mt-1.5 text-lg font-bold">
                  地政總署 3D 工地地圖 ＋ 12 個月造價與日薪走勢
                </h3>
                <p className="mt-1 text-xs text-slate-300">
                  直連香港政府開放圖磚與統計處實時數據，將招標與成本完全可視化
                </p>
              </div>

              <div className="flex flex-1 flex-col justify-between p-6">
                <div className="space-y-3">
                  <div className="lg-pill-light flex items-start gap-3 rounded-2xl p-3.5">
                    <MapIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
                    <div>
                      <div className="text-xs font-bold text-[#0B1120]">
                        MapLibre 3D 傾斜視角 ＋ 衛星影像切換
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        自動將每份招標定位至全港 30+ 分區與新發展區，一鍵飛往工地或開 3d.map.gov.hk。
                      </p>
                    </div>
                  </div>

                  <Link
                    href="/indices"
                    className="lg-pill-light group flex items-start gap-3 rounded-2xl p-3.5 transition-all hover:border-[#F59E0B]/50"
                  >
                    <LineChart className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                    <div>
                      <div className="text-xs font-bold text-[#0B1120] group-hover:text-[#D97706]">
                        12 個月物料價格、BPI 與 10 大工種每日薪金詳細版 →
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        整合政府統計處表 615-21002 / 615-21001 / 220-20001 及建築署 BWTPI / BSTPI。
                      </p>
                    </div>
                  </Link>

                  <div className="lg-pill-light flex items-start gap-3 rounded-2xl p-3.5">
                    <HardHat className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                    <div>
                      <div className="text-xs font-bold text-[#0B1120]">
                        追蹤清單 ＋ Excel（UTF-8 BOM）一鍵匯出
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        標記重點跟進標書、檢視截標倒數並匯出繁體中文不亂碼 CSV 報表。
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200/60 pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <Newspaper className="h-4 w-4 text-[#0284C7]" />
                    收錄 {tenderSummary.openCount} 份進行中招標 ＋ {tenderSummary.forecastCount} 項未來 4 季預報
                  </span>
                  <Link
                    href="/tenders"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0B1120] transition-colors hover:text-[#0284C7]"
                  >
                    開啟公務招標 3D 地圖
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Bottom Obsidian Liquid Glass CTA Strip */}
      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="lg-obsidian-banner lg-specular-edge relative overflow-hidden rounded-3xl px-6 py-10 text-center text-white sm:px-10">
          <HarmonicWaveBackdrop density="banner" className="opacity-50" />
          <div className="relative z-10">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              即時開始使用 <span className="text-[#FBBF24]">HKQS Pulse｜港測脈搏</span>
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              第一階段全數功能免費開放，無需註冊即可查閱每日香港工程法規分析、多媒體行業新聞、全港公務招標 3D 地圖及詳細造價與工人日薪指數。
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/radar"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-6 py-2.5 text-sm font-bold text-[#070D19] shadow-[0_10px_24px_-6px_rgba(245,158,11,0.5)] transition-all hover:-translate-y-0.5 hover:brightness-110"
              >
                <span>進入法規與新聞雷達</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/tenders"
                className="lg-dark-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-slate-100 transition-all hover:-translate-y-0.5 hover:border-[#38BDF8]/60 hover:text-white"
              >
                <span>探索 3D 招標地圖</span>
              </Link>
              <Link
                href="/indices"
                className="lg-dark-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-[#FDE68A] transition-all hover:-translate-y-0.5 hover:border-[#FBBF24]/50 hover:text-white"
              >
                <span>查閱造價與工人日薪指數</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Sea Engineering Blue Footer (extra bottom padding on desktop for Floating Liquid Glass Dock) */}
      <footer className="mt-auto border-t border-white/10 bg-[#070D19]/95 text-slate-300 backdrop-blur-xl md:pb-16">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs sm:flex-row sm:px-6">
          <span className="font-medium text-slate-200">
            HKQS <span className="text-[#FBBF24]">Pulse</span>｜港測脈搏 — 香港工程法規與造價情報雷達
          </span>
          <span className="text-slate-400">
            以上 AI 分析僅供參考，不構成法律或合約意見
          </span>
        </div>
      </footer>
    </div>
  );
}

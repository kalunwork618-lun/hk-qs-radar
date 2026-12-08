import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  Calculator,
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileWarning,
  HardHat,
  Newspaper,
  Scale,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PaywallGuard } from "@/components/PaywallGuard";
import { UpdateDetailActions } from "@/components/UpdateDetailActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { IS_PAYWALL_ENABLED } from "@/lib/config";
import { getAllUpdates, getUpdateById } from "@/lib/data";
import { getEffectiveDateStatus } from "@/lib/utils";

interface UpdateDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  const updates = await getAllUpdates();
  return updates.map((item) => ({ id: item.id }));
}

export async function generateMetadata({
  params,
}: UpdateDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const update = await getUpdateById(decodeURIComponent(id));

  if (!update) {
    return {
      title: "找不到此更新項目",
      description: "指定的香港工程法例或技術更新項目不存在。",
    };
  }

  return {
    title: `${update.ref_no} ${update.title}`,
    description: update.qs_analysis.plain_summary,
    openGraph: {
      title: `${update.ref_no} ${update.title} | HKQS Pulse｜港測脈搏`,
      description: update.qs_analysis.plain_summary,
      type: "article",
      publishedTime: update.publish_date,
    },
  };
}

function getDepartmentLabel(dept: string): string {
  if (dept === "BD") return "屋宇署 (BD)";
  if (dept === "DEVB") return "發展局 (DEVB)";
  return dept;
}

export default async function UpdateDetailPage({
  params,
}: UpdateDetailPageProps) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const [update, allUpdates] = await Promise.all([
    getUpdateById(decodedId),
    getAllUpdates(),
  ]);

  if (!update) {
    notFound();
  }

  const currentIdx = allUpdates.findIndex((item) => item.id === update.id);
  const prevUpdate = currentIdx > 0 ? allUpdates[currentIdx - 1] : null;
  const nextUpdate =
    currentIdx >= 0 && currentIdx < allUpdates.length - 1
      ? allUpdates[currentIdx + 1]
      : null;

  const effectiveStatus = getEffectiveDateStatus(update.effective_date);
  const deptLabel = getDepartmentLabel(update.department);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar activeSource="detail" />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Breadcrumb Navigation: 首頁 > 情報雷達 > 部門 > 編號 */}
        <nav
          aria-label="麵包屑導覽"
          className="lg-dark-pill inline-flex flex-wrap items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs text-slate-600"
        >
          <Link href="/" className="font-medium hover:text-[#0F172A]">
            主頁
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <Link href="/radar" className="font-medium hover:text-[#0F172A]">
            情報雷達
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <Link
            href={`/radar?dept=${encodeURIComponent(update.department)}`}
            className="font-medium hover:text-[#0F172A]"
          >
            {deptLabel}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-mono font-semibold text-[#B45309]">
            {update.ref_no}
          </span>
        </nav>

        {/* Manual Review Amber Liquid Glass Banner */}
        {update.needs_manual_review && (
          <div
            role="alert"
            className="lg-card-amber flex items-start gap-3 rounded-2xl px-4 py-3.5 text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-amber-950">
                此文件需要人工查閱官方原文（掃描版 PDF 或無法完整抽取文字）
              </p>
              <p className="text-xs leading-relaxed text-amber-900">
                系統偵測到此政府文件的 PDF 正文文字量不足（疑似掃描影像檔），為防止 AI
                產生幻覺或誤讀技術規格數值，已暫停深度自動解析。請直接點擊下方「查看官方原文
                PDF／網頁」核對原文。
              </p>
            </div>
          </div>
        )}

        {/* Document Header Card */}
        <Card className="overflow-hidden border-t-4 border-t-[#0B1120]">
          <CardContent className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  update.source_type === "news"
                    ? "news"
                    : update.department === "BD"
                    ? "bd"
                    : update.department === "DEVB"
                    ? "devb"
                    : "secondary"
                }
              >
                {deptLabel}
              </Badge>
              <Badge variant="outline" className="font-mono font-bold text-[#0B1120]">
                {update.ref_no}
              </Badge>
              <Badge variant="secondary">
                {update.source_type === "news"
                  ? update.trades.includes("工程中標") || update.ref_no.startsWith("AWARD-")
                    ? "工程中標"
                    : "重點工程"
                  : update.doc_type}
              </Badge>
              <Badge variant={update.change_type === "revised" ? "revised" : "newItem"}>
                {update.change_type === "revised" ? "修訂項目" : "新增項目"}
              </Badge>
            </div>

            <h1 className="mt-3.5 text-xl font-bold leading-snug tracking-tight text-[#0B1120] sm:text-2xl">
              {update.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-400" />
                <span>發佈日期：</span>
                <strong className="font-semibold text-slate-900">
                  {update.publish_date}
                </strong>
              </span>

              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-4 w-4 text-slate-400" />
                <span
                  className={
                    effectiveStatus.isUpcomingSoon
                      ? "rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700"
                      : "font-medium text-slate-800"
                  }
                >
                  {effectiveStatus.label}
                </span>
              </span>
            </div>

            {/* Trade Tags */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {update.trades.map((trade) => (
                <Link
                  key={trade}
                  href={`/radar?trade=${encodeURIComponent(trade)}`}
                  className="rounded-full border border-sky-200/80 bg-sky-50/60 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#0284C7] hover:bg-sky-100/70 hover:text-[#0B1120]"
                >
                  # {trade}
                </Link>
              ))}
            </div>

            <Separator className="my-5" />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/radar">
                  <Button type="button" variant="outline" size="sm">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    返回情報列表
                  </Button>
                </Link>
                <UpdateDetailActions update={update} />
              </div>

              <a
                href={update.original_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#F59E0B] px-4 text-sm font-bold text-[#0B1120] shadow-sm transition-all hover:bg-[#FBBF24] active:scale-[0.98]"
              >
                <span>
                  {update.source_type === "news"
                    ? "查看新聞原文連結"
                    : "查看官方原文 PDF／網頁"}
                </span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </CardContent>
        </Card>

        {/* Full News Article Content (when available on news items) */}
        {update.source_type === "news" && update.news_body && (
          <Card className="overflow-hidden border-t-4 border-t-emerald-600">
            <CardHeader className="border-b border-emerald-100/90 bg-gradient-to-r from-emerald-50/90 via-white/85 to-sky-50/70 py-3.5 text-[#0F172A]">
              <CardTitle className="flex items-center gap-2 text-base text-[#0F172A]">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white">
                  <Newspaper className="h-4 w-4" />
                </span>
                新聞報道內容
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5 pt-4 text-sm leading-relaxed text-slate-700">
              {update.news_body.split(/\n{2,}/).map((para, idx) => (
                <p key={idx}>{para.trim()}</p>
              ))}
            </CardContent>
          </Card>
        )}

        {/* 4-Card Practical QS Analysis Grid */}
        <section aria-label="香港 QS 實戰分析" className="space-y-4">
          {/* Card 1: Always Free Plain Summary — Daylight Crystal Accent */}
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-white/80 bg-gradient-to-r from-sky-100/80 via-white/80 to-amber-100/70 py-3.5 text-[#0F172A]">
              <CardTitle className="flex items-center gap-2 text-base text-[#0F172A]">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#F59E0B] text-[#0B1120]">
                  <Sparkles className="h-4 w-4" />
                </span>
                白話重點懶人包
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-sm leading-relaxed text-slate-700">
                {update.qs_analysis.plain_summary}
              </p>
            </CardContent>
          </Card>

          {/* Cards 2–4: Wrapped in PaywallGuard (IS_PAYWALL_ENABLED = false in Phase 1) */}
          <PaywallGuard enabled={IS_PAYWALL_ENABLED}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Card 2: Tender Pricing Impact */}
              <Card className="flex flex-col border-t-4 border-t-[#0284C7]">
                <CardHeader className="pb-2.5">
                  <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#0B1120]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sky-50 text-[#0284C7]">
                      <Calculator className="h-4 w-4" />
                    </span>
                    標書報價影響
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-sm leading-relaxed text-slate-600">
                    {update.qs_analysis.tender_impact}
                  </p>
                </CardContent>
              </Card>

              {/* Card 3: Existing Contract & VO Impact */}
              <Card className="flex flex-col border-t-4 border-t-indigo-600">
                <CardHeader className="pb-2.5">
                  <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#0B1120]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-indigo-50 text-indigo-700">
                      <Scale className="h-4 w-4" />
                    </span>
                    現有合約與 VO 影響
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-sm leading-relaxed text-slate-600">
                    {update.qs_analysis.contract_vo_impact}
                  </p>
                </CardContent>
              </Card>

              {/* Card 4: Site Preliminaries & Sub-contractor Risk */}
              <Card className="flex flex-col border-t-4 border-t-[#F59E0B]">
                <CardHeader className="pb-2.5">
                  <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#0B1120]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-50 text-[#D97706]">
                      <HardHat className="h-4 w-4" />
                    </span>
                    地盤 Preliminaries 與分判風險
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-sm leading-relaxed text-slate-600">
                    {update.qs_analysis.preliminaries_risk}
                  </p>
                </CardContent>
              </Card>
            </div>
          </PaywallGuard>
        </section>

        {/* Citations & Official Reference Section */}
        <Card className="bg-slate-50/80">
          <CardHeader className="pb-2.5">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <BookOpenCheck className="h-4 w-4 text-[#0284C7]" />
              原文引用與條文依據 (Citations)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-xs text-slate-600">
              {update.qs_analysis.citations.map((citation, idx) => (
                <li key={idx}>{citation}</li>
              ))}
            </ul>
            <div className="mt-3 font-mono text-[11px] text-slate-400">
              Content Hash: {update.content_hash.slice(0, 16)}...
            </div>
          </CardContent>
        </Card>

        {/* Prev / Next Update Sequential Navigation */}
        {(prevUpdate || nextUpdate) && (
          <nav
            aria-label="上下則更新切換"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {prevUpdate ? (
              <Link
                href={`/updates/${encodeURIComponent(prevUpdate.id)}`}
                className="lg-card lg-card-interactive group flex flex-col rounded-2xl p-4 active:scale-[0.99]"
              >
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 group-hover:text-[#0284C7]">
                  <ChevronLeft className="h-3.5 w-3.5" />
                  上一則更新 · {prevUpdate.ref_no}
                </span>
                <span className="mt-1 line-clamp-1 text-sm font-bold text-[#0B1120] group-hover:text-[#0284C7]">
                  {prevUpdate.title}
                </span>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}

            {nextUpdate ? (
              <Link
                href={`/updates/${encodeURIComponent(nextUpdate.id)}`}
                className="lg-card lg-card-interactive group flex flex-col items-end rounded-2xl p-4 text-right active:scale-[0.99]"
              >
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 group-hover:text-[#0284C7]">
                  下一則更新 · {nextUpdate.ref_no}
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
                <span className="mt-1 line-clamp-1 text-sm font-bold text-[#0B1120] group-hover:text-[#0284C7]">
                  {nextUpdate.title}
                </span>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}
          </nav>
        )}

        {/* Fixed Disclaimer */}
        <div className="lg-card flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs text-slate-600">
          <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
          <p className="leading-relaxed">
            <strong className="font-semibold text-slate-800">免責聲明：</strong>
            以上 AI 分析僅供參考，不構成法律或合約意見。所有報價決策、合約條款解讀（GCC /
            NEC4 / SFBC）及法定合規申報，請以香港特區政府部門發布之官方原文 PDF 及專業顧問意見為準。
          </p>
        </div>
      </main>

      <footer className="mt-12 border-t border-white/80 bg-white/50 text-slate-600 backdrop-blur-2xl md:pb-16">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs sm:flex-row sm:px-6">
          <span className="font-semibold text-[#0F172A]">
            HKQS <span className="text-[#D97706]">Pulse</span>｜港測脈搏 — 香港工程法規與造價情報雷達
          </span>
          <span className="text-slate-500">以上 AI 分析僅供參考，不構成法律或合約意見</span>
        </div>
      </footer>
    </div>
  );
}

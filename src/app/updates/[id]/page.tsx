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
  ChevronRight,
  ExternalLink,
  FileWarning,
  HardHat,
  Scale,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PaywallGuard } from "@/components/PaywallGuard";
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
  const update = await getUpdateById(decodeURIComponent(id));

  if (!update) {
    notFound();
  }

  const effectiveStatus = getEffectiveDateStatus(update.effective_date);
  const deptLabel = getDepartmentLabel(update.department);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar activeSource="detail" />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Breadcrumb Navigation: 首頁 > 部門 > 編號 */}
        <nav
          aria-label="麵包屑導覽"
          className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
        >
          <Link href="/" className="font-medium hover:text-slate-900">
            首頁
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <Link
            href={`/?dept=${encodeURIComponent(update.department)}`}
            className="font-medium hover:text-slate-900"
          >
            {deptLabel}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-mono font-semibold text-slate-800">
            {update.ref_no}
          </span>
        </nav>

        {/* Manual Review Yellow Warning Banner */}
        {update.needs_manual_review && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-amber-950 shadow-sm"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold">
                此文件需要人工查閱官方原文（掃描版 PDF 或無法完整抽取文字）
              </p>
              <p className="text-xs leading-relaxed text-amber-900/90">
                系統偵測到此政府文件的 PDF 正文文字量不足（疑似掃描影像檔），為防止 AI
                產生幻覺或誤讀技術規格數值，已暫停深度自動解析。請直接點擊下方「查看官方原文
                PDF／網頁」核對原文。
              </p>
            </div>
          </div>
        )}

        {/* Document Header Card */}
        <Card>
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
              <Badge variant="outline" className="font-mono font-semibold">
                {update.ref_no}
              </Badge>
              <Badge variant="secondary">{update.doc_type}</Badge>
              <Badge variant={update.change_type === "revised" ? "revised" : "newItem"}>
                {update.change_type === "revised" ? "修訂項目" : "新增項目"}
              </Badge>
            </div>

            <h1 className="mt-3.5 text-xl font-bold leading-snug tracking-tight text-slate-950 sm:text-2xl">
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
                  href={`/?trade=${encodeURIComponent(trade)}`}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
                >
                  # {trade}
                </Link>
              ))}
            </div>

            <Separator className="my-5" />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href="/">
                <Button type="button" variant="outline" size="sm">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  返回更新列表
                </Button>
              </Link>

              <a
                href={update.original_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-slate-800"
              >
                <span>查看官方原文 PDF／網頁</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </CardContent>
        </Card>

        {/* 4-Card Practical QS Analysis Grid */}
        <section aria-label="香港 QS 實戰分析" className="space-y-4">
          {/* Card 1: Always Free Plain Summary */}
          <Card className="border-slate-300/90 bg-white">
            <CardHeader className="pb-2.5">
              <CardTitle className="flex items-center gap-2 text-base text-slate-950">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
                  <Sparkles className="h-4 w-4" />
                </span>
                白話重點懶人包
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-slate-700">
                {update.qs_analysis.plain_summary}
              </p>
            </CardContent>
          </Card>

          {/* Cards 2–4: Wrapped in PaywallGuard (IS_PAYWALL_ENABLED = false in Phase 1) */}
          <PaywallGuard enabled={IS_PAYWALL_ENABLED}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Card 2: Tender Pricing Impact */}
              <Card className="flex flex-col">
                <CardHeader className="pb-2.5">
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sky-50 text-sky-700">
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
              <Card className="flex flex-col">
                <CardHeader className="pb-2.5">
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-900">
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
              <Card className="flex flex-col">
                <CardHeader className="pb-2.5">
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-50 text-amber-700">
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
        <Card className="bg-slate-50/70">
          <CardHeader className="pb-2.5">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <BookOpenCheck className="h-4 w-4 text-slate-600" />
              原文引用與條文依據 (Citations)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-xs text-slate-600">
              {update.qs_analysis.citations.map((citation, idx) => (
                <li key={idx}>{citation}</li>
              ))}
            </ul>
            <div className="mt-3 text-[11px] font-mono text-slate-400">
              Content Hash: {update.content_hash.slice(0, 16)}...
            </div>
          </CardContent>
        </Card>

        {/* Fixed Disclaimer */}
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
          <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <p className="leading-relaxed">
            <strong className="font-semibold text-slate-700">免責聲明：</strong>
            以上 AI 分析僅供參考，不構成法律或合約意見。所有報價決策、合約條款解讀（GCC /
            NEC4 / SFBC）及法定合規申報，請以香港特區政府部門發布之官方原文 PDF 及專業顧問意見為準。
          </p>
        </div>
      </main>
    </div>
  );
}

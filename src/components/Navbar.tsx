import Link from "next/link";
import { Compass, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_NAME, SITE_SUBTITLE } from "@/lib/config";
import { cn } from "@/lib/utils";
import { SourceType } from "@/types/update";

interface NavbarProps {
  activeSource?: "all" | SourceType | "tenders" | "detail";
}

const NAV_TABS: Array<{
  key: "all" | SourceType | "tenders";
  label: string;
  href: string;
}> = [
  { key: "all", label: "全部更新", href: "/" },
  { key: "government", label: "政府備考與通告", href: "/?source=government" },
  { key: "news", label: "每日工程新聞", href: "/?source=news" },
  { key: "tenders", label: "公務招標雷達", href: "/tenders" },
];

export function Navbar({ activeSource = "all" }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Left: Brand */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm transition-transform group-hover:scale-[1.02]">
            <Compass className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-slate-900">
              {SITE_NAME}
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
              {SITE_SUBTITLE}
            </span>
          </div>
        </Link>

        {/* Center: 4 Main Tabs */}
        <nav
          aria-label="主導覽頁籤"
          className="hidden items-center gap-1 rounded-lg bg-slate-100/80 p-1 md:flex"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeSource === tab.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap",
                  isActive
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Reserved Member Login Button */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled
            title="會員系統及進階訂閱功能將於第二階段推出"
            className="cursor-not-allowed border-slate-200 bg-slate-50 text-slate-500 opacity-90"
          >
            <Lock className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">會員登入（即將推出）</span>
            <span className="sm:hidden">登入</span>
          </Button>
        </div>
      </div>

      {/* Mobile Tabs Row */}
      <nav
        aria-label="行動版主導覽頁籤"
        className="grid grid-cols-4 gap-1 border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 md:hidden"
      >
        {NAV_TABS.map((tab) => {
          const isActive = activeSource === tab.key;
          return (
            <Link
              key={`mobile-${tab.key}`}
              href={tab.href}
              className={cn(
                "rounded-md py-1.5 text-center text-[11px] font-medium transition-colors truncate px-1",
                isActive
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

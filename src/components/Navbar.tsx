"use client";

import Link from "next/link";
import { SHOW_AUTH_NAV_BUTTONS } from "@/lib/config";
import { cn } from "@/lib/utils";
import { SourceType } from "@/types/update";

interface NavbarProps {
  activeSource?: "home" | "all" | SourceType | "tenders" | "detail";
}

const NAV_TABS: Array<{
  key: "home" | "all" | SourceType | "tenders";
  label: string;
  mobileLabel: string;
  href: string;
}> = [
  { key: "home", label: "主頁", mobileLabel: "主頁", href: "/" },
  { key: "all", label: "今日情報", mobileLabel: "今日情報", href: "/radar" },
  {
    key: "government",
    label: "政府部門",
    mobileLabel: "政府部門",
    href: "/radar?source=government",
  },
  {
    key: "news",
    label: "工程新聞",
    mobileLabel: "工程新聞",
    href: "/radar?source=news",
  },
  {
    key: "tenders",
    label: "招標 3D 地圖",
    mobileLabel: "招標地圖",
    href: "/tenders",
  },
];

export function Navbar({ activeSource = "home" }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#1E293B] bg-[#0B1120]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Left: Crisp High-Contrast Logo Icon + Real Webfont Wordmark */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-3 py-0.5 transition-opacity hover:opacity-95"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/favicon.svg?v=2"
            alt="HKQS Pulse｜港測脈搏"
            className="h-11 w-11 shrink-0 rounded-xl shadow-[0_0_16px_rgba(56,189,248,0.28)] ring-1 ring-sky-300/40 sm:h-12 sm:w-12"
          />

          <div className="leading-none">
            <div className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
              HKQS <span className="text-[#FBBF24]">Pulse</span>
            </div>
            <div className="mt-1.5 hidden border-t border-sky-400/30 pt-1 text-[11px] font-medium tracking-wide text-slate-300 sm:block">
              <span className="font-semibold text-white">港測脈搏</span>
              <span className="mx-1.5 text-slate-500">｜</span>
              <span>香港工程法規與造價情報雷達</span>
            </div>
            <div className="mt-1 text-[11px] font-semibold tracking-wider text-slate-200 sm:hidden">
              港測脈搏
            </div>
          </div>
        </Link>

        {/* Right: Desktop Navigation Links */}
        <nav
          aria-label="主導覽頁籤"
          className="hidden items-center gap-1 rounded-xl border border-[#1E293B] bg-[#0F172A] p-1 md:flex"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeSource === tab.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  isActive
                    ? "border border-[#F59E0B]/30 bg-[#1E293B] font-semibold text-[#FBBF24] shadow-sm"
                    : "border border-transparent text-slate-200 hover:bg-[#1E293B]/60 hover:text-white"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {SHOW_AUTH_NAV_BUTTONS && (
          <div className="hidden items-center gap-2 lg:flex" />
        )}
      </div>

      {/* Mobile Navigation Row */}
      <nav
        aria-label="行動版主導覽頁籤"
        className="grid grid-cols-5 gap-1 border-t border-[#1E293B] bg-[#0F172A] px-2 py-1.5 md:hidden"
      >
        {NAV_TABS.map((tab) => {
          const isActive = activeSource === tab.key;
          return (
            <Link
              key={`mobile-${tab.key}`}
              href={tab.href}
              className={cn(
                "truncate rounded-md px-1 py-1.5 text-center text-[11px] font-medium transition-colors",
                isActive
                  ? "bg-[#1E293B] font-semibold text-[#FBBF24]"
                  : "text-slate-200 hover:text-white"
              )}
            >
              {tab.mobileLabel}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

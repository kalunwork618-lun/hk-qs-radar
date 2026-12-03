"use client";

import { useState } from "react";
import Link from "next/link";
import { Crown, LogIn, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SourceType } from "@/types/update";

interface NavbarProps {
  activeSource?: "all" | SourceType | "tenders" | "detail";
}

const NAV_TABS: Array<{
  key: "all" | SourceType | "tenders";
  label: string;
  mobileLabel: string;
  href: string;
}> = [
  { key: "all", label: "今日更新", mobileLabel: "今日更新", href: "/" },
  {
    key: "government",
    label: "政府部門 (BD / DEVB)",
    mobileLabel: "政府部門",
    href: "/?source=government",
  },
  {
    key: "news",
    label: "每日工程新聞",
    mobileLabel: "工程新聞",
    href: "/?source=news",
  },
  {
    key: "tenders",
    label: "公務招標與地圖",
    mobileLabel: "招標地圖",
    href: "/tenders",
  },
];

export function Navbar({ activeSource = "all" }: NavbarProps) {
  const [modalMode, setModalMode] = useState<"login" | "pro" | null>(null);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#1E293B] bg-[#0B1120]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Left: Brand Logo (Desktop: logo-header-dark.svg, Mobile: favicon.svg + compact text) */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5 group">
            {/* Desktop full horizontal dark SVG */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-header-dark.svg"
              alt="HKQS Pulse｜港測脈搏 — 香港工程法規與造價情報雷達"
              className="hidden h-11 w-auto sm:block"
            />
            {/* Mobile compact favicon + wordmark */}
            <div className="flex items-center gap-2 sm:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/favicon.svg"
                alt="HKQS Pulse"
                className="h-9 w-9 rounded-lg"
              />
              <div className="leading-tight">
                <span className="block text-sm font-extrabold tracking-tight text-[#F8FAFC]">
                  HKQS <span className="text-[#FBBF24]">Pulse</span>
                </span>
                <span className="block text-[10px] font-semibold tracking-wider text-slate-300">
                  港測脈搏
                </span>
              </div>
            </div>
          </Link>

          {/* Center: Desktop Navigation Links */}
          <nav
            aria-label="主導覽頁籤"
            className="hidden items-center gap-1 rounded-xl border border-[#1E293B] bg-[#0F172A] p-1 lg:flex"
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
                      ? "bg-[#1E293B] text-[#FBBF24] shadow-sm"
                      : "text-slate-300 hover:bg-[#1E293B]/60 hover:text-white"
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Login & Victoria Harbour Gold Pro CTA */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setModalMode("login")}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#334155] bg-[#0F172A] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-[#1E293B] hover:text-white"
            >
              <LogIn className="h-3.5 w-3.5 text-slate-400" />
              <span>登入</span>
            </button>

            <button
              type="button"
              onClick={() => setModalMode("pro")}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F59E0B] px-3 text-xs font-bold text-[#0B1120] shadow-sm transition-colors hover:bg-[#FBBF24]"
            >
              <Crown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">升級 Pro 會員</span>
              <span className="sm:hidden">Pro</span>
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Navigation Row */}
        <nav
          aria-label="行動版主導覽頁籤"
          className="grid grid-cols-4 gap-1 border-t border-[#1E293B] bg-[#0F172A] px-3 py-1.5 lg:hidden"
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
                    ? "bg-[#1E293B] text-[#FBBF24]"
                    : "text-slate-300 hover:text-white"
                )}
              >
                {tab.mobileLabel}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Lightweight Phase 2 Preview Modal for Login / Upgrade Pro */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setModalMode(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#1E293B] bg-[#0F172A] p-6 text-slate-100 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/favicon.svg"
                  alt="HKQS Pulse"
                  className="h-9 w-9 rounded-lg"
                />
                <div>
                  <h2 className="text-base font-bold text-white">
                    {modalMode === "pro"
                      ? "HKQS Pulse Pro 專業會員"
                      : "會員登入（第二階段推出）"}
                  </h2>
                  <p className="text-xs text-[#38BDF8]">
                    港測脈搏 · 香港工程法規與造價情報雷達
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="關閉視窗"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-[#1E293B] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-300">
              <p>
                第一階段所有 BD / DEVB 法規分析、多媒體香港工程新聞及公務招標 3D 地圖均
                <strong className="text-[#FBBF24]"> 免費開放使用</strong>。
              </p>
              <p>
                第二階段即將接入 Supabase 會員系統與 Stripe 訂閱，提供每日電郵／Telegram
                個人化法例速報、自訂工種追蹤清單雲端同步及無限度 VO／標書 AI 深度分析。
              </p>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0B1120] transition-colors hover:bg-[#FBBF24]"
              >
                明白，繼續瀏覽
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

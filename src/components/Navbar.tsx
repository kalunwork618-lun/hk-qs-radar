"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { CommandPalette } from "@/components/CommandPalette";
import { SHOW_AUTH_NAV_BUTTONS } from "@/lib/config";
import { cn } from "@/lib/utils";
import { SourceType } from "@/types/update";

interface NavbarProps {
  activeSource?:
    | "home"
    | "all"
    | SourceType
    | "tenders"
    | "indices"
    | "liquid"
    | "detail";
}

const NAV_TABS: Array<{
  key: "home" | "all" | SourceType | "tenders" | "indices" | "liquid";
  label: string;
  mobileLabel: string;
  href: string;
}> = [
  { key: "home", label: "主頁", mobileLabel: "主頁", href: "/" },
  { key: "all", label: "今日情報", mobileLabel: "情報", href: "/radar" },
  {
    key: "government",
    label: "政府部門",
    mobileLabel: "政府",
    href: "/radar?source=government",
  },
  {
    key: "news",
    label: "工程新聞",
    mobileLabel: "新聞",
    href: "/radar?source=news",
  },
  {
    key: "tenders",
    label: "招標 3D 地圖",
    mobileLabel: "招標",
    href: "/tenders",
  },
  {
    key: "indices",
    label: "造價指數",
    mobileLabel: "造價",
    href: "/indices",
  },
  {
    key: "liquid",
    label: "Liquid Glass",
    mobileLabel: "動效",
    href: "/liquid-glass",
  },
];

export function Navbar({ activeSource = "home" }: NavbarProps) {
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Global Cmd+K / Ctrl+K / "/" keyboard shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (
        e.key === "/" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement ||
          (e.target instanceof HTMLElement && e.target.isContentEditable)
        )
      ) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B1120]/85 shadow-[0_8px_30px_rgba(2,6,23,0.4)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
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

          {/* Right: Desktop Navigation Links + Global Cmd+K Search Button */}
          <div className="flex items-center gap-2">
            <nav
              aria-label="主導覽頁籤"
              className="hidden items-center gap-1 rounded-xl border border-white/10 bg-[#0F172A]/80 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] md:flex"
            >
              {NAV_TABS.map((tab) => {
                const isActive = activeSource === tab.key;
                return (
                  <Link
                    key={tab.key}
                    href={tab.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all active:scale-[0.98] lg:px-3",
                      isActive
                        ? "border border-[#F59E0B]/35 bg-[#1E293B] font-semibold text-[#FBBF24] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                        : "border border-transparent text-slate-200 hover:bg-[#1E293B]/60 hover:text-white"
                    )}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>

            <button
              id="open-command-palette-btn"
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="全站快捷搜尋 (⌘K)"
              title="全站快捷搜尋（快捷鍵 ⌘K 或 /）"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-[#0F172A]/85 px-2.5 text-xs font-medium text-slate-300 transition-all hover:border-[#38BDF8]/60 hover:bg-[#1E293B] hover:text-white active:scale-[0.98] sm:px-3"
            >
              <Search className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="hidden xl:inline">快搜法規／標書</span>
              <kbd className="hidden rounded border border-[#334155] bg-[#0B1120] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400 sm:inline-block">
                ⌘K
              </kbd>
            </button>

            {SHOW_AUTH_NAV_BUTTONS && (
              <div className="hidden items-center gap-2 lg:flex" />
            )}
          </div>
        </div>

        {/* Mobile Navigation Row */}
        <nav
          aria-label="行動版主導覽頁籤"
          className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-white/10 bg-[#0F172A]/90 px-2 py-1.5 md:hidden"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeSource === tab.key;
            return (
              <Link
                key={`mobile-${tab.key}`}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "shrink-0 flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-center text-[11px] font-medium transition-colors",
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

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </>
  );
}

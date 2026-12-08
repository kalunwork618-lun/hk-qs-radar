"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { CommandPalette } from "@/components/CommandPalette";
import { LiquidFloatingDock } from "@/components/LiquidFloatingDock";
import { SHOW_AUTH_NAV_BUTTONS } from "@/lib/config";
import { cn } from "@/lib/utils";
import { SourceType } from "@/types/update";

interface NavbarProps {
  activeSource?: "home" | "all" | SourceType | "tenders" | "indices" | "detail";
}

const NAV_TABS: Array<{
  key: "home" | "all" | SourceType | "tenders" | "indices";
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
    label: "造價與薪金指數",
    mobileLabel: "造價指數",
    href: "/indices",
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
      <header className="lg-specular-edge sticky top-0 z-40 border-b border-white/85 bg-white/55 shadow-[0_14px_38px_-16px_rgba(30,58,138,0.18)] backdrop-blur-2xl [backdrop-filter:blur(26px)_saturate(215%)]">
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
              className="h-11 w-11 shrink-0 rounded-xl shadow-[0_8px_20px_-6px_rgba(2,132,199,0.4)] ring-1 ring-white/80 transition-transform duration-200 group-hover:scale-[1.03] sm:h-12 sm:w-12"
            />

            <div className="leading-none">
              <div className="text-lg font-extrabold tracking-tight text-[#0F172A] sm:text-xl">
                HKQS <span className="text-[#D97706]">Pulse</span>
              </div>
              <div className="mt-1.5 hidden border-t border-slate-300/60 pt-1 text-[11px] font-medium tracking-wide text-slate-600 sm:block">
                <span className="font-semibold text-[#0F172A]">港測脈搏</span>
                <span className="mx-1.5 text-slate-400">｜</span>
                <span>香港工程法規與造價情報雷達</span>
              </div>
              <div className="mt-1 text-[11px] font-semibold tracking-wider text-slate-700 sm:hidden">
                港測脈搏
              </div>
            </div>
          </Link>

          {/* Right: Frosted Crystal Segmented Navigation Capsule + Optical Specular Search Trigger */}
          <div className="flex items-center gap-2">
            <nav
              aria-label="主導覽頁籤"
              className="lg-segment-track hidden items-center gap-1 rounded-full p-1 md:flex"
            >
              {NAV_TABS.map((tab) => {
                const isActive = activeSource === tab.key;
                return (
                  <Link
                    key={tab.key}
                    href={tab.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200 active:scale-[0.97]",
                      isActive
                        ? "border border-white bg-white/90 font-semibold text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_16px_-6px_rgba(30,58,138,0.22)]"
                        : "border border-transparent text-slate-700 hover:bg-white/60 hover:text-[#0F172A]"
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
              className="lg-dark-pill inline-flex h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold text-slate-700 transition-all hover:border-[#0284C7]/60 hover:bg-white/85 hover:text-[#0F172A] active:scale-[0.98]"
            >
              <Search className="h-3.5 w-3.5 text-[#0284C7]" />
              <span className="hidden lg:inline">快搜法規／標書</span>
              <kbd className="hidden rounded-md border border-slate-200/80 bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0284C7] sm:inline-block">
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
          className="grid grid-cols-6 gap-1 border-t border-white/75 bg-white/65 px-2 py-1.5 backdrop-blur-xl md:hidden"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeSource === tab.key;
            return (
              <Link
                key={`mobile-${tab.key}`}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "truncate rounded-full px-1 py-1.5 text-center text-[11px] font-medium transition-all",
                  isActive
                    ? "border border-white bg-white/95 font-semibold text-[#0F172A] shadow-sm"
                    : "text-slate-600 hover:text-[#0F172A]"
                )}
              >
                {tab.mobileLabel}
              </Link>
            );
          })}
        </nav>
      </header>

      <LiquidFloatingDock
        activeSource={activeSource}
        onOpenSearch={() => setPaletteOpen(true)}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </>
  );
}

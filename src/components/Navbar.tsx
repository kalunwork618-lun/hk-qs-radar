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
      <header className="lg-specular-edge sticky top-0 z-40 border-b border-white/15 bg-[#070D19]/78 shadow-[0_12px_36px_-12px_rgba(2,6,23,0.58)] backdrop-blur-2xl [backdrop-filter:blur(24px)_saturate(185%)]">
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
              className="h-11 w-11 shrink-0 rounded-xl shadow-[0_0_20px_rgba(56,189,248,0.34)] ring-1 ring-white/30 transition-transform duration-200 group-hover:scale-[1.03] sm:h-12 sm:w-12"
            />

            <div className="leading-none">
              <div className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                HKQS <span className="text-[#FBBF24]">Pulse</span>
              </div>
              <div className="mt-1.5 hidden border-t border-white/15 pt-1 text-[11px] font-medium tracking-wide text-slate-300 sm:block">
                <span className="font-semibold text-white">港測脈搏</span>
                <span className="mx-1.5 text-slate-500">｜</span>
                <span>香港工程法規與造價情報雷達</span>
              </div>
              <div className="mt-1 text-[11px] font-semibold tracking-wider text-slate-200 sm:hidden">
                港測脈搏
              </div>
            </div>
          </Link>

          {/* Right: Frosted Glass Segmented Navigation Capsule + Optical Specular Search Trigger */}
          <div className="flex items-center gap-2">
            <nav
              aria-label="主導覽頁籤"
              className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-xl md:flex"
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
                        ? "border border-[#FBBF24]/40 bg-gradient-to-b from-white/18 to-white/6 font-semibold text-[#FDE68A] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_14px_-4px_rgba(245,158,11,0.4)]"
                        : "border border-transparent text-slate-200 hover:bg-white/10 hover:text-white"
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
              className="lg-dark-pill inline-flex h-9 items-center gap-2 rounded-full px-3 text-xs font-medium text-slate-200 transition-all hover:border-[#38BDF8]/55 hover:bg-white/12 hover:text-white active:scale-[0.98]"
            >
              <Search className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="hidden lg:inline">快搜法規／標書</span>
              <kbd className="hidden rounded-md border border-white/15 bg-black/35 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-200 sm:inline-block">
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
          className="grid grid-cols-6 gap-1 border-t border-white/10 bg-[#0B1222]/85 px-2 py-1.5 backdrop-blur-xl md:hidden"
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
                    ? "border border-[#FBBF24]/35 bg-white/12 font-semibold text-[#FDE68A] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                    : "text-slate-300 hover:text-white"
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

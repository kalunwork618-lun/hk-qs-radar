"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Compass,
  FileText,
  Newspaper,
  Search,
} from "lucide-react";
import { CommandPalette } from "@/components/CommandPalette";
import { LiquidFloatingDock } from "@/components/LiquidFloatingDock";
import { SHOW_AUTH_NAV_BUTTONS } from "@/lib/config";
import { cn } from "@/lib/utils";
import { SourceType } from "@/types/update";

interface NavbarProps {
  activeSource?: "home" | "all" | SourceType | "tenders" | "indices" | "detail";
}

const RADAR_SUB_ITEMS: Array<{
  key: "all" | SourceType;
  label: string;
  desc: string;
  href: string;
  icon: typeof Compass;
}> = [
  {
    key: "all",
    label: "全部情報",
    desc: "法規通告＋中文工程新聞總覽",
    href: "/radar",
    icon: Compass,
  },
  {
    key: "government",
    label: "政府部門",
    desc: "屋宇署 BD / 發展局 DEVB 通告",
    href: "/radar?source=government",
    icon: FileText,
  },
  {
    key: "news",
    label: "工程新聞",
    desc: "香港中文建造業精選新聞",
    href: "/radar?source=news",
    icon: Newspaper,
  },
];

export function Navbar({ activeSource = "home" }: NavbarProps) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [radarHoverOpen, setRadarHoverOpen] = useState(false);
  const [radarPinnedOpen, setRadarPinnedOpen] = useState(false);
  const [mobileRadarOpen, setMobileRadarOpen] = useState(false);
  const radarMenuRef = useRef<HTMLDivElement | null>(null);

  const radarMenuOpen = radarHoverOpen || radarPinnedOpen;
  const closeRadarMenu = () => {
    setRadarHoverOpen(false);
    setRadarPinnedOpen(false);
  };

  const isRadarGroup =
    activeSource === "all" ||
    activeSource === "government" ||
    activeSource === "news" ||
    activeSource === "detail";

  // Global Cmd+K / Ctrl+K / "/" keyboard shortcut + Escape to close dropdown
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRadarHoverOpen(false);
        setRadarPinnedOpen(false);
        setMobileRadarOpen(false);
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setRadarHoverOpen(false);
        setRadarPinnedOpen(false);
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
        setRadarHoverOpen(false);
        setRadarPinnedOpen(false);
        setPaletteOpen(true);
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      if (
        radarMenuRef.current &&
        !radarMenuRef.current.contains(e.target as Node)
      ) {
        setRadarHoverOpen(false);
        setRadarPinnedOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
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
              {/* 1. 主頁 */}
              <Link
                href="/"
                aria-current={activeSource === "home" ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-200 active:scale-[0.97]",
                  activeSource === "home"
                    ? "border border-white bg-white/90 font-semibold text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_16px_-6px_rgba(30,58,138,0.22)]"
                    : "border border-transparent text-slate-700 hover:bg-white/60 hover:text-[#0F172A]"
                )}
              >
                主頁
              </Link>

              {/* 2. 今日情報（內含：全部情報／政府部門／工程新聞） */}
              <div
                ref={radarMenuRef}
                className="relative"
                onMouseEnter={() => setRadarHoverOpen(true)}
                onMouseLeave={() => setRadarHoverOpen(false)}
              >
                <div
                  className={cn(
                    "inline-flex items-center rounded-full border transition-all duration-200",
                    isRadarGroup
                      ? "border-white bg-white/90 text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_16px_-6px_rgba(30,58,138,0.22)]"
                      : "border-transparent text-slate-700 hover:bg-white/60 hover:text-[#0F172A]"
                  )}
                >
                  <Link
                    href="/radar"
                    aria-current={isRadarGroup ? "page" : undefined}
                    onClick={closeRadarMenu}
                    className={cn(
                      "whitespace-nowrap py-1.5 pl-3.5 pr-1 text-xs transition-colors",
                      isRadarGroup ? "font-semibold" : "font-medium"
                    )}
                  >
                    今日情報
                  </Link>
                  <button
                    id="nav-radar-dropdown-btn"
                    type="button"
                    aria-label="展開今日情報分類（政府部門、工程新聞）"
                    aria-expanded={radarMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      setRadarPinnedOpen((prev) => {
                        const next = !prev;
                        if (!next) setRadarHoverOpen(false);
                        return next;
                      });
                    }}
                    className="inline-flex items-center justify-center rounded-r-full py-1.5 pl-0.5 pr-2.5 text-slate-500 transition-colors hover:text-[#0284C7]"
                  >
                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 transition-transform duration-200",
                        radarMenuOpen && "rotate-180 text-[#0284C7]"
                      )}
                    />
                  </button>
                </div>

                {/* Frosted Crystal Liquid Glass Dropdown Menu */}
                {radarMenuOpen && (
                  <div className="absolute left-0 top-full z-50 pt-2">
                    <div
                      role="menu"
                      aria-label="今日情報分類選單"
                      className="animate-modal-in lg-dark-surface lg-specular-edge w-60 rounded-2xl p-1.5"
                    >
                      {RADAR_SUB_ITEMS.map((sub) => {
                        const Icon = sub.icon;
                        const subActive = activeSource === sub.key;
                        return (
                          <Link
                            key={sub.key}
                            href={sub.href}
                            role="menuitem"
                            aria-current={subActive ? "page" : undefined}
                            onClick={closeRadarMenu}
                            className={cn(
                              "group flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-all",
                              subActive
                                ? "border-white bg-white/90 text-[#0F172A] shadow-sm"
                                : "border-transparent text-slate-700 hover:border-white/80 hover:bg-white/65 hover:text-[#0F172A]"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                                subActive
                                  ? "border-sky-300/80 bg-sky-100/90 text-[#0284C7]"
                                  : sub.key === "government"
                                  ? "border-sky-200/80 bg-sky-50/80 text-[#0369A1]"
                                  : sub.key === "news"
                                  ? "border-emerald-200/80 bg-emerald-50/80 text-emerald-700"
                                  : "border-amber-200/80 bg-amber-50/80 text-[#B45309]"
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-bold leading-tight text-[#0F172A]">
                                {sub.label}
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-snug text-slate-600">
                                {sub.desc}
                              </span>
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. 招標 3D 地圖 */}
              <Link
                href="/tenders"
                aria-current={activeSource === "tenders" ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-200 active:scale-[0.97]",
                  activeSource === "tenders"
                    ? "border border-white bg-white/90 font-semibold text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_16px_-6px_rgba(30,58,138,0.22)]"
                    : "border border-transparent text-slate-700 hover:bg-white/60 hover:text-[#0F172A]"
                )}
              >
                招標 3D 地圖
              </Link>

              {/* 4. 造價與薪金指數 */}
              <Link
                href="/indices"
                aria-current={activeSource === "indices" ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-200 active:scale-[0.97]",
                  activeSource === "indices"
                    ? "border border-white bg-white/90 font-semibold text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_16px_-6px_rgba(30,58,138,0.22)]"
                    : "border border-transparent text-slate-700 hover:bg-white/60 hover:text-[#0F172A]"
                )}
              >
                造價與薪金指數
              </Link>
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

        {/* Mobile Navigation Row (4 grouped top-level items + expandable 今日情報 sub-strip) */}
        <div className="border-t border-white/75 bg-white/65 backdrop-blur-xl md:hidden">
          <nav
            aria-label="行動版主導覽頁籤"
            className="grid grid-cols-4 gap-1 px-2 py-1.5"
          >
            <Link
              href="/"
              aria-current={activeSource === "home" ? "page" : undefined}
              className={cn(
                "truncate rounded-full px-2 py-1.5 text-center text-[11px] font-medium transition-all",
                activeSource === "home"
                  ? "border border-white bg-white/95 font-semibold text-[#0F172A] shadow-sm"
                  : "text-slate-600 hover:text-[#0F172A]"
              )}
            >
              主頁
            </Link>

            <button
              type="button"
              aria-expanded={mobileRadarOpen}
              onClick={() => setMobileRadarOpen((prev) => !prev)}
              className={cn(
                "inline-flex items-center justify-center gap-0.5 truncate rounded-full px-2 py-1.5 text-center text-[11px] font-medium transition-all",
                isRadarGroup
                  ? "border border-white bg-white/95 font-semibold text-[#0F172A] shadow-sm"
                  : "text-slate-600 hover:text-[#0F172A]"
              )}
            >
              <span>今日情報</span>
              <ChevronDown
                className={cn(
                  "h-3 w-3 shrink-0 transition-transform duration-200",
                  mobileRadarOpen && "rotate-180 text-[#0284C7]"
                )}
              />
            </button>

            <Link
              href="/tenders"
              aria-current={activeSource === "tenders" ? "page" : undefined}
              className={cn(
                "truncate rounded-full px-2 py-1.5 text-center text-[11px] font-medium transition-all",
                activeSource === "tenders"
                  ? "border border-white bg-white/95 font-semibold text-[#0F172A] shadow-sm"
                  : "text-slate-600 hover:text-[#0F172A]"
              )}
            >
              招標地圖
            </Link>

            <Link
              href="/indices"
              aria-current={activeSource === "indices" ? "page" : undefined}
              className={cn(
                "truncate rounded-full px-2 py-1.5 text-center text-[11px] font-medium transition-all",
                activeSource === "indices"
                  ? "border border-white bg-white/95 font-semibold text-[#0F172A] shadow-sm"
                  : "text-slate-600 hover:text-[#0F172A]"
              )}
            >
              造價指數
            </Link>
          </nav>

          {mobileRadarOpen && (
            <div
              aria-label="行動版今日情報子分類"
              className="grid grid-cols-3 gap-1.5 border-t border-white/80 bg-white/55 px-2.5 py-1.5"
            >
              {RADAR_SUB_ITEMS.map((sub) => {
                const subActive = activeSource === sub.key;
                return (
                  <Link
                    key={`mobile-sub-${sub.key}`}
                    href={sub.href}
                    onClick={() => setMobileRadarOpen(false)}
                    className={cn(
                      "rounded-full border py-1 text-center text-[11px] font-semibold transition-all",
                      subActive
                        ? "border-sky-300/80 bg-sky-100/85 text-[#0369A1]"
                        : "border-white/80 bg-white/70 text-slate-700 hover:text-[#0F172A]"
                    )}
                  >
                    {sub.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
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

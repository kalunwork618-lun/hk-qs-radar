"use client";

import Link from "next/link";
import {
  Compass,
  Home,
  LineChart,
  Map as MapIcon,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SourceType } from "@/types/update";

interface LiquidFloatingDockProps {
  activeSource?: "home" | "all" | SourceType | "tenders" | "indices" | "detail";
  onOpenSearch: () => void;
}

const DOCK_ITEMS: Array<{
  key: "home" | "all" | "tenders" | "indices";
  label: string;
  href: string;
  icon: typeof Home;
}> = [
  { key: "home", label: "主頁", href: "/", icon: Home },
  { key: "all", label: "情報雷達", href: "/radar", icon: Compass },
  { key: "tenders", label: "招標地圖", href: "/tenders", icon: MapIcon },
  { key: "indices", label: "造價指數", href: "/indices", icon: LineChart },
];

export function LiquidFloatingDock({
  activeSource = "home",
  onOpenSearch,
}: LiquidFloatingDockProps) {
  const isRadarGroup =
    activeSource === "all" ||
    activeSource === "government" ||
    activeSource === "news" ||
    activeSource === "detail";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 hidden justify-center px-4 md:flex">
      <nav
        aria-label="液態玻璃快捷浮動列"
        className="pointer-events-auto lg-dark-surface lg-specular-edge flex items-center gap-1 rounded-full px-2 py-1.5"
      >
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.key === "all" ? isRadarGroup : activeSource === item.key;

          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 active:scale-95",
                active
                  ? "border border-[#FBBF24]/40 bg-gradient-to-b from-white/20 to-white/5 text-[#FDE68A] shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_16px_-6px_rgba(251,191,36,0.45)]"
                  : "border border-transparent text-slate-300 hover:bg-white/10 hover:text-white"
              )}
            >
              <Icon
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110",
                  active ? "text-[#FBBF24]" : "text-sky-300/80 group-hover:text-sky-200"
                )}
              />
              <span>{item.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 left-1/2 h-1 w-4 -translate-x-1/2 rounded-full bg-[#FBBF24] shadow-[0_0_8px_#FBBF24]"
                />
              )}
            </Link>
          );
        })}

        <span
          aria-hidden="true"
          className="mx-1 h-5 w-px bg-gradient-to-b from-transparent via-white/25 to-transparent"
        />

        <button
          type="button"
          onClick={onOpenSearch}
          title="開啟全站光學指令欄 (⌘K)"
          className="group inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-400/15 px-3.5 py-2 text-xs font-semibold text-sky-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-300/60 hover:bg-sky-400/25 hover:text-white active:scale-95"
        >
          <Search className="h-3.5 w-3.5 text-[#38BDF8] transition-transform duration-200 group-hover:scale-110" />
          <span>快搜</span>
          <kbd className="rounded bg-black/35 px-1.5 py-0.5 font-mono text-[10px] text-sky-200">
            ⌘K
          </kbd>
        </button>
      </nav>
    </div>
  );
}

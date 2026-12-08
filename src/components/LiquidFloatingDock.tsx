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
                  ? "border border-white bg-white/90 text-[#0F172A] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_18px_-6px_rgba(2,132,199,0.3)]"
                  : "border border-transparent text-slate-700 hover:bg-white/65 hover:text-[#0F172A]"
              )}
            >
              <Icon
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110",
                  active ? "text-[#0284C7]" : "text-slate-500 group-hover:text-[#0284C7]"
                )}
              />
              <span>{item.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 left-1/2 h-1 w-4 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#0284C7] to-[#6366F1] shadow-[0_0_8px_rgba(2,132,199,0.55)]"
                />
              )}
            </Link>
          );
        })}

        <span
          aria-hidden="true"
          className="mx-1 h-5 w-px bg-gradient-to-b from-transparent via-slate-400/40 to-transparent"
        />

        <button
          type="button"
          onClick={onOpenSearch}
          title="開啟全站光學指令欄 (⌘K)"
          className="group inline-flex items-center gap-1.5 rounded-full border border-sky-300/75 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-[#0369A1] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400 hover:bg-sky-500/20 hover:text-[#0F172A] active:scale-95"
        >
          <Search className="h-3.5 w-3.5 text-[#0284C7] transition-transform duration-200 group-hover:scale-110" />
          <span>快搜</span>
          <kbd className="rounded border border-sky-200/80 bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-[#0369A1]">
            ⌘K
          </kbd>
        </button>
      </nav>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gauge,
  LayoutGrid,
  Maximize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Rows3,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import {
  LIQUID_GLASS_CATEGORIES,
  LIQUID_GLASS_ITEMS,
  type LiquidGlassCategory,
  type LiquidGlassItem,
  type StudioBackdrop,
} from "@/lib/liquid-glass-catalog";
import { cn } from "@/lib/utils";

const SPEED_PRESETS = [
  { value: 0.5, label: "0.5×" },
  { value: 1.0, label: "1.0×" },
  { value: 1.5, label: "1.5×" },
  { value: 2.0, label: "2.0×" },
];

export function LiquidGlassShowcaseClient() {
  const [selectedCategory, setSelectedCategory] = useState<
    "all" | LiquidGlassCategory
  >("all");
  const [selectedStudio, setSelectedStudio] = useState<"all" | StudioBackdrop>(
    "all"
  );
  const [layoutMode, setLayoutMode] = useState<"grid" | "cinema">("grid");
  const [speed, setSpeed] = useState<number>(1.0);
  const [heroLive, setHeroLive] = useState<boolean>(true);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [reloadNonce, setReloadNonce] = useState<Record<string, number>>({});
  const [modalId, setModalId] = useState<string | null>(null);

  const iframeRefs = useRef<Record<string, HTMLIFrameElement | null>>({});
  const heroIframeRef = useRef<HTMLIFrameElement | null>(null);
  const modalIframeRef = useRef<HTMLIFrameElement | null>(null);

  // Detect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) {
        setHeroLive(false);
      }
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const postSpeedToFrame = useCallback(
    (frame: HTMLIFrameElement | null, targetSpeed: number) => {
      if (!frame || !frame.contentWindow) return;
      try {
        frame.contentWindow.postMessage(
          { type: "DINGGAO_TUNE", radius: targetSpeed * 10 },
          window.location.origin
        );
      } catch {
        // Ignore cross-origin or unready iframe errors
      }
    },
    []
  );

  // Broadcast live speed to all mounted iframes
  useEffect(() => {
    Object.values(iframeRefs.current).forEach((frame) => {
      postSpeedToFrame(frame, speed);
    });
    postSpeedToFrame(heroIframeRef.current, speed);
    postSpeedToFrame(modalIframeRef.current, speed);
  }, [speed, postSpeedToFrame]);

  const filteredItems = useMemo(() => {
    return LIQUID_GLASS_ITEMS.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) {
        return false;
      }
      if (selectedStudio !== "all" && item.studio !== selectedStudio) {
        return false;
      }
      return true;
    });
  }, [selectedCategory, selectedStudio]);

  const modalItem: LiquidGlassItem | null = useMemo(() => {
    if (!modalId) return null;
    return LIQUID_GLASS_ITEMS.find((item) => item.id === modalId) ?? null;
  }, [modalId]);

  const navigateModal = useCallback(
    (direction: -1 | 1) => {
      if (!modalId) return;
      const idx = LIQUID_GLASS_ITEMS.findIndex((item) => item.id === modalId);
      if (idx === -1) return;
      const nextIdx =
        (idx + direction + LIQUID_GLASS_ITEMS.length) %
        LIQUID_GLASS_ITEMS.length;
      setModalId(LIQUID_GLASS_ITEMS[nextIdx].id);
    },
    [modalId]
  );

  // Keyboard navigation in Theater Modal
  useEffect(() => {
    if (!modalId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalId(null);
      } else if (e.key === "ArrowLeft") {
        navigateModal(-1);
      } else if (e.key === "ArrowRight") {
        navigateModal(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalId, navigateModal]);

  const handleReloadCard = (id: string) => {
    setLoadedMap((prev) => ({ ...prev, [id]: false }));
    setReloadNonce((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[#050811] text-slate-100 selection:bg-[#F59E0B]/30 selection:text-white">
      <Navbar activeSource="liquid" />

      {/* Subtle architectural ambient glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      >
        <div className="absolute -left-32 top-24 h-[420px] w-[420px] rounded-full bg-[#38BDF8]/[0.06] blur-[120px]" />
        <div className="absolute -right-24 top-[480px] h-[460px] w-[460px] rounded-full bg-[#F59E0B]/[0.06] blur-[140px]" />
        <div className="absolute bottom-0 left-1/3 h-[380px] w-[520px] rounded-full bg-[#1D4ED8]/[0.06] blur-[130px]" />
      </div>

      {/* 1. Full-Bleed Obsidian Hero with Live 12-Harmonic-Wave Interactive Background */}
      <section className="relative isolate min-h-[500px] overflow-hidden border-b border-white/10 sm:min-h-[560px]">
        {/* Interactive WebGL/Canvas 3D Harmonic Wave Field Background */}
        {heroLive ? (
          <iframe
            ref={heroIframeRef}
            src="/dinggao/12-harmonic-wave/index.html"
            title="3D 諧振微點波場互動背景"
            onLoad={() => postSpeedToFrame(heroIframeRef.current, speed)}
            className="absolute inset-0 h-full w-full border-0 opacity-85"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.16),_rgba(5,8,17,0.98)_65%)]" />
        )}

        {/* Optical radial vignette so typography stays razor-sharp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#050811]/70 via-[#050811]/35 to-[#050811]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,rgba(5,8,17,0.78)_100%)]"
        />

        {/* Floating Hero Content */}
        <div className="pointer-events-none relative z-10 mx-auto flex max-w-6xl flex-col justify-between px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          <div className="pointer-events-auto liquid-glass-surface max-w-3xl rounded-3xl p-6 sm:p-9">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBBF24]/35 bg-[#F59E0B]/15 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#FDE68A]">
                <Sparkles className="h-3.5 w-3.5 text-[#FBBF24]" />
                LIQUID GLASS ATELIER · 12 MIT 元件全收錄
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-sky-200">
                WebGL2 SDF · 60 FPS
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[44px] lg:leading-[1.15]">
              液態玻璃光學美學與
              <span className="bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#38BDF8] bg-clip-text text-transparent">
                精密觸感實驗室
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              為 <strong className="font-semibold text-white">HKQS Pulse｜港測脈搏</strong> 打造的高階 Liquid Glass 互動展廳，完整收錄定稿 Dinggao UI 全套{" "}
              <span className="font-mono font-semibold text-[#FBBF24]">01–12</span>{" "}
              款零外部依賴、60fps 原生 WebGL2 光學折射與 Canvas 3D 精密儀表元件。移動游標即可與後方 3D 微點波場互動，並於下方逐一實操每一款元件。
            </p>

            {/* Primary CTA Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#liquid-gallery"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] px-5 py-2.5 text-sm font-bold text-[#050811] shadow-[0_8px_24px_-4px_rgba(245,158,11,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
              >
                <span>探索全部 12 款互動元件</span>
                <ArrowDown className="h-4 w-4" />
              </a>

              <button
                type="button"
                onClick={() => setModalId("12-harmonic-wave")}
                className="liquid-glass-pill inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-sky-100 transition-all hover:border-[#38BDF8]/50 hover:bg-white/10 hover:text-white active:scale-[0.98]"
              >
                <Maximize2 className="h-4 w-4 text-[#38BDF8]" />
                <span>劇院模式欣賞 3D 波場</span>
              </button>

              <button
                type="button"
                onClick={() => setHeroLive((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white"
                title={heroLive ? "暫停背景波場以節省 GPU" : "啟用背景 3D 波場"}
              >
                {heroLive ? (
                  <>
                    <Pause className="h-3.5 w-3.5 text-[#FBBF24]" />
                    <span>暫停背景波場</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 text-emerald-400" />
                    <span>啟用背景波場</span>
                  </>
                )}
              </button>
            </div>

            {/* 4-column Architectural Spec Strip */}
            <div className="mt-7 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 sm:grid-cols-4">
              <div>
                <div className="font-mono text-xl font-bold text-[#FBBF24] tabular-nums">
                  12 款
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  原裝 MIT 互動元件
                </div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold text-[#38BDF8] tabular-nums">
                  7 組
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  WebGL2 光學折射著色器
                </div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold text-emerald-300 tabular-nums">
                  60 FPS
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  純原生單檔・零外部依賴
                </div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold text-slate-100 tabular-nums">
                  {speed.toFixed(1)}×
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  實時 DINGGAO_TUNE 速率
                </div>
              </div>
            </div>
          </div>

          {reducedMotion && (
            <div className="pointer-events-auto mt-4 inline-flex max-w-fit items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              <span>
                偵測到系統已開啟「減少動態效果」，已自動暫停首屏背景波場；你仍可手動點擊啟用或體驗下方元件。
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 2. Sticky Liquid Glass Control Bar */}
      <div
        id="liquid-gallery"
        className="sticky top-[57px] z-30 border-b border-white/10 bg-[#050811]/75 backdrop-blur-xl sm:top-[61px]"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {LIQUID_GLASS_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setSelectedCategory(cat.key)}
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-[0.98]",
                    active
                      ? "border border-[#FBBF24]/50 bg-[#F59E0B]/20 text-[#FDE68A] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                      : "border border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                  )}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Right: Studio Filter + Speed Control + Grid Mode */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Studio Tone Filter */}
            <div
              className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] p-0.5 text-[11px]"
              role="group"
              aria-label="篩選背景色調"
            >
              <button
                type="button"
                onClick={() => setSelectedStudio("all")}
                className={cn(
                  "rounded-full px-2.5 py-1 font-medium transition-colors",
                  selectedStudio === "all"
                    ? "bg-white/15 text-white"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                全色調
              </button>
              <button
                type="button"
                onClick={() => setSelectedStudio("dark")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-colors",
                  selectedStudio === "dark"
                    ? "bg-white/15 text-sky-200"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <Moon className="h-3 w-3" />
                暗房 (6)
              </button>
              <button
                type="button"
                onClick={() => setSelectedStudio("light")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-colors",
                  selectedStudio === "light"
                    ? "bg-white/15 text-amber-200"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <Sun className="h-3 w-3" />
                白幕 (6)
              </button>
            </div>

            {/* Live DINGGAO_TUNE Speed Selector */}
            <div
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px]"
              title="即時透過 DINGGAO_TUNE 調整全部 12 款元件動效速率"
            >
              <Gauge className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="hidden text-slate-400 sm:inline">速率</span>
              {SPEED_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setSpeed(preset.value)}
                  className={cn(
                    "rounded-full px-2 py-1 font-mono font-semibold transition-colors",
                    speed === preset.value
                      ? "bg-[#38BDF8]/25 text-[#7DD3FC]"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Layout Mode Switcher */}
            <div className="hidden items-center rounded-full border border-white/10 bg-white/[0.04] p-0.5 md:inline-flex">
              <button
                type="button"
                onClick={() => setLayoutMode("grid")}
                aria-label="雙欄畫廊模式"
                title="雙欄畫廊模式"
                className={cn(
                  "rounded-full p-1.5 transition-colors",
                  layoutMode === "grid"
                    ? "bg-white/15 text-[#FBBF24]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode("cinema")}
                aria-label="單欄劇院大圖模式"
                title="單欄劇院大圖模式"
                className={cn(
                  "rounded-full p-1.5 transition-colors",
                  layoutMode === "cinema"
                    ? "bg-white/15 text-[#FBBF24]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <Rows3 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Main 12-Component Liquid Glass Gallery */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#38BDF8]">
              INTERACTIVE OPTICAL EXHIBITION · 01 — 12
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
              全部互動元件實機展廳
              <span className="ml-2 font-mono text-sm font-normal text-slate-400">
                （顯示 {filteredItems.length} / {LIQUID_GLASS_ITEMS.length} 款）
              </span>
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            直接在畫面內點擊、拖曳或滑動滑鼠體驗；點擊右上角可進入全螢幕劇院模式。
          </p>
        </div>

        <div
          className={cn(
            "grid gap-6",
            layoutMode === "grid"
              ? "grid-cols-1 lg:grid-cols-2"
              : "grid-cols-1"
          )}
        >
          {filteredItems.map((item) => {
            const isLoaded = Boolean(loadedMap[item.id]);
            const nonce = reloadNonce[item.id] ?? 0;

            return (
              <article
                key={item.id}
                className="liquid-glass-card group flex flex-col overflow-hidden rounded-3xl"
              >
                {/* Card Top Architectural Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#FBBF24]/35 bg-[#F59E0B]/15 font-mono text-xs font-bold text-[#FDE68A]">
                      {item.number}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold tracking-tight text-white sm:text-[15px]">
                        {item.titleZh}
                      </h3>
                      <p className="font-mono text-[11px] text-slate-400">
                        {item.titleEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#7DD3FC]">
                      {item.engine}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                        item.studio === "dark"
                          ? "border-slate-600/60 bg-slate-900/90 text-slate-300"
                          : "border-white/30 bg-white/15 text-amber-100"
                      )}
                    >
                      {item.studio === "dark" ? (
                        <>
                          <Moon className="h-2.5 w-2.5 text-sky-300" />
                          暗房
                        </>
                      ) : (
                        <>
                          <Sun className="h-2.5 w-2.5 text-amber-300" />
                          白幕
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* Live Interactive Optical Stage */}
                <div className="p-3 sm:p-4">
                  <div
                    className={cn(
                      "relative overflow-hidden rounded-2xl border transition-all",
                      layoutMode === "cinema"
                        ? "h-[420px] sm:h-[520px]"
                        : "h-[330px] sm:h-[370px]",
                      item.studio === "dark"
                        ? "border-white/10 bg-[#050608] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                        : "border-white/25 bg-white shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)]"
                    )}
                  >
                    {/* Loading Shimmer */}
                    {!isLoaded && (
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 transition-opacity",
                          item.studio === "dark"
                            ? "bg-[#050608] text-slate-400"
                            : "bg-slate-50 text-slate-500"
                        )}
                      >
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#38BDF8]/30 border-t-[#38BDF8]" />
                        <span className="font-mono text-[11px]">
                          載入 {item.engine} 著色器…
                        </span>
                      </div>
                    )}

                    <iframe
                      key={`${item.id}-${nonce}`}
                      ref={(el) => {
                        iframeRefs.current[item.id] = el;
                      }}
                      src={item.src}
                      title={`${item.number} ${item.titleZh} (${item.titleEn})`}
                      loading="lazy"
                      onLoad={() => {
                        setLoadedMap((prev) => ({ ...prev, [item.id]: true }));
                        postSpeedToFrame(iframeRefs.current[item.id], speed);
                      }}
                      className={cn(
                        "h-full w-full border-0 transition-opacity duration-500",
                        isLoaded ? "opacity-100" : "opacity-0"
                      )}
                    />

                    {/* Floating Quick-Action Controls */}
                    <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleReloadCard(item.id)}
                        title="重新載入此元件動畫"
                        aria-label={`重新載入 ${item.titleZh}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#050811]/75 text-slate-200 backdrop-blur-md transition-all hover:border-[#FBBF24]/50 hover:bg-[#0B1120] hover:text-[#FBBF24]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setModalId(item.id)}
                        title="劇院全螢幕檢視"
                        aria-label={`劇院全螢幕檢視 ${item.titleZh}`}
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/15 bg-[#050811]/75 px-2.5 text-[11px] font-semibold text-slate-100 backdrop-blur-md transition-all hover:border-[#38BDF8]/60 hover:bg-[#0B1120] hover:text-[#7DD3FC]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">劇院全螢幕</span>
                      </button>

                      <a
                        href={item.src}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="於新分頁開啟原始獨立 HTML"
                        aria-label={`新分頁開啟 ${item.titleZh}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#050811]/75 text-slate-200 backdrop-blur-md transition-all hover:border-white/40 hover:bg-[#0B1120] hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    {/* Bottom-Left Subtle Interaction Hint Pill */}
                    <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-20">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#050811]/75 px-2.5 py-1 text-[10px] font-medium text-slate-200 backdrop-blur-md">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FBBF24]" />
                        {item.interactionHint}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Footer Details */}
                <div className="flex flex-1 flex-col justify-between gap-3 px-5 pb-5 pt-1">
                  <p className="text-xs leading-relaxed text-slate-300">
                    {item.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <span className="text-[11px] text-slate-400">
                      <strong className="font-semibold text-[#FBBF24]">
                        HKQS 應用概念：
                      </strong>
                      {item.qsUseCase}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      MIT · {item.slug}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* 4. Architectural MIT Attribution & Cross-Navigation Panel */}
        <section className="mt-14 liquid-glass-surface rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                OPEN SOURCE MIT LICENSE · 授權聲明
              </div>
              <h3 className="mt-2 text-lg font-bold text-white">
                Dinggao UI（定稿）12 款開源光學元件完整授權整合
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                本頁嵌入之 01–12 號互動光學元件均源自開源專案{" "}
                <a
                  href="https://github.com/VaneAi888/dinggao-ui"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#38BDF8] underline decoration-[#38BDF8]/40 underline-offset-4 hover:text-[#7DD3FC]"
                >
                  VaneAi888/dinggao-ui
                </a>
                （
                <a
                  href="https://dinggao.design"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-200 underline decoration-white/30 underline-offset-4 hover:text-white"
                >
                  dinggao.design
                </a>
                ），依{" "}
                <a
                  href="/dinggao/LICENSE.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-semibold text-[#FBBF24] underline decoration-[#FBBF24]/40 underline-offset-4 hover:text-[#FDE68A]"
                >
                  MIT License
                </a>{" "}
                條款使用並保留原版權聲明：
                <span className="font-mono text-slate-200">
                  Copyright (c) 2026 Vane (Dinggao · dinggao.design)
                </span>
                。本站僅收錄開源範圍內的 12 款 MIT 元件，不含任何付費 Pro 內容。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/radar"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-white transition-all hover:border-[#FBBF24]/50 hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#FBBF24]" />
                <span>返回今日情報雷達</span>
              </Link>
              <Link
                href="/indices"
                className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-4 py-2.5 text-xs font-semibold text-[#BAE6FD] transition-all hover:border-[#38BDF8] hover:bg-[#38BDF8]/20 hover:text-white"
              >
                <span>查看造價與薪金指數</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 mt-auto border-t border-white/10 bg-[#04070F] text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs sm:flex-row sm:px-6">
          <span className="font-medium text-slate-200">
            HKQS <span className="text-[#FBBF24]">Pulse</span>｜港測脈搏 — Liquid Glass 美學實驗室
          </span>
          <span>
            01–12 互動光學元件 · MIT License © 2026 Vane (Dinggao)
          </span>
        </div>
      </footer>

      {/* 5. Theater Fullscreen Liquid Glass Modal */}
      {modalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${modalItem.number} ${modalItem.titleZh} 劇院全螢幕`}
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/85 p-3 backdrop-blur-xl sm:p-6"
          onClick={() => setModalId(null)}
        >
          <div
            className="animate-modal-in liquid-glass-surface flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#FBBF24]/40 bg-[#F59E0B]/15 font-mono text-xs font-bold text-[#FDE68A]">
                  {modalItem.number}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">
                      {modalItem.titleZh}
                    </h3>
                    <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#7DD3FC]">
                      {modalItem.engine}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-400">
                    {modalItem.titleEn} · {modalItem.interactionHint}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Speed inside modal */}
                <div className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] sm:inline-flex">
                  {SPEED_PRESETS.map((preset) => (
                    <button
                      key={`modal-speed-${preset.value}`}
                      type="button"
                      onClick={() => setSpeed(preset.value)}
                      className={cn(
                        "rounded-full px-2 py-1 font-mono font-semibold transition-colors",
                        speed === preset.value
                          ? "bg-[#38BDF8]/25 text-[#7DD3FC]"
                          : "text-slate-400 hover:text-white"
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Prev / Next */}
                <button
                  type="button"
                  onClick={() => navigateModal(-1)}
                  title="上一款元件 (←)"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition-colors hover:border-white/35 hover:bg-white/10 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateModal(1)}
                  title="下一款元件 (→)"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition-colors hover:border-white/35 hover:bg-white/10 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                <a
                  href={modalItem.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-[#FBBF24]/50 hover:text-[#FDE68A]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">新分頁原檔</span>
                </a>

                <button
                  type="button"
                  onClick={() => setModalId(null)}
                  aria-label="關閉劇院模式"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 transition-colors hover:border-rose-400/50 hover:bg-rose-500/20 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Modal Live Stage */}
            <div
              className={cn(
                "relative h-[64vh] w-full sm:h-[72vh]",
                modalItem.studio === "dark" ? "bg-[#050608]" : "bg-white"
              )}
            >
              <iframe
                key={`modal-${modalItem.id}`}
                ref={modalIframeRef}
                src={modalItem.src}
                title={`${modalItem.number} ${modalItem.titleZh} 全螢幕互動`}
                onLoad={() => postSpeedToFrame(modalIframeRef.current, speed)}
                className="h-full w-full border-0"
              />
            </div>

            {/* Modal Bottom Info Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#050811]/90 px-5 py-3 text-xs text-slate-300">
              <span>{modalItem.description}</span>
              <span className="font-mono text-[11px] text-slate-400">
                鍵盤支援：← / → 切換元件 · ESC 關閉
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  CheckCheck,
  EyeOff,
  FileSearch,
  Newspaper,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { isContractAwardUpdate, UpdateCard } from "@/components/UpdateCard";
import { UpdateQuickDrawer } from "@/components/UpdateQuickDrawer";
import { useReadingState } from "@/lib/useReadingState";
import { SourceType, UpdateRecord } from "@/types/update";

type NewsFocusFilter = "all" | "awards" | "major" | "now" | "hk01";

interface RadarFeedClientProps {
  updates: UpdateRecord[];
  activeSource?: "all" | SourceType;
}

export function RadarFeedClient({
  updates,
  activeSource = "all",
}: RadarFeedClientProps) {
  const { readIds, savedIds, hydrated, markAsRead, toggleSaved, clearReadHistory } =
    useReadingState();

  const [onlySaved, setOnlySaved] = useState(false);
  const [hideRead, setHideRead] = useState(false);
  const [newsFocus, setNewsFocus] = useState<NewsFocusFilter>("all");
  const [drawerUpdateId, setDrawerUpdateId] = useState<string | null>(null);

  const newsItems = useMemo(
    () => updates.filter((u) => u.source_type === "news"),
    [updates]
  );

  const newsCounts = useMemo(() => {
    let awards = 0;
    let major = 0;
    let now = 0;
    let hk01 = 0;
    for (const u of newsItems) {
      if (isContractAwardUpdate(u)) awards += 1;
      else major += 1;
      if (u.doc_type === "Now 新聞") now += 1;
      if (u.doc_type === "香港01") hk01 += 1;
    }
    return { all: newsItems.length, awards, major, now, hk01 };
  }, [newsItems]);

  const showNewsFocusPills = activeSource !== "government" && newsItems.length > 0;

  const savedInCurrentList = useMemo(
    () => updates.filter((u) => savedIds.has(u.id)).length,
    [updates, savedIds]
  );

  const readInCurrentList = useMemo(
    () => updates.filter((u) => readIds.has(u.id)).length,
    [updates, readIds]
  );

  const visibleUpdates = useMemo(() => {
    return updates.filter((u) => {
      if (onlySaved && !savedIds.has(u.id)) return false;
      if (hideRead && readIds.has(u.id)) return false;
      if (showNewsFocusPills && newsFocus !== "all") {
        if (u.source_type !== "news") return false;
        if (newsFocus === "awards" && !isContractAwardUpdate(u)) return false;
        if (newsFocus === "major" && isContractAwardUpdate(u)) return false;
        if (newsFocus === "now" && u.doc_type !== "Now 新聞") return false;
        if (newsFocus === "hk01" && u.doc_type !== "香港01") return false;
      }
      return true;
    });
  }, [updates, onlySaved, hideRead, savedIds, readIds, showNewsFocusPills, newsFocus]);

  const activeDrawerIndex = useMemo(
    () => visibleUpdates.findIndex((u) => u.id === drawerUpdateId),
    [visibleUpdates, drawerUpdateId]
  );

  const activeDrawerUpdate =
    activeDrawerIndex >= 0 ? visibleUpdates[activeDrawerIndex] : null;

  const handleOpenQuickPeek = (update: UpdateRecord) => {
    markAsRead(update.id);
    setDrawerUpdateId(update.id);
  };

  const handleStepDrawer = (nextIdx: number) => {
    const target = visibleUpdates[nextIdx];
    if (!target) return;
    markAsRead(target.id);
    setDrawerUpdateId(target.id);
  };

  const newsFocusButtons: Array<{
    key: NewsFocusFilter;
    label: string;
    count: number;
    icon?: "trophy" | "news";
  }> = [
    { key: "all", label: activeSource === "news" ? "全部精選" : "全部情報", count: activeSource === "news" ? newsCounts.all : updates.length },
    { key: "awards", label: "工程中標", count: newsCounts.awards, icon: "trophy" },
    { key: "major", label: "重點工程", count: newsCounts.major, icon: "news" },
    { key: "now", label: "Now 新聞", count: newsCounts.now },
    { key: "hk01", label: "香港01", count: newsCounts.hk01 },
  ];

  return (
    <>
      {/* News Focus Sub-Filter Strip (Now 新聞 / 香港01 / 工程中標 / 重點工程) */}
      {showNewsFocusPills && (
        <div
          role="group"
          aria-label="重點新聞與工程中標快速篩選"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/80 bg-white/55 px-3.5 py-2.5 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.2)] backdrop-blur-xl"
        >
          <span className="mr-0.5 text-[11px] font-bold tracking-wide text-slate-600">
            新聞焦點：
          </span>
          {newsFocusButtons.map((btn) => {
            const active = newsFocus === btn.key;
            const isAwardBtn = btn.key === "awards";
            return (
              <button
                key={btn.key}
                id={`news-focus-${btn.key}-btn`}
                type="button"
                onClick={() => setNewsFocus(btn.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all active:scale-[0.98] ${
                  active
                    ? isAwardBtn
                      ? "border-amber-500/80 bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white shadow-[0_6px_16px_-6px_rgba(217,119,6,0.55)]"
                      : "border-[#0F172A] bg-gradient-to-b from-[#0F172A] to-[#070D19] text-[#FDE68A] shadow-[0_6px_16px_-6px_rgba(7,13,25,0.45)]"
                    : isAwardBtn
                    ? "border-amber-300/80 bg-amber-50/80 text-amber-900 hover:border-amber-400 hover:bg-amber-100/80"
                    : "border-white/85 bg-white/75 text-slate-700 hover:border-sky-300 hover:bg-white hover:text-[#0F172A]"
                }`}
              >
                {btn.icon === "trophy" && (
                  <Trophy className={`h-3.5 w-3.5 ${active ? "text-amber-100" : "text-[#D97706]"}`} />
                )}
                {btn.icon === "news" && (
                  <Newspaper className={`h-3.5 w-3.5 ${active ? "text-[#FDE68A]" : "text-[#0284C7]"}`} />
                )}
                {btn.label}
                <span className="font-mono text-[11px] tabular-nums opacity-85">
                  ({btn.count})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Local Reading Productivity Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="filter-saved-updates-btn"
            type="button"
            onClick={() => setOnlySaved((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-xl transition-all active:scale-[0.98] ${
              onlySaved
                ? "border-amber-400/80 bg-amber-100/80 text-amber-950 shadow-[0_6px_18px_-6px_rgba(217,119,6,0.35)]"
                : "border-white/85 bg-white/60 text-slate-700 shadow-sm hover:border-amber-300 hover:bg-white/85 hover:text-[#0F172A]"
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${
                onlySaved ? "fill-[#D97706] text-[#D97706]" : "text-[#D97706]"
              }`}
            />
            僅看收藏
            <span className="font-mono text-[11px] tabular-nums opacity-85">
              ({hydrated ? savedInCurrentList : 0})
            </span>
          </button>

          <button
            id="filter-unread-updates-btn"
            type="button"
            onClick={() => setHideRead((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-xl transition-all active:scale-[0.98] ${
              hideRead
                ? "border-sky-400/80 bg-sky-100/80 text-sky-950 shadow-[0_6px_18px_-6px_rgba(2,132,199,0.3)]"
                : "border-white/85 bg-white/60 text-slate-700 shadow-sm hover:border-sky-300 hover:bg-white/85 hover:text-[#0F172A]"
            }`}
          >
            <EyeOff className="h-3.5 w-3.5 text-[#0284C7]" />
            隱藏已讀
            {hydrated && readInCurrentList > 0 && (
              <span className="font-mono text-[11px] tabular-nums opacity-80">
                ({readInCurrentList})
              </span>
            )}
          </button>

          {hydrated && readInCurrentList > 0 && (
            <button
              type="button"
              onClick={clearReadHistory}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:bg-white/70 hover:text-[#0F172A]"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              清除已讀標記
            </button>
          )}
        </div>

        <p className="hidden text-[11px] font-medium text-slate-600 sm:block">
          提示：點擊「快速預覽」可在同頁直接翻閱四格 QS 分析（鍵盤 ← / → 切換）
        </p>
      </div>

      {/* Feed List */}
      <section aria-label="法例與技術更新清單" className="space-y-3.5">
        {visibleUpdates.length === 0 ? (
          <div className="lg-card rounded-3xl px-6 py-16 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-sky-200/80 bg-sky-50/80 text-[#0284C7]">
              <FileSearch className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              {onlySaved
                ? "暫時未有已收藏的法規或新聞"
                : hideRead
                ? "目前列表所有更新均已閱讀"
                : "找不到符合條件的更新項目"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {onlySaved
                ? "點擊卡片右上角的書籤圖示，即可收藏重要通告留待開會或投標跟進。"
                : hideRead
                ? "你可以關閉「隱藏已讀」或清除已讀標記重新檢視全部內容。"
                : "請嘗試更改搜尋關鍵字、放寬新聞焦點或工種篩選條件。"}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {(onlySaved || hideRead || newsFocus !== "all") ? (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => {
                    setOnlySaved(false);
                    setHideRead(false);
                    setNewsFocus("all");
                  }}
                >
                  顯示全部項目
                </Button>
              ) : (
                <Link href="/radar">
                  <Button type="button" variant="default" size="sm">
                    重設所有篩選條件
                  </Button>
                </Link>
              )}
            </div>
          </div>
        ) : (
          visibleUpdates.map((update) => (
            <UpdateCard
              key={update.id}
              update={update}
              isRead={hydrated && readIds.has(update.id)}
              isSaved={hydrated && savedIds.has(update.id)}
              onQuickPeek={handleOpenQuickPeek}
              onToggleSaved={toggleSaved}
              onOpenDetail={markAsRead}
            />
          ))
        )}
      </section>

      {/* Slide-Over Quick Peek Drawer */}
      <UpdateQuickDrawer
        update={activeDrawerUpdate}
        currentIndex={activeDrawerIndex}
        totalCount={visibleUpdates.length}
        isSaved={
          activeDrawerUpdate ? savedIds.has(activeDrawerUpdate.id) : false
        }
        onClose={() => setDrawerUpdateId(null)}
        onPrev={() => handleStepDrawer(activeDrawerIndex - 1)}
        onNext={() => handleStepDrawer(activeDrawerIndex + 1)}
        onToggleSaved={toggleSaved}
      />
    </>
  );
}

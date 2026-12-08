"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, CheckCheck, EyeOff, FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UpdateCard } from "@/components/UpdateCard";
import { UpdateQuickDrawer } from "@/components/UpdateQuickDrawer";
import { useReadingState } from "@/lib/useReadingState";
import { UpdateRecord } from "@/types/update";

interface RadarFeedClientProps {
  updates: UpdateRecord[];
}

export function RadarFeedClient({ updates }: RadarFeedClientProps) {
  const { readIds, savedIds, hydrated, markAsRead, toggleSaved, clearReadHistory } =
    useReadingState();

  const [onlySaved, setOnlySaved] = useState(false);
  const [hideRead, setHideRead] = useState(false);
  const [drawerUpdateId, setDrawerUpdateId] = useState<string | null>(null);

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
      return true;
    });
  }, [updates, onlySaved, hideRead, savedIds, readIds]);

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

  return (
    <>
      {/* Local Reading Productivity Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="filter-saved-updates-btn"
            type="button"
            onClick={() => setOnlySaved((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-xl transition-all active:scale-[0.98] ${
              onlySaved
                ? "border-[#FBBF24]/50 bg-[#F59E0B]/20 text-[#FDE68A] shadow-[0_6px_18px_-6px_rgba(245,158,11,0.45)]"
                : "border-white/20 bg-white/10 text-slate-200 hover:border-white/35 hover:bg-white/15 hover:text-white"
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${
                onlySaved ? "fill-[#FBBF24] text-[#FBBF24]" : "text-[#FBBF24]"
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
                ? "border-[#22D3EE]/55 bg-[#22D3EE]/20 text-[#A5F3FC] shadow-[0_6px_18px_-6px_rgba(34,211,238,0.4)]"
                : "border-white/20 bg-white/10 text-slate-200 hover:border-white/35 hover:bg-white/15 hover:text-white"
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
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
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              清除已讀標記
            </button>
          )}
        </div>

        <p className="hidden text-[11px] text-slate-300 sm:block">
          提示：點擊「快速預覽」可在同頁直接翻閱四格 QS 分析（鍵盤 ← / → 切換）
        </p>
      </div>

      {/* Feed List */}
      <section aria-label="法例與技術更新清單" className="space-y-3.5">
        {visibleUpdates.length === 0 ? (
          <div className="lg-card rounded-3xl px-6 py-16 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-cyan-300">
              <FileSearch className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-white">
              {onlySaved
                ? "暫時未有已收藏的法規或新聞"
                : hideRead
                ? "目前列表所有更新均已閱讀"
                : "找不到符合條件的更新項目"}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {onlySaved
                ? "點擊卡片右上角的書籤圖示，即可收藏重要通告留待開會或投標跟進。"
                : hideRead
                ? "你可以關閉「隱藏已讀」或清除已讀標記重新檢視全部內容。"
                : "請嘗試更改搜尋關鍵字、放寬部門或工種篩選條件。"}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {(onlySaved || hideRead) ? (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => {
                    setOnlySaved(false);
                    setHideRead(false);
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

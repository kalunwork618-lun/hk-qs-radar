"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("HKQS Pulse route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar activeSource="home" />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-[#D97706] ring-1 ring-amber-200">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[#0B1120]">
          載入頁面時發生暫時性錯誤
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          系統暫時無法讀取該頁資料，你可以點擊下方按鈕重新載入，或返回主頁繼續瀏覽。
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#0B1120] shadow-sm transition-all hover:bg-[#FBBF24] active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            重新載入
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 active:scale-[0.98]"
          >
            <Home className="h-4 w-4" />
            返回主頁
          </Link>
        </div>
      </main>
    </div>
  );
}

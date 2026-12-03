import Link from "next/link";
import { ArrowLeft, FileX2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";

export default function UpdateNotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar activeSource="detail" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <FileX2 className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          找不到此工程法例或技術更新項目
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          該連結可能已過期，或該項目編號尚未收錄於目前資料庫中。
        </p>
        <Link href="/" className="mt-6">
          <Button type="button">
            <ArrowLeft className="h-4 w-4" />
            返回 HKQS Pulse｜港測脈搏首頁
          </Button>
        </Link>
      </main>
    </div>
  );
}

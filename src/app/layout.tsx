import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_TC } from "next/font/google";
import { LiquidAuroraBackdrop } from "@/components/LiquidAuroraBackdrop";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansTc = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-tc",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "HKQS Pulse｜港測脈搏 — 香港工程法規與造價情報雷達",
    template: "%s | HKQS Pulse｜港測脈搏",
  },
  description:
    "每日自動追蹤香港屋宇署（BD PNAP / PNRC）、發展局（DEVB TC(W) 工務技術通告）、香港公務工程招標地圖及多媒體建造業新聞，提供香港工料測量師（QS）實戰造價、標書與 VO 合約風險分析。",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-Hant-HK"
      className={`${inter.variable} ${notoSansTc.variable} ${jetbrainsMono.variable}`}
    >
      <body className="relative min-h-screen bg-[#DCE8FA] font-sans text-slate-900 antialiased selection:bg-[#0284C7]/20 selection:text-[#0F172A]">
        <LiquidAuroraBackdrop />
        {children}
      </body>
    </html>
  );
}

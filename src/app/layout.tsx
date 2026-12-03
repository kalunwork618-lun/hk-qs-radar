import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_TC } from "next/font/google";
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
    default: "HK QS Radar | 香港工程法例與技術更新雷達",
    template: "%s | HK QS Radar",
  },
  description:
    "每日自動追蹤香港屋宇署（BD PNAP / PNRC）、發展局（DEVB TC(W) 工務技術通告）及香港建造業新聞，提供香港工料測量師（QS）實戰造價、標書與 VO 合約風險分析。",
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
      <body className="min-h-screen bg-slate-50/70 font-sans text-slate-900 antialiased selection:bg-slate-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}

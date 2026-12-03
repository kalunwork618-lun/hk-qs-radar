import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "var(--font-noto-tc)",
          "Inter",
          "'Noto Sans TC'",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "'JetBrains Mono'",
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
      },
      colors: {
        harbour: {
          950: "#0B1120", // Top Navbar / Hero 深海維港藍背景
          900: "#0F172A", // 深色卡片 / Footer 背景
          800: "#1E293B", // 次要容器 / 深色邊框
          700: "#334155", // 分隔線
        },
        gold: {
          300: "#FDE047",
          400: "#FBBF24", // 脈搏金 / Pro 會員徽章 / 高亮標籤
          500: "#F59E0B", // 主要 CTA 按鈕底色
          600: "#D97706", // 淺色背景文字強調色
        },
        blueprint: {
          200: "#BAE6FD",
          300: "#7DD3FC",
          400: "#38BDF8", // 藍圖天藍 / 政府部門標籤 / 連結高光
          600: "#0284C7",
        },
        surface: {
          50: "#F8FAFC", // 主內容閱讀區底色 (圖紙淺灰白)
          100: "#F1F5F9", // 卡片懸停底色
          200: "#E2E8F0", // 淺銀比例尺底色 / 表格邊框
        },
        signal: {
          emerald: "#10B981", // 今日新更新 / 合規通過狀態點
          amber: "#F59E0B", // 需注意成本影響標籤
          crimson: "#EF4444", // 緊急法例修訂警示標籤
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [],
};

export default config;

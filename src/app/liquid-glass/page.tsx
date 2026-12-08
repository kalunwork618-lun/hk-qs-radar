import type { Metadata } from "next";
import { LiquidGlassShowcaseClient } from "@/components/LiquidGlassShowcaseClient";

export const metadata: Metadata = {
  title: "Liquid Glass 液態玻璃美學實驗室｜HKQS Pulse",
  description:
    "HKQS Pulse 液態玻璃光學互動展廳，完整收錄 12 款 MIT 開源 WebGL2 液態玻璃折射、精密阻尼光學儀表與 3D 空間波場元件（Dinggao UI）。",
};

export default function LiquidGlassPage() {
  return <LiquidGlassShowcaseClient />;
}

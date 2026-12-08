"use client";

import { useEffect, useRef } from "react";

interface HarmonicWaveBackdropProps {
  className?: string;
  density?: "hero" | "banner";
}

/**
 * Pure Canvas 3D harmonic micro-dot wave field tuned in Victoria Harbour
 * Sapphire & Champagne Gold. Renders an ambient optical depth layer behind
 * dark obsidian Liquid Glass headers and hero sections.
 */
export function HarmonicWaveBackdrop({
  className = "",
  density = "hero",
}: HarmonicWaveBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let pointerX = 0.5;
    let pointerY = 0.5;
    let smoothX = 0.5;
    let smoothY = 0.5;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      if (nx >= -0.2 && nx <= 1.2 && ny >= -0.2 && ny <= 1.2) {
        pointerX = Math.max(0, Math.min(1, nx));
        pointerY = Math.max(0, Math.min(1, ny));
      }
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const cols = density === "hero" ? 34 : 28;
    const rows = density === "hero" ? 16 : 10;

    const renderFrame = (timeMs: number) => {
      const t = timeMs * 0.00085;
      smoothX += (pointerX - smoothX) * 0.06;
      smoothY += (pointerY - smoothY) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const focal = Math.min(width, height) * 1.15;
      const cx = width * (0.5 + (smoothX - 0.5) * 0.06);
      const cy = height * (density === "hero" ? 0.58 : 0.65);

      for (let r = 0; r < rows; r++) {
        const v = r / Math.max(1, rows - 1);
        const zDepth = 0.35 + v * 2.15;
        for (let c = 0; c < cols; c++) {
          const u = c / Math.max(1, cols - 1) - 0.5;
          const wave =
            Math.sin(u * 7.2 + t * 1.7 + v * 3.2) * 0.14 +
            Math.cos(v * 5.8 - t * 1.25 + u * 2.6) * 0.09;

          const worldX = u * 2.45;
          const worldY = 0.38 - v * 0.25 + wave;

          const scale = focal / (zDepth * focal * 0.55 + focal * 0.45);
          const sx = cx + worldX * width * 0.48 * scale;
          const sy = cy + worldY * height * 0.55 * scale;

          if (sx < -12 || sx > width + 12 || sy < -12 || sy > height + 12) {
            continue;
          }

          const dx = sx / width - smoothX;
          const dy = sy / height - smoothY;
          const dist = Math.hypot(dx, dy);
          const glow = Math.max(0, 1 - dist * 2.2);

          const depthAlpha = Math.max(0.1, 1 - v * 0.62);
          const radius = Math.max(0.9, (1.8 - v * 0.7) * scale + glow * 1.2);
          const alpha = Math.min(0.75, depthAlpha * (0.26 + glow * 0.48));

          // Warm amber-gold near pointer halo, sapphire/indigo elsewhere for light glass canvas
          if (glow > 0.34) {
            ctx.fillStyle = `rgba(217, 119, 6, ${alpha.toFixed(3)})`;
          } else if ((c + r) % 3 === 0) {
            ctx.fillStyle = `rgba(99, 102, 241, ${(alpha * 0.78).toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(2, 132, 199, ${(alpha * 0.85).toFixed(3)})`;
          }

          ctx.beginPath();
          ctx.arc(sx, sy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [density]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}

"use client";

/**
 * Full-viewport Liquid Glass Aurora Light Field (#0B1026 Midnight Sapphire +
 * #7C5CFF Aurora Violet + #22D3EE Optical Cyan + #F59E0B HKQS Pulse Gold).
 * Sits fixed behind all pages so every frosted glass card visibly refracts
 * luminous color depth with genuine Apple iOS 26 / Glassmorphism optics.
 */
export function LiquidAuroraBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0B1026]"
    >
      {/* Base midnight sapphire gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#14204A_0%,_#0B1026_55%,_#060919_100%)]" />

      {/* Vibrant Aurora Violet orb (top-left) */}
      <div className="lg-aurora-orb-1 absolute -left-24 -top-20 h-[520px] w-[520px] rounded-full bg-[#7C5CFF]/30 blur-[125px]" />

      {/* Optical Cyan orb (top-right) */}
      <div className="lg-aurora-orb-2 absolute -right-24 top-20 h-[500px] w-[500px] rounded-full bg-[#22D3EE]/25 blur-[130px]" />

      {/* Victoria Harbour Sapphire orb (center) */}
      <div className="lg-aurora-orb-3 absolute left-1/3 top-[42%] h-[540px] w-[620px] rounded-full bg-[#2563EB]/25 blur-[140px]" />

      {/* Warm Pulse Gold caustic orb (lower-left) */}
      <div className="lg-aurora-orb-2 absolute -left-16 bottom-12 h-[420px] w-[420px] rounded-full bg-[#F59E0B]/20 blur-[130px]" />

      {/* Violet-Cyan ribbon orb (bottom-right) */}
      <div className="lg-aurora-orb-1 absolute -right-16 -bottom-24 h-[480px] w-[520px] rounded-full bg-[#7C5CFF]/25 blur-[135px]" />

      {/* Subtle architectural hairline coordinate grid for glass refraction cues */}
      <div
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(148, 163, 184, 0.55) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />
    </div>
  );
}

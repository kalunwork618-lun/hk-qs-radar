"use client";

/**
 * Full-viewport Daylight Liquid Glass Aurora Light Field.
 * Saturated pastel-jewel Sky Azure (#38BDF8), Iridescent Lavender (#818CF8),
 * Champagne Gold (#FBBF24), and Glacier Mint (#2DD4BF) orbs over cool alabaster
 * sky (#DCE8FA) so every translucent white crystal card visibly refracts color.
 */
export function LiquidAuroraBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#DCE8FA]"
    >
      {/* Luminous daylight pearl-sky base gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#EFF6FF_0%,_#DCE8FA_52%,_#E5ECFA_100%)]" />

      {/* Vivid Glacier Cyan light pool (top-left) */}
      <div className="lg-aurora-orb-1 absolute -left-24 -top-20 h-[560px] w-[560px] rounded-full bg-[#38BDF8]/40 blur-[115px]" />

      {/* Iridescent Periwinkle-Violet ribbon (top-right) */}
      <div className="lg-aurora-orb-2 absolute -right-24 top-12 h-[540px] w-[540px] rounded-full bg-[#818CF8]/35 blur-[120px]" />

      {/* Warm Champagne-Gold sunbeam pool (upper-center / mid-right) */}
      <div className="lg-aurora-orb-3 absolute left-[42%] top-[32%] h-[500px] w-[560px] rounded-full bg-[#FBBF24]/30 blur-[125px]" />

      {/* Glacier Mint-Cyan light pool (lower-left) */}
      <div className="lg-aurora-orb-2 absolute -left-16 bottom-10 h-[480px] w-[500px] rounded-full bg-[#2DD4BF]/25 blur-[120px]" />

      {/* Soft Sapphire-Violet light pool (bottom-right) */}
      <div className="lg-aurora-orb-1 absolute -right-20 -bottom-24 h-[520px] w-[540px] rounded-full bg-[#60A5FA]/35 blur-[125px]" />

      {/* Crisp subtle architectural dot matrix to heighten optical refraction cues */}
      <div
        className="absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(30, 58, 138, 0.22) 1px, transparent 1px)",
          backgroundSize: "30px 30px",
        }}
      />
    </div>
  );
}

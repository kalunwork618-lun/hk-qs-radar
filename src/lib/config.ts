/**
 * Phase 2 Paywall Feature Toggle.
 *
 * Default: `false` (Phase 1 completely free & open).
 * When switched to `true` in Phase 2 (Supabase Auth + Stripe),
 * the 3 deep QS analysis cards on `/updates/[id]` will automatically
 * render with a blur overlay and membership upgrade prompt.
 */
export const IS_PAYWALL_ENABLED = false;

export const SITE_NAME = "HK QS Radar";
export const SITE_SUBTITLE = "香港工程法例與技術更新雷達";

export const STANDARD_TRADES = [
  "棚架",
  "地基",
  "混凝土",
  "防水",
  "機電",
  "安全",
  "Preliminaries",
  "合約管理",
  "MiC",
] as const;

/**
 * Phase 2 Paywall Feature Toggle.
 *
 * Default: `false` (Phase 1 completely free & open).
 * When switched to `true` in Phase 2 (Supabase Auth + Stripe),
 * the 3 deep QS analysis cards on `/updates/[id]` will automatically
 * render with a blur overlay and membership upgrade prompt.
 */
export const IS_PAYWALL_ENABLED = false;
export const SHOW_AUTH_NAV_BUTTONS = false;

export const SITE_NAME = "HKQS Pulse";
export const SITE_NAME_ZH = "港測脈搏";
export const SITE_TAGLINE = "香港工程法規與造價情報雷達";
export const SITE_FULL_TITLE = "HKQS Pulse｜港測脈搏 — 香港工程法規與造價情報雷達";

export const STANDARD_TRADES = [
  "工程中標",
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

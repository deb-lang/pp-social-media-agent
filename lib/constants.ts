// Brand constants — PLACEHOLDER VALUES.
// Replace via the brand discovery workflow in §3 of SOCIAL_AGENT_CLONE_SPEC.md.
// Every other lib + app file imports from here, so the API surface (exported
// names) must stay intact even when values change.

// ─── Content categories ──────────────────────────────────────
// 5 buckets reflecting the brand's content strategy. These become the
// content_category enum in Supabase, so changing them later requires a
// migration. See spec §3 step 4.
export const CONTENT_CATEGORIES = [
  "category_one",
  "category_two",
  "category_three",
  "category_four",
  "category_five",
] as const;
export type ContentCategory = (typeof CONTENT_CATEGORIES)[number];

export const POST_FORMATS = ["image", "carousel"] as const;
export type PostFormat = (typeof POST_FORMATS)[number];

// ─── Voice ───────────────────────────────────────────────────
// PLACEHOLDER. Replace with the full ~5K-token voice prompt derived from
// scraping the brand's existing content. See spec §3 step 2.
export const VOICE_SYSTEM_PROMPT = `You are a content writer for {{BRAND_NAME}}.

VOICE: [Replace with brand voice profile — tonal axis, do's, don'ts, audience archetype]

Write LinkedIn posts that match this voice exactly. Lead with one specific
number when you have one. Cut anything that sounds like marketing copy.`;

// ─── Approved stats ──────────────────────────────────────────
// PLACEHOLDER. Replace with hard numerical claims sourced from the brand.
// See spec §3 step 6. Each entry: { value, context, source? }.
export const CORE_STATS = [
  { value: "00%", context: "placeholder stat — replace with brand-specific data" },
] as const;

// ─── Hashtags ────────────────────────────────────────────────
export const HASHTAG_POOL = ["#YourBrand", "#YourIndustry"];

// ─── Image generation colors ─────────────────────────────────
// Used by the legacy SVG renderer (lib/image-generator.ts) if you keep it.
// The new Puppeteer template path uses lib/templates/tokens.ts instead.
export const IMAGE_COLORS = {
  // Dark variant
  darkBg: "#0F2540",
  cardDark: "#152C44",
  primary: "#5BB5BB",
  // Light variant
  lightGradTop: "#E8F9FA",
  lightGradBottom: "#C4EDF0",
  cardLight: "#FFFFFF",
  textDarkOnLight: "#0F2540",
  blurAccent: "#5BB5BB",
  textWhite: "#FFFFFF",
} as const;

// ─── Web UI palette ──────────────────────────────────────────
export const BRAND_COLORS = {
  primaryTeal: "#5BB5BB",
  darkNavy: "#0F2540",
  surfaceNavy: "#0B1F33",
  lightTeal: "#EDF9FC",
  extraTeal: "#188F8B",
  extraTealDark: "#16837F",
  iconColor: "#59B6BE",
} as const;

export const FONTS = {
  headingWeb: "Inter, system-ui, sans-serif",
  bodyWeb: "Inter, system-ui, sans-serif",
} as const;

// ─── Image dimensions ────────────────────────────────────────
export const IMAGE_SIZE = 1200;
export const CAROUSEL_SLIDE_WIDTH = 1080;
export const CAROUSEL_SLIDE_HEIGHT = 1350;

// ─── Scheduler ───────────────────────────────────────────────
// US federal holidays — adjust per locale.
export const US_HOLIDAYS_2026 = [
  "2026-01-01", "2026-01-19", "2026-02-16",
  "2026-05-25", "2026-06-19", "2026-07-03", "2026-07-04",
  "2026-09-07", "2026-10-13", "2026-11-11",
  "2026-11-26", "2026-12-25",
];

export const SCHEDULE_CONFIG = {
  timezone: "America/Los_Angeles",
  tuesdayHour: 9, // 9 AM PT default for Tue (image post day)
  thursdayHour: 10, // 10 AM PT default for Thu (carousel day)
} as const;

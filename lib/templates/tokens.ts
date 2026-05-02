// Design tokens — PLACEHOLDER VALUES.
// Replace via the brand discovery workflow in §3 step 3 of
// SOCIAL_AGENT_CLONE_SPEC.md. The exported names must stay intact;
// every template + lib/render-html.ts imports from here.

export const COLORS = {
  // Primary palette — replace with brand
  primary: "#5BB5BB",
  primaryDeep: "#3F9DA5",
  primaryLight: "#9ADDE0",

  // Headlines / text
  navy: "#0F2540",
  navy2: "#15314C",
  navyDeep: "#091B2E",
  navyInk: "#040E30",

  // Supporting
  blue: "#2885CE",
  blueDeep: "#005DA6",

  // Neutrals
  white: "#FFFFFF",
  surfaceLight: "#FBFFFF",
  surfaceTint: "#F3F8F8",
  surfaceWash: "#D8EDEE",
  surfaceMint: "#E3FFFF",
  mist: "#E9F9FA",

  // Greys
  grey50: "#F6F6F6",
  grey100: "#D9D9D9",
  grey300: "#CCCBCA",
  grey500: "#828282",
  grey600: "#787B8D",
  grey700: "#7B7C8F",
  grey900: "#333333",
  black: "#000000",
} as const;

// Font-family values use SINGLE quotes inside so they can be safely embedded
// in inline `style="..."` attributes without breaking the HTML parser.
export const FONTS = {
  body: "'Inter', ui-sans-serif, system-ui, sans-serif",
  display: "'Inter', ui-sans-serif, system-ui, sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
} as const;

// Type scale (px). Replace with brand's scale.
export const FS = {
  displayXl: 90,
  displayL: 54,
  displayM: 40,
  displayS: 32,
  h1: 40,
  h2: 32,
  h3: 28,
  h4: 24,
  bodyXl: 22,
  bodyL: 18,
  bodyM: 16,
  bodyS: 14,
  caption: 12,
} as const;

export const RADII = {
  xs: 5, sm: 8, md: 10, lg: 12, xl: 20, "2xl": 28, pill: 999, hero: 50,
} as const;

export const SHADOWS = {
  card: "0 4px 26.9px 0 rgba(110, 110, 110, 0.10)",
  soft: "34.854px 29.626px 48.340px 0 rgba(51, 102, 255, 0.05)",
  ring: "0 0 0 1px rgba(15, 37, 64, 0.05)",
} as const;

// Standard canvas size for every template (1080×1080 for both static
// posts and carousel slides — LinkedIn's preferred ratio).
export const CANVAS = { width: 1080, height: 1080 } as const;

// Google Fonts URL — replace with the brand's actual font import URL.
export const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap";

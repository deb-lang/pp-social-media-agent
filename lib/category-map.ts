// Category → template mapping. Deterministic per (category, format).
// Tone rotation for templates with variants uses a hash of the run_id so
// consecutive posts vary without the agent having to track state.
//
// TODO: replace the switch case below to map your 5 brand-specific
// categories (lib/constants.ts::CONTENT_CATEGORIES) to templates. The
// 5 placeholders here use generic names — change them to match your
// actual category strings.

import type { ContentCategory, PostFormat } from "./constants";

export type StaticTemplateName = "static-quote" | "static-stat" | "static-insight";

export interface TemplatePick {
  template: StaticTemplateName;
  // tone for templates that have variants ("dark"|"teal"|"light" for quote;
  // "dark"|"light"|"split" for stat). Insight has no tone.
  tone?: "dark" | "teal" | "light" | "split";
}

// Cheap deterministic hash for tone rotation.
function hashIdx(seed: string, mod: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h) % mod;
}

const QUOTE_TONES = ["dark", "teal", "light"] as const;
const STAT_TONES = ["dark", "light", "split"] as const;

export function pickTemplate(
  category: ContentCategory,
  format: PostFormat,
  seed: string
): TemplatePick {
  if (format === "carousel") {
    // Carousels use the 5-slide flow directly via lib/templates/carousel.ts;
    // pickTemplate is only consulted for image posts.
    throw new Error("pickTemplate is for static images only — carousels use the 5-slide flow");
  }

  // PLACEHOLDER mapping — replace each case with your actual category.
  switch (category) {
    case "category_one":
      // e.g. stat-driven posts → rotate the 3 stat-template tones
      return { template: "static-stat", tone: STAT_TONES[hashIdx(seed, 3)] };
    case "category_two":
      // e.g. thought leadership → insight template (no tone)
      return { template: "static-insight" };
    case "category_three":
      // e.g. quote / customer voice → dark quote
      return { template: "static-quote", tone: "dark" };
    case "category_four":
      // e.g. lead magnet image variant → split stat
      return { template: "static-stat", tone: "split" };
    case "category_five":
      // e.g. flagship product mention → light/teal quote
      return {
        template: "static-quote",
        tone: QUOTE_TONES[hashIdx(seed + "alt", 2) + 1],
      };
  }
}

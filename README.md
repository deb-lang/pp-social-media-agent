# Social Agent — Brand-Agnostic Template

An autonomous LinkedIn content agent: generates posts twice a month via Claude Opus, drops them in a review queue with a custom-design login gate, publishes to LinkedIn through Publer, pulls back analytics daily, recommends what to make next, and sends a Monday digest to Slack.

This repo is a **brand-agnostic starter**. All brand-specific values (voice prompt, palette, typography, content categories, visual templates, blocked phrases, brand domain) have been replaced with placeholders. Customize them via the discovery workflow below.

---

## Quickstart

### 1. Hand this entire folder + `SOCIAL_AGENT_CLONE_SPEC.md` to Claude Code

Open a fresh Claude Code session at the project root and paste:

```
Read SOCIAL_AGENT_CLONE_SPEC.md cover-to-cover.

Build the autonomous LinkedIn social agent for the brand at [BRAND_URL].
The brand's display name is [BRAND_NAME]. You have no prior context on
this brand — derive everything from the URL by running the discovery
workflow in §3 of the spec.

Ship in the order described in the spec. Show me each discovery output
(voice, palette, typography, categories, templates) for approval before
writing code.
```

The spec walks Claude through scraping the brand URL, proposing a voice profile, palette, typography, 5 content categories, and 8 visual templates — pausing for your approval at each step.

### 2. Files Claude will customize per brand

These were either replaced with placeholders or have prominent `TODO:` comments. You don't need to edit them by hand — Claude does it during discovery — but here's the inventory:

| Path | What needs replacing |
|---|---|
| `lib/constants.ts` | `VOICE_SYSTEM_PROMPT`, `CORE_STATS`, `CONTENT_CATEGORIES`, `HASHTAG_POOL`, palette refs |
| `lib/templates/tokens.ts` | `COLORS`, `FONTS`, `GOOGLE_FONTS_HREF` (design tokens used by every template) |
| `lib/templates/*.ts` | The 8 visual templates (3 stat / 3 quote / 1 insight / 5-slide carousel) |
| `lib/category-map.ts` | Category → template mapping (uses placeholder `category_one..five`) |
| `lib/compliance-checker.ts` | Blocked-phrase regex patterns (currently healthcare/pharma — replace per industry) |
| `lib/utm.ts` | Brand domain regex (line 50; replace `yourbrand.com`) |
| `app/globals.css` | CSS color variables for the dashboard chrome |
| `app/login/page.tsx` | Brand name in the eyebrow + alt text |
| `public/logo.png`, `favicon.ico`, `og-image.png` | Brand assets (currently empty — drop yours in) |
| `supabase/migrations/20260424000000_init.sql` | `content_category` enum values (lines 4-10; must match `CONTENT_CATEGORIES`) |

The spec's §14 has the full reuse-vs-replace map.

---

## Stack

| Layer | Tech | Notes |
|---|---|---|
| Framework | Next.js 16 (App Router) | Read `node_modules/next/dist/docs/` first — APIs may differ from training data |
| Hosting | Vercel Pro (Fluid Compute) | `maxDuration` up to 800 s. Crons in `vercel.json` |
| DB | Supabase (Postgres + Storage) | 5 tables · 1 storage bucket (`post-assets`) |
| Text generation | Anthropic Claude Opus 4.7 (`claude-opus-4-7`) | Prompt caching on the brand voice prefix; structured output via Zod |
| Image rendering | `puppeteer-core` + `@sparticuz/chromium` | HTML templates → PNG. **No image-generation model used** |
| Scheduler | Publer Business plan API | LinkedIn image + PDF carousel posts |
| Slack | Incoming Webhook | Block Kit messages |
| Plagiarism | Google Custom Search (optional) | Gracefully no-ops if env vars unset |
| Gate | HTTP-only cookie + HMAC-signed session | Custom `/login` page + middleware |

---

## Required env vars

Copy `.env.local.example` → `.env.local`, then fill in your values. On Vercel, add each one under Settings → Environment Variables.

```
NEXT_PUBLIC_SUPABASE_URL          (public)
NEXT_PUBLIC_SUPABASE_ANON_KEY     (public)
SUPABASE_SERVICE_ROLE_KEY         (production only)
ANTHROPIC_API_KEY
PUBLER_API_KEY
PUBLER_WORKSPACE_ID
PUBLER_LINKEDIN_ACCOUNT_ID
SLACK_WEBHOOK_URL
CRON_SECRET
GATE_PASSWORD                     (your dashboard login password)
GATE_SESSION_SECRET               (random 32-byte hex; generate with `openssl rand -hex 32`)
NEXT_PUBLIC_APP_URL               (your live Vercel URL, set after first deploy)
DEV_MODE                          (true while testing — short-circuits Publer; false to publish for real)
GOOGLE_CSE_CX                     (optional)
GOOGLE_CSE_API_KEY                (optional)
```

---

## What ships running on day one

- `/login` — gated entry, animated logo, single password, 30-day cookie
- `/queue` — review queue, separate "Failed publishes · needs retry" section, Approve / Reject (with feedback) / Regenerate / Delete / Retry actions
- `/new-post` — manual single-post generator with custom context + reference URLs, post-generation action bar (Schedule / Post Now / Regenerate / Delete)
- `/calendar` — month grid of scheduled posts
- `/analytics` — Impressions + Engagement hero cards, Top performing posts leaderboard, Format / Category mix, **What to generate next** recommender panel
- `/history` — published posts
- `/settings` — integration health cards (clickable to verify), manual triggers, pipeline overview
- `/api/generate` — bi-monthly cron (1st + 15th, 8 AM PT)
- `/api/analytics/sync` — daily-weekday cron (10 AM PT)
- `/api/analytics/digest` — Monday Slack digest with top 3 + recommender output
- `/api/recycle/scan` — monthly evergreen-recycle cron

---

## Operating principles

The Claude Code session reading this should:

1. **Never assume** — derive every brand-specific value from the brand URL via §3 of the spec. Don't fabricate the voice or palette.
2. **Run discovery first** — get the user's approval on voice, palette, categories, and templates before writing any code.
3. **Smoke in `DEV_MODE=true`** for at least 24 hours before flipping to live publishing. The Publer integration has wiring quirks worth catching with no real LinkedIn fire.
4. **Show every PNG** during template iteration. Visual review is the only way to catch design drift.
5. **Set the recommender gates conservatively** (default: N ≥ 5 / 50 impressions / 90-day window). Better to say "need more data" for a month than recommend on noise.
6. **Confirm every external integration is reachable** before scheduling crons. The `/api/health` endpoint is the canonical check; the integration cards on `/settings` are the visual one.

See `SOCIAL_AGENT_CLONE_SPEC.md` for the full spec, end-to-end pipeline, schema, and verification checklist.

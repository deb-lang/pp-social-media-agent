# Social Agent Clone Spec — bootstrap an autonomous LinkedIn agent for any brand

A self-contained spec a fresh Claude Code session can use to scaffold this entire system end-to-end. **The reading agent has zero prior context** — every brand-specific detail is derived from the brand URL the user provides. Framework code that's non-obvious to reinvent is embedded verbatim in §16.

---

## 0 · Quick-start prompt

Paste this into a fresh Claude Code session at the root of an empty repo (replace the bracketed values):

```
Read SOCIAL_AGENT_CLONE_SPEC.md cover-to-cover.

Build the autonomous LinkedIn social agent for the brand at [BRAND_URL].
The brand's display name is [BRAND_NAME]. You have no prior context on
this brand — derive everything from the URL by running the discovery
workflow in §3 of the spec.

Stack: Next.js 16 App Router, Supabase, Anthropic Claude Opus 4.7,
puppeteer-core + @sparticuz/chromium for image rendering, Publer for
LinkedIn scheduling, Slack webhook for notifications, Google Custom
Search for plagiarism (optional).

Deploy target: Vercel Pro. The cron schedule fires twice a month to
generate posts; a daily weekday cron syncs analytics; a Monday cron
sends the digest; a monthly cron scans for recyclable posts.

Ship in this order:
  1. Run §3 brand discovery — show me each proposal (voice, palette,
     typography, categories, templates) for approval before writing
     code
  2. Scaffold Next.js + Supabase migrations (§4)
  3. Implement framework files (use §16 verbatim — do not rewrite)
  4. Implement brand-specific files based on the discovery output
  5. Implement API routes per §5 + UI components per §7-9
  6. Wire env vars (§11), deploy to Vercel (§12)
  7. Verify /api/health passes
  8. Smoke-test with DEV_MODE=true (§13)
  9. Flip DEV_MODE=false and ship the first real post

Ask me before any non-trivial assumption. Show me each file you intend
to create before writing it the first time, so I can correct course.
```

---

## 1 · What gets built

An autonomous LinkedIn content agent that:

- Generates 2 posts twice a month (configurable cron)
- Drops them into a review queue (`/queue`) for human approval
- Publishes via Publer to a LinkedIn Company Page on approval
- Pulls back per-post analytics daily on weekdays
- Recommends what category to generate next based on what's working (with strict reliability gates so it never recommends on noisy data)
- Sends a Monday Slack digest with top 3 performers + recommender output
- Recycles high-performing evergreen posts after 90 days

**Brand discipline**: voice prompt, color palette, typography, content categories, and 8 visual templates are all derived from one brand URL. Cloning for a new brand = reusing the framework + replacing 8 brand-specific files.

---

## 2 · Tech stack

| Layer | Tech | Notes |
|---|---|---|
| Framework | Next.js 16 (App Router; `"use client"` for interactive pages) | Read `node_modules/next/dist/docs/` before writing route code — APIs and conventions may differ from your training data. |
| Hosting | Vercel Pro (Fluid Compute) | Function `maxDuration` up to 800s. Crons configured in `vercel.json`. |
| DB | Supabase (Postgres + Storage) | 5 tables · 1 storage bucket (`post-assets`). Service-role key for server routes. |
| Text generation | Anthropic Claude Opus 4.7 (`claude-opus-4-7`) | `messages.parse` with Zod schema, prompt caching on a ~5K-token brand voice prompt, optional thinking. |
| Image rendering | `puppeteer-core` + `@sparticuz/chromium` | Renders HTML templates to 1080×1080 PNG. **No image-generation model is used** — these are HTML screenshots. |
| Scheduler | Publer Business plan API | Schedules image + carousel-PDF posts to LinkedIn. |
| Slack | Incoming Webhook | Block Kit messages. |
| Plagiarism | Google Custom Search Engine API | Optional, gracefully no-ops if env vars missing. |
| Analytics | Publer's `/analytics/{accountId}/post_insights` | Returns impressions, engagement_rate, likes, comments, shares, link_clicks, follower_delta. |

**Packages to install:**

```
next@16
react@19 react-dom@19
@anthropic-ai/sdk
@supabase/supabase-js
puppeteer-core @sparticuz/chromium
pdf-lib
zod
sonner   # toasts
swr      # client-side data fetching
date-fns date-fns-tz
recharts # for analytics
cheerio  # for the brand scraper / resource scraper
```

In `next.config.ts`, add to `serverExternalPackages`:
```
['puppeteer-core', '@sparticuz/chromium', 'pdf-lib']
```

---

## 3 · Brand discovery workflow (run when given a brand URL)

The first thing the reading agent does after this spec. **Goal**: replace ~8 brand-specific files without asking the user 30 questions. Show each step's output to the user for approval before moving on.

### Step 1 — Scrape the URL

`fetch(brandUrl)`, parse with cheerio, extract:
- Page title + meta description (first-cut value prop)
- Computed CSS variables (look for `--*-color`, `--font-*`, `--brand-*`)
- All `<link rel="stylesheet">` URLs → fetch each, extract `:root { --... }`
- Visible H1, H2, H3 + body copy from the homepage
- Pricing / about / product / customer-stories pages if linked from nav
- Any visible numerical claims ("X% improvement", "$Y saved", etc.)

### Step 2 — Propose voice profile

Send scraped text to Claude Opus 4.7 with a system prompt: *"Read the following copy from {brand} and infer the brand voice. Output: tonal axis (formal↔casual, evidence-led↔aspirational, dense↔punchy), 5 do's and 5 don'ts, 3 example openers the brand would use, the audience archetype, and 2 phrases the brand would never use."*

Save to `brand/voice-profile.md`. **Show it to the user for approval.**

### Step 3 — Propose color palette + typography

From the scraped CSS, extract:
- Primary brand color (most-used non-grey hex)
- Secondary / accent (second most used)
- Background neutrals (whites, near-whites, light tints)
- Headline font + body font (look at `font-family` declarations on `h1`/`h2` and `body`)
- Webfont URLs (Google Fonts, Adobe Fonts) if present

If the site has no obvious palette (e.g. plain Tailwind defaults), ask the user.

Save to `brand/design-tokens.md`. **Show for approval.**

### Step 4 — Propose 5 content categories

Read scraped about/product/blog content and propose 5 content buckets that map to the brand's actual value props. Categories are domain-specific — there's no default list. Examples of how different brand archetypes might bucket:

- **A B2B SaaS** might use: `customer_story`, `benchmark_stat`, `integration_announcement`, `hot_take`, `product_tip`
- **A DTC e-commerce brand** might use: `behind_the_scenes`, `customer_review`, `founder_story`, `new_drop`, `comparison`
- **A healthcare B2B vendor** might use: `stat_post`, `thought_leadership`, `missing_middle`, `lead_magnet`, `flagship_product`
- **A dev-tools company** might use: `release_note`, `migration_guide`, `benchmark`, `community_highlight`, `founder_letter`

The 5 you propose must be **verbs of the brand's content strategy**, not generic ("news", "updates" → too vague). Save to `brand/categories.md`. **Show for approval.**

These 5 strings become the `content_category` enum in Supabase — they're load-bearing.

### Step 5 — Propose 8 visual templates

Generate HTML/CSS for 8 templates at 1080×1080:
- 3 stat variants (dark / light / split background)
- 3 quote variants (dark / accent / light)
- 1 insight (eyebrow + 3-bullet metric grid)
- 5-slide carousel sequence (Cover · Problem · Stat · Mechanism · CTA)

Use the proposed colors + typography. Render each with mock data via Puppeteer to a `smoke-output/` folder, view each PNG, and iterate until they match the brand's design language. Common adjustments: increase header weight, swap accent gradient direction, tighten/loosen line-height, adjust corner radii.

Save the 8 modules to `lib/templates/*.ts`. **Show all 8 PNGs to the user for approval before committing.**

### Step 6 — Build core stats list

Search the scraped pages for hard numerical claims. Extract 5–10 stats with their context. Save to `lib/constants.ts::CORE_STATS` as `[{ value: "68%", context: "of users say X", source: "..." }, ...]`. If the site has zero quantitative claims, surface this gap explicitly and ask the user to provide a stats list — the agent's voice depends on stat-led openers.

### Step 7 — Commit `brand/` folder

Files to write:
- `brand/voice-profile.md` (from Step 2)
- `brand/design-tokens.md` (from Step 3)
- `brand/categories.md` (from Step 4)
- `brand/positioning.md` (one-pager: who, for whom, vs what alternative)
- `brand/audience.md` (ICPs, decision triggers)
- `brand/competitors.md` (3-5 competitors, what they do, how the brand differs)
- `brand/keyword-plan.md` (initial pillars; can stay light)
- `brand/learnings.md` (empty placeholder for what's working/not)
- `brand/assets.md` (logo paths, OG image, favicon)

---

## 4 · Database schema

Two migration files. Run via `supabase db push` or paste into the Supabase SQL editor.

### 4.1 — `001_init.sql`

4 enums:

```sql
create type content_category as enum (
  -- 5 values from §3 Step 4
  'CATEGORY_1','CATEGORY_2','CATEGORY_3','CATEGORY_4','CATEGORY_5'
);
create type post_format as enum ('image', 'carousel');
create type post_status as enum ('pending_review', 'approved', 'rejected', 'scheduled', 'published', 'failed');
create type platform as enum ('linkedin', 'twitter', 'facebook');
```

5 tables (full DDL):

```sql
create table posts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),

  category content_category not null,
  format post_format not null,
  caption text not null,
  hashtags text[] not null,

  stat_value text,
  stat_source text,
  stat_url text,
  stat_verified boolean default false,

  lead_magnet_title text,
  lead_magnet_url text,

  image_url text,
  carousel_pdf_url text,
  carousel_slide_previews jsonb,

  status post_status default 'pending_review',
  rejection_feedback text,
  rejection_count int default 0,
  approved_at timestamptz,
  approved_by text,

  scheduled_for timestamptz,
  platform platform default 'linkedin',

  publer_post_id text,
  publer_job_id text,
  published_at timestamptz,

  impressions int,
  engagement_rate decimal(5, 2),
  likes int,
  comments int,
  shares int,
  link_clicks int,
  follower_delta int,
  analytics_updated_at timestamptz,

  generation_run_id uuid
);

create index posts_status_idx on posts (status);
create index posts_scheduled_for_idx on posts (scheduled_for);
create index posts_category_idx on posts (category);
create index posts_created_at_idx on posts (created_at desc);
create index posts_publer_post_id_idx on posts (publer_post_id) where publer_post_id is not null;

create table generation_runs (
  id uuid primary key default gen_random_uuid(),
  triggered_at timestamptz default now(),
  trigger_type text not null,                  -- 'cron' | 'manual'
  posts_generated int default 0,
  status text default 'in_progress',           -- 'in_progress' | 'completed' | 'failed'
  error_message text,
  completed_at timestamptz
);
create index generation_runs_triggered_at_idx on generation_runs (triggered_at desc);

alter table posts
  add constraint posts_generation_run_fk
  foreign key (generation_run_id) references generation_runs (id) on delete set null;

create table content_sources (
  id uuid primary key default gen_random_uuid(),
  scraped_at timestamptz default now(),
  source_url text not null unique,
  title text,
  description text,
  content_type text,
  published_date date,
  raw_content text
);
create index content_sources_content_type_idx on content_sources (content_type);

create table external_stats (
  id uuid primary key default gen_random_uuid(),
  found_at timestamptz default now(),
  stat_value text not null,
  stat_context text not null,
  source_name text not null,
  source_url text,
  publication_date date,
  topic_tags text[],
  used_in_post_id uuid references posts (id) on delete set null,
  used_at timestamptz
);
create index external_stats_used_in_post_idx on external_stats (used_in_post_id);
create index external_stats_topic_tags_idx on external_stats using gin (topic_tags);

create or replace function touch_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;
create trigger posts_updated_at before update on posts
  for each row execute function touch_updated_at();
```

### 4.2 — `002_v2.sql` — quality gates + audit + recycling

```sql
create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  action text not null,
  post_id uuid references posts (id) on delete set null,
  performed_by text,
  details jsonb,
  ip_address text
);
create index if not exists audit_log_post_id_idx on audit_log (post_id);
create index if not exists audit_log_action_idx on audit_log (action);
create index if not exists audit_log_created_at_idx on audit_log (created_at desc);

create table if not exists social_accounts (
  id uuid primary key default gen_random_uuid(),
  platform platform not null,
  account_name text,
  account_id text not null,
  is_active boolean default true,
  created_at timestamptz default now()
);
create index if not exists social_accounts_platform_idx on social_accounts (platform);

alter table posts add column if not exists utm_campaign text;
alter table posts add column if not exists stat_verification_note text;
alter table posts add column if not exists originality_score int;
alter table posts add column if not exists plagiarism_flags jsonb;
alter table posts add column if not exists compliance_status text default 'pending';
alter table posts add column if not exists compliance_issues jsonb;
alter table posts add column if not exists schedule_override boolean default false;
alter table posts add column if not exists published_url text;
alter table posts add column if not exists is_recycled boolean default false;
alter table posts add column if not exists recycled_from_post_id uuid references posts (id) on delete set null;

create index if not exists posts_recycled_from_idx on posts (recycled_from_post_id) where recycled_from_post_id is not null;
create index if not exists posts_compliance_status_idx on posts (compliance_status);

alter table external_stats add column if not exists verified boolean default false;
```

### 4.3 — Storage bucket

Single public bucket `post-assets` for PNGs + carousel PDFs + slide preview PNGs.

---

## 5 · Routes (every endpoint)

```
GET  /                        Dashboard home (next-scheduled card, recent activity)
GET  /queue                   Review queue (pending posts)
GET  /queue/[id]              Single post detail + audit trail
GET  /new-post                Manual single-post generator (custom context + reference URLs)
GET  /calendar                Month grid of scheduled posts
GET  /history                 All published posts
GET  /analytics               Performance dashboard + recommender panel
GET  /settings                Integration health + manual triggers + cron config

POST /api/generate            Cron entry: bi-monthly batch (2 posts)
POST /api/posts/manual        Manual single-post generate (body: { context, reference_urls?, category?, format })
POST /api/posts/batch-approve Approve multiple posts at once
GET  /api/posts               List posts (filters: status, category, format, run_id)
GET  /api/posts/[id]          Single post + audit trail
POST /api/posts/[id]/approve  Approve + Publer schedule. Body: { post_now?: boolean }
POST /api/posts/[id]/reject   Reject + queue regenerate. Body: { feedback }
POST /api/posts/[id]/regenerate  Force regenerate. Body: { feedback }
PATCH /api/posts/[id]/schedule  Override scheduled_for. Body: { scheduled_for: ISO }
POST /api/posts/[id]/delete   Hard-delete (audit row preserved via ON DELETE SET NULL)

POST /api/scrape/resources    Refresh content_sources cache
POST /api/recycle/scan        Find evergreen 90+ days old, regenerate with fresh hook

POST /api/analytics/sync      Pull insights from Publer for all scheduled/published posts
GET  /api/analytics/summary   Aggregated metrics (totals, trend, by_category, by_format, best, worst)
GET  /api/analytics/calendar  Posts bucketed by day-of-month
GET  /api/analytics/recommend Recommender output (5 categories ranked + confidence)
POST /api/analytics/digest    Build + send weekly Slack digest. Query: ?placeholder=1 for preview

GET  /api/runs/[id]           Generation run status (used by manual generator polling)
GET  /api/audit               Audit log (filterable)
GET  /api/health              Liveness check (env vars + Supabase reachable)

POST /api/webhook/publer      Optional: Publer webhook for publish confirmations
```

All cron-triggered routes use `authorizeCron(req)` — accepts either `x-cron-secret: $CRON_SECRET` header or `Authorization: Bearer $CRON_SECRET`. Manual dashboard triggers (no header) are allowed.

---

## 6 · Cron schedules (`vercel.json`)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "crons": [
    { "path": "/api/generate",         "schedule": "0 16 1,15 * *" },
    { "path": "/api/analytics/sync",   "schedule": "0 18 * * 1-5" },
    { "path": "/api/analytics/digest", "schedule": "0 18 * * 1" },
    { "path": "/api/recycle/scan",     "schedule": "0 16 20 * *" }
  ]
}
```

| Cron | Cadence | Purpose |
|---|---|---|
| `/api/generate` | 1st + 15th, ~8 AM PT | Bi-monthly batch, generates 2 posts |
| `/api/analytics/sync` | Weekdays, ~10 AM PT | Pull Publer insights for every scheduled/published post |
| `/api/analytics/digest` | Mondays, ~10 AM PT | Slack digest: top 3 + recommender output |
| `/api/recycle/scan` | 20th of month, ~8 AM PT | Find 90+ day old high-performers, queue regeneration |

---

## 7 · Visual template system

**Canvas**: 1080×1080 px, `deviceScaleFactor: 2` in Puppeteer (retina output).

**8 templates**, all in `lib/templates/`:

| Template | Variants | Used for | Layout |
|---|---|---|---|
| `static-stat` | dark · light · split | Stat-driven posts | Big number + headline + source |
| `static-insight` | — | Thought leadership | Eyebrow + 3-bullet metric grid + emphasis line + source |
| `static-quote` | dark · accent · light | Quote / customer voice | Quote-mark eyebrow + pull-quote + author + role |
| `carousel-1` | — | Carousel slide 1 | Cover: eyebrow + title + subtitle |
| `carousel-2` | — | slide 2 | Problem: question + body + supporting stat |
| `carousel-3` | — | slide 3 | Stat: big number + headline + comparison bars |
| `carousel-4` | — | slide 4 | Mechanism: 3 numbered steps |
| `carousel-5` | — | slide 5 | CTA: title + body + button + URL |

**Files**:
- `lib/templates/tokens.ts` — design tokens (COLORS, FONTS, FS, RADII, SHADOWS, CANVAS, GOOGLE_FONTS_HREF). Filled in from §3 Step 3.
- `lib/templates/shared.ts` — `htmlDoc(body, opts)` HTML wrapper, `logo()`, `footerStrap()`
- `lib/templates/static-stat.ts` — `renderStaticStat(props)` returns HTML body string
- `lib/templates/static-insight.ts` — `renderStaticInsight(props)`
- `lib/templates/static-quote.ts` — `renderStaticQuote(props)`
- `lib/templates/carousel.ts` — 5 slide functions + `renderCarousel(slidePngs)` PDF compose
- `lib/templates/index.ts` — `renderTemplate(name, props)` dispatcher

**`lib/render-html.ts`** — see §16 for verbatim source. Handles browser singleton + font race + PDF compose.

**`lib/category-map.ts`** — `pickTemplate(category, format, runIndex)` returns `{name, defaultTone}`. Maps the 5 categories from §3 Step 4 to templates. Tone variants rotate via hash of (category, runIndex).

---

## 8 · The pipeline (10 steps)

When `/api/generate` fires:

1. **Scrape resources** — refresh `content_sources` from the brand's `/resources` or `/blog` index (non-fatal, 30 s cap)
2. **Stat finder** — Claude web-search for fresh external stats matching the brand's space, persist to `external_stats` (non-fatal, 60 s cap)
3. **Recommender check** — read 90-day published posts, run `rankCategories()`, build `performanceWeights` from high-confidence winners
4. **Pick categories** — `pickCategories(2, { performanceWeights })`. Hybrid score = LRU 40 % + perf 60 %. Always reserves ≥ 1 of N picks for a non-winner
5. **Assign formats** — deterministic from category (some categories favor carousel, others image)
6. **Audit log entry** — record `recommender_used`, weights, picks
7. **Build posts in parallel** — for each post: `buildOnePost({run_id, category, format, externalStats, recent})`. 5 min cap per post.
8. **`buildOnePost`**:
   - Fetch approved-stats + recent post summaries (dedup pressure)
   - Claude generation: `generateImagePostV2()` or `generateCarouselPostV2()` returns structured JSON
   - Compliance check (regex on caption — block on banned phrases, flag on warnings)
   - Originality review: 2nd Claude call scores 0–100, optionally rewrites if <60
   - Plagiarism check: Google CSE for verbatim copy hits
   - UTM injection: append `?utm_source=linkedin&utm_campaign=...` to the brand's own domain links only
   - Render: `renderTemplate(name, props)` → `renderHtmlToPng(html)` → `uploadImagePng()` to Supabase Storage
   - Carousel: 5 slides rendered in parallel, composed into single PDF via `pdf-lib`
   - Insert post row with `status="pending_review"`
9. **Slack notify** — `notifyReadyForReview({postCount, runId, categories})` with deep-link to `/queue`
10. **Update `generation_runs`** — status `completed` or `failed` with error_message

**Approval flow** (`/api/posts/[id]/approve`):
1. Fetch post (must be `pending_review` or `rejected`)
2. Compute `scheduled_for`: respect `schedule_override`, else `getNextSlot(format == 'carousel' ? 'thu' : 'tue')`. If body has `post_now: true`, set `now + 60 s`.
3. Mark `status="approved"`
4. Audit log entry
5. **DEV_MODE short-circuit**: if `process.env.DEV_MODE === "true"`, set `status="scheduled", publer_post_id="dev_mode_skipped"` and return. **No Publer call.**
6. Otherwise: upload media to Publer (`uploadMedia({url, type})`), schedule (`scheduleImagePost` or `scheduleCarouselPost`), poll `/job_status/{id}` for completion, persist `publer_post_id`, set `status="scheduled"`, Slack notify.

---

## 9 · Recommender + digest

### 9.1 — `lib/recommender.ts`

Pure function, no I/O. **Verbatim source in §16** — copy it. The reliability gates are non-obvious and the wording of `reasoning` strings ships in the Slack digest, so don't paraphrase.

Reliability gates (locked):
- 90-day rolling window
- N ≥ 5 posts AND ≥ 50 total impressions per category to be eligible
- N ≥ 10 posts to qualify as `confidence: "high"` (the only tier that influences cron)
- Last 30 days weight 2× in engagement-rate average; older posts 1×
- Insufficient categories return `confidence: "insufficient"` and surface explicit "need N more posts" copy

`highConfidenceWeights(rankings) => Record<Category, number>` — 0..1 weights normalized so top winner = 1.0. Used by `pickCategories`.

### 9.2 — `lib/slack.ts::notifyWeeklyDigest`

Block Kit message with three sections:
1. Header: `:bar_chart: Weekly digest · last 7 days`
2. Top 3 performers (engagement_rate desc) with `caption_first_line · category · format · impressions · engagement_rate · clicks · view-link`
3. "Generate next" — top 3 high-confidence winners with reasoning, OR an explanation when no category clears the gates

Action button → `/analytics`.

### 9.3 — `pickCategories` performance-weighted rotation

The default category rotation is least-recently-used (LRU) over the last 20 posts, with a 2-run cooldown on the lead-magnet-equivalent category. When `performanceWeights` is supplied:

```
score = lruScore * 0.4 + performanceWeight * 0.6
sort categories by score desc
pick top N, but ALWAYS swap the last pick for a non-winning category if all picks would otherwise be winners (mix-coverage rule)
```

If no winners exist (all 0 weights), behavior is identical to pure LRU.

### 9.4 — UI surfacing

- `/analytics` — "What to generate next" card below the leaderboard
- `/new-post` — "Trending · last 90 days" chips above the category picker
- `/api/generate` — cron auto-weights via `performanceWeights`; audit log records `recommender_used: true/false`

### 9.5 — Digest endpoint

`POST /api/analytics/digest` queries last-7-day top 3 by engagement_rate, runs `rankCategories()` over the 90-day pool, calls `notifyWeeklyDigest`. Supports `?placeholder=1` query param that fires the same Slack message with hardcoded sample data — useful for previewing format before any real posts publish.

---

## 10 · Quality gates (every post passes through)

1. **Compliance** (`lib/compliance-checker.ts`): regex/keyword match against brand's blocked-phrase list. Status: `pending | pass | flag | block`. Blocks throw error before render. Brand-specific list — see §3 Step 7 to derive from positioning + competitors docs.
2. **Originality** (`lib/claude.ts::reviewPost`): 2nd Claude call returns 0–100 score + optional rewrite. Score < 60 with rewrite → use rewrite.
3. **Plagiarism** (`lib/plagiarism-checker.ts`): Google CSE search for verbatim 12+ word strings. Optional (no-op if `GOOGLE_CSE_API_KEY` unset).
4. **Stat verification**: `stat_verified` boolean on every post. Auto-pass for stats from `CORE_STATS` constant, else manual review.

---

## 11 · Environment variables

```
NEXT_PUBLIC_SUPABASE_URL          (public)
NEXT_PUBLIC_SUPABASE_ANON_KEY     (public)
SUPABASE_SERVICE_ROLE_KEY         (production only — never expose to preview/dev)
SUPABASE_DB_URL                   (LOCAL ONLY — for migrations via psql, NEVER set on Vercel)
ANTHROPIC_API_KEY                 (production only)
PUBLER_API_KEY                    (production only)
PUBLER_WORKSPACE_ID               (all envs)
PUBLER_LINKEDIN_ACCOUNT_ID        (all envs)
SLACK_WEBHOOK_URL                 (production only)
CRON_SECRET                       (production — Vercel auto-injects on cron requests)
GOOGLE_CSE_CX                     (optional)
GOOGLE_CSE_API_KEY                (optional)
NEXT_PUBLIC_APP_URL               (set after first deploy to https://<project>.vercel.app)
DEV_MODE                          (true for first deploy; flip to false to actually publish)
```

**Publer quirks** (cause repeated failures if missed):
- Auth header is `Bearer-API ${KEY}` — NOT standard `Bearer`
- Carousel posts to LinkedIn use `networks.linkedin.{type:"photo", details:{type:"document"}, title, media:[mediaId]}`
- Schedule endpoints return 202 + `job_id` — must poll `/job_status/{id}` for completion

---

## 12 · Deployment

1. **Supabase**: create project, run both migrations (`001_init.sql` + `002_v2.sql`), create public storage bucket `post-assets`.
2. **Vercel**: link to GitHub repo, set all env vars (§11), enable Vercel Authentication (private until ready).
3. **Push to main** → Vercel auto-deploys.
4. **Verify** `/api/health` returns `{status:"ok", checks:[...all ok:true...]}`.
5. **Confirm crons** registered at Vercel → Settings → Cron Jobs (sometimes needs a second build).
6. **Smoke** with `DEV_MODE=true`:
   - `curl -X POST https://<url>/api/generate` → run completes, 2 posts in `/queue`
   - Approve one → marked `status="scheduled"` with `publer_post_id="dev_mode_skipped"`. No real LinkedIn fire.
   - `curl -X POST https://<url>/api/analytics/digest?placeholder=1` → Slack receives a sample digest
7. **Flip `DEV_MODE=false`** → first real publish.

---

## 13 · Verification checklist

After cloning, before flipping `DEV_MODE=false`:

- [ ] All 8 templates render correctly at 1080×1080 with brand fonts/colors (smoke script writes PNGs to `smoke-output/`, view each)
- [ ] Voice prompt produces brand-consistent captions (generate 5 posts, read all of them, confirm tone matches brand)
- [ ] Compliance blocked-phrase list rejects known forbidden phrases for the brand
- [ ] Recommender returns 5 rows with `confidence: "insufficient"` (expected — 0 published posts)
- [ ] `POST /api/analytics/digest?placeholder=1` fires a Slack message
- [ ] `/api/posts/manual` accepts custom context + reference URLs, returns run_id, post lands in `/queue`
- [ ] `/queue` shows pending posts with quality indicators
- [ ] Approve flow works in DEV_MODE (post → `status="scheduled"`, Slack notified)
- [ ] Reject + regenerate flow works (post stays same id, new assets, `rejection_count` bumped)
- [ ] Hard-delete works (post row gone from DB; audit row's `post_id` set to NULL but row remains)

After `DEV_MODE=false` + first real post:

- [ ] LinkedIn post fires within ~60 s of approval
- [ ] `published_url` populated on the post row
- [ ] Next 10 AM weekday cron pulls insights → impressions/engagement appear on the post
- [ ] After 5 posts in same category with > 50 total impressions, `/api/analytics/recommend` shows that category as eligible
- [ ] After 10 posts in same category, recommender labels it `confidence: "high"` and the next `/api/generate` audit log shows `recommender_used: true`

---

## 14 · What changes per brand vs. what stays

**Replace per brand** (everything else is framework):

```
brand/                          # voice, positioning, audience, design tokens, etc.
lib/constants.ts                # VOICE_SYSTEM_PROMPT, palette refs, CORE_STATS, CONTENT_CATEGORIES, hashtags
lib/templates/tokens.ts         # color tokens, font family, Google Fonts URL
lib/templates/*.ts              # all 8 templates (HTML/CSS layouts)
lib/category-map.ts             # category → template mapping
lib/compliance-checker.ts       # blocked-phrase list (brand-specific)
lib/utm.ts                      # UTM campaign naming + brand domain matcher
app/globals.css                 # brand colors as CSS vars
public/logo.png, favicon.ico, og-image.png
supabase/migrations/001_init.sql # content_category enum values (5 categories)
```

**Reuse verbatim** (framework — see §16 for source):

```
lib/render-html.ts              # Puppeteer wrapper (browser singleton, font race)
lib/publer.ts                   # Publer API client (Bearer-API quirk + carousel shape)
lib/storage.ts                  # Supabase upload helpers
lib/audit.ts                    # audit log writer + reader
lib/recommender.ts              # category ranker + reliability gates
lib/cron-auth.ts                # CRON_SECRET validator
lib/supabase.ts                 # client factories
```

**Implement from contract** (write these from §5 / §7 / §8 / §9):

```
lib/build-post.ts               # main pipeline orchestrator
lib/scraper.ts                  # generic resource scraper
lib/stat-finder.ts              # Claude web-search for fresh stats
lib/scheduler.ts                # next-slot computation (Tue/Thu defaults + holidays)
lib/content-engine.ts           # pickCategories + assignFormats + recentPostSummaries
lib/posts-helpers.ts            # PostListRow + normalizePostRow + POST_LIST_COLUMNS
lib/claude.ts                   # generateImagePostV2 + generateCarouselPostV2 + reviewPost
lib/slack.ts                    # notifyReadyForReview, notifyApproved, notifyWeeklyDigest, etc.
lib/plagiarism-checker.ts       # Google CSE wrapper
lib/templates/shared.ts         # htmlDoc + logo + footerStrap
lib/templates/index.ts          # renderTemplate dispatcher
lib/templates/{static-stat,static-insight,static-quote,carousel}.ts  # 8 templates
app/api/**/*.ts                 # every API route per §5
components/*.tsx                # all UI components
app/(pages)/*.tsx               # all 8 pages
vercel.json                     # cron schedule (§6)
next.config.ts                  # serverExternalPackages
```

---

## 15 · Operating principles for the reading agent

The new Claude Code session should:

1. **Never assume** — when in doubt about how to implement X, ask the user. Don't fabricate the brand's voice, color palette, or category names — derive them via §3 from the URL.
2. **Run discovery first** — don't generate any code until voice + palette + categories + templates are approved by the user.
3. **Use §16 verbatim** — for the 7 framework files in §16, copy the source directly. Don't rewrite. They have non-obvious quirks (Bearer-API auth, browser singleton race, recommender gate math) that are easy to break.
4. **Smoke in `DEV_MODE` for at least 24 hours** before flipping to live publishing.
5. **Show the user every PNG** during template iteration. Visual review is the only way to catch design drift.
6. **Set the recommender gates conservatively** — N ≥ 5 / 50 impressions / 90-day window. Better to say "need more data" for a month than recommend on noise.
7. **Confirm every external integration is reachable** before scheduling crons (test Publer auth, Slack webhook, Anthropic key, Supabase connection). The `/api/health` endpoint is the canonical check.

---

## 16 · Framework files (verbatim source)

These 7 files are framework-only — no brand-specific values. Copy them as-is into the new repo. They've been battle-tested through deployment and have non-obvious quirks worth preserving.

### 16.1 — `lib/supabase.ts`

```ts
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Server-side client with service role. Use in API routes only — never ship to
// the client bundle. Service role bypasses RLS.
export const supabaseAdmin = () => {
  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY"
    );
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
};

// Anon client. Safe to use in server components that only read public data.
export const supabaseAnon = () => {
  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY"
    );
  }
  return createClient(url, anonKey);
};
```

### 16.2 — `lib/cron-auth.ts`

```ts
// Shared cron-auth guard. Call from any route wired to a Vercel cron.
// Accepts either:
//   - x-cron-secret: <CRON_SECRET>          (custom header)
//   - Authorization: Bearer <CRON_SECRET>   (Vercel's native cron header)
//
// Returns null on allowed (authorized), or a NextResponse on rejection.
// If CRON_SECRET is unset, allows all requests (dev convenience).

import { NextResponse } from "next/server";

export function authorizeCron(req: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null;

  const cronHeader = req.headers.get("x-cron-secret");
  const authHeader = req.headers.get("authorization");

  if (cronHeader === secret) return null;
  if (authHeader === `Bearer ${secret}`) return null;

  // Manual dashboard triggers (no secret) are allowed only when neither
  // header is present (treated as a UI action, not a cron call).
  if (!cronHeader && !authHeader) return null;

  return NextResponse.json({ error: "unauthorized cron" }, { status: 401 });
}
```

### 16.3 — `lib/audit.ts`

```ts
// Audit log — every state transition writes one row. Fire-and-forget:
// audit failures must never block the action itself.

import { supabaseAdmin } from "./supabase";

export type AuditAction =
  | "generate"
  | "manual_generate"
  | "approve"
  | "reject"
  | "regenerate"
  | "schedule_override"
  | "publish"
  | "fail"
  | "recycle"
  | "delete";

export interface AuditEntry {
  action: AuditAction;
  post_id?: string | null;
  performed_by: string;
  details?: Record<string, unknown>;
  ip_address?: string | null;
}

export async function logAction(entry: AuditEntry): Promise<void> {
  try {
    const sb = supabaseAdmin();
    const { error } = await sb.from("audit_log").insert({
      action: entry.action,
      post_id: entry.post_id ?? null,
      performed_by: entry.performed_by,
      details: entry.details ?? {},
      ip_address: entry.ip_address ?? null,
    });
    if (error) {
      console.warn(`[audit] insert failed for ${entry.action}:`, error.message);
    }
  } catch (err) {
    console.warn(`[audit] threw for ${entry.action}:`, err);
  }
}

export async function listAuditEntries(
  opts: { postId?: string; action?: AuditAction; limit?: number } = {}
) {
  const sb = supabaseAdmin();
  let q = sb.from("audit_log").select("*").order("created_at", { ascending: false });
  if (opts.postId) q = q.eq("post_id", opts.postId);
  if (opts.action) q = q.eq("action", opts.action);
  q = q.limit(opts.limit ?? 50);
  const { data, error } = await q;
  if (error) throw new Error(`audit_log select: ${error.message}`);
  return data ?? [];
}
```

### 16.4 — `lib/storage.ts`

```ts
// Supabase Storage wrapper — uploads post assets (images, carousel PDFs,
// per-slide PNG previews) into the public `post-assets` bucket.

import { supabaseAdmin } from "./supabase";

const BUCKET = "post-assets";

function safeName(prefix: string, ext: string): string {
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${ts}-${rand}.${ext}`;
}

async function uploadBuffer(
  key: string,
  body: Buffer,
  contentType: string
): Promise<string> {
  const sb = supabaseAdmin();
  const { error } = await sb.storage.from(BUCKET).upload(key, body, {
    contentType,
    upsert: false,
  });
  if (error) throw new Error(`Storage upload ${key}: ${error.message}`);
  const { data } = sb.storage.from(BUCKET).getPublicUrl(key);
  return data.publicUrl;
}

export async function uploadImagePng(
  buffer: Buffer,
  opts: { category: string; runId: string }
): Promise<string> {
  const key = `posts/${opts.runId}/${safeName(opts.category, "png")}`;
  return uploadBuffer(key, buffer, "image/png");
}

export async function uploadCarouselPdf(
  buffer: Buffer,
  opts: { category: string; runId: string }
): Promise<string> {
  const key = `posts/${opts.runId}/${safeName(`${opts.category}-carousel`, "pdf")}`;
  return uploadBuffer(key, buffer, "application/pdf");
}

export async function uploadSlidePreview(
  buffer: Buffer,
  opts: { category: string; runId: string; slideIndex: number }
): Promise<string> {
  const key = `posts/${opts.runId}/${safeName(
    `${opts.category}-slide-${opts.slideIndex + 1}`,
    "png"
  )}`;
  return uploadBuffer(key, buffer, "image/png");
}
```

### 16.5 — `lib/recommender.ts`

```ts
// Performance recommender. Pure function — no I/O. Reliability gates are
// intentionally strict so we never recommend on noisy data.

import { CONTENT_CATEGORIES, type ContentCategory } from "./constants";

export interface RankablePost {
  category: ContentCategory;
  published_at: string | null;
  impressions: number | null;
  engagement_rate: number | null;
}

export type Confidence = "high" | "low" | "insufficient";

export interface CategoryRanking {
  category: ContentCategory;
  sample_size: number;
  total_impressions: number;
  weighted_engagement_rate: number | null;
  confidence: Confidence;
  rank: number | null;
  reasoning: string;
}

const MIN_POSTS = 5;
const MIN_IMPRESSIONS = 50;
const HIGH_CONFIDENCE_POSTS = 10;
const WINDOW_DAYS = 90;
const RECENT_DAYS = 30;
const RECENT_WEIGHT = 2.0;
const OLDER_WEIGHT = 1.0;

export function rankCategories(
  posts: RankablePost[],
  now: Date = new Date()
): CategoryRanking[] {
  const windowStart = new Date(now.getTime() - WINDOW_DAYS * 86_400_000);

  const buckets = new Map<ContentCategory, RankablePost[]>();
  for (const cat of CONTENT_CATEGORIES) buckets.set(cat, []);
  for (const p of posts) {
    if (!p.published_at) continue;
    const t = new Date(p.published_at).getTime();
    if (Number.isNaN(t) || t < windowStart.getTime()) continue;
    const bucket = buckets.get(p.category);
    if (!bucket) continue;
    bucket.push(p);
  }

  const rows: Omit<CategoryRanking, "rank">[] = CONTENT_CATEGORIES.map((category) => {
    const cposts = buckets.get(category) ?? [];
    const sample_size = cposts.length;
    const total_impressions = cposts.reduce(
      (sum, p) => sum + (p.impressions ?? 0),
      0
    );

    if (sample_size < MIN_POSTS || total_impressions < MIN_IMPRESSIONS) {
      const need = Math.max(0, MIN_POSTS - sample_size);
      const reasoning =
        sample_size === 0
          ? `0 published posts in last ${WINDOW_DAYS}d`
          : need > 0
            ? `${sample_size} post${sample_size === 1 ? "" : "s"} · ${total_impressions.toLocaleString()} impressions · need ${need} more post${need === 1 ? "" : "s"} before this is reliable`
            : `${sample_size} posts · only ${total_impressions} impressions · need ${MIN_IMPRESSIONS}+ to trust the rate`;
      return {
        category,
        sample_size,
        total_impressions,
        weighted_engagement_rate: null,
        confidence: "insufficient" as const,
        reasoning,
      };
    }

    let scoreSum = 0;
    let weightSum = 0;
    for (const p of cposts) {
      if (p.engagement_rate == null) continue;
      const ageDays =
        (now.getTime() - new Date(p.published_at as string).getTime()) /
        86_400_000;
      const w = ageDays <= RECENT_DAYS ? RECENT_WEIGHT : OLDER_WEIGHT;
      scoreSum += p.engagement_rate * w;
      weightSum += w;
    }
    const weighted_engagement_rate =
      weightSum > 0 ? Number((scoreSum / weightSum).toFixed(2)) : null;

    const confidence: Confidence =
      sample_size >= HIGH_CONFIDENCE_POSTS ? "high" : "low";
    const reasoning =
      `${sample_size} posts · ${total_impressions.toLocaleString()} impressions · ${
        weighted_engagement_rate ?? "—"
      }% avg engagement` +
      (confidence === "high" ? " · winning" : " · low confidence");

    return {
      category,
      sample_size,
      total_impressions,
      weighted_engagement_rate,
      confidence,
      reasoning,
    };
  });

  const eligible = rows
    .filter((r) => r.confidence !== "insufficient")
    .sort(
      (a, b) =>
        (b.weighted_engagement_rate ?? 0) - (a.weighted_engagement_rate ?? 0)
    );
  const rankByCategory = new Map<ContentCategory, number>();
  eligible.forEach((r, i) => rankByCategory.set(r.category, i + 1));

  return rows.map((r) => ({
    ...r,
    rank: rankByCategory.get(r.category) ?? null,
  }));
}

export function highConfidenceWeights(
  rankings: CategoryRanking[]
): Record<ContentCategory, number> {
  const winners = rankings.filter(
    (r) => r.confidence === "high" && r.weighted_engagement_rate != null
  );
  const weights: Record<string, number> = {};
  for (const cat of CONTENT_CATEGORIES) weights[cat] = 0;
  if (winners.length === 0) return weights as Record<ContentCategory, number>;
  const max = Math.max(...winners.map((w) => w.weighted_engagement_rate ?? 0));
  if (max <= 0) return weights as Record<ContentCategory, number>;
  for (const w of winners) {
    weights[w.category] = (w.weighted_engagement_rate ?? 0) / max;
  }
  return weights as Record<ContentCategory, number>;
}
```

`CONTENT_CATEGORIES` and `ContentCategory` come from `lib/constants.ts` (brand-specific — see §3 Step 4).

### 16.6 — `lib/render-html.ts`

```ts
// HTML → PNG renderer using puppeteer-core + @sparticuz/chromium.
// Single shared Browser instance per warm container (cold start cost paid once
// per Vercel function lifetime).
//
// Critical gotchas:
//   - The launch promise is cached, NOT just the resolved Browser. Otherwise
//     concurrent callers race to spawn chromium and hit ETXTBSY ("text file
//     busy") as 5+ processes try to decompress chromium.br at once.
//   - Waits for document.fonts.ready BEFORE screenshot — otherwise webfonts
//     can swap mid-render.

import { CANVAS } from "./templates/tokens";

type PuppeteerCore = typeof import("puppeteer-core");
type ChromiumModule = typeof import("@sparticuz/chromium");

interface BrowserHandle {
  newPage(): Promise<PageHandle>;
  close(): Promise<void>;
  isConnected(): boolean;
}

interface PageHandle {
  setViewport(opts: { width: number; height: number; deviceScaleFactor?: number }): Promise<void>;
  setContent(html: string, opts?: { waitUntil?: "load" | "networkidle0" | "networkidle2" }): Promise<void>;
  evaluateHandle(fn: string): Promise<unknown>;
  evaluate<T = unknown>(fn: string): Promise<T>;
  screenshot(opts: {
    type: "png";
    omitBackground?: boolean;
    clip?: { x: number; y: number; width: number; height: number };
  }): Promise<Buffer | Uint8Array>;
  close(): Promise<void>;
}

declare global {
  // eslint-disable-next-line no-var
  var __pp_browserP: Promise<BrowserHandle> | null | undefined;
}

async function getBrowser(): Promise<BrowserHandle> {
  if (globalThis.__pp_browserP) {
    try {
      const existing = await globalThis.__pp_browserP;
      if (existing.isConnected()) return existing;
    } catch {
      /* fall through and relaunch */
    }
    globalThis.__pp_browserP = null;
  }

  globalThis.__pp_browserP = (async (): Promise<BrowserHandle> => {
    const puppeteer = (await import("puppeteer-core")) as unknown as PuppeteerCore;
    const chromiumMod = (await import("@sparticuz/chromium")) as unknown as {
      default?: ChromiumModule;
    } & ChromiumModule;
    const chromium = (chromiumMod.default ?? chromiumMod) as ChromiumModule;

    if (typeof (chromium as { setGraphicsMode?: boolean }).setGraphicsMode !== "undefined") {
      (chromium as { setGraphicsMode: boolean }).setGraphicsMode = true;
    }

    const executablePath = await (chromium as unknown as {
      executablePath: () => Promise<string>;
    }).executablePath();

    const browser = (await (puppeteer as unknown as {
      launch: (opts: unknown) => Promise<BrowserHandle>;
    }).launch({
      args: (chromium as unknown as { args: string[] }).args,
      defaultViewport: (chromium as unknown as { defaultViewport: unknown }).defaultViewport,
      executablePath,
      headless: true,
      ignoreHTTPSErrors: true,
    })) as BrowserHandle;
    return browser;
  })();

  try {
    return await globalThis.__pp_browserP;
  } catch (err) {
    globalThis.__pp_browserP = null;
    throw err;
  }
}

export interface RenderOptions {
  width?: number;
  height?: number;
  deviceScaleFactor?: number;
  fontTimeoutMs?: number;
}

export async function renderHtmlToPng(
  html: string,
  opts: RenderOptions = {}
): Promise<Buffer> {
  const width = opts.width ?? CANVAS.width;
  const height = opts.height ?? CANVAS.height;
  const dsf = opts.deviceScaleFactor ?? 2;
  const fontTimeoutMs = opts.fontTimeoutMs ?? 5000;

  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setViewport({ width, height, deviceScaleFactor: dsf });
    await page.setContent(html, { waitUntil: "networkidle0" });

    await Promise.race([
      page.evaluate("document.fonts.ready"),
      new Promise((r) => setTimeout(r, fontTimeoutMs)),
    ]);

    const png = await page.screenshot({
      type: "png",
      omitBackground: false,
      clip: { x: 0, y: 0, width, height },
    });

    const buf = Buffer.isBuffer(png) ? png : Buffer.from(png);
    if (buf.length < 1000) {
      throw new Error(`Puppeteer produced empty/tiny PNG (${buf.length} bytes)`);
    }
    return buf;
  } finally {
    await page.close();
  }
}

export async function renderCarousel(
  slideHtmls: string[],
  opts: RenderOptions = {}
): Promise<{ pdf: Buffer; slidePngs: Buffer[] }> {
  const { PDFDocument } = await import("pdf-lib");

  const slidePngs = await Promise.all(slideHtmls.map((h) => renderHtmlToPng(h, opts)));

  const width = opts.width ?? CANVAS.width;
  const height = opts.height ?? CANVAS.height;
  const pdf = await PDFDocument.create();
  for (const png of slidePngs) {
    const img = await pdf.embedPng(png);
    const page = pdf.addPage([width, height]);
    page.drawImage(img, { x: 0, y: 0, width, height });
  }
  const pdfBytes = await pdf.save();
  return { pdf: Buffer.from(pdfBytes), slidePngs };
}
```

### 16.7 — `lib/publer.ts`

```ts
// Publer API client.
// Gotchas:
// - Auth header is "Bearer-API" not "Bearer" (Publer-specific).
// - Scheduling endpoints return 202 + job_id; MUST poll /job_status/{id}.
// - LinkedIn carousels = PDF document posts. Requires
//   networks.linkedin.{type: "photo", details.type: "document", title: <str>}.
// - Rate limit: 100 req / 2-min rolling window. Watch X-RateLimit-Remaining.

const BASE_URL = "https://app.publer.com/api/v1";

function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function headers(): Record<string, string> {
  return {
    Authorization: `Bearer-API ${requireEnv("PUBLER_API_KEY")}`,
    "Publer-Workspace-Id": requireEnv("PUBLER_WORKSPACE_ID"),
    "Content-Type": "application/json",
  };
}

async function request<T = unknown>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; status: number; rateLimitRemaining: number | null }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { ...headers(), ...(init.headers ?? {}) },
  });
  const rateLimitRemaining = res.headers.get("X-RateLimit-Remaining");
  const remaining = rateLimitRemaining ? parseInt(rateLimitRemaining, 10) : null;

  if (!res.ok && res.status !== 202) {
    const body = await res.text();
    throw new PublerError(
      `Publer ${init.method ?? "GET"} ${path} → ${res.status}: ${body}`,
      res.status
    );
  }

  const data = (await res.json().catch(() => ({}))) as T;
  return { data, status: res.status, rateLimitRemaining: remaining };
}

export class PublerError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "PublerError";
  }
}

// ─── Social accounts ──────────────────────────────────────
export interface SocialAccount {
  id: string;
  provider: string;
  name: string;
  type: string;
  social_id?: string;
  picture?: string;
}

export async function listSocialAccounts(): Promise<SocialAccount[]> {
  const { data } = await request<SocialAccount[]>("/accounts");
  return data;
}

// ─── Media upload ─────────────────────────────────────────
export interface MediaUploadResponse {
  id: string;
  url?: string;
}

export async function uploadMedia(opts: {
  url: string;
  type: "image" | "document";
}): Promise<MediaUploadResponse> {
  const { data } = await request<MediaUploadResponse>("/media", {
    method: "POST",
    body: JSON.stringify({ url: opts.url, type: opts.type }),
  });
  return data;
}

// ─── Schedule post ────────────────────────────────────────
export interface ScheduleImagePostInput {
  socialAccountIds: string[];
  text: string;
  mediaId: string;
  scheduledAt: string;
}

export interface ScheduleCarouselPostInput {
  socialAccountIds: string[];
  text: string;
  mediaId: string;
  scheduledAt: string;
  carouselTitle: string;
}

export interface ScheduleResponse {
  job_id: string;
}

export async function scheduleImagePost(
  input: ScheduleImagePostInput
): Promise<ScheduleResponse> {
  const { data } = await request<ScheduleResponse>("/posts/schedule", {
    method: "POST",
    body: JSON.stringify({
      social_account_ids: input.socialAccountIds,
      text: input.text,
      media_ids: [input.mediaId],
      scheduled_at: input.scheduledAt,
      state: "scheduled",
    }),
  });
  return data;
}

export async function scheduleCarouselPost(
  input: ScheduleCarouselPostInput
): Promise<ScheduleResponse> {
  // LinkedIn document posts require this nested networks shape.
  const { data } = await request<ScheduleResponse>("/posts/schedule", {
    method: "POST",
    body: JSON.stringify({
      social_account_ids: input.socialAccountIds,
      text: input.text,
      networks: {
        linkedin: {
          type: "photo",
          details: { type: "document" },
          title: input.carouselTitle,
          media: [input.mediaId],
        },
      },
      scheduled_at: input.scheduledAt,
      state: "scheduled",
    }),
  });
  return data;
}

// ─── Poll job status ──────────────────────────────────────
export interface JobStatus {
  id: string;
  status: "pending" | "completed" | "failed";
  result?: { post_id?: string };
  error?: string;
}

export async function pollJobStatus(
  jobId: string,
  opts: { maxAttempts?: number; baseDelayMs?: number } = {}
): Promise<JobStatus> {
  const maxAttempts = opts.maxAttempts ?? 10;
  const baseDelayMs = opts.baseDelayMs ?? 1000;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const { data } = await request<JobStatus>(`/job_status/${jobId}`);
    if (data.status === "completed" || data.status === "failed") return data;
    const delay = Math.min(baseDelayMs * 2 ** attempt, 8000);
    await new Promise((r) => setTimeout(r, delay));
  }
  throw new PublerError(`Job ${jobId} did not resolve within ${maxAttempts} polls`, 408);
}

// ─── Post insights (analytics) ────────────────────────────
export interface PostInsights {
  post_id: string;
  impressions?: number;
  engagement_rate?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  link_clicks?: number;
  follower_delta?: number;
}

export async function getPostInsights(
  accountId: string,
  postId: string
): Promise<PostInsights> {
  const { data } = await request<PostInsights>(
    `/analytics/${accountId}/post_insights?post_id=${encodeURIComponent(postId)}`
  );
  return data;
}
```

---

## 17 · Glossary of brand-specific values

When the spec says "brand-specific", it always means one of these. The reading agent derives each from the URL via §3.

| Symbol | Type | Source | Example |
|---|---|---|---|
| `CONTENT_CATEGORIES` | `[5 strings]` | §3 Step 4 | `["customer_story", "benchmark_stat", "integration_announcement", "hot_take", "product_tip"]` |
| `VOICE_SYSTEM_PROMPT` | string (~5K tokens) | §3 Step 2 | Tonal rules, do's/don'ts, audience archetype, openers |
| `COLORS` | object of hex strings | §3 Step 3 | `{ primary: "#XXXXXX", navy: "#XXXXXX", ... }` |
| `FONTS.body / FONTS.display` | font-family strings | §3 Step 3 | `"'Inter', sans-serif"` |
| `GOOGLE_FONTS_HREF` | URL string | §3 Step 3 | Google Fonts CSS URL |
| `CORE_STATS` | array | §3 Step 6 | `[{ value, context, source }, ...]` |
| `HASHTAG_POOL` | array | §3 (manual) | Brand-relevant hashtags |
| Blocked phrases | array | §3 Step 7 (compliance) | Phrases that fail compliance |
| Brand domain | string | from URL | `"yourbrand.com"` — used for UTM injection |
| LinkedIn account ID | env var | from Publer | `PUBLER_LINKEDIN_ACCOUNT_ID` |

If the user can't supply a value for one of these, **ask them**. Don't fabricate it.

---

End of spec. Total ~1100 lines including embedded framework source.

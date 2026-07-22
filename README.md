# Answer-Ready — AI SEO & AEO Audit

Paste any public URL and get a live, prioritized audit of how ready a site is to be **found and
cited by AI**. It combines a fast deterministic technical scan with an AI content audit and
**generative fixes**.

Built as a portfolio piece mapped to the *Digital Platforms & AI Marketing Transformation, VP*
role — see `../validation-framework.md` and `../build-plan-idea-B.md`.

## What it does

**1. Deterministic scan** (`/api/scan`, no LLM — fast) grades six dimensions:
- **Performance** & **Accessibility** — Google PageSpeed Insights (Lighthouse).
- **Technical SEO** — title/meta/canonical/viewport/robots/sitemap checks.
- **AEO Readiness** — the signals that make a page citable by AI answer engines: meaningful
  schema.org JSON-LD, FAQ/Q&A structure, an answer-first opening, E-E-A-T (author/date), evidence
  density (stats/quotes), clean heading hierarchy, extractable (non-JS-shell) content, `llms.txt`.
- **Security** — HTTPS + security-header posture.

**2. AI content audit** (`/api/ai-audit`, LLM) crawls the homepage + N sampled sitemap pages,
infers **what the business actually sells**, then scores each page's **topical relevance** to that
offering — catching content drift (the "cakes on an insurance site" test) — and writes a
context-aware **strategic brief**.

**3. Generative fixes** (`/api/fixes`, LLM) drafts paste-ready artifacts: a rewritten title & meta
description, a JSON-LD structured-data block, and an answer-first FAQ tuned for AI citation.

Scores roll up with transparent weights (Performance 20 · Technical SEO 20 · AEO Readiness 20 ·
Security 15 · Accessibility 10 · Content Relevance 15; in `lib/config.ts`). **Public data only** —
no auth, no private inputs. AI judgments carry evidence snippets and are never presented as fact.

## Run locally

```bash
npm install
cp .env.local.example .env.local   # add PAGESPEED_API_KEY and OPENROUTER_API_KEY
npm run dev                        # http://localhost:3000
```

- `PAGESPEED_API_KEY` — [get one free](https://developers.google.com/speed/docs/insights/v5/get-started);
  without it Google rate-limits Performance/Accessibility.
- `OPENROUTER_API_KEY` — [get one](https://openrouter.ai/keys); powers the AI audit and fixes.
  Without it the deterministic scan still works and the AI sections are disabled.
- `OPENROUTER_MODEL` — optional; defaults to `openai/gpt-4o-mini` (cheap + capable).

## Deploy

1. Push to a Git repo and import at [vercel.com/new](https://vercel.com/new) (auto-detects Next.js).
2. Add `PAGESPEED_API_KEY`, `OPENROUTER_API_KEY` (and optionally `OPENROUTER_MODEL`) as env vars.
3. Deploy → share the `*.vercel.app` URL.

> Lighthouse + the AI passes can each take 15–40s. Routes use `maxDuration = 60`.

## Project layout

```
app/
  page.tsx              # interactive UI: scan → AI audit → generative fixes
  globals.css           # design system (teal/slate scorecard, light + dark)
  api/scan/route.ts     # deterministic scan + AEO readiness
  api/ai-audit/route.ts # LLM: offering inference, content relevance, strategic brief
  api/fixes/route.ts    # LLM: title/meta/JSON-LD/FAQ generation
lib/
  config.ts             # weights, severity points, verdict bands, default model
  http.ts               # shared fetch/normalize (browser UA for WAF-guarded sites)
  extract.ts            # dependency-free HTML text/heading/JSON-LD extraction
  crawl.ts              # sitemap sampling + page text crawl
  score.ts              # score rollups, verdict, remediation ranking
  checks/{seo,security,aeo}.ts   # deterministic checklists
  ai/openrouter.ts      # OpenRouter client + robust JSON parsing
  ai/{relevance,synthesize,fixes}.ts  # the three LLM tasks
  pagespeed.ts          # PageSpeed Insights client
```

# Site Health & Replatforming-Readiness Scanner

Paste any public marketing URL and get a live, prioritized **replatforming-readiness**
report: an overall 0–100 score plus sub-scores for **Performance, Technical SEO, Security,
and Accessibility**, with fixes ranked by impact.

Built as a portfolio piece mapped to the *Digital Platforms & AI Marketing Transformation, VP*
role — see `../validation-framework.md` and `../build-plan-idea-B.md`.

## How it works

For each scanned URL the app, in parallel:
- calls **Google PageSpeed Insights** (Lighthouse) for Performance + Accessibility scores and
  performance opportunities;
- **fetches the page** server-side to read HTTP security headers and run technical-SEO checks;
- checks **robots.txt** and **sitemap.xml** reachability.

Scores roll up with transparent weights (Performance 30% · Technical SEO 30% · Security 25% ·
Accessibility 15%; defined in `lib/config.ts`). Everything uses **public data only** — no
auth, no private inputs.

## Run locally

```bash
npm install
cp .env.local.example .env.local   # optional: add a PageSpeed API key
npm run dev                        # http://localhost:3000
```

The app works without an API key, but Google rate-limits unauthenticated PageSpeed requests —
add `PAGESPEED_API_KEY` in `.env.local` for reliable scans.

## Deploy (public URL anyone can use)

1. Push this folder to a Git repo (GitHub/GitLab).
2. Import it at [vercel.com/new](https://vercel.com/new) — it auto-detects Next.js.
3. Add an environment variable `PAGESPEED_API_KEY` in the Vercel project settings.
4. Deploy → share the `*.vercel.app` URL.

> Note: a full Lighthouse audit can take 15–30s. The scan route is configured with
> `maxDuration = 60`; on Vercel's Hobby tier confirm your function timeout allows this.

## Project layout

```
app/
  page.tsx            # interactive scanner UI (client component)
  layout.tsx          # root layout + metadata
  globals.css         # design system (teal/slate scorecard, light + dark)
  api/scan/route.ts   # orchestration: fetch + PSI + scoring
lib/
  types.ts            # shared types
  config.ts           # weights, severity points, verdict bands
  pagespeed.ts        # PageSpeed Insights client
  checks/seo.ts       # technical-SEO checklist (regex, no deps)
  checks/security.ts  # security-header checklist
  score.ts            # score rollups, verdict, remediation ranking
```

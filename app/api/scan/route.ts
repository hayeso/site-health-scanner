import { NextResponse } from "next/server";
import { CATEGORY_LABELS, WEIGHTS } from "@/lib/config";
import { analyzeSeo } from "@/lib/checks/seo";
import { analyzeSecurity } from "@/lib/checks/security";
import { runPageSpeed } from "@/lib/pagespeed";
import {
  buildRemediation,
  overallScore,
  scoreChecks,
  verdictFor,
} from "@/lib/score";
import type { CategoryResult, ScanResult } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// A standard browser UA, not a custom bot string. Many enterprise WAFs (Akamai,
// Cloudflare) block unrecognized bot signatures by default even for public,
// robots.txt-permitted pages — every mainstream auditing tool (Lighthouse,
// Screaming Frog, Ahrefs) presents a browser UA for this same reason.
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function normalizeUrl(input: string): string | null {
  let raw = input.trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Fetch a URL with a timeout; never throws. */
async function safeFetch(
  url: string,
  timeoutMs: number,
): Promise<Response | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": UA, Accept: "text/html,*/*" },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function POST(req: Request) {
  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const url = normalizeUrl(body.url ?? "");
  if (!url) {
    return NextResponse.json(
      { error: "Please enter a valid http(s) URL." },
      { status: 400 },
    );
  }

  const origin = new URL(url).origin;
  const notes: string[] = [];

  // Run the page fetch, robots/sitemap checks, and PageSpeed in parallel.
  const [pageRes, robotsRes, sitemapRes, psi] = await Promise.all([
    safeFetch(url, 12000),
    safeFetch(`${origin}/robots.txt`, 6000),
    safeFetch(`${origin}/sitemap.xml`, 6000),
    runPageSpeed(url, AbortSignal.timeout(55000)),
  ]);

  let html: string | null = null;
  let headers: Headers | null = null;
  let finalUrl = url;

  if (pageRes && pageRes.ok) {
    headers = pageRes.headers;
    finalUrl = pageRes.url || url;
    try {
      html = await pageRes.text();
    } catch {
      html = null;
    }
  } else {
    notes.push(
      "Could not fetch the page directly (it may block automated requests). SEO and security checks that need the page body are marked unverified and excluded from scoring.",
    );
  }

  if (!psi.available) {
    notes.push(
      `PageSpeed data unavailable${psi.error ? ` (${psi.error})` : ""}. Performance and accessibility scores are omitted. Add a PAGESPEED_API_KEY for reliable results.`,
    );
  }

  const seoChecks = analyzeSeo({
    html,
    htmlLang: null,
    robotsOk: !!robotsRes?.ok,
    sitemapOk: !!sitemapRes?.ok,
  });
  const securityChecks = analyzeSecurity({ headers, finalUrl });

  const categories: CategoryResult[] = [
    {
      key: "performance",
      label: CATEGORY_LABELS.performance,
      score: psi.performance,
      weight: WEIGHTS.performance,
      source: "lighthouse",
    },
    {
      key: "seo",
      label: CATEGORY_LABELS.seo,
      score: scoreChecks(seoChecks),
      weight: WEIGHTS.seo,
      source: "checks",
      checks: seoChecks,
    },
    {
      key: "security",
      label: CATEGORY_LABELS.security,
      score: scoreChecks(securityChecks),
      weight: WEIGHTS.security,
      source: "checks",
      checks: securityChecks,
    },
    {
      key: "accessibility",
      label: CATEGORY_LABELS.accessibility,
      score: psi.accessibility,
      weight: WEIGHTS.accessibility,
      source: "lighthouse",
    },
  ];

  const overall = overallScore(categories);
  const result: ScanResult = {
    url,
    finalUrl,
    fetchedAt: new Date().toISOString(),
    overall,
    verdict: verdictFor(overall),
    categories,
    remediation: buildRemediation(seoChecks, securityChecks, psi.opportunities),
    notes,
    weights: WEIGHTS,
  };

  return NextResponse.json(result);
}

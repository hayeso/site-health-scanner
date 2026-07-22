import { NextResponse } from "next/server";
import { CATEGORY_LABELS, WEIGHTS } from "@/lib/config";
import { analyzeSeo } from "@/lib/checks/seo";
import { analyzeSecurity } from "@/lib/checks/security";
import { analyzeAeo } from "@/lib/checks/aeo";
import { runPageSpeed } from "@/lib/pagespeed";
import { normalizeUrl, safeFetch } from "@/lib/http";
import {
  buildRemediation,
  overallScore,
  scoreChecks,
  verdictFor,
} from "@/lib/score";
import type { CategoryResult, ScanResult } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

  // Run the page fetch, robots/sitemap/llms checks, and PageSpeed in parallel.
  const [pageRes, robotsRes, sitemapRes, llmsRes, psi] = await Promise.all([
    safeFetch(url, 12000),
    safeFetch(`${origin}/robots.txt`, 6000),
    safeFetch(`${origin}/sitemap.xml`, 6000),
    safeFetch(`${origin}/llms.txt`, 6000),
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
      "Could not fetch the page directly (it may block automated requests). Content-dependent checks are marked unverified and excluded from scoring.",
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
  const aeoChecks = analyzeAeo({ html, llmsOk: !!llmsRes?.ok });
  const securityChecks = analyzeSecurity({ headers, finalUrl });

  const categories: CategoryResult[] = [
    {
      key: "performance",
      label: CATEGORY_LABELS.performance,
      score: psi.performance,
      weight: WEIGHTS.performance,
      source: "lighthouse",
      metrics: psi.metrics,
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
      key: "aeo",
      label: CATEGORY_LABELS.aeo,
      score: scoreChecks(aeoChecks),
      weight: WEIGHTS.aeo,
      source: "checks",
      checks: aeoChecks,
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
    remediation: buildRemediation(
      [
        { checks: securityChecks, category: "Security" },
        { checks: aeoChecks, category: "AEO Readiness" },
        { checks: seoChecks, category: "Technical SEO" },
      ],
      psi.opportunities,
    ),
    notes,
    weights: WEIGHTS,
  };

  return NextResponse.json(result);
}

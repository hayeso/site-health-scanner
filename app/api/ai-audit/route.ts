import { NextResponse } from "next/server";
import { normalizeUrl, fetchText } from "@/lib/http";
import { extractMainText, extractTitle } from "@/lib/extract";
import { sampleSitemapUrls, crawlPages, type CrawledPage } from "@/lib/crawl";
import { aiEnabled, activeModel } from "@/lib/ai/openrouter";
import { inferOffering, scorePages } from "@/lib/ai/relevance";
import { synthesizeBrief } from "@/lib/ai/synthesize";
import type { AiAuditResult } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface Body {
  url?: string;
  depth?: number;
  categories?: { label: string; score: number | null }[];
  failing?: { category: string; label: string; detail: string }[];
}

export async function POST(req: Request) {
  if (!aiEnabled()) {
    return NextResponse.json(
      { error: "AI features are not configured. Set OPENROUTER_API_KEY to enable them." },
      { status: 503 },
    );
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const url = normalizeUrl(body.url ?? "");
  if (!url) {
    return NextResponse.json({ error: "Please enter a valid http(s) URL." }, { status: 400 });
  }
  const depth = Math.max(1, Math.min(10, Number(body.depth) || 1));
  const notes: string[] = [];

  // Homepage is always the first analyzed page (anchors the offering inference).
  const homeHtml = await fetchText(url, 12000);
  if (!homeHtml) {
    return NextResponse.json(
      { error: "Could not fetch the page to analyze (it may block automated requests)." },
      { status: 502 },
    );
  }
  const homePage: CrawledPage = {
    url,
    title: extractTitle(homeHtml),
    text: extractMainText(homeHtml).slice(0, 4000),
  };

  // Sample additional pages from the sitemap when depth > 1.
  let pages: CrawledPage[] = [homePage];
  if (depth > 1) {
    const origin = new URL(url).origin;
    const sample = (await sampleSitemapUrls(origin, depth * 2)).filter((u) => u !== url);
    const crawled = await crawlPages(sample.slice(0, depth - 1));
    pages = [homePage, ...crawled];
    if (crawled.length < depth - 1) {
      notes.push(
        `Requested ${depth} pages but only ${pages.length} were reachable (sitemap missing or pages blocked).`,
      );
    }
  }

  try {
    const { offering, industry } = await inferOffering(homePage.text);
    const scored = await scorePages(offering, pages);

    const contentRelevanceScore =
      scored.length > 0
        ? Math.round(scored.reduce((s, p) => s + p.relevance, 0) / scored.length)
        : null;

    const offTopicPages = scored
      .filter((p) => !p.onTopic)
      .map((p) => ({ url: p.url, reason: p.reason }));

    const { summary, brief } = await synthesizeBrief({
      offering,
      industry,
      categories: body.categories ?? [],
      failing: body.failing ?? [],
      offTopicPages,
    });

    const result: AiAuditResult = {
      offering,
      industry,
      summary,
      contentRelevanceScore,
      pages: scored,
      brief,
      notes,
      model: activeModel(),
    };
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI audit failed." },
      { status: 502 },
    );
  }
}

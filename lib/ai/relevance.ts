import { chatJson } from "./openrouter";
import type { CrawledPage } from "../crawl";
import type { RelevancePage } from "../types";

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** Infer what the organization primarily sells/offers from its homepage text. */
export async function inferOffering(
  homepageText: string,
  signal?: AbortSignal,
): Promise<{ offering: string; industry: string }> {
  const result = await chatJson<{ offering: string; industry: string }>(
    [
      {
        role: "system",
        content:
          "You are an expert brand and SEO analyst. Respond ONLY with a JSON object, no prose.",
      },
      {
        role: "user",
        content: `From this homepage text, identify what this organization PRIMARILY sells or offers, and its industry.

Respond as JSON: {"offering": "<one concise sentence>", "industry": "<short label, e.g. 'Insurance'>"}

HOMEPAGE:
${homepageText.slice(0, 4000)}`,
      },
    ],
    { temperature: 0.1, maxTokens: 300, signal },
  );
  return {
    offering: result.offering ?? "Unknown",
    industry: result.industry ?? "Unknown",
  };
}

/**
 * Score each crawled page for topical relevance to the inferred core offering.
 * One batched call. Each result carries a reason + evidence snippet so the
 * judgment is auditable rather than presented as fact.
 */
export async function scorePages(
  offering: string,
  pages: CrawledPage[],
  signal?: AbortSignal,
): Promise<RelevancePage[]> {
  if (pages.length === 0) return [];

  const payload = pages
    .map(
      (p, i) =>
        `#${i} URL: ${p.url}\nTITLE: ${p.title ?? ""}\nTEXT: ${p.text.slice(0, 1500)}`,
    )
    .join("\n\n---\n\n");

  const parsed = await chatJson<{
    pages: Array<{
      index: number;
      relevance: number;
      onTopic: boolean;
      reason: string;
      snippet: string;
    }>;
  }>(
    [
      {
        role: "system",
        content:
          "You are a topical-relevance analyst. Respond ONLY with a JSON object, no prose.",
      },
      {
        role: "user",
        content: `CORE OFFERING: ${offering}

Score how well each page supports the core offering from 0-100 (100 = directly about the offering; 0 = unrelated, e.g. cake recipes on an insurance site). onTopic is false when relevance < 50. Give a one-line reason and a short evidence snippet quoted from the page's text.

Respond as a JSON object with a "pages" array, one object per page in the same order:
{"pages":[{"index":0,"relevance":85,"onTopic":true,"reason":"...","snippet":"..."}]}

PAGES:
${payload}`,
      },
    ],
    { temperature: 0.1, maxTokens: 2000, signal },
  );

  const raw = Array.isArray(parsed.pages) ? parsed.pages : [];
  return raw
    .filter((r) => pages[r.index])
    .map((r) => {
      const p = pages[r.index];
      const relevance = clamp(r.relevance ?? 0);
      return {
        url: p.url,
        title: p.title,
        relevance,
        onTopic: typeof r.onTopic === "boolean" ? r.onTopic : relevance >= 50,
        reason: (r.reason ?? "").slice(0, 200),
        snippet: (r.snippet ?? "").slice(0, 220),
      };
    });
}

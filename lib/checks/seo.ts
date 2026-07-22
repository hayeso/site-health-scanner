import type { Check } from "../types";
import { decodeEntities } from "../extract";

/** Lightweight, dependency-free HTML signal extraction (regex-based). */

function match(re: RegExp, html: string): string | null {
  const m = html.match(re);
  return m ? decodeEntities((m[1] ?? "").trim()) : null;
}

function countTags(tag: string, html: string): number {
  const re = new RegExp(`<${tag}[\\s>]`, "gi");
  return (html.match(re) ?? []).length;
}

export interface SeoInputs {
  html: string | null;
  htmlLang: string | null;
  robotsOk: boolean;
  sitemapOk: boolean;
}

/**
 * Returns the Technical-SEO checklist. When `html` is null (page could not be
 * fetched) every content check is marked unverified so it does not distort the score.
 */
export function analyzeSeo({ html, robotsOk, sitemapOk }: SeoInputs): Check[] {
  const verified = html !== null;
  const doc = html ?? "";

  const title = match(/<title[^>]*>([^<]*)<\/title>/i, doc);
  const description = match(
    /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i,
    doc,
  );
  const canonical = /<link[^>]+rel=["']canonical["']/i.test(doc);
  const viewport = /<meta[^>]+name=["']viewport["']/i.test(doc);
  const langAttr = /<html[^>]+lang=["'][^"']+["']/i.test(doc);
  const h1Count = countTags("h1", doc);
  const ogTitle = /<meta[^>]+property=["']og:title["']/i.test(doc);
  const ogImage = /<meta[^>]+property=["']og:image["']/i.test(doc);
  const structuredData = /application\/ld\+json/i.test(doc);

  const titleLen = title?.length ?? 0;
  const descLen = description?.length ?? 0;

  return [
    {
      id: "title",
      label: "Descriptive <title> (10-60 chars)",
      passed: titleLen >= 10 && titleLen <= 60,
      verified,
      severity: "high",
      detail: title
        ? `Found (${titleLen} chars): "${title.slice(0, 70)}"`
        : "No <title> tag found.",
    },
    {
      id: "meta-description",
      label: "Meta description (50-160 chars)",
      passed: descLen >= 50 && descLen <= 160,
      verified,
      severity: "med",
      detail: description
        ? `Found (${descLen} chars).`
        : "No meta description found.",
    },
    {
      id: "single-h1",
      label: "Exactly one <h1>",
      passed: h1Count === 1,
      verified,
      severity: "med",
      detail: `Found ${h1Count} <h1> tag(s).`,
    },
    {
      id: "canonical",
      label: "Canonical link present",
      passed: canonical,
      verified,
      severity: "med",
      detail: canonical ? "rel=canonical present." : "No canonical link tag.",
    },
    {
      id: "viewport",
      label: "Responsive viewport meta",
      passed: viewport,
      verified,
      severity: "high",
      detail: viewport ? "Viewport meta present." : "No viewport meta tag.",
    },
    {
      id: "html-lang",
      label: "<html lang> declared",
      passed: langAttr,
      verified,
      severity: "low",
      detail: langAttr ? "lang attribute present." : "No lang attribute on <html>.",
    },
    {
      id: "open-graph",
      label: "Open Graph tags (og:title + og:image)",
      passed: ogTitle && ogImage,
      verified,
      severity: "low",
      detail:
        ogTitle && ogImage
          ? "og:title and og:image present."
          : "Missing one or both Open Graph tags (affects social sharing).",
    },
    {
      id: "structured-data",
      label: "Structured data (JSON-LD)",
      passed: structuredData,
      verified,
      severity: "low",
      detail: structuredData
        ? "JSON-LD structured data present."
        : "No JSON-LD structured data detected.",
    },
    {
      id: "robots",
      label: "robots.txt reachable",
      passed: robotsOk,
      verified: true,
      severity: "med",
      detail: robotsOk ? "robots.txt returned 200." : "robots.txt not reachable.",
    },
    {
      id: "sitemap",
      label: "sitemap.xml reachable",
      passed: sitemapOk,
      verified: true,
      severity: "med",
      detail: sitemapOk ? "sitemap.xml returned 200." : "sitemap.xml not reachable.",
    },
  ];
}

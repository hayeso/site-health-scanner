import { fetchText } from "./http";
import { extractMainText, extractTitle } from "./extract";

export interface CrawledPage {
  url: string;
  title: string | null;
  text: string;
}

const LOC_RE = /<loc>\s*([^<]+?)\s*<\/loc>/gi;

/**
 * Sample up to `limit` content URLs from a site's sitemap.xml. Follows one level
 * of sitemap-index nesting. Returns [] if no sitemap is reachable.
 */
export async function sampleSitemapUrls(
  origin: string,
  limit: number,
): Promise<string[]> {
  const xml = await fetchText(`${origin}/sitemap.xml`, 8000);
  if (!xml) return [];

  let locs = [...xml.matchAll(LOC_RE)].map((m) => m[1].trim());

  // Sitemap index: <loc>s point to child sitemaps — expand the first couple.
  if (/<sitemapindex/i.test(xml)) {
    const children: string[] = [];
    for (const child of locs.slice(0, 2)) {
      const childXml = await fetchText(child, 8000);
      if (childXml) {
        children.push(...[...childXml.matchAll(LOC_RE)].map((m) => m[1].trim()));
      }
    }
    locs = children;
  }

  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of locs) {
    if (!/^https?:\/\//i.test(u) || seen.has(u)) continue;
    seen.add(u);
    out.push(u);
    if (out.length >= limit) break;
  }
  return out;
}

/** Fetch and extract readable text for each URL (in parallel). Drops empty/failed pages. */
export async function crawlPages(
  urls: string[],
  perPageChars = 4000,
): Promise<CrawledPage[]> {
  const results = await Promise.all(
    urls.map(async (url): Promise<CrawledPage | null> => {
      const html = await fetchText(url, 10000);
      if (!html) return null;
      const text = extractMainText(html).slice(0, perPageChars);
      if (text.length < 80) return null;
      return { url, title: extractTitle(html), text };
    }),
  );
  return results.filter((p): p is CrawledPage => p !== null);
}

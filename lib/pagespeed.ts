import type { RemediationItem, Severity } from "./types";

const PSI_ENDPOINT =
  "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

export interface PsiResult {
  performance: number | null; // 0-100
  accessibility: number | null; // 0-100
  opportunities: RemediationItem[];
  available: boolean;
  error?: string;
}

interface LighthouseAudit {
  id: string;
  title?: string;
  score?: number | null;
  displayValue?: string;
  details?: { type?: string; overallSavingsMs?: number };
}

/**
 * Calls Google PageSpeed Insights (Lighthouse). Works without a key at low volume;
 * set PAGESPEED_API_KEY for reliable quota. Never throws — returns available:false on failure.
 */
export async function runPageSpeed(
  url: string,
  signal?: AbortSignal,
): Promise<PsiResult> {
  const params = new URLSearchParams({ url, strategy: "mobile" });
  for (const c of ["PERFORMANCE", "SEO", "ACCESSIBILITY", "BEST_PRACTICES"]) {
    params.append("category", c);
  }
  const key = process.env.PAGESPEED_API_KEY;
  if (key) params.append("key", key);

  try {
    const res = await fetch(`${PSI_ENDPOINT}?${params.toString()}`, { signal });
    if (!res.ok) {
      return {
        performance: null,
        accessibility: null,
        opportunities: [],
        available: false,
        error: `PageSpeed API returned ${res.status}.`,
      };
    }
    const data = await res.json();
    const cats = data?.lighthouseResult?.categories ?? {};
    const audits: Record<string, LighthouseAudit> =
      data?.lighthouseResult?.audits ?? {};

    const toScore = (v: unknown): number | null =>
      typeof v === "number" ? Math.round(v * 100) : null;

    const opportunities: RemediationItem[] = Object.values(audits)
      .filter(
        (a) =>
          a.details?.type === "opportunity" &&
          typeof a.score === "number" &&
          a.score < 1 &&
          (a.details?.overallSavingsMs ?? 0) > 150,
      )
      .sort(
        (a, b) =>
          (b.details?.overallSavingsMs ?? 0) - (a.details?.overallSavingsMs ?? 0),
      )
      .slice(0, 5)
      .map((a) => {
        const ms = Math.round(a.details?.overallSavingsMs ?? 0);
        const severity: Severity = ms > 1000 ? "high" : "med";
        return {
          label: a.title ?? a.id,
          category: "Performance",
          severity,
          detail: `Est. savings ~${ms} ms${a.displayValue ? ` (${a.displayValue})` : ""}.`,
        };
      });

    return {
      performance: toScore(cats.performance?.score),
      accessibility: toScore(cats.accessibility?.score),
      opportunities,
      available: true,
    };
  } catch (err) {
    return {
      performance: null,
      accessibility: null,
      opportunities: [],
      available: false,
      error: err instanceof Error ? err.message : "PageSpeed request failed.",
    };
  }
}

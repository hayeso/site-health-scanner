import { BANDS, SEVERITY_POINTS } from "./config";
import type {
  CategoryResult,
  Check,
  RemediationItem,
  Verdict,
} from "./types";

/**
 * Rolls a checklist up into a 0-100 score, weighting each check by its severity.
 * Only verified checks count toward the score. Returns null if nothing was verified.
 */
export function scoreChecks(checks: Check[]): number | null {
  const verified = checks.filter((c) => c.verified);
  if (verified.length === 0) return null;
  const total = verified.reduce((s, c) => s + SEVERITY_POINTS[c.severity], 0);
  const earned = verified
    .filter((c) => c.passed)
    .reduce((s, c) => s + SEVERITY_POINTS[c.severity], 0);
  return Math.round((earned / total) * 100);
}

/**
 * Weighted average of category scores, re-normalizing over the categories that
 * actually produced a score (so a missing signal doesn't silently drag the total down).
 */
export function overallScore(categories: CategoryResult[]): number {
  const scored = categories.filter((c) => c.score !== null);
  if (scored.length === 0) return 0;
  const weightSum = scored.reduce((s, c) => s + c.weight, 0);
  const weighted = scored.reduce((s, c) => s + c.weight * (c.score as number), 0);
  return Math.round(weighted / weightSum);
}

export function verdictFor(overall: number): Verdict {
  if (overall >= BANDS.ready) return "ready";
  if (overall >= BANDS.gaps) return "gaps";
  return "foundational";
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  ready: "Replatform-ready",
  gaps: "Gaps to close",
  foundational: "Foundational work needed",
};

/**
 * Builds a prioritized remediation list from failed, verified checks plus any
 * Lighthouse performance opportunities. Sorted highest-impact first.
 */
export function buildRemediation(
  seoChecks: Check[],
  securityChecks: Check[],
  perfOpportunities: RemediationItem[],
): RemediationItem[] {
  const fromChecks = (checks: Check[], category: string): RemediationItem[] =>
    checks
      .filter((c) => c.verified && !c.passed)
      .map((c) => ({
        label: c.label,
        category,
        severity: c.severity,
        detail: c.detail,
      }));

  const all = [
    ...fromChecks(securityChecks, "Security"),
    ...fromChecks(seoChecks, "Technical SEO"),
    ...perfOpportunities,
  ];

  return all.sort(
    (a, b) => SEVERITY_POINTS[b.severity] - SEVERITY_POINTS[a.severity],
  );
}

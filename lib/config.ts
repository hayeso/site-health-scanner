import type { CategoryKey, Severity } from "./types";

/**
 * Category weights for the overall readiness score. Tuned to the platform emphasis
 * of the target role (site health, technical SEO, security, accessibility).
 * Kept here so they are transparent and easy to defend / adjust.
 */
export const WEIGHTS: Record<CategoryKey, number> = {
  performance: 0.3,
  seo: 0.3,
  security: 0.25,
  accessibility: 0.15,
};

/** Points used to weight severity when rolling checks up into a category score. */
export const SEVERITY_POINTS: Record<Severity, number> = {
  high: 3,
  med: 2,
  low: 1,
};

/** Verdict band thresholds on the 0-100 overall score. */
export const BANDS = {
  ready: 85, // >= ready  -> "replatform-ready"
  gaps: 60, // >= gaps    -> "gaps to close"; below -> "foundational work needed"
};

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  performance: "Performance",
  seo: "Technical SEO",
  security: "Security",
  accessibility: "Accessibility",
};

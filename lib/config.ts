import type { CategoryKey, Severity } from "./types";

/**
 * Category weights for the overall readiness score. Content Relevance is LLM-only
 * and may be null on a scan-only run; overallScore() re-normalizes over whichever
 * categories actually produced a score. Kept here so weights are transparent.
 */
export const WEIGHTS: Record<CategoryKey, number> = {
  performance: 0.2,
  seo: 0.2,
  aeo: 0.2,
  security: 0.15,
  accessibility: 0.1,
  contentRelevance: 0.15,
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
  aeo: "AEO Readiness",
  security: "Security",
  accessibility: "Accessibility",
  contentRelevance: "Content Relevance",
};

/** Default OpenRouter model for the AI features; override with OPENROUTER_MODEL. */
export const DEFAULT_MODEL = "openai/gpt-4o-mini";

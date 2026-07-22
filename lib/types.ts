export type Severity = "high" | "med" | "low";

export type CategoryKey =
  | "performance"
  | "seo"
  | "aeo"
  | "security"
  | "accessibility"
  | "contentRelevance";

export interface Check {
  id: string;
  label: string;
  passed: boolean;
  /** false when we could not fetch the page to evaluate this check */
  verified: boolean;
  severity: Severity;
  detail: string;
}

export interface PerfMetric {
  id: string;
  label: string;
  /** human-readable value, e.g. "4.2 s" */
  value: string;
  rating: "good" | "warn" | "poor";
}

export interface CategoryResult {
  key: CategoryKey;
  label: string;
  /** 0-100, or null when the signal was unavailable */
  score: number | null;
  weight: number;
  source: "lighthouse" | "checks";
  checks?: Check[];
  /** Core Web Vitals breakdown that explains a Lighthouse score */
  metrics?: PerfMetric[];
}

export interface RemediationItem {
  label: string;
  category: string;
  severity: Severity;
  detail: string;
}

export type Verdict = "ready" | "gaps" | "foundational";

export interface ScanResult {
  url: string;
  finalUrl: string;
  fetchedAt: string;
  overall: number;
  verdict: Verdict;
  categories: CategoryResult[];
  remediation: RemediationItem[];
  /** graceful-degradation / context notes shown to the user */
  notes: string[];
  weights: Record<CategoryKey, number>;
}

// ---------------------------------------------------------------------------
// AI-audit types (content relevance + strategic brief) — /api/ai-audit
// ---------------------------------------------------------------------------

export interface RelevancePage {
  url: string;
  title: string | null;
  /** 0-100 topical relevance to the inferred core offering */
  relevance: number;
  onTopic: boolean;
  reason: string;
  /** short evidence snippet so the judgment is auditable, never presented as fact */
  snippet: string;
}

export interface BriefItem {
  priority: number;
  title: string;
  rationale: string;
  category: string;
}

export interface AiAuditResult {
  /** what the LLM inferred the business primarily sells / offers */
  offering: string;
  industry: string;
  summary: string;
  /** 0-100 rollup of page relevance, or null if no pages could be analyzed */
  contentRelevanceScore: number | null;
  pages: RelevancePage[];
  brief: BriefItem[];
  notes: string[];
  model: string;
}

// ---------------------------------------------------------------------------
// Generative-fix types — /api/fixes
// ---------------------------------------------------------------------------

export interface FixRewrite {
  current: string | null;
  suggested: string;
  rationale: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface GeneratedFixes {
  title: FixRewrite;
  metaDescription: FixRewrite;
  /** paste-ready JSON-LD structured-data block */
  jsonLd: string;
  /** answer-first FAQ tuned for AEO citation */
  faq: FaqItem[];
  notes: string[];
  model: string;
}

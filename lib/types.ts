export type Severity = "high" | "med" | "low";

export type CategoryKey = "performance" | "seo" | "security" | "accessibility";

export interface Check {
  id: string;
  label: string;
  passed: boolean;
  /** false when we could not fetch the page to evaluate this check */
  verified: boolean;
  severity: Severity;
  detail: string;
}

export interface CategoryResult {
  key: CategoryKey;
  label: string;
  /** 0-100, or null when the signal was unavailable */
  score: number | null;
  weight: number;
  source: "lighthouse" | "checks";
  checks?: Check[];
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

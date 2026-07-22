import type { Check } from "../types";
import {
  countHeadings,
  extractHeadingTexts,
  extractJsonLdTypes,
  extractMainText,
} from "../extract";

/** Schema @types that signal AI-citable, structured content. */
const MEANINGFUL_TYPES = [
  "Organization",
  "FAQPage",
  "QAPage",
  "Article",
  "NewsArticle",
  "BlogPosting",
  "BreadcrumbList",
  "Product",
  "HowTo",
  "WebSite",
];

const QUESTION_WORDS = /^(how|what|why|when|where|who|which|can|do|does|is|are|should)\b/i;

export interface AeoInputs {
  html: string | null;
  /** whether /llms.txt returned 200 */
  llmsOk: boolean;
}

/**
 * On-page AEO-readiness checklist — the signals that make a page citable by AI
 * answer engines. Deterministic; returns Check[] scored via the shared scoreChecks().
 * When html is null (page unfetchable) content checks are marked unverified.
 */
export function analyzeAeo({ html, llmsOk }: AeoInputs): Check[] {
  const verified = html !== null;
  const doc = html ?? "";
  const text = verified ? extractMainText(doc) : "";
  const headings = extractHeadingTexts(doc);
  const { h1, h2 } = countHeadings(doc);

  const ldTypes = extractJsonLdTypes(doc);
  const meaningfulTypes = ldTypes.filter((t) => MEANINGFUL_TYPES.includes(t));

  const hasFaqSchema = ldTypes.some((t) => t === "FAQPage" || t === "QAPage");
  const questionHeadings = headings.filter((h) => QUESTION_WORDS.test(h)).length;

  // Answer-first: a short, direct paragraph early in the body.
  const firstPara = (doc.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const answerFirst = firstPara.length >= 40 && firstPara.length <= 320;

  // E-E-A-T: an author signal and/or an explicit date.
  const hasAuthor =
    /rel=["']author["']/i.test(doc) ||
    /<meta[^>]+name=["']author["']/i.test(doc) ||
    /"@type"\s*:\s*"Person"/i.test(doc) ||
    /\bby\s+[A-Z][a-z]+\s+[A-Z][a-z]+/.test(text.slice(0, 4000));
  const hasDate =
    /<time[\s>]/i.test(doc) ||
    /article:published_time|datePublished|dateModified/i.test(doc);

  // Evidence density: statistics and/or quotations lift AI citation ~30-41%.
  const hasStats = /\b\d{1,3}(\.\d+)?\s?%/.test(text) || /\$\s?\d/.test(text);
  const hasQuotes = /<blockquote[\s>]/i.test(doc) || /"@type"\s*:\s*"Quotation"/i.test(doc);

  return [
    {
      id: "aeo-schema",
      label: "Meaningful structured data (schema.org @types)",
      passed: meaningfulTypes.length > 0,
      verified,
      severity: "high",
      detail: meaningfulTypes.length
        ? `JSON-LD types found: ${meaningfulTypes.join(", ")}.`
        : ldTypes.length
          ? `JSON-LD present but no citation-relevant @types (found: ${ldTypes.join(", ") || "none"}).`
          : "No JSON-LD structured data — AI engines have no machine-readable context.",
    },
    {
      id: "aeo-faq",
      label: "FAQ / Q&A structure (answerable questions)",
      passed: hasFaqSchema || questionHeadings >= 2,
      verified,
      severity: "med",
      detail: hasFaqSchema
        ? "FAQPage/QAPage schema present."
        : questionHeadings >= 2
          ? `${questionHeadings} question-style headings found.`
          : "No FAQ schema or question-style headings — answer engines prefer explicit Q&A.",
    },
    {
      id: "aeo-answer-first",
      label: "Answer-first opening paragraph",
      passed: answerFirst,
      verified,
      severity: "med",
      detail: answerFirst
        ? `Opens with a concise ${firstPara.length}-char lead.`
        : "No short, direct opening answer — AI engines struggle to extract a snippet.",
    },
    {
      id: "aeo-eeat",
      label: "E-E-A-T signals (author and/or date)",
      passed: hasAuthor || hasDate,
      verified,
      severity: "med",
      detail:
        hasAuthor && hasDate
          ? "Author and date signals present."
          : hasAuthor
            ? "Author signal present; no clear date."
            : hasDate
              ? "Date signal present; no clear author."
              : "No author or date — weakens trust signals for AI citation.",
    },
    {
      id: "aeo-evidence",
      label: "Evidence density (statistics / quotations)",
      passed: hasStats || hasQuotes,
      verified,
      severity: "low",
      detail:
        hasStats || hasQuotes
          ? `Contains ${[hasStats && "statistics", hasQuotes && "quotations"].filter(Boolean).join(" and ")}.`
          : "No statistics or quotations detected — both materially lift AI-citation rates.",
    },
    {
      id: "aeo-headings",
      label: "Clean heading hierarchy",
      passed: h1 === 1 && h2 >= 1,
      verified,
      severity: "med",
      detail: `${h1} H1 and ${h2} H2 heading(s) — AI parsers rely on clear structure.`,
    },
    {
      id: "aeo-extractable",
      label: "Extractable main content (not a JS shell)",
      passed: text.length >= 500,
      verified,
      severity: "high",
      detail:
        text.length >= 500
          ? `~${text.length} chars of server-rendered text.`
          : `Only ~${text.length} chars of text in the HTML — content may be JS-rendered and invisible to AI crawlers.`,
    },
    {
      id: "aeo-llms-txt",
      label: "llms.txt present",
      passed: llmsOk,
      verified: true,
      severity: "low",
      detail: llmsOk
        ? "/llms.txt returned 200."
        : "No /llms.txt — the emerging manifest for guiding AI crawlers.",
    },
  ];
}

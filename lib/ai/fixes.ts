import { chatJson } from "./openrouter";
import type { FaqItem, FixRewrite } from "../types";

export interface FixInput {
  url: string;
  title: string | null;
  metaDescription: string | null;
  offering: string;
  pageText: string;
}

interface RawFixes {
  title: { suggested: string; rationale: string };
  metaDescription: { suggested: string; rationale: string };
  jsonLd: unknown;
  faq: FaqItem[];
}

/**
 * Generates paste-ready fixes: a rewritten title + meta description, a JSON-LD
 * structured-data block, and an answer-first FAQ tuned for AI-answer citation.
 */
export async function generateFixes(
  input: FixInput,
  signal?: AbortSignal,
): Promise<{
  title: FixRewrite;
  metaDescription: FixRewrite;
  jsonLd: string;
  faq: FaqItem[];
}> {
  const raw = await chatJson<RawFixes>(
    [
      {
        role: "system",
        content:
          "You are an expert SEO and AEO (answer-engine optimization) copywriter. Produce accurate, on-brand, non-hallucinated fixes grounded only in the provided page. Respond ONLY with JSON, no prose.",
      },
      {
        role: "user",
        content: `Page URL: ${input.url}
Business offering: ${input.offering}
Current <title>: ${input.title ?? "(none)"}
Current meta description: ${input.metaDescription ?? "(none)"}

Page text (for grounding — do not invent facts not supported here):
${input.pageText.slice(0, 4000)}

Produce:
- "title": {"suggested": "<50-60 char SEO title>", "rationale": "..."}
- "metaDescription": {"suggested": "<140-160 char description>", "rationale": "..."}
- "jsonLd": a valid schema.org JSON-LD object (Organization or FAQPage as appropriate) as a JSON object (not a string).
- "faq": 3-5 answer-first Q&A pairs a user might ask an AI about this business, each {"question": "...","answer": "<2-3 sentence direct answer>"}.

Respond as JSON: {"title":{...},"metaDescription":{...},"jsonLd":{...},"faq":[...]}`,
      },
    ],
    { temperature: 0.4, maxTokens: 1800, signal },
  );

  const jsonLd =
    typeof raw.jsonLd === "string"
      ? raw.jsonLd
      : JSON.stringify(raw.jsonLd, null, 2);

  return {
    title: {
      current: input.title,
      suggested: raw.title?.suggested ?? "",
      rationale: raw.title?.rationale ?? "",
    },
    metaDescription: {
      current: input.metaDescription,
      suggested: raw.metaDescription?.suggested ?? "",
      rationale: raw.metaDescription?.rationale ?? "",
    },
    jsonLd,
    faq: Array.isArray(raw.faq) ? raw.faq.slice(0, 5) : [],
  };
}

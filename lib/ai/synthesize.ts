import { chatJson } from "./openrouter";
import type { BriefItem } from "../types";

export interface SynthesisInput {
  offering: string;
  industry: string;
  categories: { label: string; score: number | null }[];
  failing: { category: string; label: string; detail: string }[];
  offTopicPages: { url: string; reason: string }[];
}

/**
 * Turns the raw audit signals into a context-aware executive summary + a
 * prioritized, reasoned action brief (not a flat checklist).
 */
export async function synthesizeBrief(
  input: SynthesisInput,
  signal?: AbortSignal,
): Promise<{ summary: string; brief: BriefItem[] }> {
  const scores = input.categories
    .map((c) => `${c.label}: ${c.score === null ? "n/a" : c.score}`)
    .join(", ");
  const failing = input.failing
    .slice(0, 20)
    .map((f) => `- [${f.category}] ${f.label}: ${f.detail}`)
    .join("\n");
  const offTopic = input.offTopicPages
    .slice(0, 10)
    .map((p) => `- ${p.url}: ${p.reason}`)
    .join("\n");

  return chatJson<{ summary: string; brief: BriefItem[] }>(
    [
      {
        role: "system",
        content:
          "You are a senior digital marketing strategist advising an enterprise. Weigh findings by business context (e.g. for a regulated financial-services brand, security and trust signals outrank cosmetic SEO). Respond ONLY with JSON, no prose.",
      },
      {
        role: "user",
        content: `Business offering: ${input.offering}
Industry: ${input.industry}

Category scores (0-100): ${scores}

Failing checks:
${failing || "(none)"}

Off-topic / low-relevance content:
${offTopic || "(none)"}

Write:
1. "summary": a 2-3 sentence executive summary of this site's AI-search & SEO readiness, specific to this business.
2. "brief": an ordered list of the most important actions (max 6), each with a "priority" (1 = highest), a short "title", a "category", and a "rationale" that explains WHY it matters for THIS business.

Respond as JSON: {"summary":"...","brief":[{"priority":1,"title":"...","category":"...","rationale":"..."}]}`,
      },
    ],
    { temperature: 0.3, maxTokens: 1400, signal },
  );
}

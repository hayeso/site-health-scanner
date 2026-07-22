import { DEFAULT_MODEL } from "../config";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatOpts {
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  /** Request provider-enforced JSON output (response_format json_object). */
  json?: boolean;
}

/** Whether the AI features are configured (an OpenRouter key is present). */
export function aiEnabled(): boolean {
  return !!process.env.OPENROUTER_API_KEY;
}

export function activeModel(): string {
  return process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
}

/** Call the OpenRouter chat-completions endpoint. Throws on failure. */
export async function chat(
  messages: ChatMessage[],
  { temperature = 0.2, maxTokens = 1500, signal, json = false }: ChatOpts = {},
): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set.");

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://site-health-scanner.vercel.app",
      "X-Title": "Answer-Ready Audit",
    },
    body: JSON.stringify({
      model: activeModel(),
      messages,
      temperature,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`OpenRouter ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("OpenRouter returned no message content.");
  }
  return content;
}

/** Leniently extract a JSON value from a model response (handles code fences / prose / trailing commas). */
export function parseJson<T>(raw: string): T {
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const start = s.search(/[[{]/);
  if (start > 0) s = s.slice(start);
  const lastBrace = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]"));
  if (lastBrace >= 0) s = s.slice(0, lastBrace + 1);

  try {
    return JSON.parse(s) as T;
  } catch {
    // Second pass: strip trailing commas (a common small-model mistake).
    const cleaned = s.replace(/,(\s*[}\]])/g, "$1");
    return JSON.parse(cleaned) as T;
  }
}

export async function chatJson<T>(
  messages: ChatMessage[],
  opts?: ChatOpts,
): Promise<T> {
  return parseJson<T>(await chat(messages, { json: true, ...opts }));
}

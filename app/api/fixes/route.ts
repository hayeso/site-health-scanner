import { NextResponse } from "next/server";
import { normalizeUrl, fetchText } from "@/lib/http";
import {
  extractMainText,
  extractMetaDescription,
  extractTitle,
} from "@/lib/extract";
import { aiEnabled, activeModel } from "@/lib/ai/openrouter";
import { generateFixes } from "@/lib/ai/fixes";
import type { GeneratedFixes } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface Body {
  url?: string;
  offering?: string;
}

export async function POST(req: Request) {
  if (!aiEnabled()) {
    return NextResponse.json(
      { error: "AI features are not configured. Set OPENROUTER_API_KEY to enable them." },
      { status: 503 },
    );
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const url = normalizeUrl(body.url ?? "");
  if (!url) {
    return NextResponse.json({ error: "Please enter a valid http(s) URL." }, { status: 400 });
  }

  const html = await fetchText(url, 12000);
  if (!html) {
    return NextResponse.json(
      { error: "Could not fetch the page to generate fixes." },
      { status: 502 },
    );
  }

  try {
    const fixes = await generateFixes({
      url,
      title: extractTitle(html),
      metaDescription: extractMetaDescription(html),
      offering: body.offering?.trim() || "this business",
      pageText: extractMainText(html),
    });

    const result: GeneratedFixes = {
      ...fixes,
      notes: [],
      model: activeModel(),
    };
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Fix generation failed." },
      { status: 502 },
    );
  }
}

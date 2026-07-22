// Dependency-free HTML extraction helpers shared by AEO checks and content crawl.

const BLOCK_STRIP = /<(script|style|noscript|template|svg)[\s\S]*?<\/\1>/gi;
const BOILERPLATE = /<(nav|header|footer|aside)[\s\S]*?<\/\1>/gi;

/** Decode the handful of HTML entities that matter for readable text. */
export function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

/** Strip boilerplate and tags to recover the main readable text of a page. */
export function extractMainText(html: string): string {
  let doc = html.replace(BLOCK_STRIP, " ").replace(BOILERPLATE, " ");
  doc = doc.replace(/<[^>]+>/g, " ");
  return decodeEntities(doc).replace(/\s+/g, " ").trim();
}

export function extractTitle(html: string): string | null {
  const m = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return m ? decodeEntities(m[1]).trim() : null;
}

export function extractMetaDescription(html: string): string | null {
  const m = html.match(
    /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i,
  );
  return m ? decodeEntities(m[1]).trim() : null;
}

/** Collect all schema.org @type values from JSON-LD blocks (recursively). */
export function extractJsonLdTypes(html: string): string[] {
  const types: string[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const collect = (node: unknown) => {
        if (Array.isArray(node)) return node.forEach(collect);
        if (node && typeof node === "object") {
          const obj = node as Record<string, unknown>;
          const t = obj["@type"];
          if (typeof t === "string") types.push(t);
          if (Array.isArray(t)) t.forEach((x) => typeof x === "string" && types.push(x));
          Object.values(obj).forEach(collect);
        }
      };
      collect(JSON.parse(m[1].trim()));
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }
  return [...new Set(types)];
}

export function countHeadings(html: string): { h1: number; h2: number; h3: number } {
  const count = (tag: string) =>
    (html.match(new RegExp(`<${tag}[\\s>]`, "gi")) ?? []).length;
  return { h1: count("h1"), h2: count("h2"), h3: count("h3") };
}

/** Visible text of h1-h3 headings, in document order. */
export function extractHeadingTexts(html: string): string[] {
  const texts: string[] = [];
  const re = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const t = decodeEntities(m[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (t) texts.push(t);
  }
  return texts;
}

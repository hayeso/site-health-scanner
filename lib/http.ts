// Shared HTTP helpers used across the scan / ai-audit / fixes routes.

// A standard browser UA, not a custom bot string. Many enterprise WAFs (Akamai,
// Cloudflare) block unrecognized bot signatures by default even for public,
// robots.txt-permitted pages — every mainstream auditing tool (Lighthouse,
// Screaming Frog, Ahrefs) presents a browser UA for this same reason.
export const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Normalize user input into a valid http(s) URL string, or null if invalid. */
export function normalizeUrl(input: string): string | null {
  let raw = input.trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Fetch a URL with a timeout and browser UA; never throws (returns null on failure). */
export async function safeFetch(
  url: string,
  timeoutMs: number,
): Promise<Response | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": UA, Accept: "text/html,*/*" },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Fetch a URL and return its text body, or null on any failure / non-200. */
export async function fetchText(
  url: string,
  timeoutMs: number,
): Promise<string | null> {
  const res = await safeFetch(url, timeoutMs);
  if (!res || !res.ok) return null;
  try {
    return await res.text();
  } catch {
    return null;
  }
}

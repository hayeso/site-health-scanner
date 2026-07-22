import type { Check } from "../types";

export interface SecurityInputs {
  headers: Headers | null;
  finalUrl: string;
}

/**
 * Evaluates security posture from the page's HTTP response headers.
 * When `headers` is null (page could not be fetched) checks are marked unverified.
 */
export function analyzeSecurity({ headers, finalUrl }: SecurityInputs): Check[] {
  const verified = headers !== null;
  const get = (name: string) => headers?.get(name) ?? null;
  const isHttps = finalUrl.startsWith("https://");

  const csp = get("content-security-policy");
  const xcto = get("x-content-type-options");
  const xfo = get("x-frame-options");
  const cspFrameAncestors = csp ? /frame-ancestors/i.test(csp) : false;

  return [
    {
      id: "https",
      label: "Served over HTTPS",
      passed: isHttps,
      verified: true, // final URL is known regardless of body fetch
      severity: "high",
      detail: isHttps ? "Final URL uses HTTPS." : "Site did not resolve to HTTPS.",
    },
    {
      id: "hsts",
      label: "HSTS (Strict-Transport-Security)",
      passed: !!get("strict-transport-security"),
      verified,
      severity: "high",
      detail: get("strict-transport-security")
        ? "HSTS header present."
        : "No Strict-Transport-Security header.",
    },
    {
      id: "csp",
      label: "Content-Security-Policy",
      passed: !!csp,
      verified,
      severity: "high",
      detail: csp ? "CSP header present." : "No Content-Security-Policy header.",
    },
    {
      id: "x-content-type-options",
      label: "X-Content-Type-Options: nosniff",
      passed: (xcto ?? "").toLowerCase().includes("nosniff"),
      verified,
      severity: "med",
      detail: xcto ? `Present: ${xcto}` : "Missing nosniff header.",
    },
    {
      id: "clickjacking",
      label: "Clickjacking protection (X-Frame-Options / frame-ancestors)",
      passed: !!xfo || cspFrameAncestors,
      verified,
      severity: "med",
      detail:
        xfo || cspFrameAncestors
          ? "Frame protection present."
          : "No X-Frame-Options or CSP frame-ancestors.",
    },
    {
      id: "referrer-policy",
      label: "Referrer-Policy",
      passed: !!get("referrer-policy"),
      verified,
      severity: "low",
      detail: get("referrer-policy")
        ? `Present: ${get("referrer-policy")}`
        : "No Referrer-Policy header.",
    },
    {
      id: "permissions-policy",
      label: "Permissions-Policy",
      passed: !!get("permissions-policy"),
      verified,
      severity: "low",
      detail: get("permissions-policy")
        ? "Permissions-Policy present."
        : "No Permissions-Policy header.",
    },
  ];
}

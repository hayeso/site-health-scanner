"use client";

import { useState } from "react";
import type { CategoryResult, ScanResult } from "@/lib/types";

const VERDICT_LABEL: Record<string, string> = {
  ready: "Replatform-ready",
  gaps: "Gaps to close",
  foundational: "Foundational work needed",
};

const EXAMPLES = ["stripe.com", "hsbc.com", "mailchimp.com"];

function scoreClass(score: number | null): string {
  if (score === null) return "na";
  if (score >= 85) return "good";
  if (score >= 60) return "warn";
  return "crit";
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  async function scan(target: string) {
    const value = target.trim();
    if (!value) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: value }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Scan failed. Please try another URL.");
      } else {
        setResult(data as ScanResult);
      }
    } catch {
      setError("Network error — could not reach the scanner.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="wrap">
      <header className="masthead">
        <p className="eyebrow">Replatforming-Readiness Scanner</p>
        <h1>How ready is a marketing site to replatform?</h1>
        <p className="dek">
          Enter any public URL. The scanner runs live Lighthouse, header, and
          technical-SEO checks, then scores the site across four dimensions and ranks
          the fixes by impact.
        </p>

        <form
          className="scanbar"
          onSubmit={(e) => {
            e.preventDefault();
            scan(url);
          }}
        >
          <input
            type="text"
            inputMode="url"
            placeholder="e.g. stripe.com"
            aria-label="Website URL to scan"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={loading}
          />
          <button type="submit" disabled={loading}>
            {loading ? "Scanning…" : "Scan"}
          </button>
        </form>
        <div className="examples">
          <span>Try:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              className="chip"
              disabled={loading}
              onClick={() => {
                setUrl(ex);
                scan(ex);
              }}
            >
              {ex}
            </button>
          ))}
        </div>
      </header>

      {loading && (
        <div className="status">
          <div className="spinner" aria-hidden="true" />
          <p>
            Running a live Lighthouse audit — this can take 15–30 seconds for the
            first scan of a site.
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="status error" role="alert">
          {error}
        </div>
      )}

      {result && !loading && <Results result={result} />}

      <footer className="site-foot">
        Scores: Performance 30% · Technical SEO 30% · Security 25% · Accessibility
        15%. Data from Google PageSpeed Insights (Lighthouse) plus live HTTP header
        and HTML checks. Public data only.
      </footer>
    </main>
  );
}

function Results({ result }: { result: ScanResult }) {
  return (
    <section className="results">
      <div className={`headline ${scoreClass(result.overall)}`}>
        <div className="headline-score">
          <span className="num">{result.overall}</span>
          <span className="denom">/ 100</span>
        </div>
        <div className="headline-meta">
          <span className={`verdict ${scoreClass(result.overall)}`}>
            {VERDICT_LABEL[result.verdict]}
          </span>
          <a href={result.finalUrl} target="_blank" rel="noreferrer" className="scanned-url">
            {result.finalUrl}
          </a>
        </div>
      </div>

      {result.notes.length > 0 && (
        <ul className="notes">
          {result.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}

      <div className="cat-grid">
        {result.categories.map((c) => (
          <CategoryCard key={c.key} cat={c} />
        ))}
      </div>

      {result.remediation.length > 0 && (
        <div className="remediation">
          <h2>Prioritized fixes</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Priority</th>
                  <th>Issue</th>
                  <th>Area</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {result.remediation.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <span className={`sev sev-${r.severity}`}>{r.severity}</span>
                    </td>
                    <td className="issue">{r.label}</td>
                    <td>{r.category}</td>
                    <td className="detail">{r.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function CategoryCard({ cat }: { cat: CategoryResult }) {
  const cls = scoreClass(cat.score);
  return (
    <div className="cat-card">
      <div className="cat-head">
        <span className="cat-label">{cat.label}</span>
        <span className={`cat-score ${cls}`}>
          {cat.score === null ? "N/A" : cat.score}
        </span>
      </div>
      <div className="meter">
        <div
          className={`meter-fill ${cls}`}
          style={{ width: `${cat.score ?? 0}%` }}
        />
      </div>
      <span className="cat-weight">{Math.round(cat.weight * 100)}% of overall</span>
      {cat.checks && (
        <ul className="checklist">
          {cat.checks.map((ch) => (
            <li key={ch.id} className={ch.verified ? (ch.passed ? "pass" : "fail") : "unknown"}>
              <span className="tick" aria-hidden="true">
                {ch.verified ? (ch.passed ? "✓" : "✕") : "–"}
              </span>
              <span className="ck-label" title={ch.detail}>
                {ch.label}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

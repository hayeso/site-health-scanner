"use client";

import { useState } from "react";
import type {
  AiAuditResult,
  CategoryResult,
  GeneratedFixes,
  RelevancePage,
  ScanResult,
} from "@/lib/types";

const VERDICT_LABEL: Record<string, string> = {
  ready: "AI-search ready",
  gaps: "Gaps to close",
  foundational: "Foundational work needed",
};

const EXAMPLES = ["stripe.com", "aviva.ie", "mailchimp.com"];
const DEPTHS = [1, 5, 10];

function scoreClass(score: number | null): string {
  if (score === null) return "na";
  if (score >= 85) return "good";
  if (score >= 60) return "warn";
  return "crit";
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [depth, setDepth] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [ai, setAi] = useState<AiAuditResult | null>(null);

  const [fixLoading, setFixLoading] = useState(false);
  const [fixError, setFixError] = useState<string | null>(null);
  const [fixes, setFixes] = useState<GeneratedFixes | null>(null);

  async function scan(target: string) {
    const value = target.trim();
    if (!value) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setAi(null);
    setAiError(null);
    setFixes(null);
    setFixError(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: value }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Scan failed. Please try another URL.");
      else setResult(data as ScanResult);
    } catch {
      setError("Network error — could not reach the scanner.");
    } finally {
      setLoading(false);
    }
  }

  async function runAiAudit() {
    if (!result) return;
    setAiLoading(true);
    setAiError(null);
    setAi(null);
    try {
      const res = await fetch("/api/ai-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: result.url,
          depth,
          categories: result.categories.map((c) => ({ label: c.label, score: c.score })),
          failing: result.remediation.map((r) => ({
            category: r.category,
            label: r.label,
            detail: r.detail,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) setAiError(data.error ?? "AI audit failed.");
      else setAi(data as AiAuditResult);
    } catch {
      setAiError("Network error — could not run the AI audit.");
    } finally {
      setAiLoading(false);
    }
  }

  async function draftFixes() {
    if (!result) return;
    setFixLoading(true);
    setFixError(null);
    setFixes(null);
    try {
      const res = await fetch("/api/fixes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: result.url, offering: ai?.offering }),
      });
      const data = await res.json();
      if (!res.ok) setFixError(data.error ?? "Fix generation failed.");
      else setFixes(data as GeneratedFixes);
    } catch {
      setFixError("Network error — could not generate fixes.");
    } finally {
      setFixLoading(false);
    }
  }

  return (
    <main className="wrap">
      <header className="masthead">
        <p className="eyebrow">AI SEO &amp; AEO Audit</p>
        <h1>Is this site ready to be found — and cited — by AI?</h1>
        <p className="dek">
          Paste any public URL. A fast technical scan grades performance, security,
          SEO and <strong>AEO readiness</strong> (how citable your content is to AI
          answer engines). Then AI reads the site, checks whether the content is
          actually about what you sell, and <strong>drafts the fixes</strong>.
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
            placeholder="e.g. aviva.ie"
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
          <p>Running a live Lighthouse audit — this can take 15–30 seconds.</p>
        </div>
      )}

      {error && !loading && (
        <div className="status error" role="alert">
          {error}
        </div>
      )}

      {result && !loading && (
        <>
          <Results result={result} />
          <AiSection
            depth={depth}
            setDepth={setDepth}
            loading={aiLoading}
            error={aiError}
            ai={ai}
            onRun={runAiAudit}
          />
          <FixesSection
            loading={fixLoading}
            error={fixError}
            fixes={fixes}
            onRun={draftFixes}
            hasAudit={!!ai}
          />
        </>
      )}

      <footer className="site-foot">
        Overall score weights: Performance 20% · Technical SEO 20% · AEO Readiness
        20% · Security 15% · Accessibility 10% · Content Relevance 15%. Technical data
        from Google PageSpeed Insights + live HTTP/HTML checks; AI analysis via
        OpenRouter. Public data only.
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
        <div className={`meter-fill ${cls}`} style={{ width: `${cat.score ?? 0}%` }} />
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

function AiSection({
  depth,
  setDepth,
  loading,
  error,
  ai,
  onRun,
}: {
  depth: number;
  setDepth: (n: number) => void;
  loading: boolean;
  error: string | null;
  ai: AiAuditResult | null;
  onRun: () => void;
}) {
  return (
    <section className="ai-section">
      <div className="ai-head">
        <div>
          <h2>AI content audit</h2>
          <p className="ai-sub">
            AI infers what this business sells, then checks whether the site&apos;s
            content actually supports it — the &ldquo;cakes on an insurance
            site&rdquo; test — and writes a prioritized brief.
          </p>
        </div>
        {!ai && (
          <div className="ai-controls">
            <label className="depth">
              Pages
              <select
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                disabled={loading}
              >
                {DEPTHS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <button className="ai-btn" onClick={onRun} disabled={loading}>
              {loading ? "Analyzing…" : "Run AI audit"}
            </button>
          </div>
        )}
      </div>

      {loading && (
        <div className="status">
          <div className="spinner" aria-hidden="true" />
          <p>Reading the site with AI and scoring topical relevance…</p>
        </div>
      )}
      {error && !loading && (
        <div className="status error" role="alert">
          {error}
        </div>
      )}

      {ai && !loading && (
        <div className="ai-result">
          <div className="offering">
            <span className="offering-k">Inferred offering</span>
            <span className="offering-v">{ai.offering}</span>
            <span className="industry-chip">{ai.industry}</span>
          </div>

          <p className="ai-summary">{ai.summary}</p>

          <div className="ai-grid">
            <div className="relevance-card">
              <div className="cat-head">
                <span className="cat-label">Content Relevance</span>
                <span className={`cat-score ${scoreClass(ai.contentRelevanceScore)}`}>
                  {ai.contentRelevanceScore ?? "N/A"}
                </span>
              </div>
              <div className="meter">
                <div
                  className={`meter-fill ${scoreClass(ai.contentRelevanceScore)}`}
                  style={{ width: `${ai.contentRelevanceScore ?? 0}%` }}
                />
              </div>
              <span className="cat-weight">
                {ai.pages.length} page{ai.pages.length === 1 ? "" : "s"} analyzed
              </span>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Page</th>
                  <th>Relevance</th>
                  <th>Verdict</th>
                  <th>Why</th>
                </tr>
              </thead>
              <tbody>
                {ai.pages.map((p) => (
                  <RelevanceRow key={p.url} page={p} />
                ))}
              </tbody>
            </table>
          </div>

          {ai.brief.length > 0 && (
            <div className="brief">
              <h3>AI strategic brief</h3>
              <ol className="brief-list">
                {ai.brief.map((b, i) => (
                  <li key={i}>
                    <div className="brief-top">
                      <span className="brief-title">{b.title}</span>
                      <span className="brief-cat">{b.category}</span>
                    </div>
                    <p className="brief-why">{b.rationale}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {ai.notes.map((n, i) => (
            <p key={i} className="ai-note">
              {n}
            </p>
          ))}
          <p className="model-tag">Model: {ai.model}</p>
        </div>
      )}
    </section>
  );
}

function RelevanceRow({ page }: { page: RelevancePage }) {
  const cls = scoreClass(page.relevance);
  const path = (() => {
    try {
      return new URL(page.url).pathname || "/";
    } catch {
      return page.url;
    }
  })();
  return (
    <tr>
      <td className="issue" title={page.url}>
        {path}
      </td>
      <td>
        <div className="mini-meter">
          <div className={`meter-fill ${cls}`} style={{ width: `${page.relevance}%` }} />
        </div>
        <span className="mini-score">{page.relevance}</span>
      </td>
      <td>
        <span className={`sev ${page.onTopic ? "sev-low" : "sev-high"}`}>
          {page.onTopic ? "on-topic" : "off-topic"}
        </span>
      </td>
      <td className="detail">
        {page.reason}
        {page.snippet && <span className="snippet">“{page.snippet}”</span>}
      </td>
    </tr>
  );
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="copy-btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* clipboard unavailable */
        }
      }}
    >
      {copied ? "Copied ✓" : `Copy ${label}`}
    </button>
  );
}

function FixesSection({
  loading,
  error,
  fixes,
  onRun,
  hasAudit,
}: {
  loading: boolean;
  error: string | null;
  fixes: GeneratedFixes | null;
  onRun: () => void;
  hasAudit: boolean;
}) {
  return (
    <section className="fixes-section">
      <div className="ai-head">
        <div>
          <h2>Generative fixes</h2>
          <p className="ai-sub">
            AI drafts the actual artifacts — a rewritten title &amp; meta
            description, paste-ready JSON-LD schema, and an answer-first FAQ tuned
            for AI citation.{" "}
            {!hasAudit && "Run the AI audit first for offering-aware fixes."}
          </p>
        </div>
        {!fixes && (
          <button className="ai-btn" onClick={onRun} disabled={loading}>
            {loading ? "Drafting…" : "Draft fixes with AI"}
          </button>
        )}
      </div>

      {loading && (
        <div className="status">
          <div className="spinner" aria-hidden="true" />
          <p>Generating fixes…</p>
        </div>
      )}
      {error && !loading && (
        <div className="status error" role="alert">
          {error}
        </div>
      )}

      {fixes && !loading && (
        <div className="fixes-result">
          <div className="fix-block">
            <div className="fix-head">
              <span className="fix-label">Title tag</span>
              <CopyBlock label="title" text={fixes.title.suggested} />
            </div>
            {fixes.title.current && (
              <p className="fix-current">Current: {fixes.title.current}</p>
            )}
            <p className="fix-suggested">{fixes.title.suggested}</p>
            <p className="fix-why">{fixes.title.rationale}</p>
          </div>

          <div className="fix-block">
            <div className="fix-head">
              <span className="fix-label">Meta description</span>
              <CopyBlock label="meta" text={fixes.metaDescription.suggested} />
            </div>
            {fixes.metaDescription.current && (
              <p className="fix-current">Current: {fixes.metaDescription.current}</p>
            )}
            <p className="fix-suggested">{fixes.metaDescription.suggested}</p>
            <p className="fix-why">{fixes.metaDescription.rationale}</p>
          </div>

          <div className="fix-block">
            <div className="fix-head">
              <span className="fix-label">JSON-LD structured data</span>
              <CopyBlock label="JSON-LD" text={fixes.jsonLd} />
            </div>
            <pre className="code">{fixes.jsonLd}</pre>
          </div>

          {fixes.faq.length > 0 && (
            <div className="fix-block">
              <div className="fix-head">
                <span className="fix-label">Answer-first FAQ (AEO)</span>
                <CopyBlock
                  label="FAQ"
                  text={fixes.faq.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n")}
                />
              </div>
              <dl className="faq">
                {fixes.faq.map((f, i) => (
                  <div key={i}>
                    <dt>{f.question}</dt>
                    <dd>{f.answer}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <p className="model-tag">Model: {fixes.model}</p>
        </div>
      )}
    </section>
  );
}

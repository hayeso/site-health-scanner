"use client";

import { useState } from "react";
import type {
  AiAuditResult,
  CategoryResult,
  Check,
  GeneratedFixes,
  PerfMetric,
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

const ratingClass: Record<PerfMetric["rating"], string> = {
  good: "good",
  warn: "warn",
  poor: "crit",
};

function findCat(result: ScanResult, key: string): CategoryResult | undefined {
  return result.categories.find((c) => c.key === key);
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [depth, setDepth] = useState(10);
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
      if (!res.ok) {
        setError(data.error ?? "Scan failed. Please try another URL.");
      } else {
        setResult(data as ScanResult);
        runAiAudit(data as ScanResult); // cohesive run: AI audit follows the scan
      }
    } catch {
      setError("Network error — could not reach the scanner.");
    } finally {
      setLoading(false);
    }
  }

  async function runAiAudit(scanResult: ScanResult) {
    setAiLoading(true);
    setAiError(null);
    setAi(null);
    try {
      const res = await fetch("/api/ai-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: scanResult.url,
          depth,
          categories: scanResult.categories.map((c) => ({ label: c.label, score: c.score })),
          failing: scanResult.remediation.map((r) => ({
            category: r.category,
            label: r.label,
            detail: r.detail,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) setAiError(data.error ?? "AI audit unavailable.");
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
          Paste any public URL. One run grades the technical foundation, checks
          whether the content matches what the business actually sells, measures
          how citable it is to AI answer engines, and drafts the fixes.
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
            aria-label="Website URL to audit"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={loading}
          />
          <label className="depth">
            Sample
            <select value={depth} onChange={(e) => setDepth(Number(e.target.value))} disabled={loading}>
              {DEPTHS.map((d) => (
                <option key={d} value={d}>
                  {d} pages
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={loading}>
            {loading ? "Auditing…" : "Audit"}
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
          <p>Running the technical audit (live Lighthouse) — 15–30 seconds.</p>
        </div>
      )}

      {error && !loading && (
        <div className="status error" role="alert">
          {error}
        </div>
      )}

      {result && !loading && (
        <>
          <Snapshot
            result={result}
            ai={ai}
            aiLoading={aiLoading}
            aiError={aiError}
            fixes={fixes}
            fixLoading={fixLoading}
            fixError={fixError}
            onDraft={draftFixes}
          />
          <ContentSegment
            result={result}
            ai={ai}
            aiLoading={aiLoading}
            aiError={aiError}
            depth={depth}
            fixes={fixes}
          />
          <AeoSegment result={result} ai={ai} aiLoading={aiLoading} fixes={fixes} />
          <PerformanceSegment result={result} />
          <TechnicalSegment result={result} fixes={fixes} />
        </>
      )}

      <footer className="site-foot">
        Weights: Performance 20 · Technical SEO 20 · AEO Readiness 20 · Security 15 ·
        Accessibility 10 · Content Relevance 15. Technical data from Google PageSpeed
        Insights + live HTTP/HTML checks; AI analysis via OpenRouter. Public data only;
        AI judgments carry evidence and are not presented as fact.
      </footer>
    </main>
  );
}

/* ---------------- Snapshot ---------------- */

function Snapshot({
  result,
  ai,
  aiLoading,
  aiError,
  fixes,
  fixLoading,
  fixError,
  onDraft,
}: {
  result: ScanResult;
  ai: AiAuditResult | null;
  aiLoading: boolean;
  aiError: string | null;
  fixes: GeneratedFixes | null;
  fixLoading: boolean;
  fixError: string | null;
  onDraft: () => void;
}) {
  return (
    <section className="snapshot">
      <div className={`snap-score ${scoreClass(result.overall)}`}>
        <span className="num">{result.overall}</span>
        <span className="denom">/100</span>
        <span className="verdict">{VERDICT_LABEL[result.verdict]}</span>
      </div>
      <div className="snap-body">
        <a href={result.finalUrl} target="_blank" rel="noreferrer" className="scanned-url">
          {result.finalUrl}
        </a>
        {aiLoading && <p className="snap-summary muted">Reading the site with AI…</p>}
        {ai && (
          <>
            <p className="snap-summary">{ai.summary}</p>
            <p className="snap-offering">
              <span className="offering-k">Sells</span> {ai.offering}
              <span className="industry-chip">{ai.industry}</span>
            </p>
          </>
        )}
        {aiError && !aiLoading && (
          <p className="snap-summary muted">AI analysis unavailable ({aiError}).</p>
        )}
        <div className="snap-actions">
          {!fixes && (
            <button className="ai-btn" onClick={onDraft} disabled={fixLoading}>
              {fixLoading ? "Drafting fixes…" : "Draft AI fixes"}
            </button>
          )}
          {fixes && <span className="done-tag">✓ AI fixes drafted below</span>}
          {fixError && <span className="err-tag">{fixError}</span>}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Segment shell ---------------- */

function Segment({
  n,
  title,
  audience,
  score,
  children,
}: {
  n: number;
  title: string;
  audience?: string;
  score?: number | null;
  children: React.ReactNode;
}) {
  return (
    <section className="segment">
      <div className="seg-head">
        <span className="seg-n">{n}</span>
        <h2>{title}</h2>
        {audience && <span className="seg-audience">{audience}</span>}
        {score !== undefined && (
          <span className={`seg-score ${scoreClass(score)}`}>
            {score === null ? "N/A" : score}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

/* ---------------- 1. Content & Messaging ---------------- */

function ContentSegment({
  result,
  ai,
  aiLoading,
  aiError,
  depth,
  fixes,
}: {
  result: ScanResult;
  ai: AiAuditResult | null;
  aiLoading: boolean;
  aiError: string | null;
  depth: number;
  fixes: GeneratedFixes | null;
}) {
  const seo = findCat(result, "seo");
  const titleCheck = seo?.checks?.find((c) => c.id === "title");
  const metaCheck = seo?.checks?.find((c) => c.id === "meta-description");

  return (
    <Segment
      n={1}
      title="Content & Messaging"
      audience="content / marketing"
      score={ai?.contentRelevanceScore}
    >
      <p className="seg-lead">
        Does the site actually talk about what it sells — and do the titles sell it?
      </p>

      {aiLoading && (
        <div className="inline-status">
          <div className="spinner sm" aria-hidden="true" /> Scoring content relevance…
        </div>
      )}
      {aiError && !aiLoading && <p className="muted small">Relevance analysis unavailable.</p>}

      {ai && (
        <>
          <p className="sample-note">
            Sampled {ai.pages.length} page{ai.pages.length === 1 ? "" : "s"} (up to {depth}).
            This is a spot-check — a full-site audit crawls every URL for a definitive
            view, but takes considerably longer.
          </p>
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
        </>
      )}

      <div className="subblock">
        <h3>Titles &amp; meta description</h3>
        <ul className="checklist wide">
          {titleCheck && <CheckLi check={titleCheck} />}
          {metaCheck && <CheckLi check={metaCheck} />}
        </ul>
        {fixes && (
          <div className="fixes-inline">
            <FixRow label="Suggested title" text={fixes.title.suggested} rationale={fixes.title.rationale} current={fixes.title.current} />
            <FixRow label="Suggested meta description" text={fixes.metaDescription.suggested} rationale={fixes.metaDescription.rationale} current={fixes.metaDescription.current} />
          </div>
        )}
      </div>
    </Segment>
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

/* ---------------- 2. AI Readiness (AEO) + Recommendations ---------------- */

function AeoSegment({
  result,
  ai,
  aiLoading,
  fixes,
}: {
  result: ScanResult;
  ai: AiAuditResult | null;
  aiLoading: boolean;
  fixes: GeneratedFixes | null;
}) {
  const aeo = findCat(result, "aeo");
  return (
    <Segment n={2} title="AI Answer-Engine Readiness" audience="AEO / GEO" score={aeo?.score ?? null}>
      <p className="seg-lead">
        How likely is this page to be quoted by ChatGPT, Perplexity &amp; Google AI
        Overviews — and what to do about it.
      </p>

      {aeo?.checks && (
        <ul className="checklist wide">
          {aeo.checks.map((c) => (
            <CheckLi key={c.id} check={c} />
          ))}
        </ul>
      )}

      <div className="subblock">
        <h3>AI recommendations</h3>
        {aiLoading && (
          <div className="inline-status">
            <div className="spinner sm" aria-hidden="true" /> Writing recommendations…
          </div>
        )}
        {ai && ai.brief.length > 0 && <ChecklistRecs items={ai.brief} />}
        {ai && ai.brief.length === 0 && <p className="muted small">No recommendations generated.</p>}
      </div>

      {fixes && fixes.faq.length > 0 && (
        <div className="subblock">
          <div className="fix-head">
            <h3>Answer-first FAQ (drafted)</h3>
            <CopyBlock label="FAQ" text={fixes.faq.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n")} />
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
    </Segment>
  );
}

function ChecklistRecs({ items }: { items: { title: string; category: string; rationale: string }[] }) {
  const [done, setDone] = useState<Set<number>>(new Set());
  const toggle = (i: number) =>
    setDone((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  return (
    <ul className="recs">
      {items.map((it, i) => (
        <li key={i} className={done.has(i) ? "checked" : ""}>
          <label>
            <input type="checkbox" checked={done.has(i)} onChange={() => toggle(i)} />
            <span className="rec-body">
              <span className="rec-top">
                <span className="rec-title">{it.title}</span>
                <span className="rec-cat">{it.category}</span>
              </span>
              <span className="rec-why">{it.rationale}</span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- 3. Performance & Speed ---------------- */

function PerformanceSegment({ result }: { result: ScanResult }) {
  const perf = findCat(result, "performance");
  const a11y = findCat(result, "accessibility");
  const opps = result.remediation.filter((r) => r.category === "Performance");

  return (
    <Segment n={3} title="Performance & Speed" audience="engineering" score={perf?.score ?? null}>
      <p className="seg-lead">
        Real Lighthouse lab data — the metrics behind the score, and the biggest wins.
      </p>

      {perf?.metrics && perf.metrics.length > 0 ? (
        <div className="metrics">
          {perf.metrics.map((m) => (
            <div key={m.id} className={`metric ${ratingClass[m.rating]}`}>
              <span className="metric-val">{m.value}</span>
              <span className="metric-label">{m.label}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted small">
          Lab metrics unavailable (PageSpeed did not return data for this URL).
        </p>
      )}

      {opps.length > 0 && (
        <div className="subblock">
          <h3>Biggest opportunities</h3>
          <ul className="opps">
            {opps.map((o, i) => (
              <li key={i}>
                <span className="opp-label">{o.label}</span>
                <span className="opp-detail">{o.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="a11y-line">
        Accessibility:{" "}
        <span className={`inline-score ${scoreClass(a11y?.score ?? null)}`}>
          {a11y?.score ?? "N/A"}
        </span>{" "}
        (Lighthouse)
      </p>
    </Segment>
  );
}

/* ---------------- 4. Technical Foundation (collapsible) ---------------- */

function TechnicalSegment({ result, fixes }: { result: ScanResult; fixes: GeneratedFixes | null }) {
  const [open, setOpen] = useState(false);
  const seo = findCat(result, "seo");
  const security = findCat(result, "security");
  const techSeo = (seo?.checks ?? []).filter(
    (c) => c.id !== "title" && c.id !== "meta-description",
  );

  return (
    <section className="segment">
      <button className="seg-head collapsible" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="seg-n">4</span>
        <h2>Technical Foundation</h2>
        <span className="seg-audience">engineering / platform</span>
        <span className="chevron">{open ? "▾" : "▸"}</span>
      </button>

      {open && (
        <div className="tech-body">
          {security?.checks && (
            <div className="subblock">
              <h3>Security ({security.score ?? "N/A"})</h3>
              <ul className="checklist wide">
                {security.checks.map((c) => (
                  <CheckLi key={c.id} check={c} />
                ))}
              </ul>
            </div>
          )}
          <div className="subblock">
            <h3>Technical SEO ({seo?.score ?? "N/A"})</h3>
            <ul className="checklist wide">
              {techSeo.map((c) => (
                <CheckLi key={c.id} check={c} />
              ))}
            </ul>
          </div>
          {fixes && (
            <div className="subblock">
              <div className="fix-head">
                <h3>JSON-LD structured data (drafted)</h3>
                <CopyBlock label="JSON-LD" text={fixes.jsonLd} />
              </div>
              <pre className="code">{fixes.jsonLd}</pre>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------------- shared bits ---------------- */

function CheckLi({ check }: { check: Check }) {
  const cls = check.verified ? (check.passed ? "pass" : "fail") : "unknown";
  return (
    <li className={cls}>
      <span className="tick" aria-hidden="true">
        {check.verified ? (check.passed ? "✓" : "✕") : "–"}
      </span>
      <span className="ck-body">
        <span className="ck-label">{check.label}</span>
        <span className="ck-detail">{check.detail}</span>
      </span>
    </li>
  );
}

function FixRow({
  label,
  text,
  rationale,
  current,
}: {
  label: string;
  text: string;
  rationale: string;
  current: string | null;
}) {
  return (
    <div className="fix-row">
      <div className="fix-head">
        <span className="fix-label">{label}</span>
        <CopyBlock label="text" text={text} />
      </div>
      {current && <p className="fix-current">{current}</p>}
      <p className="fix-suggested">{text}</p>
      {rationale && <p className="fix-why">{rationale}</p>}
    </div>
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

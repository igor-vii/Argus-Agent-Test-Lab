import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyBox } from "@/components/copy-box";
import catalogData from "@/data/observer-catalog.json";
import recordsData from "@/data/observer-records.json";
import { verifyObserverRecord, OBSERVER_COLORS } from "@/lib/observer";
import { CONSOLE_URL } from "@/lib/lab-data";

/**
 * /listed/:id — one static, indexable page per OBSERVED listing (third trust
 * root). Renders the observation history, the 12-check result with details,
 * the raw 402 body as observed, and the on-demand badge snippet. Every signed
 * record shown here is re-verified at build time by gen-observer-catalog.mjs
 * (which runs verify-registry first) — a broken chain fails the build.
 */

interface CatalogEntry {
  id: string;
  url: string;
  kind: string;
  source: string;
  first_seen: string | null;
  last_checked: string | null;
  days_checked: number;
  issues_days: number;
  flagged_issues: boolean;
  last_result: string;
  checks_passed: number | null;
  checks_total: number | null;
  checks_summary?: string | null;
  corrections?: Array<{ seq: string; title: string; record_url: string }>;
  records: Array<{ seq: string; date: string; result: string; record_url: string }>;
  badge_url: string;
  badge_alt: string;
}

interface RecordDetail {
  listing_id: string;
  record: {
    seq: string;
    record_id: string;
    issued_at: string;
    result: string;
    check_spec: { id: string; version: number; sha256: string };
    checks: Array<{ id: string; title: string; pass: boolean; status?: string; detail: string }>;
    http_status: number | null;
    raw_402: unknown;
    challenge_source?: string | null;
    error: string | null;
    signer_key_id: string;
    signature: string | null;
  } | null;
  public_jwk: JsonWebKey | null;
}

const catalog = catalogData as CatalogEntry[];
const records = recordsData as RecordDetail[];

// status-aware per-record check score (v1 records fall back to the pass flag)
function checksScore(r: { checks: Array<{ pass: boolean; status?: string }> }): string {
  const n = { pass: 0, fail: 0, na: 0, unknown: 0 };
  for (const c of r.checks ?? []) {
    const st = c.status ?? (c.pass ? "pass" : "fail");
    n[st === "not_applicable" ? "na" : st] += 1;
  }
  const extras = [n.fail ? `${n.fail} fail` : "", n.unknown ? `${n.unknown} unk` : "", n.na ? `${n.na} n/a` : ""]
    .filter(Boolean)
    .join(" · ");
  return `${n.pass}/${r.checks?.length ?? 0}${extras ? ` (${extras})` : ""}`;
}

export function generateStaticParams() {
  return catalog.map((c) => ({ id: c.id }));
}

function listingMetadata(c: CatalogEntry): Metadata {
  const score = c.checks_summary ?? `${c.checks_passed ?? "—"}/${c.checks_total ?? "—"} pre-registered spec checks`;
  const summary = `Passive observation of ${c.url}: ${score} on the unpaid 402 response. Observation, not a sealed audit — no endorsement.`;
  return {
    title: `Observed: ${c.url} — Argus observer registry`,
    description: summary.slice(0, 157),
    alternates: { canonical: `/listed/${c.id}` },
  };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const c = catalog.find((x) => x.id === id);
  if (!c) return { title: "Listing not found — Argus observer registry" };
  return listingMetadata(c);
}

function ResultChip({ result, flagged }: { result: string; flagged: boolean }) {
  const tone = flagged
    ? "border-[#CF222E]/40 text-[#CF222E]"
    : result === "CONCLUSIVE_PASS"
      ? "border-[#0969DA]/40 text-[#0969DA]"
      : "border-al-line text-al-muted";
  return (
    <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${tone}`}>
      {flagged ? "issues · 3+ days" : result === "CONCLUSIVE_PASS" ? "observed · all checks" : "observed · deviations"}
    </span>
  );
}

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = catalog.find((x) => x.id === id);
  if (!c) notFound();

  const recs = records
    .filter((r) => r.listing_id === c.id)
    .sort((a, b) => String(a.record?.seq ?? "").localeCompare(String(b.record?.seq ?? "")));
  const latest = recs[recs.length - 1]?.record ?? null;
  const latestJwk = recs[recs.length - 1]?.public_jwk ?? null;
  // defense in depth: the catalog was verified at build time; re-check the
  // signature again here so a stale/corrupted data file can't render a record
  const verified = latest ? verifyObserverRecord({ ...latest, public_jwk: latestJwk }) : false;
  const siteUrl = "https://argus-lab.tech";
  const md = latest
    ? `[![${c.badge_alt}](${siteUrl}/badge/${c.id}.svg)](${siteUrl}/listed/${c.id})`
    : "";

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-al-muted">
        <Link href="/listed" className="hover:text-al-text">
          ← observer registry
        </Link>
      </p>
      <h1 className="mt-2 break-all text-xl font-bold tracking-tight text-al-text sm:text-2xl">{c.url}</h1>

      {/* the contract, on every listing page */}
      <div className="mt-4 rounded-lg border border-al-line bg-al-panel p-4">
        <p className="text-sm leading-relaxed text-al-muted">
          <span className="font-semibold text-al-text">Observation, not a sealed audit.</span> Passive checks only:
          one unpaid GET, 12 pre-registered spec checks (CHECK-SPEC v{latest?.check_spec.version ?? 1}), no payment
          made, no battery run, no fault injection, no endorsement. This record is signed with the observer key
          ({latest?.signer_key_id ?? "—"}, class &quot;observer&quot;) — a different trust root from the canonical
          seals; it can never render green and never says &quot;sealed&quot;.
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={c.badge_url} alt={c.badge_alt} width={300} height={20} className="h-5 w-auto max-w-full" />
        <ResultChip result={c.last_result} flagged={c.flagged_issues} />
        <span className="font-mono text-[10px] text-al-muted">
          {c.days_checked} observation day{c.days_checked === 1 ? "" : "s"} · {c.issues_days} issue day
          {c.issues_days === 1 ? "" : "s"} · source: {c.source} · first seen {c.first_seen ?? "—"}
        </span>
      </div>

      {/* badge embed */}
      {md && (
        <div className="mt-4">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-al-muted">
            embed the observation badge (links back here)
          </p>
          <CopyBox text={md} label="markdown" />
        </div>
      )}

      {/* observation history */}
      <h2 className="mt-8 font-mono text-[11px] uppercase tracking-widest text-al-accent/90">observation history</h2>
      {recs.length === 0 ? (
        <p className="mt-3 text-sm text-al-muted">
          No conclusive observation yet — the endpoint was seen in discovery indexes but never answered conclusively
          to an unpaid GET (timeout, bot-block or 5xx). Unknown results are honest non-verdicts: they advance nothing
          and trigger nothing.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-al-line font-mono text-[10px] uppercase tracking-widest text-al-muted">
                <th className="py-2 pr-4">date</th>
                <th className="py-2 pr-4">result</th>
                <th className="py-2 pr-4">checks</th>
                <th className="py-2">record</th>
              </tr>
            </thead>
            <tbody>
              {recs.map(({ record: r }) =>
                r ? (
                  <tr key={r.seq} className="border-b border-al-line/60">
                    <td className="py-2 pr-4 font-mono text-xs text-al-muted">{r.issued_at.slice(0, 10)}</td>
                    <td className="py-2 pr-4">
                      <ResultChip result={r.result} flagged={false} />
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs text-al-muted">{checksScore(r)}</td>
                    <td className="py-2">
                      <a
                        href={`https://github.com/igor-vii/Argus-Agent-Test-Lab/tree/main/attestations/observer/records`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-xs text-al-accent/90 underline decoration-al-line underline-offset-4 hover:text-al-accent"
                      >
                        #{r.seq}
                      </a>
                    </td>
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* latest check detail */}
      {latest && verified && (
        <>
          <h2 className="mt-8 font-mono text-[11px] uppercase tracking-widest text-al-accent/90">
            latest check detail — CHECK-SPEC v{latest.check_spec.version} (pinned {latest.check_spec.sha256.slice(0, 12)}…)
          </h2>
          <div className="mt-3 space-y-2">
            {latest.checks.map((ch) => {
              const st = ch.status ?? (ch.pass ? "pass" : "fail");
              return (
                <div key={ch.id} className="rounded-lg border border-al-line bg-al-panel2 p-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    {st === "pass" ? (
                      <span className="text-[#0969DA]">●</span>
                    ) : st === "fail" ? (
                      <span className="text-[#CF222E]">▲</span>
                    ) : (
                      <span className="text-al-muted">{st === "unknown" ? "◌" : "○"}</span>
                    )}
                    <span className="font-mono text-[11px] text-al-muted">{ch.id}</span>
                    <span className="text-al-text">{ch.title}</span>
                    {st !== "pass" && st !== "fail" && (
                      <span className="rounded border border-al-line px-1 py-0.5 font-mono text-[9px] uppercase text-al-muted">
                        {st === "not_applicable" ? "n/a" : "unknown"}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 break-words font-mono text-[11px] leading-relaxed text-al-muted">{ch.detail}</p>
                </div>
              );
            })}
          </div>

          <h2 className="mt-8 font-mono text-[11px] uppercase tracking-widest text-al-accent/90">
            {latest.challenge_source === "header"
              ? `402 challenge decoded from PAYMENT-REQUIRED header (HTTP ${latest.http_status})`
              : `raw 402 body as observed (HTTP ${latest.http_status})`}
          </h2>
          <pre className="mt-3 max-h-96 overflow-auto rounded-lg border border-al-line bg-[#0D1512] p-4 font-mono text-[11px] leading-relaxed text-al-muted">
            {latest.raw_402 ? JSON.stringify(latest.raw_402, null, 2) : "— (no parsable 402 challenge)"}
          </pre>
        </>
      )}
      {latest && !verified && (
        <p className="mt-4 rounded-lg border border-[#CF222E]/40 p-3 text-sm text-[#CF222E]">
          Signature check failed at render time — nothing is displayed. (Fail-closed by design.)
        </p>
      )}

      {/* claim path — the ladder */}
      <h2 className="mt-10 font-mono text-[11px] uppercase tracking-widest text-al-accent/90">own this endpoint?</h2>
      <p className="mt-3 text-sm leading-relaxed text-al-muted">
        An observation is the entry point, not the end state. Claiming the listing (GitHub sign-in — no tokens to
        copy) authorizes Argus to run the <span className="text-al-text">full adversarial battery against your live
        endpoint</span>; a conclusive run is reviewed by the operator and may be signed into the canonical registry —
        that is how a listing graduates, by transition between registries, never by mutating a status field.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a
          href={`${CONSOLE_URL}/?claim=${c.id}`}
          className="inline-flex items-center rounded-md bg-al-accent px-3 py-1.5 font-mono text-xs font-semibold text-al-bg transition-colors hover:opacity-85"
        >
          Claim this listing
        </a>
        <span className="font-mono text-[10px] text-al-muted">claiming = authorization for the battery run</span>
      </div>

      <p className="mt-10 font-mono text-[11px] text-al-muted">
        <a
          href="https://github.com/igor-vii/Argus-Agent-Test-Lab/tree/main/attestations/observer"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-al-line underline-offset-4 hover:text-al-text"
        >
          Observer registry on GitHub
        </a>{" "}
        ·{" "}
        <Link href="/verdicts" className="underline decoration-al-line underline-offset-4 hover:text-al-text">
          How to read a verdict
        </Link>{" "}
        · colors: <span style={{ color: OBSERVER_COLORS.observed }}>blue = observed</span>,{" "}
        <span style={{ color: OBSERVER_COLORS.flagged }}>red = issues on 3+ days</span>, gray = unknown — never green.
      </p>
    </div>
  );
}

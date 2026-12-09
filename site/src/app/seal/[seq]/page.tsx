import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VerdictBadge, SeverityDot } from "@/components/verdict-badge";
import { REPO_URL, SEALS, type Tone } from "@/lib/lab-data";

/**
 * SEAL PERMALINKS — one static, indexable page per registry record.
 *
 * Every seal in the hash chain gets a stable shareable URL (/seal/0036) that
 * renders at build time from the generated seals catalog (attestations/records
 * via gen-seals-catalog.mjs). 37 records = 37 self-contained marketing assets:
 * title, verdicts, findings, evidence pointer and the one-command verification.
 * A broken chain fails the build (gen-seals-catalog runs verify-registry first),
 * so a permalink can never render an unverified record.
 */

export function generateStaticParams() {
  return SEALS.map((seal) => ({ seq: seal.seq }));
}

function sealMetadata(seal: (typeof SEALS)[number]): Metadata {
  const summary = seal.summary.replace(/\s+/g, " ").trim();
  const description =
    summary.length > 157 ? `${summary.slice(0, 157).replace(/\s+\S*$/, "")}…` : summary;
  return {
    title: `Seal #${seal.seq} — ${seal.title}`,
    description,
    alternates: { canonical: `/seal/${seal.seq}` },
    openGraph: {
      title: `Seal #${seal.seq} — ${seal.title}`,
      description,
      url: `/seal/${seal.seq}`,
      siteName: "Argus Lab",
      type: "article",
      images: [{ url: "/og-cover.png", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: `Seal #${seal.seq} — ${seal.title}`,
      description,
      images: ["/og-cover.png"],
    },
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ seq: string }>;
}): Promise<Metadata> {
  const { seq } = await params;
  const seal = SEALS.find((s) => s.seq === seq);
  if (!seal) return { title: "Record not found — Argus Lab" };
  return sealMetadata(seal);
}

function SealBody({ seal }: { seal: (typeof SEALS)[number] }) {
  return (
    <div className="rounded-2xl border border-al-line bg-al-panel">
      {/* terminal header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-al-line px-5 py-3 sm:px-6">
        <span className="font-mono text-xs text-al-muted">attestations/records — sealed record</span>
        <span className="font-mono text-[11px] text-al-muted">
          <span className="text-al-accent">registry intact</span> · Ed25519 · prev_record_hash → chain head
        </span>
      </div>

      <div className="p-5 sm:p-6">
        {/* id line */}
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono text-xs text-al-text">argus-{seal.type}-{seal.seq}</span>
          <span className="font-mono text-[11px] text-al-muted">{seal.date}</span>
          <span className="font-mono text-[11px] text-al-muted">{seal.subject}</span>
        </div>

        <h1 className="mb-4 max-w-4xl text-xl font-semibold leading-snug text-al-text sm:text-2xl">
          {seal.title}
        </h1>

        <p className="mb-5 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-al-muted">
          {seal.summary}
        </p>

        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-al-muted">verdicts</p>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {seal.verdicts.map((v) => (
            <VerdictBadge key={v.id} label={`${v.id}: ${v.verdict}`} tone={v.tone as Tone} />
          ))}
        </div>

        {seal.verdict_details && seal.verdict_details.length > 0 && (
          <details className="mb-5 max-w-3xl rounded-lg border border-al-line bg-al-panel2 px-3 py-2">
            <summary className="cursor-pointer select-none font-mono text-[11px] uppercase tracking-widest text-al-muted transition-colors hover:text-al-text">
              frozen expectations ({seal.verdict_details.length})
            </summary>
            <ul className="mt-2 space-y-2">
              {seal.verdict_details.map((d) => (
                <li key={d.id} className="font-mono text-[11px] leading-relaxed text-al-muted">
                  <span className="text-al-text">{d.id}</span>
                  {d.doc_refs ? <span> · {d.doc_refs}</span> : null}
                  {d.case ? <span> — {d.case}</span> : null}
                  <span className="block">{d.detail}</span>
                </li>
              ))}
            </ul>
          </details>
        )}

        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-al-muted">findings</p>
        {seal.findings.length === 0 ? (
          <p className="mb-5 font-mono text-xs text-al-muted">— none recorded on this record —</p>
        ) : (
          <ul className="mb-5 space-y-1.5">
            {seal.findings.map((f) => (
              <li key={f.id} className="flex gap-2 text-xs leading-relaxed text-al-muted">
                <SeverityDot severity={f.severity} />
                <span>
                  <span className="font-mono text-al-text">{f.id}</span>{" "}
                  <span className="font-mono text-al-muted">({f.severity})</span> {f.text}
                </span>
              </li>
            ))}
          </ul>
        )}

        <p className="mb-4 font-mono text-[11px] text-al-muted">
          {seal.evidence} hash-pinned evidence file{seal.evidence === 1 ? "" : "s"} ·{" "}
          <a
            href={`${REPO_URL}/tree/main/attestations/records`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-al-text underline decoration-al-muted/40 underline-offset-4 transition-colors hover:decoration-al-text"
          >
            records in the repo ↗
          </a>
        </p>

        {seal.links && seal.links.length > 0 && (
          <div className="flex flex-wrap gap-3 border-t border-al-line pt-4">
            {seal.links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-xs text-al-text underline decoration-al-muted/40 underline-offset-4 transition-colors hover:decoration-al-text"
              >
                {l.label} ↗
              </a>
            ))}
          </div>
        )}
      </div>

      {/* verify line */}
      <div className="border-t border-al-line px-5 py-3 sm:px-6">
        <p className="font-mono text-[11px] leading-relaxed text-al-muted">
          <span className="text-al-muted">$</span> git clone {REPO_URL.replace("https://", "")} && node
          tools/registry/verify-registry.mjs{" "}
          <span className="text-al-muted">→</span>{" "}
          <span className="text-al-accent">registry intact — this record is pinned by the chain</span>
        </p>
      </div>
    </div>
  );
}

export default async function SealPage({ params }: { params: Promise<{ seq: string }> }) {
  const { seq } = await params;
  const idx = SEALS.findIndex((s) => s.seq === seq);
  if (idx < 0) notFound();
  const seal = SEALS[idx]!;
  const prev = idx > 0 ? SEALS[idx - 1]! : null;
  const next = idx < SEALS.length - 1 ? SEALS[idx + 1]! : null;

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-widest text-al-muted">registry record</p>
      <h2 className="mt-2 font-mono text-2xl font-semibold tracking-wide text-al-text">
        Seal #{seal.seq}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-al-muted">
        Stable permalink to a sealed record of the Argus attestation chain. Corrections ship as
        chained correction records — a published record is never silently edited.{" "}
        <Link href="/#registry" className="underline decoration-al-line underline-offset-4 hover:text-al-text">
          ← explore the full chain
        </Link>
      </p>

      <div className="mt-6">
        <SealBody seal={seal} />
      </div>

      {/* chain neighbours */}
      <nav className="mt-6 flex flex-wrap items-center justify-between gap-3" aria-label="Chain neighbours">
        {prev ? (
          <Link
            href={`/seal/${prev.seq}`}
            className="font-mono text-xs text-al-muted underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
          >
            ← #{prev.seq} {prev.title.slice(0, 42)}…
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            href={`/seal/${next.seq}`}
            className="font-mono text-xs text-al-muted underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
          >
            #{next.seq} {next.title.slice(0, 42)}… →
          </Link>
        )}
      </nav>
    </main>
  );
}

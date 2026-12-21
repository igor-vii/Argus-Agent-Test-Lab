import type { Metadata } from "next";
import Link from "next/link";
import catalog from "@/data/observer-catalog.json";
import { ListingSearch } from "@/components/listing-search";

/**
 * /listed — the public observer catalog: where an owner finds their own
 * endpoint. Everything here comes from the VERIFIED observer registry
 * (attestations/observer/records via gen-observer-catalog.mjs; a tampered
 * chain fails the build, so nothing on this page is unverified).
 *
 * Every listing is an OBSERVATION, never a seal: the observer sent one unpaid
 * GET and recorded the pre-registered 12-check result. The wording and the
 * badge colors keep that contract visible ("observed, not tested", never
 * green).
 */

export const metadata: Metadata = {
  title: "Observed x402 endpoints — Argus observer registry",
  description:
    "Passive observations of public x402 resource servers: one unpaid GET each, 12 pre-registered spec checks, signed into the third Argus trust root. Observed, not tested — no endorsement.",
  alternates: { canonical: "/listed" },
};

export default function ListedPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-al-muted">observer registry</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-al-text sm:text-4xl">
        Observed x402 endpoints.
      </h1>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-al-muted">
        The Argus observer walks public x402 discovery indexes daily, sends <span className="text-al-text">one
        unpaid GET</span> to each listed endpoint, and records the result of 12 pre-registered spec checks against the
        402 response. Every conclusive observation is Ed25519-signed into{" "}
        <span className="text-al-text">its own trust root</span>{" "}
        (<code className="font-mono text-[11px] text-al-accent/90">attestations/observer/records</code>) — the same
        hash-chain mechanics as the canonical registry, but a different contract.
      </p>
      <div className="mt-4 rounded-lg border border-al-line bg-al-panel p-4">
        <p className="text-sm leading-relaxed text-al-muted">
          <span className="font-semibold text-al-text">Observation, not a sealed audit.</span> Passive checks only: no
          payment was made, no battery ran, nothing was attacked, nothing is endorsed. A blue badge means
          &quot;we observed a well-formed 402&quot; — nothing more. Issues are flagged publicly only after 3+
          observations on 3+ distinct days; an unreachable endpoint renders gray and is never reported as a failure
          (UNKNOWN ≠ FAILURE).
        </p>
      </div>

      <ListingSearch items={catalog} />

      <p className="mt-8 font-mono text-[11px] text-al-muted">
        <Link href="/badges" className="underline decoration-al-line underline-offset-4 hover:text-al-text">
          All badges
        </Link>{" "}
        ·{" "}
        <Link href="/method" className="underline decoration-al-line underline-offset-4 hover:text-al-text">
          Method
        </Link>{" "}
        ·{" "}
        <a
          href="https://github.com/igor-vii/Argus-Agent-Test-Lab/tree/main/attestations/observer"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-al-line underline-offset-4 hover:text-al-text"
        >
          Observer registry on GitHub
        </a>
      </p>
    </div>
  );
}

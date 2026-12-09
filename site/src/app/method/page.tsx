import type { Metadata } from "next";
import Link from "next/link";
import { VerdictBadge } from "@/components/verdict-badge";
import { METHOD_CARDS, TAXONOMY, REPO_URL, type Tone } from "@/lib/lab-data";

export const metadata: Metadata = {
  title: "Method — Argus Agent Test Lab",
  description:
    "How Argus produces verdicts worth trusting: black-box batteries against published artifacts, pre-registered probes, offline stands, Ed25519-sealed hash-chained records — and what a seal proves and what it does not.",
  alternates: { canonical: "/method" },
  openGraph: {
    title: "Method — Argus Agent Test Lab",
    description:
      "Black-box by construction, pre-registered before the run, offline by default, sealed and hash-chained. What a seal proves — and what it does not.",
    url: "/method",
    siteName: "Argus Lab",
    type: "article",
    images: [{ url: "/og-cover.png", width: 1200, height: 630 }],
  },
};

const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mt-10 font-mono text-[11px] uppercase tracking-widest text-al-accent/90">{children}</h2>
);

const P = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-3 text-sm leading-relaxed text-al-muted">{children}</p>
);

export default function MethodPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-widest text-al-muted">methodology</p>
      <h1 className="mt-2 font-mono text-2xl font-semibold tracking-wide text-al-text">
        Method: how a verdict earns its signature
      </h1>
      <P>
        Argus is an adversarial testing lab for AI agents that move money — and the rails they
        settle on. The lab&apos;s credibility is structural, not reputational: it comes from what a
        probe must go through before anyone is allowed to call its result a failure. This page is
        the short public version of the method; worked examples of reading real verdicts live on{" "}
        <Link href="/verdicts" className="underline decoration-al-line underline-offset-4 hover:text-al-text">
          /verdicts
        </Link>
        , and the full runbook with the guarantee loop lives in the public repository.
      </P>
      <P>
        <Link href="/" className="underline decoration-al-line underline-offset-4 hover:text-al-text">
          ← back to argus-lab.tech
        </Link>
      </P>

      <H2>1. Four rules</H2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {METHOD_CARDS.map((c, i) => (
          <article key={c.title} className="rounded-xl border border-al-line bg-al-panel p-5">
            <p className="mb-3 font-mono text-xs text-al-muted">0{i + 1}</p>
            <h3 className="mb-2 font-semibold text-al-text">{c.title}</h3>
            <p className="text-sm leading-relaxed text-al-muted">{c.text}</p>
          </article>
        ))}
      </div>

      <H2>2. Verdict vocabulary</H2>
      <P>
        A category does not determine a verdict — the verdict follows the runner&apos;s declared
        assertion model and the evidence captured for the tested system. The runner vocabulary is
        fixed before the run and is never translated post-hoc: PASS, FAIL, HOLD and OBSERVED mean
        different things, and conflating them is the most common misreading of the lab&apos;s work.
      </P>
      <div className="mt-4 space-y-3">
        {TAXONOMY.map((term) => (
          <div key={term.term} className="flex items-start gap-3 rounded-lg border border-al-line bg-al-panel px-4 py-3">
            <span className="shrink-0 pt-0.5">
              <VerdictBadge label={term.term} tone={term.tone as Tone} />
            </span>
            <span className="text-sm leading-relaxed text-al-muted">{term.text}</span>
          </div>
        ))}
      </div>
      <P>
        Two discipline rules carry most of the honesty: an absence of evidence is not evidence of
        absence (a missing response is a trigger, not a verdict), and payment acceptance is not
        proof of execution or delivery. Where the lab cannot prove what happened, the record says
        exactly that — the boundary of knowledge is stated, not papered over.
      </P>

      <H2>3. What a seal proves — and what it does not</H2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-al-line bg-al-panel p-5">
          <h3 className="mb-2 font-mono text-xs uppercase tracking-widest text-al-accent/90">a seal proves</h3>
          <ul className="space-y-1.5 text-sm leading-relaxed text-al-muted">
            <li>— the run happened against the pinned artifact, under the committed scenario matrix;</li>
            <li>— the captured evidence is hash-pinned and reproducible by anyone;</li>
            <li>— the verdicts follow the pre-registered assertion rules;</li>
            <li>— findings are complete for the probed boundary — nothing found was left out.</li>
          </ul>
        </div>
        <div className="rounded-xl border border-al-line bg-al-panel p-5">
          <h3 className="mb-2 font-mono text-xs uppercase tracking-widest text-al-muted">a seal does not prove</h3>
          <ul className="space-y-1.5 text-sm leading-relaxed text-al-muted">
            <li>— that the target is bug-free beyond the probed boundary;</li>
            <li>— that unprobed rails, versions or configurations behave the same;</li>
            <li>— a security certification of any kind — there is no certification here;</li>
            <li>— simulation-run results as evidence: simulation replays scenario variants and is never citable.</li>
          </ul>
        </div>
      </div>

      <H2>4. Verify it yourself</H2>
      <P>
        Seals are content-addressed: each record is signed with Ed25519 and chained to the previous
        record&apos;s hash. The whole registry verifies offline in one command — if it prints every
        record intact, the site and the repository cannot drift.
      </P>
      <pre className="mt-3 overflow-x-auto rounded-lg border border-al-line bg-al-panel2 p-4 font-mono text-xs leading-relaxed text-al-muted">
        <code>{`git clone ${REPO_URL.replace("https://", "")}
cd Argus-Agent-Test-Lab
node tools/registry/verify-registry.mjs`}</code>
      </pre>
      <P>
        Public docs: the{" "}
        <a
          href={`${REPO_URL}/blob/main/docs/evidence-and-verdicts.md`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-al-line underline-offset-4 hover:text-al-text"
        >
          evidence &amp; verdicts contract
        </a>
        , the{" "}
        <a
          href={`${REPO_URL}/blob/main/docs/scenario-taxonomy.md`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-al-line underline-offset-4 hover:text-al-text"
        >
          scenario taxonomy
        </a>{" "}
        and the{" "}
        <a
          href={`${REPO_URL}/blob/main/docs/pre-run-freeze-and-evidence-package.md`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-al-line underline-offset-4 hover:text-al-text"
        >
          pre-run freeze &amp; evidence package guide
        </a>
        .
      </P>
    </main>
  );
}

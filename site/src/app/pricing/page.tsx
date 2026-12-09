import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, CONSOLE_URL, REPO_URL } from "@/lib/lab-data";
import { B2B_TRACKS } from "@/lib/lab-data";
import { VerdictBadge } from "@/components/verdict-badge";

export const metadata: Metadata = {
  title: "Pricing — Argus Agent Test Lab",
  description:
    "Two engagement tracks — coordinated production rounds from $990 and per-finding fix verification — plus the free open-beta console with the founding-price lock at $29/month for Starter.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Pricing — Argus Agent Test Lab",
    description:
      "Production rounds from $990. Per-finding sealed fix verification. Free open-beta console; founding-price lock at $29/month for Starter.",
    url: "/pricing",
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

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="font-mono text-[11px] uppercase tracking-widest text-al-muted">pricing</p>
      <h1 className="mt-2 font-mono text-2xl font-semibold tracking-wide text-al-text">
        What things cost — and what never changes them
      </h1>
      <P>
        Two engagement tracks, both ending in the same artifact: a sealed verdict anyone can verify.
        One self-service console, free while the beta window lasts. One structural rule above all
        of it: engagements begin with written scope, and nothing about an engagement changes a
        verdict.
      </P>
      <P>
        <Link href="/" className="underline decoration-al-line underline-offset-4 hover:text-al-text">
          ← back to argus-lab.tech
        </Link>
      </P>

      <H2>1. Engagement tracks</H2>
      <div className="mt-4 grid gap-4">
        {B2B_TRACKS.map((tr) => (
          <article key={tr.id} className="rounded-xl border border-al-line bg-al-panel p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-al-text">
                <span className="mr-2 font-mono text-al-muted">Track {tr.id}</span>
                {tr.title}
              </h3>
              <VerdictBadge label={tr.meta} tone="pass" />
            </div>
            <p className="text-sm leading-relaxed text-al-muted">{tr.text}</p>
          </article>
        ))}
      </div>
      <P>
        Fixed per-round fee or a short retainer, agreed before any run. Production rounds require
        written scope, a funded test wallet, and a no-debit/refund arrangement for probe
        transactions. Reports and seals remain the lab&apos;s to publish; vendor responses get equal
        space. Private resolution is welcome — the seal is not a weapon, it is a receipt.
      </P>

      <H2>2. Console — self-service (open beta)</H2>
      <div className="mt-4 rounded-xl border border-al-line bg-al-panel p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-al-text">Starter — founding-price lock</h3>
          <VerdictBadge label="$29 / month, forever" tone="pass" />
        </div>
        <p className="text-sm leading-relaxed text-al-muted">
          During the open beta the console is free: checkout is switched off, no card, nothing to
          pay. When the beta window closes, Starter lands at $29/month — and every beta account
          that migrates before the sunset keeps that rate for as long as the account lives. The
          founding price is the beta rate, not a discount that burns after year one.
        </p>
        <ul className="mt-4 space-y-1.5 text-sm leading-relaxed text-al-muted">
          <li>— Real-engine allowance during beta: 3 welcome + 30 beta-pack runs per account.</li>
          <li>— Simulation stand: 25 runs / 24 h. Simulation replays x402 scenario variants per the protocol spec without executing your agent — the same agent can produce different results across runs, by design.</li>
          <li>— Every engine run starts with the canonical payment gate: fail it and the run is refunded (net 0).</li>
          <li>— At migration, unused beta runs convert 1:1 into Starter credits; run history survives the sunset instead of going read-only.</li>
        </ul>
        <p className="mt-4">
          <a
            href={CONSOLE_URL}
            className="inline-flex items-center gap-2 rounded-lg bg-al-ink px-5 py-2.5 text-sm font-semibold text-[#0B100D] transition-colors hover:bg-white"
          >
            Open the console
          </a>
        </p>
      </div>

      <H2>3. What money never buys</H2>
      <P>
        No vendor operates our stands; no engagement buys a verdict. Praise is public where it is
        earned — as loudly as failures get stated; breaking is public where it is broken — with
        line numbers, not adjectives. If you commission a round and the target holds, the sealed
        PASS is yours to cite; if it does not, the sealed FAIL describes the exact boundary, and
        the fix-verification track exists to close it.
      </P>

      <H2>4. Start</H2>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <a
          href={CONSOLE_URL}
          className="inline-flex items-center gap-2 rounded-lg bg-al-ink px-5 py-2.5 text-sm font-semibold text-[#0B100D] transition-colors hover:bg-white"
        >
          Console — self-service
        </a>
        <a
          href={`${REPO_URL}/issues`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-al-line px-5 py-2.5 text-sm font-semibold text-al-text transition-colors hover:border-al-muted"
        >
          Start via GitHub
        </a>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="font-mono text-xs text-al-muted underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
        >
          {CONTACT_EMAIL}
        </a>
      </div>
    </main>
  );
}

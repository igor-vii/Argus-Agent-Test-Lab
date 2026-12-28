"use client";

import { ChainExplorer } from "@/components/chain-explorer";
import { VerdictBadge } from "@/components/verdict-badge";
import { LangProvider, useLang, type Dict } from "@/lib/i18n";
import {
  REPO_URL,
  CONTACT_EMAIL,
  ONE_PAGER_PATH,
  CHAIN_HEAD,
  SEAL_COUNT,
  RECORD_COUNT,
  SEALS,
  SITE_URL,
  CASES,
  TAXONOMY,
  CONSOLE_URL,
  X402_GUIDE_URL,
  X402_CONTRIBUTION_PR_URL,
} from "@/lib/lab-data";
import {
  ArrowLeftRight,
  Bot,
  Boxes,
  Bug,
  Check,
  FileCheck2,
  FileDown,
  ExternalLink,
  GitBranch,
  Globe,
  LayoutDashboard,
  ListChecks,
  Mail,
  Menu,
  RefreshCw,
  Scale,
  ScanSearch,
  Search,
  Server,
  ShieldCheck,
  Store,
  Terminal,
  Wallet,
  X,
  ChevronDown,
} from "lucide-react";
import { useState, type ReactNode } from "react";

/* ---------------------------------- brand marks ---------------------------------- */

/* header wordmark sign — canonical geometry, 24–28px (ТЗ п.2) */
function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Argus Lab mark">
      <path
        d="M14 50 L32 12 L50 50"
        stroke="currentColor"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22 34.5 Q32 26 42 34.5 Q32 43 22 34.5 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
      {/* the only accent on the mark: the pupil */}
      <circle cx="32" cy="34.5" r="3.4" fill="#34D399" />
    </svg>
  );
}

/* hero sign — variant 02 «ink + pupil» (argus-logo-sheet-v3.png), 220–260px (ТЗ п.2) */
function HeroMark({ className = "w-[240px]" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Argus Lab mark — monogram A with an open eye"
    >
      <path
        d="M14 50 L32 12 L50 50"
        stroke="#E9E7E2"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22 34.5 Q32 26 42 34.5 Q32 43 22 34.5 Z"
        fill="none"
        stroke="#E9E7E2"
        strokeWidth="3"
      />
      <circle cx="32" cy="34.5" r="3.4" fill="#34D399" />
    </svg>
  );
}

/* ---------------------------------- top bar ---------------------------------- */

function TopBar() {
  const { t, lang, setLang } = useLang();
  const [menuOpen, setMenuOpen] = useState(false);
  const navLinks = [
    { href: "#who", label: t.nav.who },
    { href: "#coverage", label: t.nav.coverage },
    { href: "#process", label: t.nav.process },
    { href: "#registry", label: t.nav.registry },
    { href: "/method", label: t.nav.method },
    { href: "#cases", label: t.nav.cases },
    { href: "/badges", label: t.nav.badges },
    { href: "/pricing", label: t.nav.pricing },
    { href: "#engage", label: t.nav.engage },
    { href: CONSOLE_URL, label: t.nav.console },
  ];
  return (
    <header className="sticky top-0 z-50 border-b border-al-line bg-al-bg/85 backdrop-blur">
      {/* Owner request (2026-12-24): the single packed row overflowed — CTA
          labels wrapped, buttons looked unequal and collided with the nav.
          Split into two blocks: row 1 = logo + CTAs + language + burger,
          row 2 = section nav. Both CTAs are h-8 w-44 flex-none with
          justify-center, so they are always exactly the same size; the
          amber-400 fill matches the "hold" badge yellow, al-accent is the
          "pass" green. */}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Argus Lab — home">
          <LogoMark className="h-7 w-7 text-al-ink" />
          <span className="font-mono text-sm font-semibold tracking-widest text-al-text">
            ARGUS<span className="text-al-muted">·</span>LAB
          </span>
        </a>
        <div className="flex items-center gap-2">
          {/* sticky funnel CTA (ТЗ §2.2): the header is sticky, so this stays
              visible while scrolling — "Find your badge" leads to the /listed
              observer catalog where an owner locates their own endpoint */}
          <a
            href="/listed"
            className="hidden h-8 w-44 flex-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-amber-400 px-3 font-mono text-xs font-semibold text-al-bg transition-colors hover:opacity-85 sm:flex"
          >
            <Search className="h-3.5 w-3.5" aria-hidden />
            {t.nav.findBadge}
          </a>
          <a
            href={CONSOLE_URL}
            className="hidden h-8 w-44 flex-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-al-accent px-3 font-mono text-xs font-semibold text-al-bg transition-colors hover:opacity-85 sm:flex"
          >
            <LayoutDashboard className="h-3.5 w-3.5" aria-hidden />
            {t.nav.console}
          </a>
          <div
            className="flex h-8 shrink-0 items-center rounded-md border border-al-line font-mono text-[11px]"
            role="group"
            aria-label="Language"
          >
            {(["en", "ru"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`h-full px-2.5 uppercase transition-colors ${
                  lang === l
                    ? "rounded-md bg-al-panel2 text-al-ink"
                    : "text-al-muted hover:text-al-text"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-al-line text-al-text transition-colors hover:border-al-muted md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </div>
      {/* row 2 — section nav on its own line, so nothing ever competes with
          the CTAs for width (md+); One-pager and repo live here now */}
      <nav className="hidden border-t border-al-line md:block" aria-label="Sections">
        <div className="mx-auto flex max-w-6xl items-center gap-6 overflow-x-auto px-4 py-2.5 sm:px-6">
          {navLinks
            .filter((l) => l.href !== CONSOLE_URL)
            .map((l) => (
              <a key={l.label} href={l.href} className="shrink-0 text-sm text-al-muted transition-colors hover:text-al-text">
                {l.label}
              </a>
            ))}
          <a
            href={ONE_PAGER_PATH}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-sm text-al-muted transition-colors hover:text-al-text"
          >
            One-pager (PDF)
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm text-al-muted transition-colors hover:text-al-text"
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden />
            repo
          </a>
        </div>
      </nav>
      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Sections"
          className="border-t border-al-line bg-al-bg/95 backdrop-blur md:hidden"
        >
          <ul className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
            {navLinks.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-md px-2 py-2.5 text-sm text-al-muted transition-colors hover:bg-al-panel2 hover:text-al-text"
                >
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <a
                href={ONE_PAGER_PATH}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="block rounded-md px-2 py-2.5 text-sm text-al-muted transition-colors hover:bg-al-panel2 hover:text-al-text"
              >
                One-pager (PDF)
              </a>
            </li>
            <li>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="block rounded-md px-2 py-2.5 text-sm text-al-muted transition-colors hover:bg-al-panel2 hover:text-al-text"
              >
                GitHub repo
              </a>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

/* ------------------------------------ hero ------------------------------------ */

function Hero() {
  const { t } = useLang();
  const probeCount = "60+";
  const sutCount = new Set(CASES.map((c) => c.vendor + c.target)).size;
  const statValues = [SEAL_COUNT, sutCount, probeCount, 0];
  return (
    <section id="top" className="relative overflow-hidden">
      {/* faint grid backdrop — border-tone texture, not accent */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            "linear-gradient(to right, #1C2B26 1px, transparent 1px), linear-gradient(to bottom, #1C2B26 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />
      <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pb-24 sm:pt-24">
        {/* sign to the right of the heading on md+; on mobile the fold carries
         * H1 → CTAs, the sign yields to the product card below the fold */}
        <div className="items-center gap-12 md:flex">
          <div className="min-w-0 flex-1">
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-al-muted sm:mb-4">
              {t.hero.kicker}
            </p>
            <h1 className="max-w-4xl text-3xl font-bold leading-tight tracking-tight text-al-text sm:text-6xl">
              {t.hero.titleA}
              <br />
              <span className="text-al-accent">{t.hero.titleB}</span>
            </h1>
            {/* mobile CTAs — directly under the H1, inside the 844px fold;
                console first — the main site sells the service, the console is where it runs */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 md:hidden">
              <a
                href={CONSOLE_URL}
                className="inline-flex items-center gap-1.5 rounded-lg bg-al-ink px-4 py-2 text-sm font-semibold text-[#0B100D] transition-colors hover:bg-white"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden />
                {t.hero.ctaPrimary}
              </a>
              <a
                href="#registry"
                className="rounded-lg border border-al-line px-4 py-2 text-sm font-semibold text-al-text transition-colors hover:border-al-muted"
              >
                {t.hero.ctaSecondary}
              </a>
              <a
                href="#engage"
                className="inline-flex items-center gap-1.5 rounded-lg border border-al-accent/50 px-4 py-2 text-sm font-semibold text-al-accent transition-colors hover:bg-al-accent/10"
              >
                {t.hero.ctaEngage}
              </a>
            </div>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-al-muted sm:mt-6 sm:text-lg">{t.hero.text}</p>
          </div>
          <div className="hidden shrink-0 justify-center md:mt-0 md:flex md:justify-end">
            <div className="relative">
              <div
                aria-hidden
                className="absolute left-1/2 top-1/2 h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-al-accent/10 blur-2xl"
              />
              <HeroMark className="relative w-[220px] xl:w-[260px]" />
            </div>
          </div>
        </div>

        <div className="mt-8 hidden flex-wrap items-center gap-3 md:flex">
          <a
            href={CONSOLE_URL}
            className="inline-flex items-center gap-2 rounded-lg bg-al-ink px-5 py-2.5 text-sm font-semibold text-[#0B100D] transition-colors hover:bg-white"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden />
            {t.hero.ctaPrimary}
          </a>
          <a
            href="#registry"
            className="rounded-lg border border-al-line px-5 py-2.5 text-sm font-semibold text-al-text transition-colors hover:border-al-muted"
          >
            {t.hero.ctaSecondary}
          </a>
          <a
            href="#engage"
            className="inline-flex items-center gap-2 rounded-lg border border-al-accent/50 px-5 py-2.5 text-sm font-semibold text-al-accent transition-colors hover:bg-al-accent/10"
          >
            {t.hero.ctaEngage}
          </a>
        </div>

        {/* open-beta terms — moved below the hero copy, out of the first screen */}
        <BetaTermsCard />

        {/* product visual — newest sealed record as a mini-explorer card */}
        <div className="mt-8 md:mt-10">
          <HeroProductCard />
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-al-line bg-al-line sm:mt-14 sm:grid-cols-4">
          {t.hero.stats.map((s, i) => (
            <div key={s.v} className="bg-al-panel px-5 py-4">
              <dt className="sr-only">{s.v}</dt>
              <dd className="font-mono text-2xl font-semibold text-al-ink">{statValues[i]}</dd>
              <dd className="mt-1 text-xs text-al-muted">{s.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* --------------------------------- product card --------------------------------- */

/** Product visual for the first screen: the newest sealed record as a mini
 * explorer card. Same generated SEALS catalog the chain explorer below reads,
 * so it can never drift from the registry. */
function HeroProductCard() {
  const latest = SEALS[SEALS.length - 1]!;
  const shown = latest.verdicts.slice(0, 5);
  const rest = latest.verdicts.length - shown.length;
  return (
    <div className="max-w-3xl rounded-2xl border border-al-line bg-al-panel">
      <div className="flex items-center justify-between gap-3 border-b border-al-line px-4 py-2.5 sm:px-5">
        <span className="font-mono text-[11px] text-al-muted">attestations/records</span>
        <span className="font-mono text-[11px] text-al-muted">
          head <span className="text-al-accent">{CHAIN_HEAD.slice(0, 8)}…</span> · {RECORD_COUNT} records
        </span>
      </div>
      <div className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono text-xs text-al-text">
            argus-{latest.type}-{latest.seq}
          </span>
          <span className="font-mono text-[11px] text-al-muted">{latest.date}</span>
          <span className="hidden max-w-[28rem] truncate font-mono text-[11px] text-al-muted sm:inline">
            {latest.subject}
          </span>
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-snug text-al-muted">{latest.title}</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {shown.map((v) => (
            <VerdictBadge key={v.id} label={`${v.id}: ${v.verdict}`} tone={v.tone} />
          ))}
          {rest > 0 && <span className="font-mono text-[11px] text-al-muted">+{rest}</span>}
        </div>
        <p className="mt-3 font-mono text-[11px] leading-relaxed text-al-muted">
          <span className="text-al-muted">$</span> node tools/registry/verify-registry.mjs{" "}
          <span className="text-al-muted">→</span>{" "}
          <span className="text-al-accent">registry intact: {RECORD_COUNT} records</span>
          {" · "}
          <a
            href={`/seal/${latest.seq}`}
            className="text-al-text underline decoration-al-muted/40 underline-offset-4 transition-colors hover:decoration-al-text"
          >
            open record ↗
          </a>
        </p>
      </div>
    </div>
  );
}

/* --------------------------------- beta terms card --------------------------------- */

/** Open-beta terms card under the hero copy — moved out of the first screen:
 * H1 + CTAs carry the 844px fold, the beta conditions sit below the product
 * text. Single variant for all breakpoints — no mobile collapse needed. */
function BetaTermsCard() {
  const { t } = useLang();
  return (
    <div className="mt-8 md:mt-10" role="note" aria-label="Open beta terms">
      <div className="max-w-3xl rounded-xl border border-al-line bg-al-panel px-5 py-4 sm:px-6">
        <p className="font-mono text-[11px] leading-relaxed text-al-muted">
          <span className="mr-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-al-accent align-middle" aria-hidden />
          {t.announce.text}
        </p>
        <a
          href={CONSOLE_URL}
          className="mt-2.5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-al-accent underline decoration-al-accent/40 underline-offset-4 transition-colors hover:decoration-al-accent"
        >
          {t.process.ctaConsole} <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      </div>
    </div>
  );
}

/* --------------------------- ecosystem contribution --------------------------- */

/* Upstream milestone: documentation contribution merged into the official x402
 * Foundation docs (PR #4391, 2026-12-16, f024891c). Top strip above the hero —
 * the credibility signal leads the page; on mobile it collapses to a one-liner
 * so the first screen keeps H1 + CTAs inside the 844px fold. Two plain text
 * links; wording must never imply endorsement or certification. */
function EcosystemBody() {
  const { t } = useLang();
  return (
    <div>
      <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-al-muted">{t.ecosystem.kicker}</p>
      {/* the milestone headline sits in a green plaque (brand emerald) with gold
       * letters — we are written into x402 history, PR #4391 (2026-12-16) */}
      <div className="inline-block rounded-lg border border-al-accent/50 bg-al-accent/10 px-4 py-2">
        <h2 className="text-lg font-bold tracking-tight text-[#E6C24E] sm:text-xl">{t.ecosystem.title}</h2>
      </div>
      {/* each paragraph stays on ONE line — no mid-sentence wraps; on narrow
       * screens the line scrolls horizontally inside its own box, the page
       * itself never scrolls sideways */}
      <p className="mt-2 overflow-x-auto whitespace-nowrap pr-2 text-sm text-al-muted">{t.ecosystem.text1}</p>
      <p className="mt-1.5 overflow-x-auto whitespace-nowrap pr-2 text-sm text-al-muted">{t.ecosystem.text2}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a
          href={X402_GUIDE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-xs text-al-text underline decoration-al-muted/40 underline-offset-4 transition-colors hover:decoration-al-text"
        >
          {t.ecosystem.linkGuide} <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
        <a
          href={X402_CONTRIBUTION_PR_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-xs text-al-text underline decoration-al-muted/40 underline-offset-4 transition-colors hover:decoration-al-text"
        >
          {t.ecosystem.linkPr} <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      </div>
      <p className="mt-4 overflow-x-auto whitespace-nowrap border-t border-al-line pr-2 pt-3 font-mono text-[11px] text-al-muted">
        {t.ecosystem.disclaimer}
      </p>
    </div>
  );
}

function EcosystemContribution() {
  const { t } = useLang();
  return (
    <section id="ecosystem" className="border-b border-al-line bg-al-panel" aria-label="Ecosystem contribution">
      {/* mobile — one compact line + expandable full block (H1 + CTA keep the fold) */}
      <div className="sm:hidden">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2 font-mono text-[11px] leading-snug text-al-muted">
              <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-al-accent" aria-hidden />
              {t.ecosystem.short}
            </span>
            <ChevronDown
              className="h-3.5 w-3.5 shrink-0 text-al-muted transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <div className="px-4 pb-3">
            <EcosystemBody />
          </div>
        </details>
      </div>
      {/* sm+ — full strip above the hero */}
      <div className="mx-auto hidden max-w-6xl px-4 py-5 sm:block sm:px-6">
        <EcosystemBody />
      </div>
    </section>
  );
}

/* ---------------------------------- registry ---------------------------------- */

function SectionHeading({ kicker, title, text }: { kicker: string; title: string; text: string }) {
  return (
    <div className="mb-10 max-w-3xl">
      <p className="mb-2 font-mono text-xs uppercase tracking-[0.25em] text-al-muted">{kicker}</p>
      <h2 className="text-2xl font-bold tracking-tight text-al-text sm:text-3xl">{title}</h2>
      <p className="mt-3 leading-relaxed text-al-muted">{text}</p>
    </div>
  );
}

/* ----------------------- commercial showcase — who / coverage / process ----------------------- */

/** Who Argus is for — one service, three buyer doors. Mirrors the console
 * landing packs; the deliverable differs, the rigor does not. */
function WhoSection() {
  const { t } = useLang();
  return (
    <section id="who" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20" aria-label="Who Argus is for">
      <SectionHeading kicker={t.who.kicker} title={t.who.title} text={t.who.text} />
      <div className="grid gap-4 md:grid-cols-3">
        {t.who.packs.map((p) => (
          <article key={p.name} className="flex flex-col rounded-xl border border-al-line bg-al-panel p-5 sm:p-6">
            <p className="font-mono text-[11px] uppercase tracking-widest text-al-accent">{p.eyebrow}</p>
            <h3 className="mt-2 text-lg font-semibold leading-snug text-al-text">{p.name}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-al-muted">{p.desc}</p>
            <ul className="mt-4 space-y-1.5">
              {p.bullets.map((b, j) => (
                <li key={j} className="flex items-start gap-2 text-sm leading-snug text-al-muted">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-al-accent" aria-hidden />
                  {b}
                </li>
              ))}
            </ul>
            <div className="mt-auto border-t border-al-line pt-4">
              <p className="pt-1 text-sm font-medium leading-snug text-al-text">{p.result}</p>
            </div>
          </article>
        ))}
      </div>
      {/* one engine, one methodology — the owner's positioning line */}
      <div className="mx-auto mt-8 max-w-3xl rounded-xl border border-al-accent/40 bg-al-accent/5 px-4 py-3 sm:px-5">
        <p className="text-center text-sm leading-relaxed text-al-muted">{t.who.note}</p>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a
          href={CONSOLE_URL}
          className="inline-flex items-center gap-2 rounded-lg bg-al-ink px-5 py-2.5 text-sm font-semibold text-[#0B100D] transition-colors hover:bg-white"
        >
          <LayoutDashboard className="h-4 w-4" aria-hidden />
          {t.who.ctaConsole}
        </a>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-flex items-center gap-2 rounded-lg border border-al-line px-5 py-2.5 text-sm font-semibold text-al-text transition-colors hover:border-al-muted"
        >
          <Mail className="h-4 w-4" aria-hidden />
          {t.who.ctaEngage}
        </a>
      </div>
    </section>
  );
}

/** Coverage — eight target-system categories + failure classes. The honest
 * readiness matrix (Ready / Adapter required / Not yet supported) stays in
 * the console — here we only point at it. */
const COVERAGE_ICONS = [Globe, Boxes, Bot, Wallet, ArrowLeftRight, ShieldCheck, Server, Store];

function CoverageSection() {
  const { t } = useLang();
  return (
    <section id="coverage" className="scroll-mt-24 border-y border-al-line bg-al-band" aria-label="What Argus tests">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading kicker={t.coverage.kicker} title={t.coverage.title} text={t.coverage.text} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {t.coverage.categories.map((c, i) => {
            const Icon = COVERAGE_ICONS[i]!;
            return (
              <div key={c.title} className="rounded-xl border border-al-line bg-al-panel p-4">
                <Icon className="h-5 w-5 text-al-accent" aria-hidden />
                <div className="mt-2.5 text-sm font-medium leading-snug text-al-text">{c.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-al-muted">{c.text}</p>
              </div>
            );
          })}
        </div>
        <div className="mt-10">
          <h3 className="mb-4 font-mono text-xs uppercase tracking-widest text-al-muted">{t.coverage.testForTitle}</h3>
          <div className="flex flex-wrap gap-2">
            {t.coverage.chips.map((chip) => (
              <span key={chip} className="rounded-full border border-al-line bg-al-panel px-3 py-1.5 text-xs text-al-muted">
                {chip}
              </span>
            ))}
          </div>
        </div>
        {/* six fault families — the internal breakdown; scenario-level passports stay inside reports */}
        <div className="mt-12">
          <h3 className="text-lg font-bold tracking-tight text-al-text">{t.coverage.familiesTitle}</h3>
          <p className="mt-1.5 text-sm text-al-muted">{t.coverage.familiesSub}</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {t.coverage.families.map((f) => (
              <div key={f.code} className="rounded-xl border border-al-line bg-al-panel p-4">
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-al-line bg-al-panel2 px-2 py-0.5 font-mono text-xs text-al-accent">{f.code}</span>
                  <span className="text-sm font-medium leading-snug text-al-text">{f.title}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-al-muted">{f.text}</p>
                <p className="mt-2.5 border-t border-al-line pt-2.5 font-mono text-[11px] leading-relaxed text-al-muted/70">{f.market}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 max-w-3xl text-xs leading-relaxed text-al-muted">{t.coverage.mappingNote}</p>
        </div>
        <p className="mt-8 max-w-3xl text-sm leading-relaxed text-al-muted">
          {t.coverage.matrixCta}{" "}
          <a
            href={`${CONSOLE_URL}#matrix`}
            className="inline-flex items-center gap-1 font-mono text-xs text-al-text underline decoration-al-muted/40 underline-offset-4 transition-colors hover:decoration-al-text"
          >
            {t.coverage.matrixLink} <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </p>
      </div>
    </section>
  );
}

/** Process — one pipeline for every buyer + the six deliverables. */
const DELIVERABLE_ICONS = [FileCheck2, ListChecks, ScanSearch, Scale, Bug, RefreshCw];

function ProcessSection() {
  const { t } = useLang();
  return (
    <section id="process" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20" aria-label="How an engagement runs">
      <SectionHeading kicker={t.process.kicker} title={t.process.title} text={t.process.text} />
      {/* pipeline — Scope → Test → Evidence → Findings → Fix → Retest → Final report, each stage expanded */}
      <div className="mt-8 grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {t.process.steps.map((s, i) => (
          <div key={s.title} className="flex gap-3">
            <span className="font-mono text-xs leading-relaxed text-al-muted">0{i + 1}</span>
            <div className="min-w-0">
              <div className="text-sm font-semibold leading-snug text-al-text">{s.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-al-muted">{s.text}</p>
            </div>
          </div>
        ))}
      </div>
      {/* what you receive — six deliverables */}
      <div className="mt-12">
        <h3 className="text-lg font-bold tracking-tight text-al-text">{t.process.deliverTitle}</h3>
        <p className="mt-1.5 text-sm text-al-muted">{t.process.deliverSub}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {t.process.deliverables.map((d, i) => {
            const Icon = DELIVERABLE_ICONS[i]!;
            return (
              <div key={d.title} className="flex gap-3 rounded-xl border border-al-line bg-al-panel p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-al-line bg-al-panel2">
                  <Icon className="h-4 w-4 text-al-accent" aria-hidden />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-snug text-al-text">{d.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-al-muted">{d.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <a
          href={CONSOLE_URL}
          className="inline-flex items-center gap-2 rounded-lg bg-al-ink px-5 py-2.5 text-sm font-semibold text-[#0B100D] transition-colors hover:bg-white"
        >
          <LayoutDashboard className="h-4 w-4" aria-hidden />
          {t.process.ctaConsole}
        </a>
      </div>
    </section>
  );
}

function RegistrySection({ latest }: { latest: ReactNode }) {
  const { t } = useLang();
  return (
    <section id="registry" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20" aria-label="Attestation registry">
      <SectionHeading kicker={t.registry.kicker} title={t.registry.title} text={t.registry.text} />
      {/* LATEST SEAL — build-time static HTML (server component), newest record of the chain */}
      {latest}
      <div className="mt-6">
        <ChainExplorer />
      </div>
    </section>
  );
}

/* ---------------------------------- method ---------------------------------- */

function MethodSection() {
  const { t } = useLang();
  return (
    <section id="method" className="border-y border-al-line bg-al-band" aria-label="Methodology">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading kicker={t.method.kicker} title={t.method.title} text={t.method.text} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.method.cards.map((c, i) => (
            <article key={c.title} className="rounded-xl border border-al-line bg-al-panel p-5">
              <p className="mb-3 font-mono text-xs text-al-muted">0{i + 1}</p>
              <h3 className="mb-2 font-semibold text-al-text">{c.title}</h3>
              <p className="text-sm leading-relaxed text-al-muted">{c.text}</p>
            </article>
          ))}
        </div>

        {/* verdict taxonomy */}
        <div className="mt-10 rounded-xl border border-al-line bg-al-panel p-5 sm:p-6">
          <h3 className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-al-muted">
            <Terminal className="h-4 w-4" aria-hidden /> {t.method.taxonomyTitle}
          </h3>
          <dl className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {TAXONOMY.map((term, i) => (
              <div key={term.term} className="flex items-start gap-3">
                <dt className="shrink-0 pt-0.5">
                  <VerdictBadge label={term.term} tone={term.tone} />
                </dt>
                <dd className="text-sm leading-relaxed text-al-muted">{t.method.taxonomy[i]?.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------- cases ----------------------------------- */

function caseAnchor(vendor: string) {
  return `case-${vendor.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function CasesSection() {
  const { t } = useLang();
  return (
    <section id="cases" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20" aria-label="Case studies">
      <SectionHeading kicker={t.cases.kicker} title={t.cases.title} text={t.cases.text} />
      <div className="grid gap-4 lg:grid-cols-2">
        {CASES.map((c) => (
          <article
            key={c.vendor + c.target}
            id={caseAnchor(c.vendor)}
            className="flex scroll-mt-20 flex-col rounded-xl border border-al-line bg-al-panel p-5 sm:p-6"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-al-text">{c.vendor}</h3>
                <p className="font-mono text-[11px] text-al-muted">
                  {c.target} · {c.version}
                </p>
              </div>
              <div className="flex gap-1.5">
                {c.badges.map((b) => (
                  <VerdictBadge key={b.label} label={b.label} tone={b.tone} />
                ))}
              </div>
            </div>

            <p className="mb-4 text-sm font-medium leading-relaxed text-al-text">{c.headline}</p>

            <ul className="mb-4 space-y-1.5 text-sm leading-relaxed text-al-muted">
              {c.points.map((p, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-al-muted/60" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>

            {c.quote && (
              <blockquote className="mb-4 border-l-2 border-al-accent/60 pl-4">
                <p className="text-sm leading-relaxed text-al-text">&ldquo;{c.quote.text}&rdquo;</p>
                <footer className="mt-1.5 font-mono text-[11px] uppercase tracking-wide text-al-muted">
                  &mdash; {c.quote.attribution}
                </footer>
              </blockquote>
            )}

            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-al-line pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] text-al-muted">seals</span>
                {c.seals.map((s) => (
                  <span key={s} className="rounded border border-al-line px-1.5 py-0.5 font-mono text-[10px] text-al-muted">
                    #{s}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                {c.links.map((l) => (
                  <a
                    key={l.href}
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs text-al-text underline decoration-al-muted/40 underline-offset-4 transition-colors hover:decoration-al-text"
                  >
                    {l.label} <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                ))}
              </div>
            </div>

            <p className="mt-3">
              <VerdictBadge label={c.outcome.label} tone={c.outcome.tone} />
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function FoundingSection() {
  const { t } = useLang();
  return (
    <section id="founding" className="border-t border-al-line" aria-label="Founding-price lock">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading kicker={t.founding.kicker} title={t.founding.title} text={t.founding.text} />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {t.founding.points.map((p) => (
            <div key={p.title} className="rounded-lg border border-al-line bg-al-panel p-4">
              <h3 className="font-mono text-sm font-semibold tracking-wide text-al-text">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-al-muted">{p.text}</p>
            </div>
          ))}
        </div>
        <a
          href={CONSOLE_URL}
          className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-al-text underline decoration-al-line underline-offset-4 transition-colors hover:decoration-al-text"
        >
          {t.founding.cta} <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      </div>
    </section>
  );
}

/* ------------------------------------ B2B ------------------------------------ */

function EngageSection() {
  const { t } = useLang();
  const tracks: Dict["engage"]["tracks"] = t.engage.tracks;
  return (
    <section id="engage" className="border-t border-al-line bg-al-band" aria-label="Engagement">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading kicker={t.engage.kicker} title={t.engage.title} text={t.engage.text} />
        <div className="grid gap-4 md:grid-cols-2">
          {tracks.map((tr) => (
            <article key={tr.title} className="flex flex-col rounded-xl border border-al-line bg-al-panel p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-al-line bg-al-panel2 font-mono text-sm text-al-ink">
                  {tr === tracks[0] ? "A" : "B"}
                </span>
                <h3 className="text-lg font-semibold text-al-text">{tr.title}</h3>
              </div>
              <p className="mb-5 text-sm leading-relaxed text-al-muted">{tr.text}</p>
              <p className="mt-auto">
                <VerdictBadge label={tr.meta} tone="pass" />
              </p>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-xl border border-al-line bg-al-panel p-5 sm:p-6">
          <h3 className="mb-4 font-mono text-xs uppercase tracking-widest text-al-muted">{t.engage.termsTitle}</h3>
          <ul className="grid gap-2 text-sm text-al-muted md:grid-cols-2">
            {t.engage.terms.map((term, i) => (
              <li key={i} className="flex gap-2">
                <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-al-muted" aria-hidden />
                {term}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-al-ink px-5 py-2.5 text-sm font-semibold text-[#0B100D] transition-colors hover:bg-white"
            >
              <GitBranch className="h-4 w-4" aria-hidden />
              {t.engage.ctaGitHub}
            </a>
            <a
              href={ONE_PAGER_PATH}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-al-line px-5 py-2.5 text-sm font-semibold text-al-text transition-colors hover:border-al-muted"
            >
              <FileDown className="h-4 w-4" aria-hidden />
              {t.engage.ctaOnePager}
            </a>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-al-muted underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden />
              {CONTACT_EMAIL}
            </a>
          </div>
          <p className="mt-3 font-mono text-[11px] text-al-muted">{t.engage.contactNote}</p>
        </div>

        {/* principles */}
        <ul className="mt-10 grid gap-3 md:grid-cols-2">
          {t.engage.principles.map((p, i) => (
            <li key={i} className="flex items-start gap-3 rounded-lg border border-al-line bg-al-panel px-4 py-3 text-sm leading-relaxed text-al-text">
              <span className="mt-0.5 font-mono text-xs text-al-muted">§{i + 1}</span>
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ----------------------------------- footer ----------------------------------- */

/* Lifto badge — inlined official SVG (liftoapp.com/badges/featured-light.svg, ТЗ 2026-11-11).
   Inlined instead of hotlinked: the third-party asset was unreachable from some client
   networks, hiding the badge. Inline markup renders everywhere; the link still points
   at the Lifto product page. */
function LiftoBadge() {
  return (
    <svg width={200} height={54} viewBox="0 0 200 54" fill="none" aria-hidden="true" className="h-10 w-auto">
      <rect x="0.5" y="0.5" width="199" height="53" rx="12" fill="#FFFFFF" stroke="#E15A2B" strokeWidth="1.5" />
      <circle cx="28" cy="27" r="16" fill="#E15A2B" />
      <g transform="translate(16, 15)">
        <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
      <text x="54" y="21" fill="#71717A" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" fontSize="9" fontWeight="bold" letterSpacing="1">FEATURED ON</text>
      <text x="54" y="41" fill="#09090B" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" fontSize="20" fontWeight="800">Lifto</text>
    </svg>
  );
}

function FooterCol({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-widest text-al-muted">{title}</p>
      <ul className="mt-3 space-y-2 text-xs">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children, external = false }: { href: string; children: ReactNode; external?: boolean }) {
  return (
    <li>
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="text-al-muted underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
      >
        {children}
      </a>
    </li>
  );
}

function Footer() {
  const { t } = useLang();
  return (
    <footer className="mt-auto border-t border-al-line bg-al-bg">
      <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        {/* product / trust / legal columns */}
        <div className="grid gap-8 sm:grid-cols-3">
          <FooterCol title={t.footer.cols.product}>
            <FooterLink href="#registry">{t.footer.links.registry}</FooterLink>
            <FooterLink href="/method">{t.footer.links.method}</FooterLink>
            <FooterLink href="#cases">{t.footer.links.cases}</FooterLink>
            <FooterLink href="/pricing">{t.footer.links.pricing}</FooterLink>
            <FooterLink href={CONSOLE_URL}>{t.footer.links.console}</FooterLink>
            <FooterLink href={ONE_PAGER_PATH}>{t.footer.links.onePager}</FooterLink>
            <FooterLink href="/badges">{t.footer.links.badges}</FooterLink>
            <li className="pt-1 font-mono text-[11px] text-al-muted">{t.footer.notes.mcp}</li>
          </FooterCol>
          <FooterCol title={t.footer.cols.trust}>
            <FooterLink href="#method">{t.footer.links.sealProves}</FooterLink>
            <FooterLink href="/verdicts">{t.footer.links.verdicts}</FooterLink>
            <FooterLink href={REPO_URL} external>{t.footer.links.verifyChain}</FooterLink>
            <FooterLink href="/terms#consent">{t.footer.links.consent}</FooterLink>
            <FooterLink href="https://sealkeeper.run" external>{t.footer.links.listingSealkeeper}</FooterLink>
            <FooterLink href="https://registry.modelcontextprotocol.io" external>{t.footer.links.listingMcpRegistry}</FooterLink>
            <FooterLink href="https://glama.ai/mcp/connectors/io.github.igor-vii/argus-console" external>{t.footer.links.listingGlama}</FooterLink>
            <FooterLink href="https://serverdex.io/server/io-github-igor-vii-argus-console" external>{t.footer.links.listingServerdex}</FooterLink>
            <li className="pt-1 font-mono text-[11px] text-al-muted">{t.footer.links.infra}</li>
            <li className="pt-1 font-mono text-[11px] leading-relaxed text-al-muted">
              {t.footer.notes.upstream}
              {" ("}
              <a
                href={X402_CONTRIBUTION_PR_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
              >
                PR #4391
              </a>
              {t.footer.notes.upstreamDate}
            </li>
          </FooterCol>
          <FooterCol title={t.footer.cols.legal}>
            <FooterLink href="/terms">{t.footer.links.terms}</FooterLink>
            <FooterLink href="/privacy">{t.footer.links.privacy}</FooterLink>
            <FooterLink href={`mailto:${CONTACT_EMAIL}`}>{t.footer.links.contact}</FooterLink>
            <li className="pt-1 font-mono text-[11px] text-al-muted">{t.footer.notes.scope}</li>
          </FooterCol>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-al-line py-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="flex items-center gap-2 font-mono text-sm font-semibold tracking-widest text-al-text">
              <LogoMark className="h-4 w-4 text-al-ink" />
              ARGUS<span className="text-al-muted">·</span>LAB
            </p>
            <p className="mt-1 max-w-md text-xs text-al-muted">{t.footer.tagline}</p>
            {/* contacts: X · TG · mail (ТЗ п.5) */}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-al-muted">
              <a
                href="https://x.com/INGVAR29007836"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
              >
                X @INGVAR29007836
              </a>
              <span className="text-al-line">·</span>
              <a
                href="https://t.me/IVANOVVII"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
              >
                TG @IVANOVVII
              </a>
              <span className="text-al-line">·</span>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text"
              >
                {CONTACT_EMAIL}
              </a>
            </p>
          </div>
          <div className="font-mono text-[11px] leading-relaxed text-al-muted">
            <p>
              {t.footer.chainHead} <span className="text-al-accent/80">{CHAIN_HEAD}…</span> · {SEAL_COUNT} {t.footer.records} · Ed25519
            </p>
            <p className="mt-1">
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text">
                github.com/igor-vii/Argus-Agent-Test-Lab
              </a>
            </p>
            <p className="mt-1">
              <a href={CONSOLE_URL} className="underline decoration-al-line underline-offset-4 transition-colors hover:text-al-text">
                console.argus-lab.tech
              </a>
            </p>
            {/* badges row: Product Hunt · Lifto · Glama — one line, Glama to the right (ТЗ 2026-11-16) */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
              <a
                href="https://www.producthunt.com/products/argus-agent-test-lab?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-argus-agent-test-lab"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Argus Agent Test Lab on Product Hunt"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Argus Agent Test Lab - adversarial testing for AI agents that move money | Product Hunt"
                  width={250}
                  height={54}
                  className="h-10 w-auto"
                  src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1305684&theme=dark&t=1793898820604"
                />
              </a>
              <a
                href="https://liftoapp.com/product/argus-agent-test-lab"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Featured on Lifto"
              >
                <LiftoBadge />
              </a>
              {/* Glama score badge — tool definition grade A + live health dot; native 20px */}
              <a
                href="https://glama.ai/mcp/connectors/io.github.igor-vii/argus-console"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Argus Console — AI Agent Test Lab MCP connector – tool definition quality and endpoint health on Glama"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Argus Console — AI Agent Test Lab MCP connector – tool definition quality and endpoint health on Glama"
                  width={110}
                  height={20}
                  className="h-5 w-auto"
                  src="https://glama.ai/mcp/connectors/io.github.igor-vii/argus-console/badges/score.svg"
                />
              </a>
              {/* Serverdex — MCP registry mirror directory listing; the dofollow
               * badge link is what Serverdex's hourly check looks for to hand the
               * listing page over to the owner (claim flow, 2026-12-24) */}
              <a
                href="https://serverdex.io/server/io-github-igor-vii-argus-console?utm_source=badge"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Argus Console — AI Agent Test Lab — listed on Serverdex"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Argus Console — AI Agent Test Lab — listed on Serverdex"
                  width={123}
                  height={40}
                  loading="lazy"
                  className="h-10 w-auto"
                  src="https://serverdex.io/brand/badge.svg"
                />
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* ---------------------------------- JSON-LD ---------------------------------- */

function StructuredData() {
  /* SITE_URL imported from @/lib/lab-data — single source of truth */
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}#org`,
        name: "Argus Agent Test Lab",
        alternateName: "Argus Lab",
        url: SITE_URL,
        logo: `${SITE_URL}/logo.svg`,
        description:
          "Independent adversarial testing lab for AI agents that move money — and the rails they settle on. Every verdict is an Ed25519-sealed record in a public hash chain.",
        sameAs: [REPO_URL, "https://x.com/INGVAR29007836"],
        contactPoint: {
          "@type": "ContactPoint",
          email: CONTACT_EMAIL,
          contactType: "technical",
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}#site`,
        url: SITE_URL,
        name: "Argus Agent Test Lab",
        publisher: { "@id": `${SITE_URL}#org` },
        inLanguage: "en",
      },
      {
        "@type": "ItemList",
        name: "Argus attestation registry",
        description: `Ed25519-signed attestation chain, ${SEAL_COUNT} records, chain head ${CHAIN_HEAD}.`,
        numberOfItems: SEAL_COUNT,
        itemListElement: CASES.flatMap((c) =>
          c.seals.map((seq) => ({
            "@type": "ListItem",
            position: parseInt(seq, 10) + 1,
            name: `#${seq} — sealed record`,
            url: `${REPO_URL}/tree/main/attestations/records`,
          }))
        ),
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

/* ------------------------ badge finder — funnel top (ТЗ §2.1) ------------------------ */

function BadgeFinder() {
  const { t } = useLang();
  return (
    <section
      id="badge-finder"
      className="border-b border-al-line bg-al-panel"
      aria-label="Find your badge"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between md:gap-12">
        <div className="max-w-xl">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-al-muted">
            {t.badgeFinder.kicker}
          </p>
          <h2 className="text-xl font-bold tracking-tight text-al-text sm:text-2xl">
            {t.badgeFinder.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-al-muted">{t.badgeFinder.text}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href="/listed"
              className="inline-flex items-center gap-1.5 rounded-md bg-al-accent px-3 py-1.5 font-mono text-xs font-semibold text-al-bg transition-colors hover:opacity-85"
            >
              <Search className="h-3.5 w-3.5" aria-hidden />
              {t.badgeFinder.ctaSearch}
            </a>
            <a
              href="/badges"
              className="inline-flex items-center rounded-md border border-al-line px-3 py-1.5 font-mono text-xs text-al-text transition-colors hover:border-al-muted"
            >
              {t.badgeFinder.ctaAll}
            </a>
          </div>
          <p className="mt-3 font-mono text-[10px] leading-relaxed text-al-muted">
            {t.badgeFinder.note}
          </p>
        </div>
        {/* live example: the real seal-0039 badge SVG, regenerated by CI from the
            verified registry — not a mockup. Clicking it opens the seal permalink. */}
        <a
          href="/seal/0039"
          className="inline-flex min-h-[28px] shrink-0 items-center rounded-md border border-al-line bg-al-panel2 px-4 py-3 transition-colors hover:border-al-muted"
          aria-label="Example badge — Argus-tested seal #0039, 30/30 PASS"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/badges/argus-tested-0039.svg"
            alt="Argus-tested: 30/30 PASS · sealed #0039"
            width={246}
            height={20}
            className="h-5 w-auto max-w-full"
          />
        </a>
      </div>
    </section>
  );
}

/* ------------------------------------ page ------------------------------------ */

function LandingShell({ latest }: { latest: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-al-bg text-al-text selection:bg-al-line">
      <StructuredData />
      <TopBar />
      <main>
        <EcosystemContribution />
        <Hero />
        {/* commercial showcase first — who / coverage / process (owner decision
            2026-12-29: argus-lab.tech is the storefront, console is the tool,
            Registry/Method/Cases remain the evidence base) */}
        <WhoSection />
        <CoverageSection />
        <ProcessSection />
        <BadgeFinder />
        <RegistrySection latest={latest} />
        <MethodSection />
        <CasesSection />
        <FoundingSection />
        <EngageSection />
      </main>
      <Footer />
    </div>
  );
}

export default function Landing({ latest }: { latest: ReactNode }) {
  return (
    <LangProvider>
      <LandingShell latest={latest} />
    </LangProvider>
  );
}

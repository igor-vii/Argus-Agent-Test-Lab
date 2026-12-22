"use client";

import { useMemo, useState } from "react";

/**
 * Listing search — the only client island on /listed. The catalog itself is
 * server-rendered static HTML (SSG from the verified observer registry);
 * the input just filters it client-side so an owner can find themselves
 * without any network call, sign-up or backend.
 */
export function ListingSearch({
  items,
}: {
  items: Array<{
    id: string;
    url: string;
    kind: string;
    last_result: string;
    flagged_issues: boolean;
    days_checked: number;
    checks_passed: number | null;
    checks_total: number | null;
    checks_summary?: string | null;
    badge_url: string;
    badge_alt: string;
  }>;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((it) => it.url.toLowerCase().includes(needle) || it.id.includes(needle));
  }, [q, items]);

  return (
    <div className="mt-6">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by URL — e.g. the host of your endpoint…"
        aria-label="Search observed endpoints by URL"
        className="w-full rounded-md border border-al-line bg-al-panel2 px-4 py-2.5 font-mono text-sm text-al-text placeholder:text-al-muted/70 focus:border-al-accent/60 focus:outline-none"
      />
      <p className="mt-2 font-mono text-[10px] text-al-muted">
        {filtered.length} of {items.length} listings
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {filtered.map((it) => (
          <a
            key={it.id}
            href={`/listed/${it.id}`}
            className="flex flex-col gap-2 rounded-lg border border-al-line bg-al-panel2 p-4 transition-colors hover:border-al-muted"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.badge_url} alt={it.badge_alt} width={300} height={20} className="h-5 w-auto max-w-full" loading="lazy" />
              <span className="font-mono text-[10px] uppercase tracking-widest text-al-muted">{it.kind}</span>
            </div>
            <p className="break-all font-mono text-xs text-al-text">{it.url}</p>
            <p className="font-mono text-[10px] text-al-muted">
              {it.days_checked > 0
                ? `${it.days_checked} observation day${it.days_checked === 1 ? "" : "s"}`
                : "no conclusive observation yet"}
              {it.checks_summary
                ? ` · last: ${it.checks_summary}`
                : it.checks_passed !== null
                  ? ` · last: ${it.checks_passed}/${it.checks_total} checks`
                  : ""}
              {it.flagged_issues ? " · issues on 3+ days" : ""}
            </p>
          </a>
        ))}
      </div>
      {filtered.length === 0 && (
        <p className="mt-6 rounded-lg border border-al-line bg-al-panel p-4 text-sm text-al-muted">
          Nothing matches. The observer walks public indexes daily at 03:00 UTC — a missing endpoint may simply not
          have been observed yet, or it may not send a 402 to an unpaid GET.
        </p>
      )}
    </div>
  );
}

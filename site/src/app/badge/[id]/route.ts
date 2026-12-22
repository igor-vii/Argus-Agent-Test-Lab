import { NextRequest, NextResponse } from "next/server";
import recordsData from "@/data/observer-records.json";
import catalogData from "@/data/observer-catalog.json";
import { verifyObserverRecord, observerBadgeSvg, OBSERVER_COLORS } from "@/lib/observer";

/**
 * GET /badge/:id.svg — on-demand badge for an observer LISTING (third trust
 * root). Deliberately NOT a committed static file: the observer chain grows
 * daily, and 30 SVGs/day in git would be 10k+ files/year. Instead the route
 * re-verifies the Ed25519 signature of the listing's latest observer record
 * on every request (fail-closed — a tampered/missing record renders nothing)
 * and caches the result for 5 minutes. Observer badges are always visually
 * distinct from canonical seals: blue/gray/red, label "Argus-observed",
 * wording "observed, not tested" — never green, never "sealed".
 */

interface RecordDetail {
  listing_id: string;
  record: {
    seq: string;
    result: string;
    checks: Array<{ id: string; title: string; pass: boolean; detail: string }>;
    signature: string | null;
    signer_key_id: string;
    [k: string]: unknown;
  } | null;
  public_jwk: JsonWebKey | null;
}

interface CatalogEntry {
  id: string;
  flagged_issues: boolean;
  checks_passed: number | null;
  checks_total: number | null;
  checks_summary?: string | null;
  badge_alt: string;
  [k: string]: unknown;
}

const records = recordsData as RecordDetail[];
const catalog = catalogData as CatalogEntry[];

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await ctx.params;
  const id = rawId.replace(/\.svg$/i, "");

  const listing = catalog.find((c) => c.id === id);
  const listingRecords = records
    .filter((r) => r.listing_id === id)
    .sort((a, b) => String(a.record?.seq ?? "").localeCompare(String(b.record?.seq ?? "")));
  const latest = listingRecords[listingRecords.length - 1];
  const latestRecord = latest?.record ?? null;

  let text: string;
  let fill: string;
  if (!listing || !latestRecord || !verifyObserverRecord({ ...latestRecord, public_jwk: latest.public_jwk })) {
    // fail closed: no verified observation — no badge (404, cacheable briefly)
    return new NextResponse("no verified observation for this id", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=60" },
    });
  }
  if (listing.flagged_issues) {
    text = `issues on 3+ days · ${id}`;
    fill = OBSERVER_COLORS.flagged;
  } else {
    // status-aware summary (v2 records carry pass/fail/n-a/unknown counts) —
    // never a bare X/12 that quietly counts unjudgeable dimensions as green
    const fallback = `${latestRecord.checks.filter((c) => c.pass).length}/${latestRecord.checks.length} checks`;
    text = `${listing.checks_summary ?? fallback} · ${id}`;
    fill = OBSERVER_COLORS.observed;
  }
  const alt = `${listing.badge_alt}`;
  const svg = observerBadgeSvg({ text, textFill: fill, alt });
  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

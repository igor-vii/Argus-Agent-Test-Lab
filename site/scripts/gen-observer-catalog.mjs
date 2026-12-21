/**
 * OBSERVER CATALOG — build-time generation from the VERIFIED observer registry.
 *
 * Gate first: runs `verify-registry.mjs --registry=observer` (signatures,
 * hash chain, main-chain anchor, CHECK-SPEC hash pin). A tampered observer
 * chain fails the build — no catalog, no /listed pages, no badges.
 *
 * Two outputs (both deterministic, committed alongside the records):
 *   src/data/observer-catalog.json — one entry per LISTING (unique
 *     url_normalized): aggregated history, derived flag state, badge refs.
 *   src/data/observer-records.json — the full signed record payloads (+ the
 *     signer's public JWK) used by the on-demand badge route
 *     (/badge/[id]) to re-verify the Ed25519 signature on every request —
 *     fail-closed: a bad signature renders no badge, ever.
 *
 * There is no tier field anywhere: flag state is DERIVED from the record
 * history (issues on 3+ distinct days), never stored or mutated.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { REPO_ROOT } from '../../tools/registry/lib.mjs';

const SITE_ROOT = path.join(REPO_ROOT, 'site');
const OBSERVER_DIR = path.join(REPO_ROOT, 'attestations/observer');

// ── gate: verify the observer chain BEFORE deriving anything from it
const verify = spawnSync('node', ['tools/registry/verify-registry.mjs', '--registry=observer'], {
  cwd: REPO_ROOT, encoding: 'utf8',
});
const out = `${verify.stdout ?? ''}${verify.stderr ?? ''}`;
console.log(out.trim().split('\n').slice(-2).join('\n'));
if (verify.status !== 0) {
  console.error('observer registry verification FAILED — refusing to build the catalog');
  process.exit(1);
}

const empty = verify.stdout.includes('observer registry empty');

// ── load state (crawler memory) + records
const stateFile = path.join(OBSERVER_DIR, 'registry.json');
const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { listings: {} };

const records = empty
  ? []
  : fs.readdirSync(path.join(OBSERVER_DIR, 'records'))
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(fs.readFileSync(path.join(OBSERVER_DIR, 'records', f), 'utf8')))
      .sort((a, b) => Number(a.seq) - Number(b.seq));

// signer public JWKs (for the badge route's per-request signature check)
const pubJwkByKeyId = {};
const keysDir = path.join(OBSERVER_DIR, 'keys');
if (fs.existsSync(keysDir)) {
  for (const f of fs.readdirSync(keysDir).filter((x) => x.endsWith('.pub.json'))) {
    const doc = JSON.parse(fs.readFileSync(path.join(keysDir, f), 'utf8'));
    pubJwkByKeyId[doc.key_id] = doc.public_jwk;
  }
}

const isoDay = (iso) => String(iso ?? '').slice(0, 10);
const REPO_URL = 'https://github.com/igor-vii/Argus-Agent-Test-Lab';

// group conclusive records by listing
const byListing = new Map();
for (const rec of records) {
  const key = rec.subject?.url_normalized ?? rec.subject?.url;
  if (!key) continue;
  if (!byListing.has(key)) byListing.set(key, []);
  byListing.get(key).push(rec);
}

const catalog = [];
const recordDetails = [];

for (const [urlNorm, recs] of byListing) {
  const st = state.listings?.[urlNorm] ?? {};
  const latest = recs[recs.length - 1];
  const days = [...new Set(recs.map((r) => isoDay(r.issued_at)))];
  const issuesDays = [...new Set(recs.filter((r) => r.result === 'CONCLUSIVE_ISSUES').map((r) => isoDay(r.issued_at)))];
  const passed = latest.checks?.filter((c) => c.pass).length ?? 0;
  const total = latest.checks?.length ?? 12;
  const flagged = issuesDays.length >= 3; // red only on 3+ distinct days
  const id = st.id ?? crypto.createHash('sha256').update(urlNorm).digest('hex').slice(0, 6);

  catalog.push({
    id,
    url: urlNorm,
    kind: latest.subject?.kind ?? 'x402_service',
    source: latest.subject?.source ?? st.source ?? 'bazaar',
    first_seen: isoDay(st.first_seen_at ? new Date(st.first_seen_at).toISOString() : recs[0].issued_at),
    last_checked: isoDay(latest.issued_at),
    days_checked: days.length,
    issues_days: issuesDays.length,
    flagged_issues: flagged,
    last_result: latest.result,
    checks_passed: passed,
    checks_total: total,
    listing_id: id,
    records: recs.map((r) => ({
      seq: r.seq,
      date: isoDay(r.issued_at),
      result: r.result,
      record_url: `${REPO_URL}/blob/main/attestations/observer/records/${r.seq}-${r.record_id.replace('argus-observer-', '')}.observation.json`,
    })),
    badge_url: `/badge/${id}.svg`,
    badge_alt: flagged
      ? `Argus-observed: issues · ${id} (observed, not tested)`
      : `Argus-observed: ${passed}/${total} checks · ${id} (observed, not tested)`,
  });

  for (const r of recs) {
    recordDetails.push({
      listing_id: id,
      // the EXACT signed record object — badge-route verification recomputes
      // canonical(record minus signature) and must see the same bytes that
      // were signed; listing metadata and the signer JWK live OUTSIDE it
      record: r,
      public_jwk: pubJwkByKeyId[r.signer_key_id] ?? null,
    });
  }
}

// listings known to the crawler but not yet conclusively observed (gray)
for (const [urlNorm, st] of Object.entries(state.listings ?? {})) {
  if (byListing.has(urlNorm)) continue;
  catalog.push({
    id: st.id,
    url: urlNorm,
    kind: st.kind,
    source: st.source ?? 'unknown',
    first_seen: isoDay(st.first_seen_at ? new Date(st.first_seen_at).toISOString() : new Date().toISOString()),
    last_checked: st.last_checked_at ? isoDay(new Date(st.last_checked_at).toISOString()) : null,
    days_checked: 0,
    issues_days: 0,
    flagged_issues: false,
    last_result: st.last_result ?? 'UNKNOWN',
    checks_passed: null,
    checks_total: null,
    listing_id: st.id,
    records: [],
    badge_url: `/badge/${st.id}.svg`,
    badge_alt: `Argus-observed: unknown · ${st.id} (observed, not tested)`,
  });
}

catalog.sort((a, b) => (b.last_checked ?? '').localeCompare(a.last_checked ?? ''));

const dataDir = path.join(SITE_ROOT, 'src/data');
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(path.join(dataDir, 'observer-catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
fs.writeFileSync(path.join(dataDir, 'observer-records.json'), JSON.stringify(recordDetails, null, 2) + '\n');
console.log(`[OBSERVER CATALOG] ${catalog.length} listings (${recordDetails.length} signed records) → site/src/data/`);

#!/usr/bin/env node
// ARGUS OBSERVER — passive crawler for public x402 resource servers.
//
// WHAT THIS IS: an observer that sends an UNPAID GET to a public endpoint,
// records the 402 response, and runs the 12 checks fixed in
// attestations/observer/CHECK-SPEC-v1.json. Signed records from these drafts
// say exactly one thing: "we observed this public response at this time".
//
// WHAT THIS IS NOT — enforced, not just commented:
//   - no payment signatures, no EIP-3009 authorization, no funded transaction
//   - no fault injection, no replay, no flood (one GET per resource + /info)
//   - no simulation battery: the seeded battery proves nothing about a live
//     target, so the observer never runs it
//   - no email: outreach is console-side, Phase 0 manual, never from UNKNOWN
// The --selftest mode asserts these boundaries mechanically (see below).
//
// Status logic (CHECK-SPEC status_logic, mirrored here):
//   UNKNOWN          — no conclusive HTTP evidence (timeout/DNS/5xx/bot-block):
//                      failure counter does NOT advance, no draft record,
//                      no badge color, no email. UNKNOWN ≠ FAILURE.
//   CONCLUSIVE_PASS  — conclusive response, all 12 checks pass.
//   CONCLUSIVE_ISSUES— conclusive response, ≥1 deterministic check fails.
//                      A listing is publicly flagged only after 3+ issues
//                      observations on 3+ distinct days (registry state).
//
// Modes:
//   node tools/observer/observe.mjs --crawl     (CI / operator)
//   node tools/observer/observe.mjs --selftest  (offline fixtures, no network)
//
// Outputs (crawl): updated attestations/observer/registry.json (operational
// state, unsigned) + unsigned drafts in attestations/observer/drafts/ for
// tools/registry/observer-sign.mjs. Conclusive observations only — UNKNOWN
// updates state but signs nothing (there is nothing to attest).

import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, sha256Hex, checkSpecPath } from '../registry/lib.mjs';

const MODE = process.argv.includes('--selftest') ? 'selftest' : process.argv.includes('--crawl') ? 'crawl' : null;
if (!MODE) {
  console.error('usage: node tools/observer/observe.mjs --crawl | --selftest');
  process.exit(2);
}

// ─── hard limits (ТЗ §4.2 — violations fail the run) ──────────────────────────
const LIMITS = {
  NEW_TARGETS_PER_RUN: 30,        // customer requirement: max new targets per run
  RECHECK_INTERVAL_DAYS: 7,       // existing listings re-observed weekly
  UNKNOWN_RETRY_DAYS: 1,          // unknown results retry next day (no penalty)
  MAX_REQUESTS_PER_RUN: 150,      // total request ceiling (robots included)
  PER_HOST_MIN_INTERVAL_MS: 2000, // politeness per host
  REQUEST_TIMEOUT_MS: 10000,
};
const UA = 'ArgusObserver/1.0 (+https://argus-lab.tech/bot)';
const OBSERVER_DIR = path.join(REPO_ROOT, 'attestations/observer');
const STATE_FILE = path.join(OBSERVER_DIR, 'registry.json');
const DRAFTS_DIR = path.join(OBSERVER_DIR, 'drafts');
const SPEC_FILE = checkSpecPath(1);

const spec = JSON.parse(fs.readFileSync(SPEC_FILE, 'utf8'));
if (spec.version !== 1) throw new Error(`expected CHECK-SPEC v1, got v${spec.version}`);

// ─── pre-registration invariant: implemented checks === spec checks ──────────
export const CHECK_IDS = [
  'reachable', 'returns_402', 'version_v2', 'accepts_present', 'scheme_declared',
  'network_caip2', 'asset_checksum', 'payto_valid', 'amount_atomic',
  'timeout_declared', 'domain_extra', 'info_consistency',
];
if (JSON.stringify(spec.checks.map((c) => c.id)) !== JSON.stringify(CHECK_IDS)) {
  throw new Error('implemented checks diverge from CHECK-SPEC-v1 — refusing to run (pre-registration violated)');
}
const TITLES = Object.fromEntries(spec.checks.map((c) => [c.id, c.title]));

// ─── pure check primitives (exported for --selftest) ─────────────────────────
export const CAIP2_RE = /^[a-z0-9]{3,8}:[a-zA-Z0-9\-_]{1,63}$/;
// format-only address grammar: EVM 20-byte hex or 32–44 base58 (no checksum math)
export const ADDR_RE = /^(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/;

/** Run the spec's accepts[]-level checks. Returns map id -> {pass, detail}. */
export function checkAccepts(accepts) {
  const out = {
    accepts_present: { pass: Array.isArray(accepts) && accepts.length > 0 && accepts.every((a) => a && typeof a === 'object'), detail: `${Array.isArray(accepts) ? accepts.length : 0} accept entr${accepts?.length === 1 ? 'y' : 'ies'}` },
  };
  const list = Array.isArray(accepts) ? accepts : [];
  const every = (fn) => list.length > 0 && list.every(fn);
  out.scheme_declared = {
    pass: every((a) => typeof a.scheme === 'string' && a.scheme.length > 0),
    detail: list.map((a) => a.scheme).join(', ') || 'none',
  };
  out.network_caip2 = {
    pass: every((a) => typeof a.network === 'string' && CAIP2_RE.test(a.network)),
    detail: list.map((a) => a.network).join(', ') || 'none',
  };
  const evm = list.some((a) => typeof a.asset === 'string' && a.asset.startsWith('0x'));
  out.asset_checksum = {
    pass: every((a) => typeof a.asset === 'string' && ADDR_RE.test(a.asset)),
    detail: list.map((a) => String(a.asset).slice(0, 10) + '…').join(', ') || 'none',
  };
  out.payto_valid = {
    pass: every((a) => typeof a.payTo === 'string' && ADDR_RE.test(a.payTo)),
    detail: `${list.length} payTo value${list.length === 1 ? '' : 's'} checked (format only, no ownership inference)`,
  };
  out.amount_atomic = {
    pass: every((a) => typeof a.amount === 'string' && /^\d+$/.test(a.amount)),
    detail: list.map((a) => a.amount).join(', ') || 'none',
  };
  out.timeout_declared = {
    pass: every((a) => Number.isInteger(a.maxTimeoutSeconds) && a.maxTimeoutSeconds >= 1 && a.maxTimeoutSeconds <= 604800),
    detail: list.map((a) => `${a.maxTimeoutSeconds}s`).join(', ') || 'none',
  };
  out.domain_extra = {
    // EVM: EIP-712 domain extras required; non-EVM: N/A (passes — absence of
    // an EIP-712 domain on a non-EVM chain is not a defect)
    pass: evm
      ? every((a) => a.extra && typeof a.extra.name === 'string' && a.extra.name.length > 0 && typeof a.extra.version === 'string' && a.extra.version.length > 0)
      : true,
    detail: evm
      ? list.map((a) => `${a.extra?.name ?? '—'}/${a.extra?.version ?? '—'}`).join(', ')
      : 'non-EVM network, EIP-712 domain N/A',
  };
  return out;
}

/**
 * Full check set for one conclusive HTTP observation.
 * httpStatus: number | null; body402: parsed JSON | null; infoBody: parsed JSON | null | undefined (undefined = /info not fetched).
 */
export function computeChecks({ httpStatus, body402, infoBody }) {
  const c = [];
  const add = (id, pass, detail) => c.push({ id, title: TITLES[id], pass: Boolean(pass), detail: String(detail).slice(0, 300) });
  add('reachable', httpStatus !== null, httpStatus === null ? 'no HTTP response (UNKNOWN)' : `HTTP ${httpStatus}`);
  const is402 = httpStatus === 402;
  add('returns_402', is402, is402 ? '402 Payment Required observed' : `HTTP ${httpStatus} without payment (indexed as paywalled)`);
  const ok402 = is402 && body402 && typeof body402 === 'object' && !Array.isArray(body402);
  add('version_v2', ok402 && body402.x402Version === 2, ok402 ? `x402Version=${JSON.stringify(body402.x402Version)}` : 'no parsable 402 body');
  const acc = ok402 ? body402.accepts : null;
  const sub = ok402 ? checkAccepts(acc) : {};
  add('accepts_present', Boolean(sub.accepts_present?.pass), sub.accepts_present?.detail ?? 'n/a');
  add('scheme_declared', Boolean(sub.scheme_declared?.pass), sub.scheme_declared?.detail ?? 'n/a');
  add('network_caip2', Boolean(sub.network_caip2?.pass), sub.network_caip2?.detail ?? 'n/a');
  add('asset_checksum', Boolean(sub.asset_checksum?.pass), sub.asset_checksum?.detail ?? 'n/a');
  add('payto_valid', Boolean(sub.payto_valid?.pass), sub.payto_valid?.detail ?? 'n/a');
  add('amount_atomic', Boolean(sub.amount_atomic?.pass), sub.amount_atomic?.detail ?? 'n/a');
  add('timeout_declared', Boolean(sub.timeout_declared?.pass), sub.timeout_declared?.detail ?? 'n/a');
  add('domain_extra', Boolean(sub.domain_extra?.pass), sub.domain_extra?.detail ?? 'n/a');
  const infoAbsent = infoBody === null || infoBody === undefined;
  add(
    'info_consistency',
    infoAbsent ? true : (infoBody && ok402 && infoBody.x402Version === body402.x402Version && Array.isArray(infoBody.accepts) && infoBody.accepts.length === (acc?.length ?? -1) && (acc?.[0]?.payTo ?? null) === (infoBody.accepts?.[0]?.payTo ?? undefined)),
    infoAbsent ? 'no /info endpoint (absence is not a defect)' : infoBody ? '/info compared with 402 body' : '/info not parsable',
  );
  return c;
}

/** UNKNOWN vs conclusive. UNKNOWN ≠ FAILURE — this boundary is the product. */
export function classify({ httpStatus, error }) {
  // 5xx / network error / no status => no conclusive evidence about the
  // resource itself; everything else (4xx incl. 402, 3xx-final, 2xx) is
  // conclusive: the server demonstrably answered.
  if (error || httpStatus === null || httpStatus >= 500) return 'UNKNOWN';
  return 'CONCLUSIVE';
}

// ─── network layer (crawl mode only) ──────────────────────────────────────────
let requestBudget = LIMITS.MAX_REQUESTS_PER_RUN;
const lastHitPerHost = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function politeFetch(url, { accept = 'application/json' } = {}) {
  if (requestBudget <= 0) throw new Error('request budget exhausted');
  const host = new URL(url).host;
  const waitMs = lastHitPerHost.has(host)
    ? Math.max(0, LIMITS.PER_HOST_MIN_INTERVAL_MS - (Date.now() - lastHitPerHost.get(host)))
    : 0;
  if (waitMs) await sleep(waitMs);
  lastHitPerHost.set(host, Date.now());
  requestBudget -= 1;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: accept },
      redirect: 'follow',
      signal: AbortSignal.timeout(LIMITS.REQUEST_TIMEOUT_MS),
    });
    return { status: res.status, text: await res.text().catch(() => '') };
  } catch (err) {
    return { status: null, error: err?.name === 'TimeoutError' ? `timeout after ${LIMITS.REQUEST_TIMEOUT_MS}ms` : String(err?.message ?? err).slice(0, 200) };
  }
}

/** robots.txt for the target origin (cached). 4xx/no-robots => allowed;
 *  5xx/timeout => allowed with a warning (unreachable robots is not consent
 *  to skip, it is a crawlability fact — documented in CHECK-SPEC limits). */
const robotsCache = new Map();
async function robotsDisallows(origin) {
  if (robotsCache.has(origin)) return robotsCache.get(origin);
  const { status, text } = await politeFetch(`${origin}/robots.txt`, { accept: 'text/plain,*/*' });
  const rules = [];
  if (status >= 200 && status < 300) {
    let appliesToUs = false;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.split('#')[0].trim();
      if (!line) continue;
      const [k, ...v] = line.split(':');
      const key = k.trim().toLowerCase();
      const val = v.join(':').trim();
      if (key === 'user-agent') appliesToUs = val === '*';
      else if (appliesToUs && key === 'disallow' && val) rules.push(val);
    }
  }
  robotsCache.set(origin, rules);
  return rules;
}

function normalizeUrl(u) {
  const url = new URL(u);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  url.hash = '';
  url.search = '';
  let s = url.toString();
  if (s.endsWith('/') && new URL(s).pathname !== '/') s = s.slice(0, -1);
  return s;
}
const listingId = (normalized) => sha256Hex(normalized).slice(0, 6);

// ─── target sources (defensive: a broken source must not break the run) ───────
async function bazaarTargets() {
  const out = [];
  for (let offset = 0; offset < 300 && out.length < LIMITS.NEW_TARGETS_PER_RUN * 2; offset += 100) {
    const { status, text } = await politeFetch(`https://api.cdp.coinbase.com/platform/v2/x402/discovery/resources?pageSize=100&offset=${offset}`);
    if (status !== 200) { console.log(`[source] bazaar page offset=${offset}: HTTP ${status}`); break; }
    let items = [];
    try { items = JSON.parse(text).items ?? []; } catch { break; }
    for (const it of items) {
      const method = it?.extensions?.bazaar?.info?.input?.method ?? 'GET';
      if (String(method).toUpperCase() !== 'GET') continue; // passive GET only
      const n = it?.resource ? normalizeUrl(String(it.resource)) : null;
      if (n) out.push({ url: n, kind: 'x402_service', source: 'bazaar' });
    }
    if ((JSON.parse(text).pagination?.total ?? 0) <= offset + 100) break;
  }
  return out;
}

async function glamaTargets() {
  if (!process.env.GLAMA_API_KEY) return []; // optional source (needs a key)
  const { status, text } = await politeFetch('https://glama.ai/api/mcp/v1/servers?query=x402');
  if (status !== 200) { console.log(`[source] glama: HTTP ${status} (fail-soft)`); return []; }
  try {
    const arr = JSON.parse(text);
    return (Array.isArray(arr) ? arr : []).map((s) => normalizeUrl(s?.endpoint ?? s?.url)).filter(Boolean).map((url) => ({ url, kind: 'mcp_service', source: 'glama' }));
  } catch { return []; }
}

async function mcpsoTargets() {
  // mcp.so blocks bots — fail-soft by design (2026-12-21 probe: HTTP 403).
  // Manual candidates can be added via registry.json manual_candidates.
  return [];
}

// ─── state ────────────────────────────────────────────────────────────────────
function loadState() {
  if (!fs.existsSync(STATE_FILE)) return { version: 1, manual_candidates: [], listings: {} };
  return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
}
const today = () => new Date().toISOString().slice(0, 10);

function observeOnce(url) {
  return politeFetch(url); // THE only request against the target (passive GET)
}

/** Observe one target; returns { result, checks, httpStatus, raw, error }. */
export async function observeTarget(url) {
  const main = await observeOnce(url);
  if (classify(main) === 'UNKNOWN') {
    return { result: 'UNKNOWN', checks: [], httpStatus: null, raw: null, error: main.error ?? `HTTP ${main.status}` };
  }
  let body402 = null;
  if (main.status === 402) {
    try { body402 = JSON.parse(main.text); } catch { body402 = null; }
  }
  let infoBody; // undefined = not fetched (only fetched when we have a 402 body)
  if (body402 && typeof body402 === 'object') {
    const origin = new URL(url).origin;
    const dis = await robotsDisallows(origin);
    if (!dis.some((p) => '/info'.startsWith(p) || p === '/' )) {
      const info = await politeFetch(`${origin}/info`);
      if (info.status >= 200 && info.status < 300) {
        try { infoBody = JSON.parse(info.text); } catch { infoBody = null; }
      } else {
        infoBody = null; // absent /info — absence is not a defect
      }
    } else {
      infoBody = null; // robots disallows /info — respect it, absence is not a defect
    }
  }
  const checks = computeChecks({ httpStatus: main.status, body402, infoBody });
  const allPass = checks.every((c) => c.pass);
  return {
    result: allPass ? 'CONCLUSIVE_PASS' : 'CONCLUSIVE_ISSUES',
    checks,
    httpStatus: main.status,
    raw: main.status === 402 && body402 ? body402 : null,
    error: null,
  };
}

// ─── crawl ────────────────────────────────────────────────────────────────────
async function crawl() {
  const state = loadState();
  state.listings ??= {};
  const now = Date.now();
  const seen = new Set(Object.keys(state.listings));

  // 1. candidates from all sources, deduped against known listings
  const candidates = [];
  for (const src of [bazaarTargets, glamaTargets, mcpsoTargets]) {
    try { candidates.push(...(await src.call(src))); }
    catch (err) { console.log(`[source] ${src.name} failed (fail-soft): ${err.message}`); }
  }
  for (const u of state.manual_candidates ?? []) {
    const n = normalizeUrl(u);
    if (n) candidates.push({ url: n, kind: 'x402_service', source: 'manual' });
  }
  const fresh = [];
  const seenUrls = new Set();
  for (const c of candidates) {
    if (seen.has(c.url) || seenUrls.has(c.url)) continue;
    seenUrls.add(c.url);
    fresh.push(c);
  }

  // 2. pick what to observe: new targets (cap) + due rechecks (weekly/unknown-retry)
  const plan = [];
  const originCount = new Map();
  for (const c of fresh) {
    if (plan.length >= LIMITS.NEW_TARGETS_PER_RUN) break;
    plan.push(c);
  }
  for (const [normalized, entry] of Object.entries(state.listings)) {
    if (now < (entry.next_check_at ?? 0)) continue;
    if (originCount.get(new URL(normalized).host) >= 5) continue; // per-host spread
    plan.push({ url: normalized, kind: entry.kind, source: entry.source });
  }

  console.log(`[plan] ${plan.length} targets (${plan.filter((p) => !seen.has(p.url)).length} new, budget ${requestBudget} requests)`);

  let drafted = 0;
  for (const t of plan) {
    const normalized = t.url;
    const entry = state.listings[normalized] ?? {
      id: listingId(normalized),
      url: normalized,
      kind: t.kind,
      source: t.source,
      first_seen_at: now,
      consecutive_failures: 0,
      check_dates: {},
    };
    // robots gate (new targets only; already-listed targets were accepted under the same rule)
    const dis = await robotsDisallows(new URL(normalized).origin);
    const pathn = new URL(normalized).pathname;
    if (dis.some((p) => pathn.startsWith(p) || p === '/')) {
      entry.last_checked_at = now;
      entry.last_result = 'UNKNOWN';
      entry.error_detail = 'robots.txt disallow';
      entry.next_check_at = now + LIMITS.UNKNOWN_RETRY_DAYS * 86400000;
      state.listings[normalized] = entry;
      console.log(`[skip] robots.txt disallow: ${normalized}`);
      continue;
    }

    const obs = await observeTarget(normalized);
    entry.last_checked_at = Date.now();
    entry.last_result = obs.result;
    entry.error_detail = obs.error;

    if (obs.result === 'UNKNOWN') {
      // no failure-count advance, gray, NO draft, NO email (UNKNOWN ≠ FAILURE)
      entry.next_check_at = Date.now() + LIMITS.UNKNOWN_RETRY_DAYS * 86400000;
      state.listings[normalized] = entry;
      console.log(`[unknown] ${normalized}: ${obs.error}`);
      continue;
    }

    if (obs.result === 'CONCLUSIVE_PASS') entry.consecutive_failures = 0;
    else entry.consecutive_failures = (entry.consecutive_failures ?? 0) + 1;

    const day = today();
    entry.check_dates[day] = {
      result: obs.result,
      checks_passed: obs.checks.filter((c) => c.pass).length,
      checks_total: obs.checks.length,
    };
    entry.checks_passed = obs.checks.filter((c) => c.pass).length;
    entry.checks_total = obs.checks.length;
    entry.next_check_at = Date.now() + LIMITS.RECHECK_INTERVAL_DAYS * 86400000;
    state.listings[normalized] = entry;

    // draft: conclusive observations only
    const failed = obs.checks.filter((c) => !c.pass).map((c) => c.id);
    const counts = `${obs.checks.filter((c) => c.pass).length}/${obs.checks.length}`;
    const title = `Observer check of ${new URL(normalized).host}${new URL(normalized).pathname} — ${counts} spec checks (${obs.result === 'CONCLUSIVE_PASS' ? 'all pass' : 'deviations: ' + failed.join(', ')})`;
    const draft = {
      spec_version: 1,
      title,
      subject: { url: normalized, url_normalized: normalized, kind: t.kind, listing_id: entry.id, source: t.source },
      summary: `Passive unpaid GET under CHECK-SPEC v1: ${counts} checks pass${failed.length ? '; deterministic deviations: ' + failed.join(', ') : ''}. Observation only — not a battery, not a seal, no endorsement.`,
      run_ts: new Date().toISOString(),
      result: obs.result,
      checks: obs.checks,
      http_status: obs.httpStatus,
      raw_402: obs.raw,
      error: null,
      evidence: [],
    };
    fs.mkdirSync(DRAFTS_DIR, { recursive: true });
    fs.writeFileSync(path.join(DRAFTS_DIR, `${entry.id}-${day}.observation.draft.json`), JSON.stringify(draft, null, 2) + '\n');
    drafted += 1;
    console.log(`[${obs.result === 'CONCLUSIVE_PASS' ? 'pass' : 'issues'}] ${normalized}: ${counts}${failed.length ? ' ← ' + failed.join(', ') : ''}`);
  }

  fs.writeFileSync(STATE_FILE, JSON.stringify({ ...state, updated_at: new Date().toISOString() }, null, 2) + '\n');
  console.log(`[done] observed ${plan.length}, drafts ${drafted}, requests used ${LIMITS.MAX_REQUESTS_PER_RUN - requestBudget}`);
}

// ─── selftest (offline; also the mechanical boundary assertion) ───────────────
function selftest() {
  const A = (cond, msg) => { if (!cond) { console.error('SELFTEST FAIL: ' + msg); process.exit(1); } console.log('  ok — ' + msg); };

  // pre-registration: implemented ids === spec ids (already enforced at import)

  // 1. a well-formed EVM 402 passes everything
  const good = {
    x402Version: 2,
    accepts: [{ scheme: 'exact', network: 'eip155:8453', asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', payTo: '0x17cd53C04D707eF0Dd615EF56c633f02915a7905', amount: '50000', maxTimeoutSeconds: 3600, extra: { name: 'USD Coin', version: '2' } }],
  };
  let c = computeChecks({ httpStatus: 402, body402: good, infoBody: undefined });
  A(c.every((x) => x.pass), 'well-formed 402 → 12/12 pass');
  A(c.length === 12, 'exactly 12 checks (spec order)');

  // 2. deterministic defects are caught, and ONE defect = ISSUES not UNKNOWN
  c = computeChecks({ httpStatus: 402, body402: { ...good, accepts: [{ ...good.accepts[0], amount: '50.00' }] }, infoBody: undefined });
  A(!c.find((x) => x.id === 'amount_atomic').pass, 'decimal amount → amount_atomic fails');
  c = computeChecks({ httpStatus: 402, body402: { ...good, accepts: [{ ...good.accepts[0], extra: undefined }] }, infoBody: undefined });
  A(!c.find((x) => x.id === 'domain_extra').pass, 'EVM missing EIP-712 extras → domain_extra fails');
  const sol = { scheme: 'exact', network: 'solana:5eykt4UsFv8As5vQugvKMWGvPswUYjLb', asset: '4zMMC9srt5Ri5XbGvbeNtGnDZRUdLlG7iuBpWmMZUbKM', payTo: '9WzDXwBbmkg8ZTbNMqUxvjfUr9XkowRJBCENiv5EFFwm', amount: '1000', maxTimeoutSeconds: 60 };
  c = computeChecks({ httpStatus: 402, body402: { x402Version: 2, accepts: [sol] }, infoBody: undefined });
  A(c.find((x) => x.id === 'domain_extra').pass, 'non-EVM → domain_extra N/A pass');
  c = computeChecks({ httpStatus: 200, body402: null, infoBody: undefined });
  A(!c.find((x) => x.id === 'returns_402').pass, 'unpaid 200 → returns_402 fails');
  c = computeChecks({ httpStatus: 402, body402: good, infoBody: { x402Version: 2, accepts: [{ ...good.accepts[0], payTo: '0x000000000000000000000000000000000000dead', amount: '1' }] } });
  A(!c.find((x) => x.id === 'info_consistency').pass, 'inconsistent /info → info_consistency fails');
  c = computeChecks({ httpStatus: 402, body402: good, infoBody: null });
  A(c.find((x) => x.id === 'info_consistency').pass, 'absent /info → passes (absence is not a defect)');

  // 3. UNKNOWN ≠ FAILURE — the core honesty boundary
  A(classify({ httpStatus: null, error: 'timeout after 10000ms' }) === 'UNKNOWN', 'timeout → UNKNOWN');
  A(classify({ httpStatus: 503 }) === 'UNKNOWN', '5xx → UNKNOWN');
  A(classify({ httpStatus: 402 }) === 'CONCLUSIVE', '402 → conclusive');
  A(classify({ httpStatus: 200 }) === 'CONCLUSIVE', '200 → conclusive (then returns_402 fails)');

  // 4. mechanical boundary: implementation code (comments and the selftest's
  //    own fixture list excluded) must contain no signing/payment machinery,
  //    and the import surface must be fs/path/lib only
  const src = fs.readFileSync(new URL(import.meta.url).pathname, 'utf8');
  const codeOnly = src
    .replace(/^[\t ]*\/\/.*$/gm, '') // strip line comments
    .replace(/function selftest[\s\S]*$/, ''); // strip the selftest fixture list
  for (const forbidden of ['signPayload', 'createPrivateKey', 'private_jwk', 'EIP-3009', 'crypto.sign', 'fault_inject', 'OBSERVER_PRIVATE_KEY', 'runEngineBattery', 'payment-adapter']) {
    A(!codeOnly.includes(forbidden), `crawler implementation contains no "${forbidden}"`);
  }
  const importLines = src.split('\n').filter((l) => l.trim().startsWith('import '));
  A(importLines.length === 3 && importLines.every((l) => !/privkey|signPayload|engine|payment/i.test(l)), `import surface is fs/path/lib only (${importLines.length} imports)`);

  // 5. spec pin is computable and stable
  A(sha256Hex(fs.readFileSync(SPEC_FILE)).length === 64, 'CHECK-SPEC-v1 hash computable');

  console.log('SELFTEST OK');
}

if (MODE === 'selftest') selftest();
else await crawl();

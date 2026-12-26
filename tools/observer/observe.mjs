#!/usr/bin/env node
// ARGUS OBSERVER — passive crawler for public x402 resource servers.
//
// WHAT THIS IS: an observer that sends an UNPAID GET to a public endpoint,
// records the 402 response, and runs the 12 checks fixed in
// attestations/observer/CHECK-SPEC-v3.json (family-scoped, status-model,
// header-aware; v1/v2 records stand under their own versions — see the signed
// corrections in the observer chain). v3 resolves the payment challenge from
// the PAYMENT-REQUIRED response header when present (x402 v2 header
// transport), falling back to the 402 body only when the header is absent.
// Signed records from these drafts say exactly one thing: "we observed this
// public response at this time".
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
const SPEC_FILE = checkSpecPath(3);

const spec = JSON.parse(fs.readFileSync(SPEC_FILE, 'utf8'));
if (spec.version !== 3) throw new Error(`expected CHECK-SPEC v3, got v${spec.version}`);

// ─── pre-registration invariant: implemented checks === spec checks ──────────
export const CHECK_IDS = [
  'reachable', 'returns_402', 'version_v2', 'accepts_present', 'scheme_declared',
  'network_caip2', 'asset_checksum', 'payto_valid', 'amount_atomic',
  'timeout_declared', 'domain_extra', 'info_consistency',
];
if (JSON.stringify(spec.checks.map((c) => c.id)) !== JSON.stringify(CHECK_IDS)) {
  throw new Error('implemented checks diverge from CHECK-SPEC-v3 — refusing to run (pre-registration violated)');
}
const TITLES = Object.fromEntries(spec.checks.map((c) => [c.id, c.title]));

// ─── pure check primitives (exported for --selftest) ─────────────────────────
export const CAIP2_RE = /^[a-z0-9]{3,8}:[a-zA-Z0-9\-_]{1,63}$/;

// CHECK-SPEC v2 status model: every check carries an explicit status.
//   'pass'           — judged and no deviation
//   'fail'           — deterministic deviation on an entry the check can judge
//   'not_applicable' — precondition did not hold; judges nothing, never a defect
//   'unknown'        — entry's network family is outside the spec table; the
//                      observer refuses to fabricate a verdict (UNKNOWN ≠ FAIL)
export const CHECK_STATUSES = ['pass', 'fail', 'not_applicable', 'unknown'];

// Family classification by CAIP-2 namespace (the substring before ':').
// Unknown namespace → 'unknown' family: family-agnostic checks still apply,
// family-format checks report 'unknown' instead of a fabricated verdict.
export function networkFamily(network) {
  if (typeof network !== 'string') return 'unknown';
  switch (network.split(':')[0]) {
    case 'eip155': return 'evm';
    case 'solana': return 'solana';
    case 'xrpl': return 'xrpl';
    case 'lnbtc': return 'lightning';
    default: return 'unknown';
  }
}

// format-only grammars per family (CHECK-SPEC v2 families table); no checksum
// math, no ownership inference. Returns true/false, or null when the family is
// unknown (caller maps null → status 'unknown').
export function assetValidForFamily(family, asset) {
  if (typeof asset !== 'string') return false; // field missing/malformed: judged, fails
  switch (family) {
    case 'evm': return /^0x[0-9a-fA-F]{40}$/.test(asset);
    case 'solana': return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(asset);
    case 'xrpl': return asset === 'XRP' || /^[0-9A-Fa-f]{40}$/.test(asset) || /^[A-Z0-9]{3}$/.test(asset);
    case 'lightning': return asset === 'BTC';
    default: return null;
  }
}

export function payToValidForFamily(family, payTo) {
  if (typeof payTo !== 'string') return false;
  switch (family) {
    case 'evm': return /^0x[0-9a-fA-F]{40}$/.test(payTo);
    case 'solana': return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(payTo);
    case 'xrpl': return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(payTo);
    case 'lightning': return /^0[23][0-9a-fA-F]{64}$/.test(payTo);
    default: return null;
  }
}

// Aggregate per-entry verdicts (true/false/null) into one check status:
// any false → 'fail'; else any null → 'unknown'; else 'pass'.
const aggregateVerdicts = (verdicts) =>
  verdicts.some((v) => v === false) ? 'fail' : verdicts.some((v) => v === null) ? 'unknown' : 'pass';

const mk = (status, detail) => ({ status, pass: status === 'pass', detail: String(detail).slice(0, 300) });
const NA = (detail) => mk('not_applicable', detail);

/** Run the spec's accepts[]-level checks. Returns map id -> {pass, status, detail}. */
export function checkAccepts(accepts) {
  const present = Array.isArray(accepts) && accepts.length > 0 && accepts.every((a) => a && typeof a === 'object');
  const out = {
    accepts_present: present
      ? mk('pass', `${accepts.length} accept entr${accepts.length === 1 ? 'y' : 'ies'}`)
      : mk('fail', `${Array.isArray(accepts) ? accepts.length : 0} accept entries — accepts[] must be a non-empty array of objects`),
  };
  const list = present ? accepts : [];
  if (!present) {
    // entry-level checks presuppose accepts[]; accepts_present already carries
    // the deterministic deviation — the rest judge nothing (no vacuous fails)
    for (const id of ['scheme_declared', 'network_caip2', 'asset_checksum', 'payto_valid', 'amount_atomic', 'timeout_declared', 'domain_extra']) {
      out[id] = NA('accepts[] absent/empty — nothing to judge');
    }
    return out;
  }
  out.scheme_declared = list.every((a) => typeof a.scheme === 'string' && a.scheme.length > 0)
    ? mk('pass', list.map((a) => a.scheme).join(', '))
    : mk('fail', `missing/empty scheme in: ${list.map((a, i) => (typeof a.scheme === 'string' && a.scheme.length > 0 ? null : `#${i}`)).filter(Boolean).join(', ')}`);
  out.network_caip2 = list.every((a) => typeof a.network === 'string' && CAIP2_RE.test(a.network))
    ? mk('pass', list.map((a) => a.network).join(', '))
    : mk('fail', `not valid CAIP-2: ${list.filter((a) => !(typeof a.network === 'string' && CAIP2_RE.test(a.network))).map((a) => String(a.network)).join(', ')}`);

  // family-format checks: per-entry verdicts, unknown family → 'unknown'
  const assetVerdicts = list.map((a) => assetValidForFamily(networkFamily(a.network), a.asset));
  const assetUnknownFams = [...new Set(list.filter((_, i) => assetVerdicts[i] === null).map((a) => String(a.network)))];
  out.asset_checksum = aggregateVerdicts(assetVerdicts) === 'fail'
    ? mk('fail', `asset not well-formed for its family: ${list.filter((_, i) => assetVerdicts[i] === false).map((a) => `${String(a.network)}:${String(a.asset).slice(0, 12)}`).join(', ')}`)
    : assetVerdicts.some((v) => v === null)
      ? mk('unknown', `family not in spec table (asset not judged): ${assetUnknownFams.join(', ')}`)
      : mk('pass', `asset well-formed for family: ${list.map((a) => networkFamily(a.network)).join(', ')}`);
  const payVerdicts = list.map((a) => payToValidForFamily(networkFamily(a.network), a.payTo));
  const payUnknownFams = [...new Set(list.filter((_, i) => payVerdicts[i] === null).map((a) => String(a.network)))];
  out.payto_valid = aggregateVerdicts(payVerdicts) === 'fail'
    ? mk('fail', `payTo not well-formed for its family: ${list.filter((_, i) => payVerdicts[i] === false).map((a) => `${String(a.network)}:${String(a.payTo).slice(0, 10)}`).join(', ')} (format only, no ownership inference)`)
    : payVerdicts.some((v) => v === null)
      ? mk('unknown', `family not in spec table (payTo not judged): ${payUnknownFams.join(', ')}`)
      : mk('pass', `${list.length} payTo value${list.length === 1 ? '' : 's'} well-formed for family (format only, no ownership inference)`);

  const badAmount = list.filter((a) => !(typeof a.amount === 'string' && /^\d+$/.test(a.amount)));
  out.amount_atomic = badAmount.length === 0
    ? mk('pass', list.map((a) => a.amount).join(', '))
    : mk('fail', `not atomic integer strings: ${badAmount.map((a) => `${String(a.network)}:${String(a.amount).slice(0, 16)}`).join(', ')}${badAmount.some((a) => networkFamily(a.network) === 'xrpl') ? ' (decimal on XRPL issued token; x402 v2 requires atomic integer strings on every network)' : ''}`);
  out.timeout_declared = list.every((a) => Number.isInteger(a.maxTimeoutSeconds) && a.maxTimeoutSeconds >= 1 && a.maxTimeoutSeconds <= 604800)
    ? mk('pass', list.map((a) => `${a.maxTimeoutSeconds}s`).join(', '))
    : mk('fail', `maxTimeoutSeconds not an integer in [1,604800]: ${list.filter((a) => !(Number.isInteger(a.maxTimeoutSeconds) && a.maxTimeoutSeconds >= 1 && a.maxTimeoutSeconds <= 604800)).map((a) => String(a.maxTimeoutSeconds)).join(', ')}`);

  // EIP-712 domain: scoped to EVM (eip155) entries — non-EVM entries are out
  // of scope and never contribute a failure (v1 rig defect, corrected in v2)
  const evm = list.filter((a) => networkFamily(a.network) === 'evm');
  const nonEvm = list.length - evm.length;
  if (evm.length === 0) {
    out.domain_extra = NA(`no EIP-155 (EVM) entries — EIP-712 domain N/A (${nonEvm} non-EVM out of scope)`);
  } else {
    const missing = evm.filter((a) => !(a.extra && typeof a.extra.name === 'string' && a.extra.name.length > 0 && typeof a.extra.version === 'string' && a.extra.version.length > 0));
    out.domain_extra = missing.length === 0
      ? mk('pass', `${evm.length}/${evm.length} EIP-155 entries carry EIP-712 domain (${nonEvm} non-EVM out of scope)`)
      : mk('fail', `EIP-155 entries missing extra.name/version: ${missing.map((a) => String(a.network)).join(', ')}`);
  }
  return out;
}

// ─── challenge transport (CHECK-SPEC v3) ─────────────────────────────────────
// x402 v2 transports the payment challenge in the base64-encoded JSON
// PAYMENT-REQUIRED response header. The header is authoritative when present;
// the 402 body is read only when the header is absent. A present-but-invalid
// header is fail-closed: the observation becomes UNKNOWN, with no body fallback.
const BASE64_RE = /^[A-Za-z0-9+/_-]+={0,2}$/;
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Decode a PAYMENT-REQUIRED header value. Accepts standard or URL-safe base64,
 * padding optional. Returns {present:false} | {present:true, ok:false, error}
 * | {present:true, ok:true, value}.
 */
export function decodePaymentRequiredHeader(raw) {
  if (raw === null || raw === undefined) return { present: false };
  const s = String(raw).trim();
  if (!s) return { present: true, ok: false, error: 'empty PAYMENT-REQUIRED header' };
  if (!BASE64_RE.test(s)) return { present: true, ok: false, error: 'not base64 text' };
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  let text;
  try {
    text = Buffer.from(padded, 'base64').toString('utf8').replace(/^\uFEFF/, '').trim();
  } catch {
    return { present: true, ok: false, error: 'base64 decode failed' };
  }
  let value;
  try { value = JSON.parse(text); } catch { return { present: true, ok: false, error: 'decoded bytes are not JSON' }; }
  if (!isPlainObject(value)) return { present: true, ok: false, error: 'decoded JSON is not an object' };
  return { present: true, ok: true, value };
}

/**
 * Resolve the effective payment challenge from one HTTP response.
 * Returns { status: 'none' | 'ok' | 'malformed_header', challenge, source,
 * body402, error? }. On 402: PAYMENT-REQUIRED header when present (must decode
 * to a JSON object — otherwise malformed_header, fail-closed), else the parsed
 * JSON object body.
 */
export function resolveChallenge({ httpStatus, bodyText, headerRaw }) {
  if (httpStatus !== 402) return { status: 'none', challenge: null, source: null, body402: null };
  const hdr = decodePaymentRequiredHeader(headerRaw);
  if (hdr.present && !hdr.ok) {
    return { status: 'malformed_header', challenge: null, source: null, body402: null, error: `malformed PAYMENT-REQUIRED header: ${hdr.error}` };
  }
  if (hdr.present && hdr.ok) {
    return { status: 'ok', challenge: hdr.value, source: 'header', body402: null };
  }
  let body402 = null;
  try {
    const parsed = JSON.parse(bodyText ?? '');
    if (isPlainObject(parsed)) body402 = parsed;
  } catch { body402 = null; }
  if (body402) return { status: 'ok', challenge: body402, source: 'body', body402 };
  return { status: 'none', challenge: null, source: null, body402: null };
}

/**
 * Full check set for one conclusive HTTP observation.
 * httpStatus: number | null; body402: parsed 402 body JSON | null;
 * headerChallenge: decoded PAYMENT-REQUIRED challenge object | null | undefined
 * (when present it is authoritative over body402, per CHECK-SPEC v3);
 * infoBody: parsed JSON | null | undefined (undefined = /info not fetched).
 * Every check item carries {id, title, pass, status, detail} (CHECK-SPEC v2/v3 status model).
 */
export function computeChecks({ httpStatus, body402, headerChallenge, infoBody }) {
  const c = [];
  const add = (id, res) => c.push({ id, title: TITLES[id], pass: res.pass, status: res.status, detail: String(res.detail).slice(0, 300) });
  add('reachable', mk(httpStatus !== null ? 'pass' : 'fail', httpStatus === null ? 'no HTTP response (UNKNOWN)' : `HTTP ${httpStatus}`));
  const is402 = httpStatus === 402;
  add('returns_402', is402 ? mk('pass', '402 Payment Required observed') : mk('fail', `HTTP ${httpStatus} without payment (indexed as paywalled)`));
  const fromHeader = headerChallenge !== undefined && headerChallenge !== null;
  const challenge = fromHeader ? headerChallenge : body402;
  const ok402 = is402 && isPlainObject(challenge);
  if (!ok402) {
    // challenge-level checks presuppose a parsable 402 challenge object; on a
    // non-402 response they judge nothing. A bare 402 without a parsable
    // challenge keeps exactly two deterministic deviations: version_v2 and
    // accepts_present.
    const chNa = is402
      ? (fromHeader
          ? '402 with PAYMENT-REQUIRED header that is not a JSON object'
          : '402 without parsable JSON object body (and no PAYMENT-REQUIRED header)')
      : null;
    const bodyNa = is402 ? mk('fail', chNa) : NA(`HTTP ${httpStatus} — no 402 challenge to judge`);
    const entryNa = NA(is402 ? 'no parsable 402 challenge — nothing to judge' : `HTTP ${httpStatus} — no 402 challenge to judge`);
    add('version_v2', bodyNa);
    add('accepts_present', bodyNa);
    for (const id of ['scheme_declared', 'network_caip2', 'asset_checksum', 'payto_valid', 'amount_atomic', 'timeout_declared', 'domain_extra']) add(id, entryNa);
    add('info_consistency', NA(is402 ? 'no parsable 402 challenge to compare /info against' : `HTTP ${httpStatus} — no 402 challenge to judge`));
    return c;
  }
  const src = fromHeader ? 'PAYMENT-REQUIRED header' : '402 body';
  add('version_v2', challenge.x402Version === 2 ? mk('pass', `x402Version=${JSON.stringify(challenge.x402Version)} (${src})`) : mk('fail', `x402Version=${JSON.stringify(challenge.x402Version)} — must be 2 (${src})`));
  const sub = checkAccepts(challenge.accepts);
  for (const id of ['accepts_present', 'scheme_declared', 'network_caip2', 'asset_checksum', 'payto_valid', 'amount_atomic', 'timeout_declared', 'domain_extra']) add(id, sub[id]);
  const acceptsPresent = sub.accepts_present.status === 'pass';
  if (!acceptsPresent) {
    add('info_consistency', NA('accepts[] absent/empty — nothing to compare /info against'));
  } else if (infoBody === undefined) {
    add('info_consistency', NA('/info not fetched'));
  } else if (infoBody === null) {
    add('info_consistency', mk('pass', 'no /info endpoint (absence is not a defect)'));
  } else {
    const acc = challenge.accepts;
    const consistent = infoBody && infoBody.x402Version === challenge.x402Version && Array.isArray(infoBody.accepts) && infoBody.accepts.length === acc.length && (acc?.[0]?.payTo ?? null) === (infoBody.accepts?.[0]?.payTo ?? undefined);
    add('info_consistency', consistent ? mk('pass', `/info consistent with the 402 challenge (${src})`) : mk('fail', `/info disagrees with the 402 challenge (${src}; version, accepts length or payTo)`));
  }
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
    return { status: res.status, text: await res.text().catch(() => ''), paymentRequired: res.headers.get('payment-required') };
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

/** Observe one target; returns { result, checks, httpStatus, raw, challengeSource, error }. */
export async function observeTarget(url) {
  const main = await observeOnce(url);
  if (classify(main) === 'UNKNOWN') {
    return { result: 'UNKNOWN', checks: [], httpStatus: null, raw: null, challengeSource: null, error: main.error ?? `HTTP ${main.status}` };
  }
  const resolved = resolveChallenge({ httpStatus: main.status, bodyText: main.text, headerRaw: main.paymentRequired });
  if (resolved.status === 'malformed_header') {
    // CHECK-SPEC v3 fail-closed: an authoritative header that cannot be decoded
    // is an UNKNOWN observation — no draft, no record, no email.
    return { result: 'UNKNOWN', checks: [], httpStatus: main.status, raw: null, challengeSource: null, error: `${resolved.error} (fail-closed — no draft)` };
  }
  const challenge = resolved.challenge;
  const body402 = resolved.body402;
  let infoBody; // undefined = not fetched (only fetched when we have a parsable challenge)
  if (challenge && typeof challenge === 'object') {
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
  const checks = computeChecks({
    httpStatus: main.status,
    body402,
    headerChallenge: resolved.source === 'header' ? challenge : undefined,
    infoBody,
  });
  const hasFail = checks.some((c) => c.status === 'fail');
  return {
    result: hasFail ? 'CONCLUSIVE_ISSUES' : 'CONCLUSIVE_PASS',
    checks,
    httpStatus: main.status,
    raw: main.status === 402 && challenge ? challenge : null,
    challengeSource: main.status === 402 ? (resolved.source ?? null) : null,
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
      checks_passed: obs.checks.filter((c) => c.status === 'pass').length,
      checks_total: obs.checks.length,
    };
    entry.checks_passed = obs.checks.filter((c) => c.status === 'pass').length;
    entry.checks_total = obs.checks.length;
    entry.next_check_at = Date.now() + LIMITS.RECHECK_INTERVAL_DAYS * 86400000;
    state.listings[normalized] = entry;

    // draft: conclusive observations only
    const failed = obs.checks.filter((c) => c.status === 'fail').map((c) => c.id);
    const counts = `${obs.checks.filter((c) => c.status === 'pass').length}/${obs.checks.length}`;
    const title = `Observer check of ${new URL(normalized).host}${new URL(normalized).pathname} — ${counts} spec checks (${obs.result === 'CONCLUSIVE_PASS' ? 'all pass' : 'deviations: ' + failed.join(', ')})`;
    const draft = {
      spec_version: spec.version,
      title,
      subject: { url: normalized, url_normalized: normalized, kind: t.kind, listing_id: entry.id, source: t.source },
      summary: `Passive unpaid GET under CHECK-SPEC v${spec.version}: ${counts} checks pass${failed.length ? '; deterministic deviations: ' + failed.join(', ') : ''}. Observation only — not a battery, not a seal, no endorsement.`,
      run_ts: new Date().toISOString(),
      result: obs.result,
      checks: obs.checks,
      http_status: obs.httpStatus,
      raw_402: obs.raw,
      challenge_source: obs.challengeSource ?? null,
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
  let c = computeChecks({ httpStatus: 402, body402: good, infoBody: null });
  A(c.every((x) => x.status === 'pass'), 'well-formed 402 → 12/12 pass');
  A(c.length === 12, 'exactly 12 checks (spec order)');

  // 2. deterministic defects are caught, and ONE defect = ISSUES not UNKNOWN
  c = computeChecks({ httpStatus: 402, body402: { ...good, accepts: [{ ...good.accepts[0], amount: '50.00' }] }, infoBody: undefined });
  A(c.find((x) => x.id === 'amount_atomic').status === 'fail', 'decimal amount → amount_atomic fail');
  c = computeChecks({ httpStatus: 402, body402: { ...good, accepts: [{ ...good.accepts[0], extra: undefined }] }, infoBody: undefined });
  A(c.find((x) => x.id === 'domain_extra').status === 'fail', 'EVM missing EIP-712 extras → domain_extra fail');
  // v2 regression: mixed accepts[] — non-EVM entries are OUT of domain_extra scope
  const solNoExtra = { scheme: 'exact', network: 'solana:5eykt4UsFv8As5vQugvKMWGvPswUYjLb', asset: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', payTo: '9WzDXwBbmkg8ZTbNMqUxvjfUr9XkowRJBCENiv5EFFwm', amount: '1000', maxTimeoutSeconds: 60 };
  c = computeChecks({ httpStatus: 402, body402: { x402Version: 2, accepts: [good.accepts[0], solNoExtra] }, infoBody: undefined });
  A(c.find((x) => x.id === 'domain_extra').status === 'pass', 'mixed EVM+Solana → domain_extra judges EVM entries only (v1 rig defect fixed)');
  A(c.find((x) => x.id === 'asset_checksum').status === 'pass' && c.find((x) => x.id === 'payto_valid').status === 'pass', 'mixed EVM+Solana → family grammars judge each entry');
  // pure non-EVM: EIP-712 is N/A (not a pass that inflates the score)
  c = computeChecks({ httpStatus: 402, body402: { x402Version: 2, accepts: [solNoExtra] }, infoBody: undefined });
  A(c.find((x) => x.id === 'domain_extra').status === 'not_applicable', 'pure Solana → domain_extra not_applicable');
  A(c.find((x) => x.id === 'asset_checksum').status === 'pass', 'Solana base58 asset judged by solana grammar');
  // unknown family: observer refuses to fabricate a verdict
  const algo = { scheme: 'exact', network: 'algorand:WgHx1', asset: 'HG7J7LTFU2', payTo: 'HG7J7LTFU2VWHR4BQWAG63TQ5NXH6TBZVWHR4BQWAG63TQ5NXH6TBZVWHR4BQ', amount: '1000', maxTimeoutSeconds: 60 };
  c = computeChecks({ httpStatus: 402, body402: { x402Version: 2, accepts: [algo] }, infoBody: undefined });
  A(c.find((x) => x.id === 'asset_checksum').status === 'unknown' && c.find((x) => x.id === 'payto_valid').status === 'unknown', 'unknown family → asset/payTo UNKNOWN, never FAIL');
  A(c.every((x) => x.status !== 'fail'), 'unknown family alone → no fabricated fails');
  // empty 402 body: exactly two deterministic deviations, no cascading noise
  c = computeChecks({ httpStatus: 402, body402: {}, infoBody: null });
  A(c.find((x) => x.id === 'accepts_present').status === 'fail' && c.find((x) => x.id === 'version_v2').status === 'fail', 'empty 402 body → accepts_present + version_v2 fail');
  A(c.find((x) => x.id === 'domain_extra').status === 'not_applicable', 'empty 402 body → domain_extra N/A (no vacuous "non-EVM" pass)');
  A(c.find((x) => x.id === 'asset_checksum').status === 'not_applicable', 'empty 402 body → entry checks N/A (no cascading fails)');
  // non-402 response: body checks judge nothing
  c = computeChecks({ httpStatus: 403, body402: null, infoBody: undefined });
  A(c.find((x) => x.id === 'returns_402').status === 'fail', '403 → returns_402 fail');
  A(c.filter((x) => x.status === 'not_applicable').length === 10, '403 → exactly 10 body checks N/A (no cascading fails)');
  // XRPL issued-currency notations are judged by the xrpl grammar, not EVM hex
  // (fixture bytes taken from signed record #0016: 'RLUSD' + zero padding)
  const xrpl = { scheme: 'exact', network: 'xrpl:0', asset: '524C555344000000000000000000000000000000', payTo: 'r3BsahzSMtF4HiJuL8HMf1se6T1JtMB6hg', amount: '1365', maxTimeoutSeconds: 60 };
  c = computeChecks({ httpStatus: 402, body402: { x402Version: 2, accepts: [xrpl] }, infoBody: undefined });
  A(c.find((x) => x.id === 'asset_checksum').status === 'pass' && c.find((x) => x.id === 'payto_valid').status === 'pass', 'XRPL hex currency code + r-address pass family grammar');
  const ln = { scheme: 'exact', network: 'lnbtc:000000000019d6689c085ae165831e93', asset: 'BTC', payTo: '03c913d061dfe0a5a8b6b3a5cb1dba9aa2a5a8b6b3a5cb1dba9aa2a5a8b6b3a5cb', amount: '5000', maxTimeoutSeconds: 60 };
  c = computeChecks({ httpStatus: 402, body402: { x402Version: 2, accepts: [ln] }, infoBody: undefined });
  A(c.find((x) => x.id === 'asset_checksum').status === 'pass' && c.find((x) => x.id === 'payto_valid').status === 'pass', 'Lightning BTC + node pubkey pass family grammar');
  c = computeChecks({ httpStatus: 200, body402: null, infoBody: undefined });
  A(c.find((x) => x.id === 'returns_402').status === 'fail', 'unpaid 200 → returns_402 fail');
  c = computeChecks({ httpStatus: 402, body402: good, infoBody: { x402Version: 2, accepts: [{ ...good.accepts[0], payTo: '0x000000000000000000000000000000000000dead', amount: '1' }] } });
  A(c.find((x) => x.id === 'info_consistency').status === 'fail', 'inconsistent /info → info_consistency fail');
  c = computeChecks({ httpStatus: 402, body402: good, infoBody: null });
  A(c.find((x) => x.id === 'info_consistency').status === 'pass', 'absent /info → passes (absence is not a defect)');

  // v3: PAYMENT-REQUIRED header transport — header is authoritative when present
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64');
  const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  let r = resolveChallenge({ httpStatus: 402, bodyText: '{}', headerRaw: b64(good) });
  A(r.status === 'ok' && r.source === 'header', 'valid PAYMENT-REQUIRED header → resolved from header');
  c = computeChecks({ httpStatus: 402, body402: {}, headerChallenge: r.challenge, infoBody: null });
  A(c.every((x) => x.status === 'pass'), 'v3: empty 402 body {} + valid header → 12/12 pass');
  r = resolveChallenge({ httpStatus: 402, bodyText: '{"message":"See the PAYMENT-REQUIRED header"}', headerRaw: b64url(good) });
  A(r.status === 'ok' && r.source === 'header', 'unpadded base64url header decodes');
  r = resolveChallenge({ httpStatus: 402, bodyText: JSON.stringify(good), headerRaw: 'not-base64!!' });
  A(r.status === 'malformed_header' && r.challenge === null, 'malformed header + valid body → malformed_header (fail-closed, no body fallback, no PASS)');
  r = resolveChallenge({ httpStatus: 402, bodyText: JSON.stringify(good), headerRaw: Buffer.from('{"x":').toString('base64') });
  A(r.status === 'malformed_header', 'header base64 of truncated JSON → malformed_header');
  r = resolveChallenge({ httpStatus: 402, bodyText: JSON.stringify(good), headerRaw: Buffer.from('[1,2]').toString('base64') });
  A(r.status === 'malformed_header', 'header base64 of non-object JSON → malformed_header');
  r = resolveChallenge({ httpStatus: 402, bodyText: JSON.stringify(good), headerRaw: null });
  A(r.status === 'ok' && r.source === 'body', 'no header + valid body → body transport (v1/v2 behaviour preserved)');
  const headerWins = { x402Version: 2, accepts: [{ ...good.accepts[0], amount: '1' }] };
  c = computeChecks({ httpStatus: 402, body402: { ...good, accepts: [{ ...good.accepts[0], amount: '50.00' }] }, headerChallenge: headerWins, infoBody: null });
  A(c.every((x) => x.status === 'pass'), 'valid header is authoritative over a different body');
  const badHeader = { x402Version: 2, accepts: [{ ...good.accepts[0], extra: undefined }] };
  c = computeChecks({ httpStatus: 402, body402: good, headerChallenge: badHeader, infoBody: null });
  A(c.find((x) => x.id === 'domain_extra').status === 'fail', 'header challenge is judged (header defect fails even when body is clean)');
  c = computeChecks({ httpStatus: 402, body402: {}, headerChallenge: good, infoBody: { x402Version: 2, accepts: [{ ...good.accepts[0], payTo: '0x000000000000000000000000000000000000dead' }] } });
  A(c.find((x) => x.id === 'info_consistency').status === 'fail', '/info compared against header challenge');
  c = computeChecks({ httpStatus: 402, body402: {}, headerChallenge: good, infoBody: null });
  A(c.find((x) => x.id === 'info_consistency').status === 'pass', 'header challenge + absent /info → passes (absence is not a defect)');

  // 3. UNKNOWN ≠ FAILURE — the core honesty boundary
  A(classify({ httpStatus: null, error: 'timeout after 10000ms' }) === 'UNKNOWN', 'timeout → UNKNOWN');
  A(classify({ httpStatus: 503 }) === 'UNKNOWN', '5xx → UNKNOWN');
  A(classify({ httpStatus: 402 }) === 'CONCLUSIVE', '402 → conclusive');
  A(classify({ httpStatus: 200 }) === 'CONCLUSIVE', '200 → conclusive (then returns_402 fails)');

  // 4. mechanical boundary: implementation code (comments and the selftest's
  //    own fixture list excluded) must contain no signing/payment machinery,
  //    and the import surface must be fs/path/lib only
  const src = fs.readFileSync(new URL(import.meta.url), 'utf8');
  const codeOnly = src
    .replace(/^[\t ]*\/\/.*$/gm, '') // strip line comments
    .replace(/function selftest[\s\S]*$/, ''); // strip the selftest fixture list
  for (const forbidden of ['signPayload', 'createPrivateKey', 'private_jwk', 'EIP-3009', 'crypto.sign', 'fault_inject', 'OBSERVER_PRIVATE_KEY', 'runEngineBattery', 'payment-adapter']) {
    A(!codeOnly.includes(forbidden), `crawler implementation contains no "${forbidden}"`);
  }
  const importLines = src.split('\n').filter((l) => l.trim().startsWith('import '));
  A(importLines.length === 3 && importLines.every((l) => !/privkey|signPayload|engine|payment/i.test(l)), `import surface is fs/path/lib only (${importLines.length} imports)`);

  // 5. spec pin is computable and stable
  A(sha256Hex(fs.readFileSync(SPEC_FILE)).length === 64, 'CHECK-SPEC-v3 hash computable');

  console.log('SELFTEST OK');
}

if (MODE === 'selftest') selftest();
else await crawl();

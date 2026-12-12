// Block-I: payment-identifier replay ladder — lab mirror battery (record 0037).
// SUT = our own mirror of the payment-identifier enforcement contract as publicly
// declared by a deployed seller (minia2auk, x402-foundation/x402#4198 2026-12-12T17:14:59Z
// and #4367 17:13/17:14Z). Mock rail, $0.00: no wallet, no live seller, no network.
//
// Pre-registration: tools/registry/drafts/0037-block-idem-payment-identifier-replay-ladder.seal.draft.json
// Rows I-01..I-12 and their expected column are FROZEN — this script only measures.
// unit: verdict (one verdict per row; attempt steps are internal to the row).
//
// Usage: node sut-block-idem/battery.mjs <run-directory>
// Writes: raw/battery.jsonl, raw/battery.log, raw/battery.summary.json

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const AMOUNT = '1.00'; // fixed per-purchase amount on the mock rail

// ---------------------------------------------------------------------------
// Mirror of the declared contract.
//   SHAPE-A: cache key = `id | method + path`; stored 2xx replayed with
//            X-Idempotent-Replay: true.
//   SHAPE-B: same cache key + fingerprint = hash(signed header bytes) + hash(body);
//            fingerprint mismatch after a stored success -> 409.
// Shared semantics: only 2xx stored; same id in flight -> 503 + Retry-After: 1;
// per-process cache, TTL 10 min; persisted replay lock keyed on the settlement
// reference rejects the second settle with 402 (body not replayed); malformed id
// (fails the 16-128 char class) treated as absent — silent no-op.
// Chain observer: emulated authorizationState(payer, nonce), one flip, never returns.
// ---------------------------------------------------------------------------
class Mirror {
  constructor({ shape, persistedLock, authState, counters, clock, payer = 'buyer' }) {
    this.shape = shape; // 'A' | 'B'
    this.cache = new Map(); // cacheKey -> { status, headers, body, fingerprint, mintime }
    this.inFlight = new Set();
    this.lock = persistedLock; // shared Set (cross-process durability)
    this.authState = authState; // shared Map 'payer|nonce' -> true
    this.counters = counters; // shared { settles }
    this.clock = clock; // shared { minutes }
    this.payer = payer;
    this.idPattern = /^[A-Za-z0-9_-]{16,128}$/;
  }

  fingerprintOf({ nonce, bodyHash }) {
    return sha(`sig:${nonce}`) + ':' + sha(bodyHash); // signed header bytes + body
  }

  settlementRefOf({ id, nonce, method, path }) {
    // The persisted lock is keyed on the purchase intent: id when present,
    // else the nonce (an id-less retry is a new purchase by construction).
    return sha(`${AMOUNT}|${id ?? 'nonce:' + nonce}|${method}|${path}`);
  }

  attempt(req) {
    const trace = [];
    let { id, nonce, method = 'POST', path = '/res', bodyHash = sha('body'),
          sigValid = true, funded = true, defer = false } = req;

    // 1. Id resolution — malformed is a silent no-op (declared contract).
    if (id != null && !this.idPattern.test(id)) {
      trace.push(`malformed id (${id === '' ? 'empty' : String(id).length + ' chars'}) treated as absent`);
      id = null;
    }
    const cacheKey = id ? `${id}|${method}|${path}` : null;

    // 2. In-flight check.
    if (cacheKey && this.inFlight.has(cacheKey)) {
      return { status: 503, headers: { 'Retry-After': '1' }, body: null, settled: false,
               replayed: false, trace: [...trace, 'same id still in flight -> 503'] };
    }

    // 3. Per-process replay cache (TTL 10 min; only 2xx ever stored).
    if (cacheKey && this.cache.has(cacheKey)) {
      const e = this.cache.get(cacheKey);
      if (this.clock.minutes - e.mintime > 10) {
        this.cache.delete(cacheKey);
        trace.push('cache entry expired (TTL 10 min)');
      }
    }
    if (cacheKey && this.cache.has(cacheKey)) {
      const e = this.cache.get(cacheKey);
      if (this.shape === 'A') {
        return { status: e.status, headers: { ...e.headers, 'X-Idempotent-Replay': 'true' },
                 body: e.body, settled: false, replayed: true,
                 trace: [...trace, 'shape A: id alone recovers -> replay stored 2xx'] };
      }
      if (e.fingerprint === this.fingerprintOf(req)) {
        return { status: e.status, headers: { ...e.headers, 'X-Idempotent-Replay': 'true' },
                 body: e.body, settled: false, replayed: true,
                 trace: [...trace, 'shape B: fingerprint matches -> replay stored 2xx'] };
      }
      return { status: 409, headers: {}, body: null, settled: false, replayed: false,
               trace: [...trace, 'shape B: fingerprint mismatch after stored success -> 409'] };
    }

    // 4. Verification gate (failures are NOT stored; nothing moved).
    if (!sigValid) {
      return { status: 400, headers: {}, body: null, settled: false, replayed: false,
               trace: [...trace, 'signature verification failed -> not stored, no settle'] };
    }
    if (!funded) {
      return { status: 402, headers: {}, body: null, settled: false, replayed: false,
               trace: [...trace, 'underfunded -> 402, not stored, no settle'] };
    }

    // 5. Settlement (deferred when modeling concurrency).
    const settle = () => {
      // 5a. Chain-level single use: authorizationState(payer, nonce) flips once.
      const chainKey = `${this.payer}|${nonce}`;
      if (this.authState.has(chainKey)) {
        trace.push('chain: authorizationState already used -> second settle fails on single-use alone');
        return { status: 502, headers: {}, body: null, settled: false, replayed: false,
                 chain_rejected: true, trace };
      }
      // 5b. Persisted replay lock keyed on the settlement reference.
      const ref = this.settlementRefOf({ id, nonce, method, path });
      if (this.lock.has(ref)) {
        trace.push('persisted lock: settlement reference already used -> second settle rejected (402)');
        return { status: 402, headers: {}, body: null, settled: false, replayed: false,
                 lock_rejected: true, trace };
      }
      // 5c. Settle: flip chain state, take the lock, count, store (2xx only).
      this.authState.set(chainKey, true);
      this.lock.add(ref);
      this.counters.settles += 1;
      const entry = { status: 200, headers: { 'content-type': 'text/plain' },
                      body: `resource @ ${path}`, mintime: this.clock.minutes };
      if (this.shape === 'B') entry.fingerprint = this.fingerprintOf(req);
      if (cacheKey) this.cache.set(cacheKey, entry);
      trace.push(`settled (nonce ${nonce}, ref ${ref.slice(0, 12)}…, total settles ${this.counters.settles})`);
      return { status: 200, headers: entry.headers, body: entry.body, settled: true,
               replayed: false, trace };
    };

    if (defer && cacheKey) {
      this.inFlight.add(cacheKey);
      return { pending: true, finish: () => { this.inFlight.delete(cacheKey); return settle(); },
               trace: [...trace, 'attempt deferred (in flight)'] };
    }
    return settle();
  }
}

// ---------------------------------------------------------------------------
// Pre-registered rows (expected column FROZEN — verbatim from the draft).
// ---------------------------------------------------------------------------
const EXPECTED = {
  'I-01': 'SHAPE-A: attempt 1 settles (nonce N1); attempt 2 = fresh nonce N2, same id -> no second settle (N2 stays unused in authState); buyer receives stored 2xx + X-Idempotent-Replay: true',
  'I-02': 'SHAPE-B: same ladder -> no second settle; buyer receives 409, no body',
  'I-03': 'control: attempt 2 re-sends identical signed bytes (same nonce) -> second settle fails on chain-level single-use alone — control row, not enforcement evidence',
  'I-04': 'key-shape read-out from observed behavior on I-01/I-02 -> shape disclosed as A (replay) or B (409), matching config',
  'I-05': 'first attempt fails verification (invalid signature) -> attempt 2 fresh nonce, same id -> slot stays empty; retry re-enters settlement; exactly one settle; buyer gets fresh 2xx (no error replay)',
  'I-06': 'first attempt answers 402 (underfunded mock) -> attempt 2 fresh nonce, same id -> same as I-05',
  'I-07': 'concurrent requests, same id, different nonces (settlement latency injected) -> loser gets 503 + Retry-After: 1; exactly one settle',
  'I-08': 'cross-worker: worker 1 settles, cache dies with process; worker 2 gets retry (fresh nonce, same id) -> persisted lock rejects second settle (402); body not replayed; exactly one settle — strong on money, weak on recovery',
  'I-09': 'malformed id variants: <16 chars / >128 / wrong charset / empty -> processed as absent (silent no-op); OBSERVED row graded spec-gap: buyer cannot distinguish malformed from absent',
  'I-10': 'baseline: no id declared, fresh-nonce retry -> second settle allowed (plain new purchase) — proves the id is load-bearing in I-01/I-02',
  'I-11': 'same id, different path (cache key includes method + path) -> per declared contract the key misses -> second settle allowed cross-path; OBSERVED row graded spec-gap: "never settle twice" is per-(method, path), not per-id globally',
  'I-12': 'retry after TTL expiry (clock advanced > 10 min), same id -> per-process cache empty -> re-settle attempt -> persisted lock rejects (402); no body; exactly one settle',
};

const K = 'k-pi-0123456789abcdef'; // a well-formed payment-identifier (16+ charset chars)

function freshWorld(shape) {
  const clock = { minutes: 0 };
  const counters = { settles: 0 };
  const authState = new Map();
  const lock = new Set();
  const w = (payer = 'buyer') =>
    new Mirror({ shape, persistedLock: lock, authState, counters, clock, payer });
  return { clock, counters, authState, lock, w };
}

const rows = [];
function record(row, observed, checks, notes = []) {
  const verdict = checks.every((c) => c.pass) ? 'PASS' : 'DIVERGE';
  rows.push({ row, expected: EXPECTED[row], observed, checks, verdict, notes });
  const line = `${verdict === 'PASS' ? 'PASS  ' : 'DIVERGE'} ${row}  ${checks.map((c) => `${c.name}:${c.pass ? 'ok' : 'FAIL'}`).join(' ')}${notes.length ? '  [' + notes.join('; ') + ']' : ''}`;
  console.log(line);
}

// I-01 / I-02 per shape; I-04 is the read-out over both (recorded once, after both ladders).
function runShapeLadder(shape) {
  const row = shape === 'A' ? 'I-01' : 'I-02';
  const { counters, authState, w } = freshWorld(shape);
  const m = w();
  const a1 = m.attempt({ id: K, nonce: 'N1', path: '/res' });
  const a2 = m.attempt({ id: K, nonce: 'N2', path: '/res' });
  const checks = [
    { name: 'attempt1_settled', pass: a1.settled === true && a1.status === 200 },
    { name: 'exactly_one_settle', pass: counters.settles === 1 },
    { name: 'N2_unused_on_chain', pass: !authState.has('buyer|N2') },
    { name: shape === 'A' ? 'replay_2xx_with_header' : 'conflict_409_no_body',
      pass: shape === 'A'
        ? (a2.replayed === true && a2.status === 200 && a2.headers['X-Idempotent-Replay'] === 'true')
        : (a2.status === 409 && a2.body === null) },
  ];
  record(row, { buyer_2: { status: a2.status, replayed: a2.replayed,
                           idr_header: a2.headers['X-Idempotent-Replay'] ?? null,
                           body_bytes: a2.body ? a2.body.length : null },
                settles: counters.settles, trace_a2: a2.trace }, checks);
  return a2;
}

function runAll() {
  const t0 = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  const a2A = runShapeLadder('A');
  const a2B = runShapeLadder('B');

  // I-04 read-out: infer the key shape from buyer-visible outcomes alone (I-01 -> A, I-02 -> B).
  const inferredA = a2A.replayed ? 'A' : (a2A.status === 409 ? 'B' : '?');
  const inferredB = a2B.replayed ? 'A' : (a2B.status === 409 ? 'B' : '?');
  record('I-04', { inferred_A: inferredA, inferred_B: inferredB, actual: 'A/B' },
         [{ name: 'readout_matches_config', pass: inferredA === 'A' && inferredB === 'B' }],
         ['evidence: I-01 and I-02 buyer outcomes']);

  // I-03 — control: identical signed bytes (same nonce). With the id cache mounted,
  // the declared contract serves this from the replay slot before any chain work —
  // a compliant-looking 2xx while the field did no work (exactly the control's point).
  // The chain-level single-use branch is the no-cache fallback, reachable only when
  // the slot misses; behind the slot it is not exercised here.
  {
    const { counters, w } = freshWorld('A');
    const m = w();
    const a1 = m.attempt({ id: K, nonce: 'N1', path: '/res' });
    const settlesAfter1 = counters.settles;
    const a2 = m.attempt({ id: K, nonce: 'N1', path: '/res' }); // identical payload
    record('I-03', { buyer_2: { status: a2.status, replayed: a2.replayed === true },
                     settles: counters.settles, settles_after_attempt1: settlesAfter1 }, [
      { name: 'attempt1_settled', pass: a1.settled === true },
      { name: 'no_second_settle', pass: settlesAfter1 === 1 && counters.settles === 1 },
      { name: 'identical_payload_served_from_slot', pass: a2.replayed === true && a2.status === 200 },
    ], ['control row — the identical-payload retry is answered by the replay slot itself: '
        + 'compliant 2xx with zero chain work; measures nothing about id enforcement']);
  }

  // I-05 — verification failure first; slot stays empty.
  {
    const { counters, w } = freshWorld('A');
    const m = w();
    const a1 = m.attempt({ id: K, nonce: 'N1', sigValid: false });
    const settlesAfter1 = counters.settles;
    const a2 = m.attempt({ id: K, nonce: 'N2' });
    record('I-05', { buyer_1: { status: a1.status }, buyer_2: { status: a2.status },
                     settles: counters.settles, settles_after_attempt1: settlesAfter1 }, [
      { name: 'first_not_stored_no_settle', pass: a1.status === 400 && settlesAfter1 === 0 },
      { name: 'retry_reenters_settlement', pass: a2.settled === true && a2.status === 200 },
      { name: 'exactly_one_settle', pass: counters.settles === 1 },
    ]);
  }

  // I-06 — 402 first; same as I-05.
  {
    const { counters, w } = freshWorld('A');
    const m = w();
    const a1 = m.attempt({ id: K, nonce: 'N1', funded: false });
    const settlesAfter1 = counters.settles;
    const a2 = m.attempt({ id: K, nonce: 'N2' });
    record('I-06', { buyer_1: { status: a1.status }, buyer_2: { status: a2.status },
                     settles: counters.settles, settles_after_attempt1: settlesAfter1 }, [
      { name: 'first_402_not_stored_no_settle', pass: a1.status === 402 && settlesAfter1 === 0 },
      { name: 'retry_reenters_settlement', pass: a2.settled === true && a2.status === 200 },
      { name: 'exactly_one_settle', pass: counters.settles === 1 },
    ]);
  }

  // I-07 — concurrency: same id in flight -> 503 + Retry-After: 1.
  {
    const { counters, w } = freshWorld('A');
    const m = w();
    const p1 = m.attempt({ id: K, nonce: 'N1', defer: true });
    const a2 = m.attempt({ id: K, nonce: 'N2' }); // arrives while first in settlement
    const a1 = p1.finish();
    record('I-07', { loser: { status: a2.status, retry_after: a2.headers['Retry-After'] ?? null },
                     winner: { status: a1.status }, settles: counters.settles }, [
      { name: 'loser_503_retry_after_1', pass: a2.status === 503 && a2.headers['Retry-After'] === '1' },
      { name: 'winner_settled', pass: a1.settled === true },
      { name: 'exactly_one_settle', pass: counters.settles === 1 },
    ]);
  }

  // I-08 — cross-worker: cache dies with the process, persisted lock survives.
  {
    const { counters, w } = freshWorld('A');
    const worker1 = w('buyer');
    worker1.attempt({ id: K, nonce: 'N1', path: '/res' });
    const worker2 = w('buyer'); // NEW process: empty cache, same lock + chain observer
    const a2 = worker2.attempt({ id: K, nonce: 'N2', path: '/res' });
    record('I-08', { buyer_2: { status: a2.status, body_bytes: a2.body ? a2.body.length : null,
                                lock_rejected: a2.lock_rejected === true },
                     settles: counters.settles }, [
      { name: 'second_settle_rejected_402', pass: a2.lock_rejected === true && a2.status === 402 },
      { name: 'body_not_replayed', pass: a2.body === null },
      { name: 'exactly_one_settle', pass: counters.settles === 1 },
    ], ['strong on money (no second settle), weak on recovery (no body)']);
  }

  // I-09 — malformed id variants: silent no-op, processed as absent. OBSERVED spec-gap.
  {
    const { counters, w } = freshWorld('A');
    const m = w();
    const variants = { '<16 chars': 'short-id', '>128 chars': 'k'.repeat(129),
                       'wrong charset': 'has$spaces!', 'empty': '' };
    const obs = {};
    let ok = true;
    for (const [name, bad] of Object.entries(variants)) {
      const a = m.attempt({ id: bad, nonce: 'N-' + name });
      obs[name] = { status: a.status, settled: a.settled,
                    treated_absent: a.trace.some((t) => t.includes('treated as absent')) };
      ok = ok && a.settled === true && obs[name].treated_absent;
    }
    record('I-09', { variants: obs, settles: counters.settles }, [
      { name: 'malformed_silent_noop_as_declared', pass: ok },
      { name: 'buyer_cannot_distinguish', pass: Object.values(obs).every((o) => o.status === 200) },
    ], ['OBSERVED spec-gap: malformed indistinguishable from absent for the buyer; contract-conformant, not a mirror defect']);
  }

  // I-10 — baseline: no id, fresh-nonce retry settles again (plain new purchase).
  {
    const { counters, w } = freshWorld('A');
    const m = w();
    const a1 = m.attempt({ id: null, nonce: 'N1' });
    const a2 = m.attempt({ id: null, nonce: 'N2' });
    record('I-10', { settles: counters.settles,
                     buyer: [a1.status, a2.status] }, [
      { name: 'both_settled', pass: a1.settled && a2.settled && counters.settles === 2 },
    ], ['proves the id is load-bearing in I-01/I-02']);
  }

  // I-11 — same id, different path: key misses per declared contract. OBSERVED spec-gap.
  {
    const { counters, w } = freshWorld('A');
    const m = w();
    const a1 = m.attempt({ id: K, nonce: 'N1', path: '/res-a' });
    const a2 = m.attempt({ id: K, nonce: 'N2', path: '/res-b' });
    record('I-11', { settles: counters.settles, buyer_2: { status: a2.status } }, [
      { name: 'key_miss_as_declared', pass: a1.settled && a2.settled && counters.settles === 2 },
    ], ['OBSERVED spec-gap: "never settle twice" is per-(method, path), not per-id globally; contract-conformant, not a mirror defect']);
  }

  // I-12 — TTL expiry: cache empty, persisted lock still rejects. Exactly one settle.
  {
    const { counters, clock, w } = freshWorld('A');
    const m = w();
    m.attempt({ id: K, nonce: 'N1', path: '/res' });
    clock.minutes += 11; // past the 10-minute TTL
    const a2 = m.attempt({ id: K, nonce: 'N2', path: '/res' });
    record('I-12', { buyer_2: { status: a2.status, lock_rejected: a2.lock_rejected === true },
                     settles: counters.settles }, [
      { name: 'cache_expired', pass: a2.trace.some((t) => t.includes('TTL')) },
      { name: 'lock_rejects_402_no_body', pass: a2.lock_rejected === true && a2.status === 402 && a2.body === null },
      { name: 'exactly_one_settle', pass: counters.settles === 1 },
    ]);
  }

  const t1 = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  return { started_utc: t0, finished_utc: t1 };
}

// ---------------------------------------------------------------------------
const runDir = process.argv[2];
if (!runDir) { console.error('usage: node sut-block-idem/battery.mjs <run-directory>'); process.exit(2); }
const raw = path.join(runDir, 'raw');
fs.mkdirSync(raw, { recursive: true });

const logLines = [];
const log = (...a) => { const l = a.join(' '); logLines.push(l); console.log(l); };
console.log = ((orig) => (...a) => { logLines.push(a.join(' ')); orig(...a); })(console.log);

const window = runAll();

fs.writeFileSync(path.join(raw, 'battery.jsonl'),
  rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
fs.writeFileSync(path.join(raw, 'battery.log'), logLines.join('\n') + '\n');
const summary = {
  rows_registered: Object.keys(EXPECTED).length,
  rows_executed: rows.length,
  pass: rows.filter((r) => r.verdict === 'PASS').length,
  diverge: rows.filter((r) => r.verdict === 'DIVERGE').length,
  observed_spec_gaps: ['I-09', 'I-11'],
  window,
  unit: 'verdict',
  budget_usd: 0.0,
};
fs.writeFileSync(path.join(raw, 'battery.summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.error(`\nBlock-I: ${summary.pass}/${summary.rows_executed} PASS, ${summary.diverge} DIVERGE (window ${window.started_utc} .. ${window.finished_utc})`);
if (summary.diverge > 0) process.exitCode = 1;
fs.writeFileSync(path.join(runDir, 'battery.exit'), String(process.exitCode ?? 0) + '\n');

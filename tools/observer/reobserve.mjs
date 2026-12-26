#!/usr/bin/env node
// RE-OBSERVATION under a newer CHECK-SPEC — part of the rig-defect correction
// procedure. Re-runs the passive observation for specific signed v1 records
// (by seq), producing drafts that REFERENCE the superseded records:
//   node tools/observer/reobserve.mjs --selftest --supersede=0004,0012,0016
// (--selftest must be in argv: observe.mjs runs its offline selftest at import
//  and refuses to run without a mode flag; the actual work starts below)
//
// Same hard limits and the same passive-GET discipline as --crawl: one unpaid
// GET per target (+ /info), budget, per-host politeness. Drafts are written
// only for CONCLUSIVE observations; an endpoint that is down/bot-blocked gets
// NO record (UNKNOWN ≠ FAILURE — nothing to attest). The crawler state file is
// NOT touched here; the regular --crawl keeps its own weekly cadence.
import fs from 'node:fs';
import path from 'node:path';
import { OBSERVER_RECORDS_DIR, OBSERVER_DRAFTS_DIR, canonical, sha256Hex, checkSpecPath } from '../registry/lib.mjs';
import { observeTarget } from './observe.mjs';

const SPEC_VERSION = JSON.parse(fs.readFileSync(checkSpecPath(3), 'utf8')).version;

const supersedeArg = (process.argv.find((a) => a.startsWith('--supersede=')) || '').split('=')[1];
if (!supersedeArg) {
  console.error('usage: node tools/observer/reobserve.mjs --selftest --supersede=<seq[,seq...]>');
  process.exit(2);
}
const seqs = supersedeArg.split(',').map((s) => s.trim()).filter(Boolean);

// load the superseded records; the re-observation target URL comes from the
// signed record itself (subject.url_normalized) — never re-derived by hand
const targets = [];
for (const seq of seqs) {
  const files = fs.readdirSync(OBSERVER_RECORDS_DIR).filter((f) => f.startsWith(`${seq}-`) && f.endsWith('.json'));
  if (files.length !== 1) throw new Error(`record #${seq}: ${files.length} candidate files`);
  const record = JSON.parse(fs.readFileSync(path.join(OBSERVER_RECORDS_DIR, files[0]), 'utf8'));
  if (record.type !== 'observation') throw new Error(`record #${seq} is not an observation`);
  if (!record.subject?.url_normalized) throw new Error(`record #${seq} has no subject.url_normalized`);
  targets.push({
    seq,
    record_sha256: sha256Hex(canonical(record)),
    url: record.subject.url_normalized,
    old_spec: record.check_spec?.version ?? 1,
    old_result: record.result,
  });
}

console.log(`[reobserve] ${targets.length} target(s) under the current spec; superseding: ${targets.map((t) => `#${t.seq}(${t.old_result})`).join(', ')}`);

fs.mkdirSync(OBSERVER_DRAFTS_DIR, { recursive: true });
let drafted = 0;
for (const t of targets) {
  const obs = await observeTarget(t.url);
  if (obs.result === 'UNKNOWN') {
    console.log(`[unknown] ${t.url}: ${obs.error} — no draft (UNKNOWN ≠ FAILURE, nothing to attest)`);
    continue;
  }
  const failed = obs.checks.filter((c) => c.status === 'fail').map((c) => c.id);
  const counts = `${obs.checks.filter((c) => c.status === 'pass').length}/${obs.checks.length}`;
  const draft = {
    spec_version: SPEC_VERSION,
    title: `Re-observation of ${new URL(t.url).host}${new URL(t.url).pathname} — ${counts} spec checks under CHECK-SPEC v${SPEC_VERSION} (supersedes #${t.seq})`,
    subject: { url: t.url, url_normalized: t.url, kind: 'x402_service', source: 'reobservation' },
    summary: `Re-observation of the endpoint first recorded in #${t.seq} under CHECK-SPEC v${t.old_spec}. This record pins CHECK-SPEC v${SPEC_VERSION} and supersedes the older record's verdicts on the checks named in the correction. Observation only — not a battery, not a seal, no endorsement.`,
    run_ts: new Date().toISOString(),
    result: obs.result,
    checks: obs.checks,
    http_status: obs.httpStatus,
    raw_402: obs.raw,
    challenge_source: obs.challengeSource ?? null,
    error: null,
    evidence: [],
    supersedes: [{ seq: t.seq, record_sha256: t.record_sha256 }],
  };
  const fname = `reobserve-${t.seq}-${obs.result === 'CONCLUSIVE_PASS' ? 'pass' : 'issues'}.draft.json`;
  fs.writeFileSync(path.join(OBSERVER_DRAFTS_DIR, fname), JSON.stringify(draft, null, 2) + '\n');
  drafted += 1;
  console.log(`[${obs.result === 'CONCLUSIVE_PASS' ? 'pass' : 'issues'}] ${t.url}: ${counts}${failed.length ? ' ← ' + failed.join(', ') : ''} (supersedes #${t.seq})`);
}
console.log(`[done] drafts written: ${drafted}/${targets.length}`);

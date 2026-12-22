// Verifies a registry: signatures, hash chain, evidence file hashes.
//   default              — the main operator-signed registry (attestations/records)
//   --registry=agent     — the agent self-test registry (attestations/agent/records)
//   --registry=observer  — the observer observation registry (attestations/observer/records)
// Three trust roots. Each mode verifies only its own namespace and REJECTS
// record_ids from the other two namespaces — a record can never cross over.
// Exit 0 = registry intact. Any red flag -> non-zero exit.
import fs from 'node:fs';
import path from 'node:path';
import {
  REPO_ROOT, canonical, sha256Hex, fileSha256, verifyPayload,
  loadOperatorKeyById, loadAgentKeyById, loadObserverKeyById,
  listRecords, listAgentRecords, listObserverRecords, checkSpecPath,
} from './lib.mjs';

const AGENT_MODE = process.argv.includes('--registry=agent');
const OBSERVER_MODE = process.argv.includes('--registry=observer');

// ARG-01/ARG-02 (external audit 2026-11): resolve each record's key by its
// signer_key_id instead of one hard-coded key, so pre/post-rotation records
// verify under their actual signing key. Unknown key id -> verification fails
// (fail closed).
// ARG-03 (operator canon, 2026-11-21): a main-registry signer must be on the
// OPERATOR_KEY_IDS allowlist in lib.mjs — a session/probe key dropped into
// keys/ cannot self-promote into the operator trust root. Agent mode resolves
// keys from attestations/agent/keys/ and requires class "agent-session"; the
// two trust roots cannot absorb each other.
function makeKeyFor(loadKey, label) {
  const cache = new Map();
  return (record, problems) => {
    const id = record.signer_key_id;
    if (!id) {
      problems.push('missing signer_key_id');
      return null;
    }
    if (!cache.has(id)) {
      try {
        cache.set(id, loadKey(id));
      } catch (err) {
        problems.push(`${label} key unavailable for signer_key_id=${id}: ${err.message}`);
        cache.set(id, null);
      }
    }
    return cache.get(id);
  };
}
const keyForMain = makeKeyFor(loadOperatorKeyById, 'operator');
const keyForAgent = makeKeyFor(loadAgentKeyById, 'agent-session');
const keyForObserver = makeKeyFor(loadObserverKeyById, 'observer');

function checkEvidence(record, problems) {
  for (const ev of record.evidence ?? []) {
    if (ev.kind === 'file') {
      let actual;
      try { actual = fileSha256(path.resolve(REPO_ROOT, ev.path)); }
      catch { problems.push(`evidence missing: ${ev.path}`); continue; }
      if (ev.sha256 && actual !== ev.sha256) problems.push(`evidence hash mismatch: ${ev.path}`);
    }
  }
}

function verifyMain() {
  const entries = listRecords();
  if (entries.length === 0) {
    console.error('registry is empty');
    process.exit(2);
  }
  let prev = null;
  let failures = 0;
  for (const { record } of entries) {
    const problems = [];
    const { signature, ...payload } = record;
    const pub = keyForMain(record, problems);
    if (pub && !verifyPayload(payload, signature, pub)) problems.push(`signature INVALID (key=${record.signer_key_id})`);
    // three-way namespace discipline (2026-12-21): the main registry is
    // operator-signed only — a self-run or observer record_id here means a
    // trust-root violation, not a formatting mistake.
    const rid = String(record.record_id ?? '');
    if (rid.startsWith('argus-agent-self-')) problems.push('agent self-test record_id in the MAIN registry — wrong trust root');
    if (rid.startsWith('argus-observer-')) problems.push('observer record_id in the MAIN registry — wrong trust root');
    const wantPrev = prev ? sha256Hex(canonical(prev)) : null;
    if ((record.prev_record_hash ?? null) !== wantPrev) {
      problems.push(`chain broken: expected prev=${wantPrev ? wantPrev.slice(0, 12) + '...' : 'null'}`);
    }
    checkEvidence(record, problems);
    const tag = problems.length ? 'FAIL' : 'ok  ';
    if (problems.length) failures++;
    console.log(`${tag} #${record.seq} ${record.record_id} [${record.type}]`);
    for (const p of problems) console.log(`      - ${p}`);
    prev = record;
  }
  console.log(failures === 0
    ? `\nregistry intact: ${entries.length} records, chain head ${sha256Hex(canonical(prev))}`
    : `\n${failures} record(s) FAILED verification`);
  return failures === 0 ? 0 : 1;
}

// Agent self-test registry: agent-session signatures, own hash chain,
// namespace discipline, evidence hashes, and the main-chain anchor —
// main_head_at_issuance must equal the canonical hash of some main-registry
// record. Anchors stay checkable after the main chain grows past them, so
// the check is a permanent property, not a point-in-time one. An empty agent
// registry is OK (exit 0) — only breakage is an error.
function verifyAgent() {
  const entries = listAgentRecords();
  if (entries.length === 0) {
    console.log('agent registry empty (0 records) — nothing to verify');
    return 0;
  }
  const mainHashes = new Set(listRecords().map(({ record }) => sha256Hex(canonical(record))));
  let prev = null;
  let failures = 0;
  for (const { record } of entries) {
    const problems = [];
    const { signature, ...payload } = record;
    const pub = keyForAgent(record, problems);
    if (pub && !verifyPayload(payload, signature, pub)) problems.push(`signature INVALID (key=${record.signer_key_id})`);
    if (record.record_id !== `argus-agent-self-${record.seq}`) {
      problems.push(`record_id must be "argus-agent-self-${record.seq}", got "${record.record_id}"`);
    }
    if (String(record.record_id ?? '').startsWith('argus-observer-')) {
      problems.push('observer record_id in the AGENT registry — wrong trust root');
    }
    if (record.type !== 'self-test') problems.push(`agent record type must be "self-test", got "${record.type}"`);
    if (record.class !== 'agent-self-test') problems.push(`agent record class must be "agent-self-test", got "${record.class}"`);
    const wantPrev = prev ? sha256Hex(canonical(prev)) : null;
    if ((record.prev_record_hash ?? null) !== wantPrev) {
      problems.push(`chain broken: expected prev=${wantPrev ? wantPrev.slice(0, 12) + '...' : 'null'}`);
    }
    if (!record.main_head_at_issuance || !mainHashes.has(record.main_head_at_issuance)) {
      problems.push('main_head_at_issuance does not match any main-registry record hash');
    }
    checkEvidence(record, problems);
    const tag = problems.length ? 'FAIL' : 'ok  ';
    if (problems.length) failures++;
    console.log(`${tag} #${record.seq} ${record.record_id} [${record.type}]`);
    for (const p of problems) console.log(`      - ${p}`);
    prev = record;
  }
  console.log(failures === 0
    ? `\nagent registry intact: ${entries.length} records, chain head ${sha256Hex(canonical(prev))}`
    : `\n${failures} agent record(s) FAILED verification`);
  return failures === 0 ? 0 : 1;
}

// Observer observation registry (2026-12-21, third trust root): signed by
// observer keys (class "observer"), own hash chain, main-chain anchor, and —
// the pre-registration gate — every record pins check_spec {version, sha256};
// the verifier recomputes the spec file hash and rejects any mismatch, so the
// 12 passive checks can never silently drift after observations exist.
// UNKNOWN is a first-class honest result: an observation whose subject was
// unreachable verifies fine and must render gray, never as a failure.
function verifyObserver() {
  const entries = listObserverRecords();
  if (entries.length === 0) {
    console.log('observer registry empty (0 records) — nothing to verify');
    return 0;
  }
  const mainHashes = new Set(listRecords().map(({ record }) => sha256Hex(canonical(record))));
  const RESULTS = new Set(['CONCLUSIVE_PASS', 'CONCLUSIVE_ISSUES', 'UNKNOWN']);
  const bySeq = new Map(entries.map(({ record }) => [String(record.seq), record]));
  let prev = null;
  let failures = 0;
  for (const { record } of entries) {
    const problems = [];
    const { signature, ...payload } = record;
    const pub = keyForObserver(record, problems);
    if (pub && !verifyPayload(payload, signature, pub)) problems.push(`signature INVALID (key=${record.signer_key_id})`);
    if (record.record_id !== `argus-observer-${record.seq}`) {
      problems.push(`record_id must be "argus-observer-${record.seq}", got "${record.record_id}"`);
    }
    if (String(record.record_id ?? '').startsWith('argus-agent-self-')) {
      problems.push('agent self-test record_id in the OBSERVER registry — wrong trust root');
    }
    if (record.type !== 'observation' && record.type !== 'correction') problems.push(`observer record type must be "observation" or "correction", got "${record.type}"`);
    if (record.type === 'correction') {
      // CORRECTION records (rig-defect procedure, mirrors main-registry
      // corrections): they carry no observation verdicts — instead they declare
      // exactly which signed records' checks are superseded and why. Every
      // reference is verified against the chain; nothing can be fabricated.
      if (record.result !== undefined) problems.push('correction record must not carry a result field');
      if (Array.isArray(record.checks) && record.checks.length > 0) problems.push('correction record must not carry checks');
      if (record.raw_402 !== null && record.raw_402 !== undefined) problems.push('correction record must not carry raw_402');
      const cor = record.corrects;
      if (!cor || !Number.isInteger(cor.spec_version) || typeof cor.spec_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(cor.spec_sha256)) {
        problems.push('correction missing valid corrects {spec_version, spec_sha256}');
      } else {
        let correctedSpecHash = null;
        try { correctedSpecHash = fileSha256(checkSpecPath(cor.spec_version)); } catch { problems.push(`corrected spec file missing: CHECK-SPEC-v${cor.spec_version}.json`); }
        if (correctedSpecHash && correctedSpecHash !== cor.spec_sha256) {
          problems.push(`corrects.spec_sha256 mismatch: pinned ${cor.spec_sha256.slice(0, 12)}…, file ${correctedSpecHash.slice(0, 12)}…`);
        }
      }
      if (record.supersedes_spec) {
        if (!record.check_spec || record.supersedes_spec.sha256 !== record.check_spec.sha256 || record.supersedes_spec.version !== record.check_spec.version) {
          problems.push('supersedes_spec must equal the record check_spec pin (the spec that replaces the corrected one)');
        }
      }
      const affected = record.affected_records;
      if (!Array.isArray(affected) || affected.length === 0) {
        problems.push('correction must list affected_records');
      } else {
        for (const a of affected) {
          const target = bySeq.get(String(a?.seq ?? ''));
          if (!target) { problems.push(`affected record #${a?.seq} not found in this chain`); continue; }
          const h = sha256Hex(canonical(target));
          if (a.record_sha256 !== h) problems.push(`affected record #${a.seq} hash mismatch (declared ${String(a.record_sha256 ?? '').slice(0, 12)}…, actual ${h.slice(0, 12)}…)`);
          const targetIds = new Set((target.checks ?? []).map((x) => x.id));
          const unknownChecks = (a.checks ?? []).filter((id) => !targetIds.has(id));
          if (unknownChecks.length) problems.push(`affected record #${a.seq} declares checks it does not contain: ${unknownChecks.join(', ')}`);
        }
      }
    } else {
      if (!RESULTS.has(record.result)) {
        problems.push(`result must be CONCLUSIVE_PASS | CONCLUSIVE_ISSUES | UNKNOWN, got "${record.result}"`);
      }
      if (Array.isArray(record.supersedes) && record.supersedes.length > 0) {
        // re-observation under a newer spec: every superseded reference must be
        // a real, older-spec observation record in this chain (fail closed)
        for (const s of record.supersedes) {
          const target = bySeq.get(String(s?.seq ?? ''));
          if (!target) { problems.push(`superseded record #${s?.seq} not found in this chain`); continue; }
          if (target.type !== 'observation') problems.push(`superseded #${s.seq} is not an observation record`);
          if (s.record_sha256 !== sha256Hex(canonical(target))) problems.push(`superseded #${s.seq} record_sha256 mismatch`);
          if ((target.check_spec?.version ?? 1) >= (record.check_spec?.version ?? 1)) problems.push(`superseded #${s.seq} does not pin an older spec version`);
        }
      }
    }
    // pre-registered check spec pin
    const spec = record.check_spec;
    if (!spec || !Number.isInteger(spec.version) || spec.version < 1) {
      problems.push('missing/invalid check_spec.version');
    } else if (typeof spec.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(spec.sha256)) {
      problems.push('missing/invalid check_spec.sha256');
    } else {
      let actual;
      try { actual = fileSha256(checkSpecPath(spec.version)); }
      catch { actual = null; problems.push(`check spec file missing: CHECK-SPEC-v${spec.version}.json`); }
      if (actual && actual !== spec.sha256) problems.push(`check spec hash mismatch: pinned ${spec.sha256.slice(0, 12)}…, file ${actual.slice(0, 12)}…`);
      // checks must reference only spec-defined ids; conclusive results must
      // cover the full spec, UNKNOWN may be partial (subject unreachable)
      const specIds = (() => {
        try { return JSON.parse(fs.readFileSync(checkSpecPath(spec.version), 'utf8')).checks.map((c) => c.id); }
        catch { return null; }
      })();
      if (specIds) {
        const recIds = (record.checks ?? []).map((c) => c.id);
        const unknownIds = recIds.filter((id) => !specIds.includes(id));
        if (unknownIds.length) problems.push(`checks not in spec v${spec.version}: ${unknownIds.join(', ')}`);
        if (record.result === 'CONCLUSIVE_PASS' || record.result === 'CONCLUSIVE_ISSUES') {
          const missing = specIds.filter((id) => !recIds.includes(id));
          if (missing.length) problems.push(`conclusive result missing spec checks: ${missing.join(', ')}`);
        }
      }
    }
    const wantPrev = prev ? sha256Hex(canonical(prev)) : null;
    if ((record.prev_record_hash ?? null) !== wantPrev) {
      problems.push(`chain broken: expected prev=${wantPrev ? wantPrev.slice(0, 12) + '...' : 'null'}`);
    }
    if (!record.main_head_at_issuance || !mainHashes.has(record.main_head_at_issuance)) {
      problems.push('main_head_at_issuance does not match any main-registry record hash');
    }
    checkEvidence(record, problems);
    const tag = problems.length ? 'FAIL' : 'ok  ';
    if (problems.length) failures++;
    console.log(`${tag} #${record.seq} ${record.record_id} [${record.type}] ${record.result ?? ''}`);
    for (const p of problems) console.log(`      - ${p}`);
    prev = record;
  }
  console.log(failures === 0
    ? `\nobserver registry intact: ${entries.length} records, chain head ${sha256Hex(canonical(prev))}`
    : `\n${failures} observer record(s) FAILED verification`);
  return failures === 0 ? 0 : 1;
}

process.exit(OBSERVER_MODE ? verifyObserver() : AGENT_MODE ? verifyAgent() : verifyMain());

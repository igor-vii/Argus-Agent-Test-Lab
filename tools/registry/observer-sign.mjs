// Signs observer observation drafts (attestations/observer/drafts) into the
// observer registry (attestations/observer/records).
//
// The crawler (tools/observer/observe.mjs) writes UNSIGNED observation drafts;
// this tool turns them into full signed records:
//   - seq: next number in the observer chain (4-digit)
//   - record_id: "argus-observer-<seq>" (namespace discipline)
//   - signer_key_id / signature: observer key (class "observer")
//   - prev_record_hash: canonical hash of the current observer chain head
//     (null genesis) — records signed in one batch chain among themselves
//   - main_head_at_issuance: canonical hash of the CURRENT main-registry head
//     (anchor without merging; verifier accepts only real main-record hashes)
//   - check_spec: { id, version, sha256 } pinned from CHECK-SPEC-v<version>.json
//
// Private key: --privkey=<path> or OBSERVER_PRIVKEY env holding the path; the
// key file never enters the repo or the output. Fail closed: wrong key class,
// empty main registry, missing spec — nothing is signed.
//
// Usage: node tools/registry/observer-sign.mjs [--privkey=<path>]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  canonical, sha256Hex, slugify,
  listRecords, listObserverRecords,
  OBSERVER_DRAFTS_DIR, OBSERVER_RECORDS_DIR, checkSpecPath,
} from './lib.mjs';

const privArg = (process.argv.find((a) => a.startsWith('--privkey=')) || '').split('=')[1];
const privPath = privArg || process.env.OBSERVER_PRIVKEY;
if (!privPath) {
  console.error('no observer private key: pass --privkey=<path> or set OBSERVER_PRIVKEY');
  process.exit(2);
}
const keyDoc = JSON.parse(fs.readFileSync(privPath, 'utf8'));
if (keyDoc.class !== 'observer') {
  console.error(`not an observer key: class=${keyDoc.class}`);
  process.exit(2);
}
const keyId = keyDoc.key_id;
const privateKey = crypto.createPrivateKey({ key: keyDoc.private_jwk, format: 'jwk' });

function signPayload(payload, key) {
  return crypto.sign(null, Buffer.from(canonical(payload)), key).toString('base64');
}

const drafts = fs.existsSync(OBSERVER_DRAFTS_DIR)
  ? fs.readdirSync(OBSERVER_DRAFTS_DIR).filter((f) => f.endsWith('.json')).sort()
  : [];
if (drafts.length === 0) {
  console.log('no observer drafts to sign');
  process.exit(0);
}

const existing = listObserverRecords();
let prev = existing.length ? existing[existing.length - 1].record : null;
let seq = existing.length ? Number(existing[existing.length - 1].record.seq) : 0;

const mainList = listRecords();
if (!mainList.length) {
  console.error('main registry is empty — cannot anchor observer records');
  process.exit(2);
}
const mainHeadHash = sha256Hex(canonical(mainList[mainList.length - 1].record));

let signed = 0;
for (const f of drafts) {
  const draft = JSON.parse(fs.readFileSync(path.join(OBSERVER_DRAFTS_DIR, f), 'utf8'));
  const specVersion = Number(draft.spec_version ?? 1);
  const specFile = checkSpecPath(specVersion);
  const specDoc = JSON.parse(fs.readFileSync(specFile, 'utf8'));
  seq += 1;
  const sseq = String(seq).padStart(4, '0');
  const isCorrection = draft.type === 'correction';
  const payload = {
    seq: sseq,
    record_id: `argus-observer-${sseq}`,
    issued_at: new Date().toISOString(),
    signer_key_id: keyId,
    prev_record_hash: prev ? sha256Hex(canonical(prev)) : null,
    main_head_at_issuance: mainHeadHash,
    type: isCorrection ? 'correction' : 'observation',
    title: draft.title,
    summary: draft.summary,
    run_ts: isCorrection ? null : draft.run_ts,
    check_spec: { id: specDoc.id, version: specDoc.version, sha256: sha256Hex(fs.readFileSync(specFile)) },
    checks: isCorrection ? [] : draft.checks,
    http_status: isCorrection ? null : (draft.http_status ?? null),
    raw_402: isCorrection ? null : (draft.raw_402 ?? null),
    error: isCorrection ? null : (draft.error ?? null),
    evidence: draft.evidence ?? [],
  };
  if (isCorrection) {
    // correction-specific fields — the verifier enforces their integrity
    // (affected record hashes, corrected-spec hash, no fabricated verdicts)
    payload.corrects = draft.corrects;
    payload.defects = draft.defects;
    payload.affected_records = draft.affected_records;
    payload.attribution = draft.attribution;
    payload.supersedes_spec = draft.supersedes_spec;
    payload.boundary = draft.boundary;
  } else {
    payload.result = draft.result;
    payload.subject = draft.subject;
    // optional: re-observation references the superseded older record(s)
    if (draft.supersedes) payload.supersedes = draft.supersedes;
    // optional: which transport carried the judged 402 challenge (CHECK-SPEC v3)
    if (draft.challenge_source !== undefined) payload.challenge_source = draft.challenge_source;
  }
  // signature format matches the main/agent registries: a plain base64 string
  // (verifyPayload takes the string directly — same verifier path for all roots)
  const record = { ...payload, signature: signPayload(payload, privateKey) };
  fs.mkdirSync(OBSERVER_RECORDS_DIR, { recursive: true });
  const outFile = path.join(OBSERVER_RECORDS_DIR, `${sseq}-${slugify(draft.title)}${isCorrection ? '.correction' : '.observation'}.json`);
  fs.writeFileSync(outFile, JSON.stringify(record, null, 2) + '\n');
  fs.unlinkSync(path.join(OBSERVER_DRAFTS_DIR, f));
  prev = record;
  signed += 1;
  console.log(`signed argus-observer-${sseq} ← ${f}`);
}
console.log(`observer records signed: ${signed}`);

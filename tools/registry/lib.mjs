// Shared primitives for the Argus registry: canonical JSON, hashing, signing.
// No dependencies. Node >= 18.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
export const REGISTRY_DIR = path.join(REPO_ROOT, 'attestations');
export const RECORDS_DIR = path.join(REGISTRY_DIR, 'records');
// Current signing key id (what new records are signed with).
export const CURRENT_KEY_ID = 'argus-lab-2026q4r2';
export const PUBKEY_PATH = registryKeyPath(CURRENT_KEY_ID);
// The private key NEVER lives in this repository (see attestations/README.md).
// Default location is the lab sandbox; override with ARGUS_PRIVKEY_PATH to sign
// from any machine that holds the key.
export const PRIVKEY_PATH = process.env.ARGUS_PRIVKEY_PATH || '/home/z/my-project/keys/argus-lab-2026q4r2.priv.json';

// ARG-01/ARG-02 (external audit 2026-11): the verifier previously hard-coded a
// single public key while every record carries signer_key_id. Key files live at
// keys/<signer_key_id>.pub.json; the id is validated so a crafted record can
// never make the verifier read outside keys/.
export function registryKeyPath(keyId) {
  const id = String(keyId ?? '');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id)) {
    throw new Error(`invalid signer_key_id: ${JSON.stringify(keyId)}`);
  }
  return path.join(REGISTRY_DIR, 'keys', `${id}.pub.json`);
}

// Load a registry public key by signer_key_id. Fails closed when the key file
// is missing (a record signed under an unlisted key must NOT verify).
export function loadPublicKeyById(keyId) {
  const keyPath = registryKeyPath(keyId);
  const jwk = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  return crypto.createPublicKey({ key: jwk.public_jwk, format: 'jwk' });
}

// ARG-03 (operator canon, 2026-11-21): the main registry is operator-signed —
// only keys on this explicit allowlist may sign main records. A session/probe
// key dropped into keys/ by automation cannot self-promote into the operator
// trust root (the 2026-11-21 incident: probe-signed records #0025-#0027 landed
// on the site). Changing the list is a deliberate, reviewable commit — never
// an automation side effect. (An "operator": true flag inside pub files was
// rejected as the mechanism: record #0022 hash-pins the 2026q4 pub file as
// rotation evidence, so trust-root files must stay byte-frozen.) Agent-session
// keys live under attestations/agent/keys/ and are accepted only by
// `verify-registry.mjs --registry=agent`, never by main mode.
export const OPERATOR_KEY_IDS = new Set(['argus-lab-2026q4', 'argus-lab-2026q4r2']);

export function loadOperatorKeyById(keyId) {
  if (!OPERATOR_KEY_IDS.has(String(keyId))) {
    throw new Error(`key "${keyId}" is not on the operator allowlist — not a main-registry signer`);
  }
  return loadPublicKeyById(keyId);
}

// Deterministic JSON: recursively sorted object keys, no whitespace. Two
// implementations of `canonical()` on any machine must produce byte-identical
// output for the same logical object — this is what signatures and chain
// hashes are computed over.
export function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

export function sha256Hex(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function fileSha256(absPath) {
  return sha256Hex(fs.readFileSync(absPath));
}

export function loadPrivateKey() {
  const jwk = JSON.parse(fs.readFileSync(PRIVKEY_PATH, 'utf8'));
  return crypto.createPrivateKey({ key: jwk.private_jwk, format: 'jwk' });
}

export function loadPublicKey() {
  const jwk = JSON.parse(fs.readFileSync(PUBKEY_PATH, 'utf8'));
  return crypto.createPublicKey({ key: jwk.public_jwk, format: 'jwk' });
}

// Signs the canonical form of `payload` (which must NOT contain a signature
// field) and returns base64.
export function signPayload(payload, privateKey) {
  return crypto.sign(null, Buffer.from(canonical(payload)), privateKey).toString('base64');
}

export function verifyPayload(payload, signatureB64, publicKey) {
  return crypto.verify(
    null,
    Buffer.from(canonical(payload)),
    publicKey,
    Buffer.from(signatureB64, 'base64')
  );
}

function listRecordsFrom(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({
      file: f,
      record: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')),
    }))
    .sort((a, b) => {
      // Order by numeric seq, NOT by filename: the zero-padded 4-digit prefix
      // stops being lexically ordered the moment seq reaches 10000 (a file
      // "10000-…" would sort before "2541-…"), which would walk signer,
      // verifier and index through the chain in a false order.
      const na = Number(a.record.seq);
      const nb = Number(b.record.seq);
      if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
      return a.file.localeCompare(b.file); // fallback: same seq (must not happen)
    });
}

export function listRecords() {
  return listRecordsFrom(RECORDS_DIR);
}

// Agent self-test registry (Variant A, 2026-11-21): self-reported records of
// autonomous probe runs, signed by per-session agent keys. Same chain and
// canonicalization primitives as the main registry, but a separate trust
// root: NOT operator-signed, never merged into records/, accepted only by
// `verify-registry.mjs --registry=agent`. Every agent record pins
// main_head_at_issuance = SHA-256 of the main-registry head at signing time,
// which anchors it into the operator timeline without merging the chains.
export const AGENT_DIR = path.join(REGISTRY_DIR, 'agent');
export const AGENT_RECORDS_DIR = path.join(AGENT_DIR, 'records');
export const AGENT_KEYS_DIR = path.join(AGENT_DIR, 'keys');

export function listAgentRecords() {
  return listRecordsFrom(AGENT_RECORDS_DIR);
}

export function agentKeyPath(keyId) {
  const id = String(keyId ?? '');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id)) {
    throw new Error(`invalid agent signer_key_id: ${JSON.stringify(keyId)}`);
  }
  return path.join(AGENT_KEYS_DIR, `${id}.pub.json`);
}

// Load an agent-session public key. Fails closed unless the pub file is
// explicitly class "agent-session" and does NOT claim operator status — the
// two trust roots (operator / agent-session) cannot absorb each other.
export function loadAgentKeyById(keyId) {
  const keyPath = agentKeyPath(keyId);
  const doc = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  if (doc.class !== 'agent-session') {
    throw new Error(`key "${keyId}" is not an agent-session key (class != "agent-session") in ${keyPath}`);
  }
  if (doc.operator === true) {
    throw new Error(`agent-session key "${keyId}" must not claim operator status`);
  }
  return crypto.createPublicKey({ key: doc.public_jwk, format: 'jwk' });
}

export function slugify(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

// ─── Observer registry (2026-12-21): the third trust root ─────────────────────
// Passive crawler observations of PUBLIC 402 responses ("we observed this 402
// at this time; here is the fixed pre-registered check spec result"). NOT a
// seal: no operator vouching, no battery, never green on the site. Own hash
// chain in attestations/observer/records, per-observation key class
// "observer", anchored to the main chain head at issuance exactly like the
// agent self-test registry — the three roots never merge, and each verifier
// mode rejects the other namespaces' record_ids.
export const OBSERVER_DIR = path.join(REGISTRY_DIR, 'observer');
export const OBSERVER_RECORDS_DIR = path.join(OBSERVER_DIR, 'records');
export const OBSERVER_DRAFTS_DIR = path.join(OBSERVER_DIR, 'drafts');
export const OBSERVER_KEYS_DIR = path.join(OBSERVER_DIR, 'keys');

export function listObserverRecords() {
  return listRecordsFrom(OBSERVER_RECORDS_DIR);
}

export function observerKeyPath(keyId) {
  const id = String(keyId ?? '');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id)) {
    throw new Error(`invalid observer signer_key_id: ${JSON.stringify(keyId)}`);
  }
  return path.join(OBSERVER_KEYS_DIR, `${id}.pub.json`);
}

// Load an observer public key. Fails closed unless the pub file is explicitly
// class "observer" and does NOT claim operator status — the three trust roots
// (operator / agent-session / observer) cannot absorb each other.
export function loadObserverKeyById(keyId) {
  const keyPath = observerKeyPath(keyId);
  const doc = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  if (doc.class !== 'observer') {
    throw new Error(`key "${keyId}" is not an observer key (class != "observer") in ${keyPath}`);
  }
  if (doc.operator === true) {
    throw new Error(`observer key "${keyId}" must not claim operator status`);
  }
  return crypto.createPublicKey({ key: doc.public_jwk, format: 'jwk' });
}

// The versioned check spec: SHA-256-pinned by every observation record, so the
// checks can never silently drift after observations exist (pre-registration).
export function checkSpecPath(version) {
  if (!Number.isInteger(version) || version < 1) {
    throw new Error(`invalid check spec version: ${JSON.stringify(version)}`);
  }
  return path.join(OBSERVER_DIR, `CHECK-SPEC-v${version}.json`);
}

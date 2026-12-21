// Observer Ed25519 keypair for the observation registry (third trust root).
// The private key NEVER enters the repository: it is written outside the repo
// (default ../../keys, override with ARGUS_OBSERVER_PRIVKEY_DIR) and, for CI,
// must be stored as the GitHub secret OBSERVER_PRIVATE_KEY_B64 (base64 of the
// .priv.json file bytes). The public key lands in
// attestations/observer/keys/<key_id>.pub.json with class "observer" and is
// accepted only by `verify-registry.mjs --registry=observer` — main and agent
// modes reject it. Losing the observer key cannot affect main-registry
// validity; rotation = new key id + new pub file (correction #0022 procedure),
// recorded in the OBSERVER chain, never in main.
//
// Usage: node tools/registry/observer-keygen.mjs <key-id>
//   e.g. node tools/registry/observer-keygen.mjs argus-observer-2026q4
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, OBSERVER_KEYS_DIR } from './lib.mjs';

const keyIdArg = process.argv[2];
if (!keyIdArg || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(keyIdArg)) {
  console.error('usage: node tools/registry/observer-keygen.mjs <key-id>  (e.g. argus-observer-2026q4)');
  process.exit(2);
}
if (!keyIdArg.startsWith('argus-observer-')) {
  console.error('observer key ids must start with "argus-observer-" (namespace discipline)');
  process.exit(2);
}
const privDir = process.env.ARGUS_OBSERVER_PRIVKEY_DIR || path.resolve(REPO_ROOT, '../../keys');

if (fs.existsSync(path.join(OBSERVER_KEYS_DIR, `${keyIdArg}.pub.json`))) {
  console.log('observer key already present, skip generation');
  process.exit(0);
}
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const now = new Date().toISOString();
fs.mkdirSync(privDir, { recursive: true });
const privFile = path.join(privDir, `${keyIdArg}.priv.json`);
fs.writeFileSync(privFile, JSON.stringify({
  key_id: keyIdArg,
  algorithm: 'Ed25519',
  class: 'observer',
  created_at: now,
  note: 'Observer key for attestations/observer (passive observation registry). Sandbox-only; never committed. For CI: base64 this file into the OBSERVER_PRIVATE_KEY_B64 secret. Revoke by removing the pub file.',
  private_jwk: privateKey.export({ format: 'jwk' }),
}, null, 2), { mode: 0o600 });
fs.mkdirSync(OBSERVER_KEYS_DIR, { recursive: true });
fs.writeFileSync(path.join(OBSERVER_KEYS_DIR, `${keyIdArg}.pub.json`), JSON.stringify({
  key_id: keyIdArg,
  algorithm: 'Ed25519',
  class: 'observer',
  created_at: now,
  note: 'Observer signer for the observation registry (attestations/observer). NOT an operator key and NOT an agent-session key: main- and agent-mode verification reject it.',
  public_jwk: publicKey.export({ format: 'jwk' }),
}, null, 2), { mode: 0o644 });
console.log(`observer key generated: ${keyIdArg}`);
console.log(`  priv: ${privFile} (outside the repo, mode 0600)`);
console.log(`  pub : attestations/observer/keys/${keyIdArg}.pub.json (commit this)`);
console.log('  CI  : base64 -w0 <privFile>  →  GitHub secret OBSERVER_PRIVATE_KEY_B64');

// Regenerates attestations/INDEX.md and attestations/INDEX.json from records/.
// Never hand-edit the INDEX — run: node tools/registry/build-index.mjs
// --registry=agent rebuilds the agent self-test index (attestations/agent/)
// instead of the main one.
import fs from 'node:fs';
import path from 'node:path';
import { canonical, sha256Hex, REGISTRY_DIR, listRecords, listAgentRecords, AGENT_DIR } from './lib.mjs';

if (process.argv.includes('--registry=agent')) {
  const records = listAgentRecords().map((e) => e.record);
  // ARG-05 (runbook §10, lesson 1 "64 slip"): the head is data — full 64 hex, no truncation.
  const head = records.length ? sha256Hex(canonical(records[records.length - 1])) : null;
  fs.mkdirSync(AGENT_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(AGENT_DIR, 'INDEX.json'),
    JSON.stringify({ registry: 'argus-agent-test-lab/agent', chain_head: head, records }, null, 2) + '\n'
  );
  const row = (r) => `| #${r.seq} | \`${r.record_id}\` | ${[r.subject?.repo, r.subject?.component].filter(Boolean).join(' · ')} | ${r.title} | ${r.spend ? `${r.spend.currency} ${r.spend.spent}${r.spend.cap ? ' / cap ' + r.spend.cap : ''}` : '?'} | ${(r.issued_at ?? '').slice(0, 10)} |`;
  const md = `# Argus agent self-test registry — INDEX (generated; do not edit)

Self-reported records of autonomous agent runs, signed by per-session agent
keys — **not** operator-signed. Verify: \`node tools/registry/verify-registry.mjs --registry=agent\`.
Chain head: \`${head}\`

## Self-tests (${records.length})

| Seq | ID | Subject | Title | Spend | Issued |
|---|---|---|---|---|---|
${records.map(row).join('\n') || '| — | — | — | none yet | — | — |'}

These records are raw material. Promotion into the operator-signed main
registry happens only via operator review and an operator-signed record.
`;
  fs.writeFileSync(path.join(AGENT_DIR, 'INDEX.md'), md);
  console.log(`agent INDEX.md / INDEX.json rebuilt: ${records.length} self-test records`);
  process.exit(0);
}

const entries = listRecords();
const records = entries.map((e) => e.record);
// ARG-05 (runbook §10, lesson 1 "64 slip"): the head is data — full 64 hex, no truncation.
const head = records.length ? sha256Hex(canonical(records[records.length - 1])) : null;

fs.writeFileSync(
  path.join(REGISTRY_DIR, 'INDEX.json'),
  JSON.stringify({ registry: 'argus-agent-test-lab', chain_head: head, records }, null, 2) + '\n'
);

const findings = records.filter((r) => r.type === 'finding');
const seals = records.filter((r) => r.type === 'seal');
const corrections = records.filter((r) => r.type === 'correction');

const row = (r) => {
  const subject = r.type === 'seal'
    ? `${r.subject?.repo ?? ''}${r.subject?.commit ? '@' + r.subject.commit.slice(0, 8) : ''}` || r.subject?.component || '—'
    : `${r.subject?.component ?? r.subject?.repo ?? ''} ${r.subject?.version ?? ''}`;
  const status = r.type === 'seal'
    ? sealVerdictCell(r)
    : `${r.status?.state ?? '—'}${r.status?.note ? ' — ' + r.status.note : ''}`;
  return `| #${r.seq} | \`${r.record_id}\` | ${subject} | ${r.title} | ${status} | ${(r.issued_at ?? '').slice(0, 10)} |`;
};

// Verdict cell for seals. Older record shapes differ:
// - scenarios[] with a verdict field (rows carry results) — render those;
// - verdicts[] (id/verdict pairs) — render those;
// - scenarios[] as prereg rows without results (expectations only; the run
//   outcome lives in the title / findings_summary) or no rows at all — dash,
//   never the literal "undefined".
const sealVerdictCell = (r) => {
  const sc = Array.isArray(r.scenarios) ? r.scenarios : [];
  if (sc.length && sc.every((s) => s.verdict !== undefined)) {
    return sc.map((s) => `${s.id} ${s.verdict} ${s.checks ?? ''}`).join(', ');
  }
  if (Array.isArray(r.verdicts) && r.verdicts.length) {
    return r.verdicts.map((v) => `${v.id} ${v.verdict}`).join(', ');
  }
  return '—';
};

const rowCorr = (r) =>
  `| #${r.seq} | \`${r.record_id}\` | ${r.amends?.label ?? '—'} → #${r.amends?.seq ?? '—'} | ${r.title} | ${r.status?.state ?? '—'} | ${(r.issued_at ?? '').slice(0, 10)} |`;

const md = `# Argus registry — INDEX (generated; do not edit)

Records are signed and hash-chained. Verify: \`node tools/registry/verify-registry.mjs\`.
Chain head: \`${head}\`

## Findings (${findings.length}) — third-party issues we disclosed; statuses are live.

| Seq | ID | Subject | Title | Status | Issued |
|---|---|---|---|---|---|
${findings.map(row).join('\n') || '| — | — | — | none yet | — | — |'}

## Seals (${seals.length}) — attestations of runs; final at issuance, findings attached.

| Seq | ID | Subject | Title | Verdicts | Issued |
|---|---|---|---|---|---|
${seals.map(row).join('\n') || '| — | — | — | none yet | — | — |'}

## Corrections (${corrections.length}) — post-seal corrections; sealed records are never rewritten.

| Seq | ID | Amends | Title | Status | Issued |
|---|---|---|---|---|---|
${corrections.map(rowCorr).join('\n') || '| — | — | — | none yet | — | — |'}

A seal attests run validity and findings completeness — **not** bug-freeness.
`;

fs.writeFileSync(path.join(REGISTRY_DIR, 'INDEX.md'), md);
console.log(`INDEX.md / INDEX.json rebuilt: ${findings.length} findings, ${seals.length} seals, ${corrections.length} corrections`);

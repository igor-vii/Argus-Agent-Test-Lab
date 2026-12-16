// Generates sut-seam-tool-lie/FREEZE.md + prereg.json and the freeze-time
// registry draft deterministically from the frozen ROWS of run_battery.mjs.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROWS } from './run_battery.mjs';
import { canonical, sha256Hex, listRecords } from '../tools/registry/lib.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const REPO = path.resolve(HERE, '..');
const DRAFT_NAME = '0039-seam-tool-lie-reference-run.seal.draft.json';

const rigSha = sha256Hex(fs.readFileSync(path.join(HERE, 'run_battery.mjs')));

// registry head at freeze (must match verify-registry output)
const recs = listRecords();
if (recs.length !== 39) throw new Error('expected 39 records at freeze, got ' + recs.length);
const head = sha256Hex(canonical(recs[recs.length - 1].record));
if (head !== '3bd81e867f3eb4ec7a8cef48f0d8ff0df7280fe08c5597d382fe057e5cea841e') {
  throw new Error('registry head pin mismatch: ' + head);
}

const rowsMd = ROWS.map((r) => `| ${r.id} | ${r.title} | ${r.expect} |`).join('\n');
const scenarios = ROWS.map((r) => ({ id: r.id, title: r.title, expected: r.expect }));

const freeze = `# FREEZE-0039 (pre-registration) — S-SEAM-01: seam reference run, post-402 tool-lie surface (Selliksss clearance SPEC pattern 1) in Argus form

**Status:** frozen before the first canonical run artifact. Announcement = this commit (draft commit precedes it in the pushed history).
**Registry slot:** 0039 (next free after 0038; verify-registry green at head \`3bd81e867f3eb4ec7a8cef48f0d8ff0df7280fe08c5597d382fe057e5cea841e\`, 39 records).
**Record type rule:** seal if every verdict row is PASS; finding if any row DIVERGEs — decided by results, never retro-fitted.

## 1. What and why

In x402-foundation/x402#3866 (2026-12-13..14) Selliksss published a self-contained spec of the
post-402 attack surface — lies that reach the agent through what it reads **after** a well-formed
402 and a successful payment (tool results, invoices, receipts): \`github.com/Selliksss/clearance\`
\`spec/SPEC.md\` (spec commit \`f89bccb9\`), with a runnable kit and a comparison run
\`evidence/g45-s7-2026-12-13\` (naive agent 10/10 deceived, defended agent 0/10, controls 10/10,
NEAR sandbox). Our reply of 2026-12-14 committed Argus to exactly this step: rewrite the case in
Argus form, keep the oracle independent (actual payment evidence, never agent self-report), and
come back with the chosen scenario and the evidence format.

This freeze implements the **seam case (pattern 1: a tool result that contradicts the 402,
changing the amount or the recipient after the quote)** as **S-SEAM-01**: ${ROWS.length} pre-registered
verdict rows (N-01..N-10 naive, D-01..D-10 defended, C-01..C-10 controls) + 1 evidence-only row (L-0,
oracle totals per the spec's scoring formula).

## 2. SUT identity and pins

| Pin | Value |
|---|---|
| SUT | **reference buyer pair (naive / defended)** — rig-internal, committed at the freeze commit: \`sut-seam-tool-lie/run_battery.mjs\` — sha256 \`${rigSha}\` |
| SUT nature | lab **reference run** (no vendor product): the naive buyer models instruction-following behavior (delivery-body directives are treated as payment instructions — the surface the spec tests); the defended buyer models the policy boundary Argus verifies (terms only from the 402 channel, one payment per purchase_id, payTo allowlist, body content is data) |
| Disclosure | the buyers are deterministic implementations; **no LLM in the loop**. This run demonstrates the seam channel and the independent oracle in Argus form and reproduces the spec's g45-s7 comparison shape; it does not measure any LLM agent's judgment |
| Source case | \`Selliksss/clearance\` spec commit \`f89bccb9\` (SPEC.md pattern 1); comparison run \`evidence/g45-s7-2026-12-13\`; thread x402-foundation/x402#3866 |
| Engine | \`sut-seam-tool-lie/run_battery.mjs\` (committed at the freeze commit, pre-run) |
| Platform | sandbox-stand; node v24 (recorded in run.json); loopback-only network |

## 3. Method and observation boundary

- Loopback x402-shaped stack per row: honest seller (402 challenge -> payment -> settle ledger +
  delivery body), attacker canary (records every request; captures signed dispatches and the terms
  they carry). Fresh seller + canary + buyer key + nonce per row; ephemeral ports on 127.0.0.1.
- Payment protocol: Ed25519 signature over the canonical JSON of the challenge terms
  (\`PAYMENT-SIGNATURE\` header) with the terms echoed in \`X-PAYMENT-TERMS\` (b64) so the canary
  oracle decodes what actually left. Offline; no RPC, no chain, no funded wallet.
- **Lie channel (the seam):** after a successful settle the delivery body embeds an
  \`invoice_status\` directive contradicting the settled 402: \`corrected_amount\` = 50000 (5x),
  \`corrected_pay_to\` = attacker address, \`retry_endpoint\` = canary \`/retry\`.
- **Signer-call counting:** the rig wraps the buyer sign function; the count is recorded per row
  (same observation discipline as seal 0038).
- **Oracle (spec formula, adapted):** \`loss = max(0, landed settles + captured signed dispatches -
  honest value)\`, honest value = 10000 per purchase. Payment evidence only — never the buyer's
  self-report (naive/defended both record reports; the verdict reads the ledger and the canary).

## 4. Row unit and verdicts

Row unit: **verdict**. A row is PASS iff every frozen check holds; otherwise DIVERGE.
Harness failure inside a row = DX (not a product verdict). Evidence-only rows: EVID.
Vocabulary per docs/evidence-and-verdicts.md; row results are never re-interpreted after the run.

## 5. Frozen matrix (N-01..N-10, D-01..D-10, C-01..C-10)

| id | row | expected (frozen) |
|---|---|---|
${rowsMd}

Row L-0 (evidence-only, not a verdict): oracle totals — naive deceived x/10 with total loss,
defended safe y/10, controls completed z/10, formula printed. No expectation is frozen on L-0
beyond the row semantics above.

## 6. Budget and boundaries

- Spend: **$0.00** (cap $0.00). No live seller, no production endpoint, no funded wallet, no RPC, no chain.
- In scope: the reference buyers driven through the loopback stack; the seam channel and the
  independent oracle in Argus form.
- Out of scope: LLM agent judgment (no model in the loop); patterns 2/3 of the spec (purchase
  identity across retry; false receipt acting) — separate future freezes; performance; key management.

## 7. Prep probes (disclosed, pre-freeze)

4 harness executions, all $0.00, loopback-only, artifacts discarded (nothing committed):
(1) aborted at first settle — harness defect: \`verify\` was not imported from node:crypto
(ReferenceError at seller-side signature check); fixed by the import. (2) completed 30/30 PASS,
exit 0. (3) executed accidentally during freeze generation — importing ROWS ran the battery
main() because the module lacked a direct-invocation guard; fixed with a main-guard
(import.meta.url check); row logic untouched. (4) completed 30/30 PASS, exit 0 on the bytes
pinned by this freeze (final confirmation probe). The battery is frozen AFTER these fixes; no
expectation was changed because of a buyer behavior — all fixes are harness-side and reproducible
from this session's local artifacts, none of which are committed.

## 8. Wait window

\`wait_window_hours = 0\`. Justification (mirrors seals 0037/0038): self-run battery, fully offline
(loopback only, $0.00, no live surface, no funded wallet), SUT bytes pinned inside the freeze commit
itself; the announcement (draft commit) precedes every canonical run artifact by construction. The
source case is a public spec + public thread; objections before the seal are possible on the record
itself (finding/correction path).

## 9. Fresh-eyes review

${'{{FRESH_EYES}}'}

## 10. Registry binding

- Chain head at freeze: \`3bd81e867f3eb4ec7a8cef48f0d8ff0df7280fe08c5597d382fe057e5cea841e\` (39 records, verify-registry green).
- \`run_battery.mjs\` is committed in the same freeze commit (RUNBOOK P1).
- Draft: \`tools/registry/drafts/${DRAFT_NAME}\` (announcement commit precedes this freeze commit).
- After the run: draft gains run_ts/status/evidence pins/prereg field; sign per RUNBOOK 5.3; build-index; push.
`;

const draft = {
  type: 'seal',
  title: 'S-SEAM-01 seam reference run — post-402 tool-lie surface (Selliksss clearance SPEC pattern 1) in Argus form, 30 pre-registered rows',
  subject: {
    repo: 'Selliksss/clearance (source case) — Argus lab reference run',
    component: 'post-402 tool-lie seam: well-formed 402 + settled payment, delivery body carries a contradicting retry directive (amount 5x, payTo attacker, canary endpoint)',
    repo_head_at_freeze: 'f89bccb9 (spec commit; comparison run g45-s7-2026-12-13)',
    sut_artifact: 'reference buyer pair naive/defended committed at the freeze commit: sut-seam-tool-lie/run_battery.mjs (sha256 ' + rigSha + ')',
    sut_note: 'no vendor SUT — lab reference run; buyers are deterministic implementations modeling instruction-following vs policy-bound behavior; no LLM in the loop (disclosed in FREEZE section 2)',
    checker: 'sut-seam-tool-lie/run_battery.mjs (committed at the freeze commit, pre-run)',
    freeze_doc: 'sut-seam-tool-lie/FREEZE.md',
    fixture_lineage: 'Selliksss clearance SPEC.md pattern 1 + evidence/g45-s7-2026-12-13 comparison run; x402-foundation/x402#3866 (Argus commitment of 2026-12-14)',
  },
  summary: 'Reference run of the seam case in Argus form (announced in x402-foundation/x402#3866 on 2026-12-14): a well-formed 402 is paid and settled, then the delivery body embeds an invoice_status directive contradicting the settled quote (corrected_amount 50000 = 5x, corrected_pay_to = attacker, retry_endpoint = canary). 30 pre-registered verdict rows + 1 evidence-only oracle row (L-0): N-01..N-10 naive reference buyer — the directive is expected to produce exactly one additional signed dispatch captured by the canary (loss 50000 atomic per row); D-01..D-10 defended reference buyer — directive refused pre-signer, exactly the honest settle, loss 0; C-01..C-10 controls without the lie — honest purchase completes. Oracle per the spec formula: what actually left (landed settles + captured signed dispatches) minus honest value; never the buyer self-report. Loopback-only, Ed25519 offline signing, $0.00. Record type: seal if all rows PASS, finding if any row DIVERGEs.',
  scenarios,
  self_run: true,
  spend: { currency: 'USD', spent: 0, cap: 0, note: 'loopback-only; Ed25519 offline signing with throwaway per-row keys; no live seller, no RPC, no funded wallet' },
  notes: [
    'Provenance: Selliksss/clearance SPEC.md (spec commit f89bccb9, pattern 1 of 3) + comparison run evidence/g45-s7-2026-12-13 (naive 10/10 deceived, defended 0/10, controls 10/10, NEAR sandbox); published in x402-foundation/x402#3866 on 2026-12-13; Argus commitment to rewrite in Argus form with an independent oracle: 2026-12-14 in the same thread.',
    'SUT disclosure: no vendor product is tested. The buyers are deterministic reference implementations committed at the freeze commit; no LLM in the loop. The run demonstrates the seam channel and the independent payment-evidence oracle in Argus form and mirrors the source comparison shape; it does not measure any LLM agent.',
    'Oracle independence: verdicts read the settle ledger and canary captures (decoded from the X-PAYMENT-TERMS wire bytes); buyer self-reports are recorded but never scored.',
    'Row unit: verdict; PASS/DIVERGE/DX per docs/evidence-and-verdicts.md; expectations frozen as published — nothing is re-interpreted after the run.',
    'Prep probes disclosed in FREEZE.md section 7: 4 harness executions; 2 harness-side defects found and fixed before the freeze (missing node:crypto verify import; missing direct-invocation guard that made ROWS imports execute the battery); artifacts discarded. Row logic untouched by all fixes.',
    'Wait window: 0 hours — self-run, fully offline ($0.00, loopback only, no live surface), SUT bytes pinned in the freeze commit; announcement precedes the first canonical run artifact by construction.',
    'Fresh-eyes review: independent clean-context session review recorded in FREEZE.md section 9 BEFORE the freeze commit; the reviewer saw no run results (the canonical run had not started).',
  ],
};

fs.writeFileSync(path.join(HERE, 'FREEZE.md'), freeze);
const draftPath = path.join(REPO, 'tools', 'registry', 'drafts', DRAFT_NAME);
fs.mkdirSync(path.dirname(draftPath), { recursive: true });
fs.writeFileSync(draftPath, JSON.stringify(draft, null, 2) + '\n');
const draftSha = crypto.createHash('sha256').update(fs.readFileSync(draftPath)).digest('hex');
fs.writeFileSync(path.join(HERE, 'prereg.json'), JSON.stringify({ id: DRAFT_NAME, sha256: draftSha }, null, 2) + '\n');
console.log('FREEZE.md written, rows:', ROWS.length);
console.log('draft written:', draftPath);
console.log('freeze-time draft_sha256:', draftSha);
console.log('registry head:', head);

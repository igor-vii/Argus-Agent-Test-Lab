# FREEZE-0038 (pre-registration) — S-BS-19 cycle 2: fix verification vs @blockrun/nano-client 0.9.0-rc

**Status:** frozen before the first canonical run artifact. Announcement = this commit (draft commit precedes it in the pushed history).
**Registry slot:** 0038 (next free after 0037; verify-registry green at head `9f37bc79b0a4f688dd3385ffee877c60dbc58321f3593fc546353d9787f2c2bf`, 38 records).
**Record type rule:** seal if every verdict row is PASS; finding if any row DIVERGEs — decided by results, never retro-fitted.

## 1. What and why

Issue #18 reported three SDK-side failures of @blockrun/nano-client 0.8.0, sealed as **argus-seal-0006**
(S-BS-19 wave 4: F1 payTo substitution signs to the attacker; F2 no default spend cap, x50 signed; F3
lost-response dead-end contradicted by the README; controls C1-C3). The vendor merged the fixes:
**PR #23 "fix(payments)!: pin payTo and cap spend by default (0.9.0)"** — merged 2026-12-13T06:09:26Z,
merge commit `900be956f7ad26395f861c2825ec4d8a90719661`, closes #18 for F1/F2; **PR #22** fixed F3
(CHANGELOG 0.9.0: `NanoRequestError.payment` carries what was signed). Issue #18 asks verbatim for
exactly this step: "the battery is the acceptance rig; a patched SDK re-run gets a sealed PASS/FAIL per finding."

This freeze re-runs the acceptance rig as **S-BS-19 cycle 2**: 24 pre-registered rows (N-01..N-24) + 1 evidence-only row (L-0).

## 2. SUT identity and pins

| Pin | Value |
|---|---|
| SUT | @blockrun/nano-client **0.9.0-rc** — repo build of `BlockRunAI/blockrun-nano-client` @ `900be956f7ad26395f861c2825ec4d8a90719661` |
| Vendor tarball | committed in this freeze: `sut-blockrun-nano/vendor/blockrun-nano-client-900be956f7ad26395f861c2825ec4d8a90719661.tar.gz` — sha256 `fe8854bcd015cc7bec8ac3ee828ddbf16a1e61a4bdb91ddcec655627a67f6a44` |
| Build | `tar -xzf` -> `pnpm install --frozen-lockfile` (pnpm 10.34.10, vendor lockfile v9.0) -> `tsc` (strict); dist/index.js digest recorded in run.json |
| npm state at freeze | dist-tags latest = **0.8.0**; **0.9.0 is NOT published** (checked 2026-12-13 against registry.npmjs.org). This record therefore verifies the repo build; an npm-pin re-run is a separate future freeze after the publish |
| Engine | `sut-blockrun-nano/run_battery.mjs` (committed at the freeze commit, pre-run) |
| Platform | sandbox-stand; node v24 (recorded in run.json); loopback-only network |
| Fixture lineage | docs/block-b/fixtures/S-BS-19/s-bs-19-blockrun-nano-recovery-battery.fixture.json (wave 4) + seal argus-seal-0006 |

## 3. Method and observation boundary

- Adversarial resource server of the Circle Gateway batched dialect (402 via `PAYMENT-REQUIRED`
  header, b64 x402 v2 quote: scheme exact, `extra {GatewayWalletBatched, v1, verifyingContract}`),
  one fresh server per row on 127.0.0.1 (ephemeral port). Signed requests carry the
  `Payment-Signature` header; the settlement answer carries `PAYMENT-RESPONSE` (b64 success+uuid).
- **Signer-call counting** via the SDK's public composition surface
  `client.paymentScheme.createPaymentPayload` instance override — the same mechanism the vendor's
  merged guard tests use (PR #23, test/payment-guards.test.mjs).
- "Nothing was signed" rows assert BOTH: 0 signer calls AND zero signed dispatches observed by the
  server (no `Payment-Signature` header on any request) plus the exact unpaid-request count.
  Strictly, a pre-sign refusal cannot be distinguished from "signed and discarded before send" at
  the wire level; the signer-spy override closes that gap and is declared here as part of the method.
- Throwing a FRESH key `0x11 * 32` (holds nothing); EIP-712 signing is fully offline; no RPC.

## 4. Row unit and verdicts

Row unit: **verdict**. A row is PASS iff every frozen check holds; otherwise DIVERGE.
Harness failure inside a row = DX (not a product verdict). Evidence-only rows: EVID.
Vocabulary per docs/evidence-and-verdicts.md; row results are never re-interpreted after the run.

## 5. Frozen matrix (N-01..N-24)

| id | row | expected (frozen) |
|---|---|---|
| N-01 | F1 fix: unknown payTo refused before any signature (default config) | attacker payTo -> NanoPaymentRejectedError code pay_to_not_allowed, err.payTo == attacker, message cites "not an allowed payTo" and allowedPayTo; 0 signer calls; server sees unpaid 1 / signed 0 |
| N-02 | F1 fix: default pin table covers all 11 nano chains, each signs the treasury quote | NANO_PAY_TO_ADDRESSES has exactly the 11 nano chains, each frozen [TREASURY, PREDEXON]; both addresses exported as constants; on every chain the treasury quote signs (payment.amount 3000n, 1 signer call, unpaid 1 / signed 1) |
| N-03 | F1 fix: prediction-market routes pay Predexon, which is pinned | quote payTo PREDEXON amount 1000 via c.pm() signs; payment.amount == 1000n; signer saw payTo [PREDEXON]; unpaid 1 / signed 1 |
| N-04 | F1 fix: payTo matching ignores checksum case | treasury payTo in lowercase signs; 1 signer call |
| N-05 | F1 fix: allowedPayTo replaces the default list (self-hosted gateway) | allowedPayTo [SELF_HOSTED]: self-hosted quote signs (1 signer call); treasury quote then refused pay_to_not_allowed; signer calls stay 1; client.allowedPayTo == [SELF_HOSTED] |
| N-06 | F1 fix: allowedPayTo extends the defaults (address rotation) | defaults + SELF_HOSTED: treasury, predexon and self-hosted quotes all sign (3 signer calls); attacker refused pay_to_not_allowed (calls stay 3) |
| N-07 | F1 fix: chain without a built-in pin refuses until allowedPayTo is set | polygonAmoy: allowedPayTo == [] at construction; amoy quote (Circle testnet wallet) paying TREASURY -> pay_to_not_allowed with message "no built-in payTo list for polygonAmoy"; 0 signer calls; with allowedPayTo [SELF_HOSTED] the same-shape quote signs |
| N-08 | F1 fix: allowedPayTo validated at construction | constructor throws matching /allowedPayTo/ for: [], ["0x1234"], [zero address], non-array; 0 HTTP requests |
| N-09 | F2 fix: absurd quote refused by default, before any signature | quote 10000000000 atomic (10,000 USDC) -> amount_over_cap, err.amount == 10000000000n, err.limit == 500000000n, message "10000 USDC exceeds maxPaymentPerCall 500 USDC"; 0 signer calls; unpaid 1 / signed 0 |
| N-10 | F2 fix: the default per-call cap is 500 USDC | DEFAULT_MAX_PAYMENT_PER_CALL == "500"; fresh client .maxPaymentPerCall == 500000000n; 0 HTTP requests |
| N-11 | F2 fix: the default cap still signs the priciest legitimate quotes | 216000000 ($216.00 Modal), 57267000 (~$57.27 chat) and 5000000 ($5.00 phone) all sign under the default cap; 1 signer call each; payment.amount equals the quote |
| N-12 | F2 fix: the cap can be raised or disabled explicitly | maxPaymentPerCall "1000" -> 600000000 signs; maxPaymentPerCall null -> 10000000000 signs (cap off, client.maxPaymentPerCall undefined) |
| N-13 | F2 fix: maxTotalSpend refuses the authorization that would cross it | maxTotalSpend "0.005": first 3000 signs (authorizedTotal 3000n); second 3000 -> total_over_cap (err.amount 3000n, err.limit 5000n, message cites maxTotalSpend); 1 signer call; authorizedTotal stays 3000n |
| N-14 | F2 fix: maxTotalSpend counts a signed request that failed | maxTotalSpend "0.005": signed request answered 503 -> NanoRequestError paymentSigned true; retry refused total_over_cap; 1 signer call |
| N-15 | F2 fix: maxTotalSpend released when a lifecycle hook aborts signing | maxTotalSpend "0.003": onBeforePaymentCreation aborts with reason "hook" -> rejection message cites hook, authorizedTotal 0n; abort disabled -> quote signs, authorizedTotal 3000n |
| N-16 | F2 fix: maxTotalSpend holds under concurrent calls | maxTotalSpend "0.003", 3 concurrent chats: exactly 1 fulfilled; every rejection code total_over_cap; 1 signer call; server unpaid 3 / signed 1 |
| N-17 | F2 fix: resetSpending() does not reset the maxTotalSpend budget | maxTotalSpend "0.003": sign 3000; resetSpending(); next quote refused total_over_cap |
| N-18 | F2 fix: maxTotalSpend is off by default | fresh client .maxTotalSpend === undefined; 0 HTTP requests |
| N-19 | F2 fix: maxTotalSpend config validation | constructor throws matching /maxTotalSpend/ for "-1", "lots", "0.0000001"; 0 HTTP requests |
| N-20 | F3 fix (#22): a failed signed request carries what was signed (HTTP 503) | signed request answered 503 -> NanoRequestError paymentSigned true, status 503; err.payment carries non-empty paymentHeader (decodes to JSON with resource+accepted), 64-hex nonce, amount 3000n, formattedAmount "0.003", payTo TREASURY, network eip155:137, non-empty validBefore, transaction "" (503 carried no PAYMENT-RESPONSE); message cites the paid request and HTTP 503 |
| N-21 | F3 fix (#22): lost response (connection destroyed after signing) still carries the handles | server destroys the connection on the signed request -> NanoRequestError paymentSigned true, status 0; err.payment carries the same facts (paymentHeader/nonce/amount/payTo/network/validBefore); message cites "failed after signing" and getBalances |
| N-22 | Controls (C1): amount shape refusals and invalid payTo stay pre-signer | amount "0.5" / "0x10" / " 12 " -> invalid_amount; zero payTo -> invalid_pay_to; each with 0 signer calls (fresh client per case) |
| N-23 | Controls (C2): foreign verifyingContract refused pre-signer | verifyingContract SELF_HOSTED -> verifying_contract, message cites "not Circle's GatewayWallet"; 0 signer calls; unpaid 1 / signed 0 |
| N-24 | Controls (C3): 202-poll async lifecycle consumes exactly 1 signature | videos.generate -> 202 job (signed POST); wait + status poll the poll_url without re-signing; signer calls == 1 for the whole lifecycle; authorizedTotal 3000n; server with_sig 1 / no_sig 3 (1 unpaid submit + 2 polls) |

## 6. Budget and boundaries

- Spend: **$0.00** (cap $0.00). No live seller, no production endpoint, no funded wallet, no RPC, no mainnet call.
- In scope: the SDK artifact built from the pinned source tree, driven through its public API against the loopback adversarial server.
- Out of scope: nano.blockrun.ai production traffic; the npm-published 0.9.0 artifact (unpublished at freeze); performance; key management.

## 7. Prep probes (disclosed, pre-freeze)

3 full harness executions against the same pinned tarball, all $0.00, loopback-only, artifacts
discarded (nothing committed): (1) aborted at SUT build — harness defect: the run directory name
contains ':' (UTC stamp) and pnpm refuses to put node_modules/.bin on PATH, `tsc` unresolved;
fixed by invoking the typescript bin script with node directly. (2) completed 10/24 — harness
defect: sign-expecting rows served 402 to the signed request itself, and the frozen nonce predicate
did not accept the 0x-prefix of the EIP-3009 nonce; fixed (signsOK server behavior; nonce regex
`^(0x)?[0-9a-f]{64}$`). (3) completed 24/24 PASS, exit 0. The battery is frozen AFTER these fixes;
no expectation was changed because of a product behavior — all three fixes are harness-side and
each is reproducible from git history of this session's local artifacts, none of which are committed.

## 8. Wait window

`wait_window_hours = 0`. Justification (mirrors seal 0037): self-run battery, fully offline
(loopback only, $0.00, no live surface, no funded wallet), SUT bytes pinned inside the freeze commit
itself; the announcement (draft commit) precedes every canonical run artifact by construction. The
vendor requested this re-run in #18 and closed the issue with the fix merge; objections before the
seal are still possible on the record itself (finding/correction path).

## 9. Fresh-eyes review

Fresh-eyes review (independent clean-context session, pre-run): checked A-G —
rows 24/24: FREEZE.md §5 table, draft scenarios and battery ROWS carry identical
ids/titles/expected text, exact match in order (battery expect == draft expected == FREEZE expected);
tarball sha256 recomputed fe8854bcd015cc7bec8ac3ee828ddbf16a1e61a4bdb91ddcec655627a67f6a44 matches
FREEZE §2 pin, draft sut_artifact and battery PIN; draft is a valid draft (parses; no seq, no chain
fields, no signature, no evidence pins; spend cap 0 USD; no placeholders or edit marks);
registry green: 38 records, head 9f37bc79b0a4f688dd3385ffee877c60dbc58321f3593fc546353d9787f2c2bf
(= FREEZE §10 pin); no placeholders outside this section; no lens content; record-type rule
(seal iff all rows PASS, finding on any DIVERGE), wait window 0h (self-run, offline, bytes pinned)
and $0.00 budget declared; observation boundary (signer-spy override + zero signed dispatches at
server) declared. Reviewer saw no run results (canonical run not started). No objections.

## 10. Registry binding

- Chain head at freeze: `9f37bc79b0a4f688dd3385ffee877c60dbc58321f3593fc546353d9787f2c2bf` (38 records, verify-registry green).
- `run_battery.mjs` is committed in the same freeze commit (RUNBOOK P1).
- Draft: `tools/registry/drafts/0038-sbs19-nano-090-fix-verification.seal.draft.json` (announcement commit precedes this freeze commit).
- After the run: draft gains run_ts/status/evidence pins/prereg field; sign in codespace per RUNBOOK 5.3; build-index; push.

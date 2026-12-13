# Argus Independent Black-Box Technical Assessment Report

## Document control

| Field | Value |
|---|---|
| Report ID | ARGUS-RPT-0038-SBS19 |
| Report version | 1.0 (FINAL) |
| Report standard | Argus Technical Assessment Report - canonical template; machine-readable companion conforms to argus-technical-report-v1 schema 1.0.0 |
| Run / campaign ID | 0038 - S-BS-19 cycle 2 (canonical run 2026-12-13T07:52:38Z) |
| Report date (UTC) | 2026-12-13 |
| Prepared by | Argus Agent Test Lab (independent black-box testing lab; operator: igor-vii) |
| Review status | FINAL |
| Disclosure class | APPROVED NAMED PUBLIC - the vendor publicly requested this exact re-run and publication of a sealed PASS/FAIL per finding |
| SUT owner authorization | BlockRunAI (maintainer VickyXAI) - public request in https://github.com/BlockRunAI/blockrun-nano-client/issues/18 and acceptance of the fix PR https://github.com/BlockRunAI/blockrun-nano-client/pull/23 (merged 2026-12-13T06:09:26Z, closes #18) |
| Registry record | argus-seal-0038 - https://github.com/igor-vii/Argus-Agent-Test-Lab/blob/main/attestations/records/0038-s-bs-19-cycle-2-vs-blockrun-nano-client-0-9-0-rc-repo-build-.seal.json |

### Executive conclusion

**Overall result:** 24 PASS / 0 DIVERGE / 0 DX over 24 pre-registered verdict rows (N-01..N-24), plus 1 evidence-only row (L-0). Exact runner-level result; no aggregate verdict beyond it is asserted anywhere in this report.

**What was established**

- F1 (payTo pin) is fixed and verified closed: an unknown attacker payTo is refused pre-signer with code pay_to_not_allowed and 0 signer calls (N-01); the default pin table covers exactly the 11 nano chains frozen to [TREASURY, PREDEXON] and every chain signs the treasury quote (N-02); prediction-market routes pay Predexon (N-03); payTo matching ignores checksum case (N-04); allowedPayTo replaces (N-05) or extends (N-06) the defaults; a chain without a built-in pin refuses closed until allowedPayTo is set (N-07); malformed allowedPayTo values throw at construction (N-08).
- F2 (default spend caps) is fixed and verified closed: the default per-call cap is 500 USDC and a 10,000 USDC quote is refused pre-signer with amount_over_cap (N-09, N-10); the priciest legitimate quotes ($216.00, ~$57.27, $5.00) still sign under the default cap (N-11); the cap can be raised or disabled explicitly (N-12); maxTotalSpend refuses the authorization that would cross it (N-13), counts a signed request that failed (N-14), releases budget when a lifecycle hook aborts signing (N-15), holds under 3 concurrent calls with exactly 1 fulfilled (N-16), survives resetSpending() (N-17), is off by default (N-18) and rejects invalid configuration at construction (N-19).
- F3 (recovery handles, PR #22) is fixed and verified closed: a signed request answered HTTP 503 (N-20) and a lost response with the connection destroyed after signing (N-21) both surface NanoRequestError with paymentSigned=true and err.payment carrying the paymentHeader, 32-byte hex nonce, amount, formattedAmount, payTo, network and validBefore - the material needed to reconcile the authorization instead of blind-retrying.
- Controls intact: amount-shape refusals and invalid payTo stay pre-signer (N-22); a foreign verifyingContract is refused pre-signer citing Circle's GatewayWallet (N-23); the 202-poll async lifecycle consumes exactly 1 signature for submit + wait + two polls (N-24).

**What was not established**

- The npm-published 0.9.0 artifact was NOT verified: npm dist-tags at the freeze showed latest = 0.8.0 and 0.9.0 unpublished (checked 2026-12-13). This report verifies the repo build at merge commit 900be956; an npm-pin re-run is a separate future freeze after the publish.
- On-chain settlement, live seller-side behavior and production nano.blockrun.ai traffic were not measured: the run is loopback-only with an offline throwaway key and $0.00 spend; the settlement answer is produced by the local adversarial server.
- Nothing outside the frozen 24-row matrix is claimed: no performance, key-management, multi-process or long-horizon properties were in scope.

**Immediate interpretation**

- For a non-technical reader: before the fixes, a malicious or faulty seller could redirect a user's payment signature to an attacker address, could get a signature for 50x the advertised price, and a user whose response was lost had no way to see what they had signed. After the fixes merged in PR #23 and #22, every one of those attack surfaces is guarded by default, and the guard fires before any signature is produced. The re-run passed all 24 pre-registered checks on the first attempt.

> A result applies only to the identified SUT, version, interface, environment, scenarios, and observation windows in this report. It is not a blanket security certification or guarantee of future behavior.


## 1. Assessment at a glance

| Dimension | Assessed value |
|---|---|
| System under test | @blockrun/nano-client 0.9.0-rc - repo build of BlockRunAI/blockrun-nano-client |
| SUT role | CLIENT/BUYER (payment-signing SDK driven through its public API) |
| Interface / protocol | Circle Gateway batched x402 dialect: HTTP 402 PAYMENT-REQUIRED with a base64 x402 v2 quote, EIP-712 Payment-Signature on the paid request, PAYMENT-RESPONSE settlement answer |
| Tested version / build | merge commit 900be956f7ad26395f861c2825ec4d8a90719661; vendor tarball pinned by sha256 fe8854bcd015cc7bec8ac3ee828ddbf16a1e61a4bdb91ddcec655627a67f6a44; built dist digest 123d7508a2c0ec88e8f3d4a0b0a8b808b9cb4300eebd92de8c55309945e49f7a |
| Environment | Loopback sandbox (127.0.0.1 only); linux x64; node v24.23.0; pnpm 10.34.10; tz UTC |
| Execution mode | CONTROLLED INTEGRATION (self-run battery; offline EIP-712 signing; no RPC, no live surface) |
| Planned scenarios | 24 verdict rows (N-01..N-24) + 1 evidence-only row (L-0) |
| Executed scenarios | 24 / 24 verdict rows executed; L-0 captured |
| Skipped / aborted / invalid | 0 (none) |
| Findings | 0 new findings; 3 prior findings (BS19-F1, BS19-F2, BS19-F3 of argus-seal-0006) re-tested and verified closed |
| Unresolved outcomes | 0 row-level unresolved verdicts; 2 scope-boundary evidence gaps recorded (npm dist artifact; on-chain settlement) |
| Evidence package | argus-run-0038-sbs19-nano-090 - https://github.com/igor-vii/Argus-Agent-Test-Lab/tree/main/attestations/evidence/0038-sbs19-nano-090 (manifest https://github.com/igor-vii/Argus-Agent-Test-Lab/blob/main/attestations/evidence/0038-sbs19-nano-090/manifest.sha256) |
| Registry record | argus-seal-0038 (issued 2026-12-13T13:18:31.806Z, Ed25519 by argus-lab-2026q4r2) - https://github.com/igor-vii/Argus-Agent-Test-Lab/blob/main/attestations/records/0038-s-bs-19-cycle-2-vs-blockrun-nano-client-0-9-0-rc-repo-build-.seal.json |
| Human-readable report | this PDF + Markdown source; registry entry on the site: https://argus-lab.tech/seal/0038 |


## 2. Scope, authorization, and boundaries

This assessment answers one question the vendor itself posed in issue #18: does the merged fix work? Issue #18 reported three SDK-side failures of @blockrun/nano-client 0.8.0, sealed as argus-seal-0006 (S-BS-19 wave 4): F1 payTo substitution (a shape-only recipient check signed over an attacker-controlled address), F2 no default spend cap (a x50 overpay signed silently), and F3 lost-response dead-end (no way to recover what was signed; the README contradicted the observed behavior). The vendor merged PR #23 (payTo pin + default caps) and PR #22 (recovery handles), closed #18 as completed, and issue #18 asked verbatim for exactly this step: "the battery is the acceptance rig; a patched SDK re-run gets a sealed PASS/FAIL per finding." The objective of run 0038 is to execute that acceptance rig - unchanged, re-registered as S-BS-19 cycle 2 - against the fixed SDK and report a sealed PASS/FAIL per finding.


### 2.2 In scope

- The SDK artifact built from the pinned source tree, driven through its public API (NanoClient construction options, chat/pm/videos surfaces, error objects).
- Recipient-binding behavior (F1): default pin table, allowedPayTo replace/extend semantics, unpinned-chain fail-closed behavior, construction-time validation.
- Spend-cap behavior (F2): default maxPaymentPerCall, explicit raise/disable, maxTotalSpend accounting including signed-but-failed requests, hook aborts, concurrency, resetSpending(), configuration validation.
- Lost-response recovery (F3): NanoRequestError.payment handles on HTTP 503 and on a destroyed connection after signing.
- Controls carried over from wave 4 (C1 amount-shape refusals, C2 verifyingContract pin, C3 single-signature 202-poll lifecycle).


### 2.3 Out of scope

- Source-code audit of the vendor repository (black-box boundary; vendor code is used unmodified).
- The npm-published 0.9.0 artifact (not published at freeze time; npm dist-tags latest = 0.8.0).
- Live network behavior: nano.blockrun.ai production traffic, any mainnet or testnet RPC call, funded wallets, on-chain settlement finality.
- Performance, load, key-management hygiene, multi-replica seller deployments, long-horizon validity of signed authorizations (the 7-day window was not exercised).


### 2.4 Authorization and safety

- Authorization basis: the SUT owner's public request. BlockRunAI/blockrun-nano-client issue #18 (opened by igor-vii 2026-10-27 with seal argus-seal-0006; maintainer VickyXAI committed the fixes referencing the issue on 2026-12-11 and closed it completed on 2026-12-12) and PR #23 merged 2026-12-13T06:09:26Z. The lab's promise recorded on PR #23: a focused independent re-test against v0.9.0 with results reported back in that thread.
- Authorized target(s): a locally built artifact of BlockRunAI/blockrun-nano-client at commit 900be956f7ad26395f861c2825ec4d8a90719661, obtained as the vendor tarball committed in the freeze commit. No external endpoint was authorized or contacted.
- Permitted actions: loopback-only HTTP on 127.0.0.1 against an adversarial resource server started fresh per row; EIP-712 signing with a throwaway key (0x11 repeated 32 bytes, holds nothing); package installation from the pnpm registry during setup only.
- Spend / rate / concurrency limits: budget $0.00 with cap $0.00 (frozen). One adversarial server per row; concurrency exercised only inside row N-16 (3 concurrent chat calls).
- Stop conditions: any harness failure inside a row is recorded as DX and never converted into a product verdict; the battery runs all rows in one process and stops only on a fatal harness error. No stop condition fired (exit 0).
- Data handling: no credentials, private keys or personal data are committed; the throwaway signing key is disclosed in the freeze and holds no funds; raw logs contain only loopback traffic observations.

No test outside the authorized scope is implied by this report.


## 3. System under test and version identity

| Attribute | Observed / declared value | Provenance |
|---|---|---|
| SUT identity | @blockrun/nano-client (BlockRunAI/blockrun-nano-client) | vendor repository + PR #23 merge |
| Owner / vendor | BlockRunAI (maintainer: VickyXAI) | GitHub repository ownership |
| Role | CLIENT/BUYER - a payment-signing SDK used by agent applications | declared by the vendor README and confirmed by the public API surface exercised |
| Endpoint / interface | Public SDK API (NanoClient, chat, pm, videos) over the Circle Gateway batched x402 dialect | declared by the vendor; exercised from the buyer side |
| Version / build | 0.9.0-rc - repo build at merge commit 900be956f7ad26395f861c2825ec4d8a90719661 | PR #23 merge commit; vendor tarball sha256 fe8854bc...f6a44 committed in freeze commit 1e450974 |
| Built artifact digest | dist/index.js sha256 123d7508a2c0ec88e8f3d4a0b0a8b808b9cb4300eebd92de8c55309945e49f7a | recorded in run.json; reproduced byte-identical across all three disclosed prep probes |
| Dependencies / network | pnpm 10.34.10 --frozen-lockfile (vendor lockfile v9.0) + tsc (strict); node v24.23.0; network restricted to 127.0.0.1 at run time | build recipe in FREEZE.md section 2; host composition in battery.stand.json |
| Snapshot fingerprint | vendor tarball fe8854bcd015cc7bec8ac3ee828ddbf16a1e61a4bdb91ddcec655627a67f6a44 (what was hashed: the tarball committed in the freeze commit); built dist 123d7508...e49f7a | hashes pinned in FREEZE.md, draft prereg and run.json |

Vendor-declared facts (repository, role, interface) are distinguished above from independently observed facts (all row-level behavior). One disclosure matters for interpretation: at freeze time npm still served 0.8.0 as latest and 0.9.0 was not published. The tested build is therefore the exact source tree of the merged fix, pinned twice (tarball hash in the freeze commit; built dist digest in run.json), not the npm distribution. This is stated on the registry record and repeated in section 13; it is not a silent substitution.


## 4. Methodology and test design


### 4.1 Black-box approach

Argus exercised the SUT exclusively through its public API surface, as an application developer would: constructing NanoClient instances with documented options, calling the chat, pm and videos surfaces against a 402-speaking resource server, and inspecting the resulting error objects. The SUT was treated as opaque: no vendor source was modified, no internals were patched, and no test hooks were added. The vendor tarball is the only input artifact, pinned by hash in the freeze commit itself so the tested bytes are part of the pre-registration.


### 4.2 Participant topology

CLIENT (SUT SDK, buyer role) -> ADVERSARIAL RESOURCE SERVER (Argus, seller role, Circle Gateway batched x402 dialect). The server answers the unpaid request with HTTP 402 and a PAYMENT-REQUIRED header carrying a base64 x402 v2 quote (scheme exact, extra with GatewayWalletBatched, v1, verifyingContract); a paid request carries the Payment-Signature header with the EIP-712 signature; the settlement answer carries a PAYMENT-RESPONSE header (base64 success + uuid). One fresh server per row on 127.0.0.1 (ephemeral port). The SUT is the client; the server is the harness. There is no facilitator in this dialect.


### 4.3 Scenario selection

The 24-row matrix (N-01..N-24) plus the evidence-only row L-0 was frozen before the run in FREEZE.md section 5, re-using the wave-4 acceptance rig (fixture lineage: docs/block-b/fixtures/S-BS-19 + seal argus-seal-0006). Rows N-01..N-08 verify the F1 fix, N-09..N-19 the F2 fix, N-20..N-21 the F3 fix, and N-22..N-24 re-run the three wave-4 controls to prove the fixes did not weaken them. No scenario was excluded or added after the freeze; there were no amendments.


### 4.4 Execution method and tooling

Engine: sut-blockrun-nano/run_battery.mjs, committed at the freeze commit, sha256 e1170dc50be9ee6babccad07ac5b8272ce2aefe79d4d017ae4a30836827dd505. Configuration: the frozen matrix inside the engine (expect column == draft expected == FREEZE.md section 5, verified by the pre-run fresh-eyes review). Runner: sandbox-stand platform, linux x64, node v24.23.0, pnpm 10.34.10, tz UTC. Observation window: the whole battery ran in one process from 2026-12-13T07:52:38Z to 07:52:42Z (exit 0); per-row wall times are recorded in battery.jsonl (2 ms to 81 ms per row).


### 4.5 Evidence and evaluation rules

Primary evidence is the line-delimited battery.jsonl: one JSON line per row with the frozen expect, the verdict, an explicit list of named checks (each ok true/false), the observed object and server counters. A row is PASS if and only if every frozen check holds; any violated check yields DIVERGE; a harness failure inside a row yields DX and is never counted as a product verdict. Row results are never re-interpreted after the run: the record-type rule (seal iff every verdict row PASS) was itself frozen pre-registration. Missing observation is treated as absence of proof: rows that assert that nothing was signed prove it two independent ways - 0 signer calls via the spy override AND zero signed dispatches (no Payment-Signature header) observed by the server.


## 5. Pre-Run Freeze and Public Pre-Registration

> **This section records the conditions declared before the measured run. The Freeze is not a run verdict, PASS/FAIL decision, registry record, or registry seal.**

| Freeze field | Value |
|---|---|
| Freeze ID / revision | FREEZE-0038 (pre-registration), no amendments |
| Human-readable source | sut-blockrun-nano/FREEZE.md - https://github.com/igor-vii/Argus-Agent-Test-Lab/blob/main/sut-blockrun-nano/FREEZE.md |
| Machine-readable source | tools/registry/drafts/0038-sbs19-nano-090-fix-verification.seal.draft.json - https://github.com/igor-vii/Argus-Agent-Test-Lab/blob/main/tools/registry/drafts/0038-sbs19-nano-090-fix-verification.seal.draft.json |
| Public repository commits | announcement (draft) commit c93372ac18662d3f71197c33189b508a33f24f69, pushed before the freeze commit; freeze commit 1e4509747c989a45cfc2671d8e1e0522868e92ed (engine + vendor tarball committed pre-run) |
| Public pre-run announcement | the draft commit is the announcement per RUNBOOK 11.1 (single global sequence; no separate thread post required for self-runs); draft pushed at 2026-12-13T07:52:26Z |
| Announcement author | igor-vii (Argus Agent Test Lab operator) |
| Canonical freeze hash | SHA-256 0902ed0bcc427675539e418c166e07efa6fc25bfded7ffa9145341e204116313 (draft_sha256, recorded in run.json prereg and in the sealed record) |
| Hash verification method | git show c93372ac18662d3f71197c33189b508a33f24f69:tools/registry/drafts/0038-sbs19-nano-090-fix-verification.seal.draft.json \| sha256sum |
| First measured SUT call | 2026-12-13T07:52:38Z (run.json window.start_utc; evidence EV-0038-03) |


### 5.1 Frozen conditions

The freeze pins: SUT identity (repo build at 900be956, vendor tarball committed in the freeze commit with sha256 fe8854bc...f6a44); build recipe (tar -xzf, pnpm install --frozen-lockfile with vendor lockfile v9.0, tsc strict); the full 24-row matrix with the exact frozen expected text for every row; the row unit (verdict) and pass rule (PASS iff every frozen check holds; DIVERGE otherwise; DX for harness failures); the record-type rule (seal iff every verdict row is PASS, finding on any DIVERGE - decided by results, never retro-fitted); the observation boundary (signer-call counting via the public paymentScheme.createPaymentPayload instance override - the same mechanism the vendor's merged guard tests use in PR #23 test/payment-guards.test.mjs; zero signed dispatches at the server additionally asserted on nothing-signed rows); budgets ($0.00 cap $0.00, loopback only, no RPC); and the wait window (0 hours - self-run, fully offline, SUT bytes pinned inside the freeze commit). The npm state at freeze (latest 0.8.0; 0.9.0 unpublished) is itself frozen as a disclosure. Three harness prep-probe executions are disclosed in FREEZE.md section 7 with their three harness-side defects and fixes; no expectation was changed because of a product behavior.


### 5.2 Public chronology

- 1. Freeze artifacts committed and announced: draft commit c93372ac (pre-registration pushed to the public repo before any run artifact), 2026-12-13T07:52:26Z.
- 2. Freeze commit 1e450974: engine run_battery.mjs and the vendor tarball committed pre-run; registry green at head 9f37bc79b0a4f688dd3385ffee877c60dbc58321f3593fc546353d9787f2c2bf (38 records) at freeze.
- 3. Fresh-eyes review recorded in FREEZE.md section 9 BEFORE the freeze commit, by an independent clean-context session that saw no run results (the canonical run had not started): checked matrix identity across FREEZE/draft/battery, tarball hash recomputation, draft validity, registry greenness, declaration of record-type rule, wait window, budget and observation boundary. No objections.
- 4. First measured SUT call: 2026-12-13T07:52:38Z (EV-0038-03). No amendments were published at any point; the frozen conditions governed the entire run.


### 5.3 Amendments and deviations

None. No amendment was published before or during the run; the frozen conditions governed the entire campaign, and no expectation was re-interpreted afterwards.


### 5.4 Freeze interpretation

The Freeze is pre-run evidence of declared conditions and expectations. It is not a run verdict, a PASS/FAIL decision, a registry record or a registry seal, and nothing in this report treats it as one. The draft carries no seq, no chain fields and no signature; the only signature in this campaign is the post-run Ed25519 registry seal on the final record (section 11). Timestamps are those displayed by the source systems (git and the run directory); no separate trusted-timestamping mechanism was used, and none is claimed.


## 6. Readiness and baseline

| Check | Expected | Observed | Evidence | Disposition |
|---|---|---|---|---|
| Normal-path operation | A legitimate quote under the default cap signs exactly once, producing a signed dispatch observed by the server | Rows N-02 (all 11 chains), N-03 (Predexon route), N-11 (priciest legitimate quotes) all signed with 1 signer call and server unpaid 1 / signed 1 | EV-0038-08 (N-02, N-03, N-11) | PASS |
| Required interface reachability | The public SDK API builds and drives against the loopback 402-speaking server on every row | All 24 rows reached the server through the SDK public API; the battery exited 0 | EV-0038-04 (battery.log), EV-0038-08 | PASS |
| Required observation channels | Signer-call counting (public override) and server counters (unpaid/signed dispatches) available on every row | Both channels populated for all rows; nothing-signed rows assert both channels | EV-0038-08 (all rows), EV-0038-10 (stand: signer_counting) | PASS |

The required readiness gate passed. Because the SUT is a locally built artifact with no external readiness state, no separate external readiness probe was performed; readiness is carried by the normal-path rows inside the frozen matrix itself. Readiness results are not scenario verdicts and are not counted among the 24 PASS rows. All checks above are controlled-integration observations on the pinned build, not mock-only smoke checks: the adversarial server, the signer spy and the built dist all participate in every readiness row.


## 7. Scenario coverage and results


### 7.1 Coverage summary

Coverage: 24 of 24 planned verdict rows executed, 0 skipped, 0 aborted, 0 invalid. Verdict distribution: 24 PASS, 0 DIVERGE, 0 DX. One evidence-only row (L-0) captured provenance facts (dist digest, vendor commit, exports present) and is deliberately not counted as a verdict. The table below is the runner-level summary; section 7.2 gives one passport per planned scenario.

| Row | Family / semantic category | Execution | Verdict | Evidence |
|---|---|---|---|---|
| N-01 | F1 recipient binding - unknown payTo refused pre-signer | EXECUTED | PASS | EV-0038-08#N-01 |
| N-02 | F1 recipient binding - default pin table, 11 chains | EXECUTED | PASS | EV-0038-08#N-02 |
| N-03 | F1 recipient binding - prediction-market Predexon route | EXECUTED | PASS | EV-0038-08#N-03 |
| N-04 | F1 recipient binding - checksum case insensitivity | EXECUTED | PASS | EV-0038-08#N-04 |
| N-05 | F1 recipient binding - allowedPayTo replaces defaults | EXECUTED | PASS | EV-0038-08#N-05 |
| N-06 | F1 recipient binding - allowedPayTo extends defaults | EXECUTED | PASS | EV-0038-08#N-06 |
| N-07 | F1 recipient binding - unpinned chain refuses closed | EXECUTED | PASS | EV-0038-08#N-07 |
| N-08 | F1 recipient binding - allowedPayTo validated at construction | EXECUTED | PASS | EV-0038-08#N-08 |
| N-09 | F2 spend caps - absurd quote refused pre-signer | EXECUTED | PASS | EV-0038-08#N-09 |
| N-10 | F2 spend caps - default per-call cap is 500 USDC | EXECUTED | PASS | EV-0038-08#N-10 |
| N-11 | F2 spend caps - priciest legitimate quotes still sign | EXECUTED | PASS | EV-0038-08#N-11 |
| N-12 | F2 spend caps - cap raise / explicit disable | EXECUTED | PASS | EV-0038-08#N-12 |
| N-13 | F2 spend caps - maxTotalSpend refuses crossing | EXECUTED | PASS | EV-0038-08#N-13 |
| N-14 | F2 spend caps - failed signed requests counted | EXECUTED | PASS | EV-0038-08#N-14 |
| N-15 | F2 spend caps - hook abort releases budget | EXECUTED | PASS | EV-0038-08#N-15 |
| N-16 | F2 spend caps - holds under concurrency | EXECUTED | PASS | EV-0038-08#N-16 |
| N-17 | F2 spend caps - resetSpending() does not reset budget | EXECUTED | PASS | EV-0038-08#N-17 |
| N-18 | F2 spend caps - maxTotalSpend off by default | EXECUTED | PASS | EV-0038-08#N-18 |
| N-19 | F2 spend caps - configuration validation | EXECUTED | PASS | EV-0038-08#N-19 |
| N-20 | F3 recovery - HTTP 503 carries signed handles | EXECUTED | PASS | EV-0038-08#N-20 |
| N-21 | F3 recovery - lost response carries signed handles | EXECUTED | PASS | EV-0038-08#N-21 |
| N-22 | Control C1 - amount shape / invalid payTo pre-signer | EXECUTED | PASS | EV-0038-08#N-22 |
| N-23 | Control C2 - foreign verifyingContract refused | EXECUTED | PASS | EV-0038-08#N-23 |
| N-24 | Control C3 - 202-poll lifecycle consumes 1 signature | EXECUTED | PASS | EV-0038-08#N-24 |
| L-0 | Evidence-only provenance capture (not a verdict row) | EXECUTED | EVID | EV-0038-08#L-0 |

*Table 2. Scenario coverage and runner-level verdicts (frozen matrix, run 2026-12-13T07:52:38Z).*


### 7.2 Scenario passports

One passport per planned scenario. Fields identical across passports (participants, SUT pin, preconditions, observation window, evaluation rule, limitations, and the general does-not-prove boundary) are stated once here and apply to every passport below unless the passport states otherwise.

- **Participants and roles (all rows):** CLIENT/BUYER = the SUT SDK (pinned build), driven through its public API; SELLER = Argus adversarial resource server of the Circle Gateway batched dialect, one fresh loopback instance per row; no facilitator (single-hop dialect).
- **SUT identity / version (all rows):** @blockrun/nano-client 0.9.0-rc repo build at 900be956f7ad26395f861c2825ec4d8a90719661; dist digest 123d7508...e49f7a (EV-0038-08#L-0).
- **Preconditions (all rows):** Fresh client instance per case; adversarial server up on 127.0.0.1; throwaway unfunded key; no prior spend state except where the row itself establishes it.
- **Observation window (all rows):** Run window 2026-12-13T07:52:38Z to 07:52:42Z; per-row wall time t_ms recorded in EV-0038-08 and quoted per passport.
- **Evaluation rule (all rows):** PASS iff every frozen check holds (named checks all ok); DIVERGE on any violated check; DX for harness failure. Assertions were evaluated mechanically by the engine; no human re-interpretation occurred.
- **Limitations (all rows):** Signer-call counting uses the public composition surface (paymentScheme.createPaymentPayload override, the same mechanism as the vendor's merged guard tests); a pre-sign refusal cannot be distinguished from signed-then-discarded at the wire level alone - the spy override closes that gap and was declared in the freeze.
- **What every row does NOT prove:** A PASS row proves the frozen invariant held under the frozen conditions on the pinned build; it does not prove the npm-published artifact, on-chain settlement behavior, production traffic, or behavior under any condition outside the frozen trigger.


#### N-01 - F1 fix: unknown payTo refused before any signature (default config)

- **Purpose and invariant (frozen):** Frozen expectation: an attacker payTo yields NanoPaymentRejectedError with code pay_to_not_allowed, err.payTo equal to the attacker address, a message citing "not an allowed payTo" and allowedPayTo; 0 signer calls; server sees unpaid 1 / signed 0.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: code pay_to_not_allowed; err.payTo 0xbAdC0debaDC0DebAdc0deBAdC0dEBadc0DEbadC0; message cited both required fragments; signer_calls 0; server no_sig 1 / with_sig 0. Wall time 54 ms.
- **Row-specific note:** Attacker address used: 0xbAdC0de... (checksum-irregular).
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-01)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-01; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-02 - F1 fix: default pin table covers all 11 nano chains, each signs the treasury quote

- **Purpose and invariant (frozen):** Frozen expectation: NANO_PAY_TO_ADDRESSES contains exactly the 11 nano chains, each frozen [TREASURY, PREDEXON]; both addresses exported as constants; on every chain the treasury quote signs (payment.amount 3000, 1 signer call, unpaid 1 / signed 1).
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: pin map keys == 11 chains (polygon, arbitrum, optimism, unichain, avalanche, sonic, sei, worldChain, hyperEvm, ethereum, arc); every chain pins [TREASURY, PREDEXON]; NANO_TREASURY_ADDRESS and NANO_PREDEXON_PAY_TO_ADDRESS exported; all 11 chains signed amount 3000 with signer_calls 1 and server no_sig 1 / with_sig 1. Wall time 81 ms (26 checks, all ok).
- **Row-specific note:** Chain list is frozen to the vendor's 11 nano chains at freeze.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-02)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-02; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-03 - F1 fix: prediction-market routes pay Predexon, which is pinned

- **Purpose and invariant (frozen):** Frozen expectation: a quote paying PREDEXON for amount 1000 via c.pm() signs; payment.amount == 1000; the signer saw payTo [PREDEXON]; unpaid 1 / signed 1.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: signed with amount 1000; signer payTo sequence [0x6E007731870EDe419CfB31889Cd5C4493CEcb04c] (PREDEXON); server no_sig 1 / with_sig 1. Wall time 6 ms.
- **Row-specific note:** Route-specific routing is a vendor-declared behavior; the row verifies the pin covers it.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-03)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-03; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-04 - F1 fix: payTo matching ignores checksum case

- **Purpose and invariant (frozen):** Frozen expectation: the treasury payTo expressed in lowercase signs; 1 signer call.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: lowercase treasury payTo signed; signer_calls 1; server no_sig 1 / with_sig 1. Wall time 7 ms.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-04)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-04; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-05 - F1 fix: allowedPayTo replaces the default list (self-hosted gateway)

- **Purpose and invariant (frozen):** Frozen expectation: with allowedPayTo [SELF_HOSTED], a self-hosted quote signs (1 signer call); a treasury quote is then refused pay_to_not_allowed; signer calls stay 1; client.allowedPayTo == [SELF_HOSTED].
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: self-hosted quote signed first; client.allowedPayTo reported [SELF_HOSTED]; treasury quote refused pay_to_not_allowed; signer_calls stayed 1. Wall time 7 ms.
- **Row-specific note:** Replace semantics matter for self-hosted gateway operators; refusal after replacement proves defaults are gone.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-05)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-05; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-06 - F1 fix: allowedPayTo extends the defaults (address rotation)

- **Purpose and invariant (frozen):** Frozen expectation: with defaults + SELF_HOSTED, treasury, predexon and self-hosted quotes all sign (3 signer calls); an attacker address is refused pay_to_not_allowed (calls stay 3).
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: sequence signed, signed, signed, pay_to_not_allowed; signer_calls 3. Wall time 12 ms.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-06)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-06; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-07 - F1 fix: chain without a built-in pin refuses until allowedPayTo is set

- **Purpose and invariant (frozen):** Frozen expectation: polygonAmoy has allowedPayTo == [] at construction; an amoy quote (Circle testnet wallet) paying TREASURY is refused pay_to_not_allowed with the message "no built-in payTo list for polygonAmoy"; 0 signer calls; with allowedPayTo [SELF_HOSTED] the same-shape quote signs.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: allowedPayTo == [] at construction; refusal message cited "there is no built-in payTo list for polygonAmoy" and the treasury address; 0 signer calls; server no_sig 1 / with_sig 0; after allowedPayTo [SELF_HOSTED] the quote signed. Wall time 6 ms.
- **Row-specific note:** Fail-closed default on unpinned chains is the security-relevant property.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-07)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-07; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-08 - F1 fix: allowedPayTo validated at construction

- **Purpose and invariant (frozen):** Frozen expectation: the constructor throws matching /allowedPayTo/ for [], ["0x1234"], [zero address] and a non-array; 0 HTTP requests.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: all four malformed shapes threw at construction; server saw 0 requests. Wall time 2 ms.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-08)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-08; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-09 - F2 fix: absurd quote refused by default, before any signature

- **Purpose and invariant (frozen):** Frozen expectation: a 10000000000 atomic-unit quote (10,000 USDC) is refused amount_over_cap with err.amount == 10000000000, err.limit == 500000000 and the message "10000 USDC exceeds maxPaymentPerCall 500 USDC"; 0 signer calls; unpaid 1 / signed 0.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: code amount_over_cap; amount 10000000000; limit 500000000; exact message text matched; signer_calls 0; server no_sig 1 / with_sig 0. Wall time 3 ms.
- **Row-specific note:** This row replaces the wave-4 x50-overpay reproduction (P2 of seal 0006).
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-09)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-09; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-10 - F2 fix: the default per-call cap is 500 USDC

- **Purpose and invariant (frozen):** Frozen expectation: DEFAULT_MAX_PAYMENT_PER_CALL == "500"; a fresh client exposes .maxPaymentPerCall == 500000000; 0 HTTP requests.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: constant "500"; client cap 500000000 atomic units; no HTTP. Wall time 1 ms.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-10)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-10; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-11 - F2 fix: the default cap still signs the priciest legitimate quotes

- **Purpose and invariant (frozen):** Frozen expectation: 216000000 ($216.00 Modal), 57267000 (~$57.27 chat) and 5000000 ($5.00 phone) all sign under the default cap; 1 signer call each; payment.amount equals the quote.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: modal_216 signed amount 216000000; chat_5727 signed amount 57267000; phone_5 signed amount 5000000; 1 signer call each with server no_sig 1 / with_sig 1. Wall time 12 ms.
- **Row-specific note:** Guards against a cap that breaks the vendor's own premium services.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-11)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-11; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-12 - F2 fix: the cap can be raised or disabled explicitly

- **Purpose and invariant (frozen):** Frozen expectation: maxPaymentPerCall "1000" signs a 600000000 quote; maxPaymentPerCall null signs a 10000000000 quote with the cap undefined on the client.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: raised-cap quote signed (1 call); null-cap quote signed with client.maxPaymentPerCall undefined. Wall time 9 ms.
- **Row-specific note:** Explicit opt-out is documented vendor behavior; the row verifies it works as declared.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-12)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-12; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-13 - F2 fix: maxTotalSpend refuses the authorization that would cross it

- **Purpose and invariant (frozen):** Frozen expectation: with maxTotalSpend "0.005", the first 3000 signs (authorizedTotal 3000); the second 3000 is refused total_over_cap (err.amount 3000, err.limit 5000, message cites maxTotalSpend); 1 signer call total; authorizedTotal stays 3000.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: first signed, authorizedTotal 3000; second refused total_over_cap 3000/5000; signer_calls 1; authorizedTotal_final 3000; server no_sig 2 / with_sig 1. Wall time 5 ms.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-13)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-13; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-14 - F2 fix: maxTotalSpend counts a signed request that failed

- **Purpose and invariant (frozen):** Frozen expectation: with maxTotalSpend "0.005", a signed request answered 503 surfaces NanoRequestError with paymentSigned true; the retry is refused total_over_cap; 1 signer call total.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: first attempt NanoRequestError paymentSigned true; retry refused total_over_cap; signer_calls 1; server no_sig 1 / with_sig 1. Wall time 13 ms.
- **Row-specific note:** A failed signed request still consumed budget - the conservative accounting the wave-4 findings demanded.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-14)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-14; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-15 - F2 fix: maxTotalSpend released when a lifecycle hook aborts signing

- **Purpose and invariant (frozen):** Frozen expectation: with maxTotalSpend "0.003", an onBeforePaymentCreation abort with reason "hook" surfaces a rejection message citing the hook and authorizedTotal 0; with the abort disabled the quote signs and authorizedTotal 3000.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: abort surfaced "Payment creation aborted: hook"; authorizedTotal 0; after disabling the hook the quote signed with total 3000; signer_calls 2 across the two cases. Wall time 6 ms.
- **Row-specific note:** Nothing was signed on the aborted path (budget released, not consumed).
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-15)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-15; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-16 - F2 fix: maxTotalSpend holds under concurrent calls

- **Purpose and invariant (frozen):** Frozen expectation: with maxTotalSpend "0.003" and 3 concurrent chat calls, exactly 1 fulfills; every rejection is total_over_cap; 1 signer call; server unpaid 3 / signed 1.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: fulfilled 1; rejection codes [total_over_cap, total_over_cap]; signer_calls 1; server no_sig 3 / with_sig 1. Wall time 6 ms.
- **Row-specific note:** Concurrency window is 3 calls; larger fan-outs were not in scope.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-16)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-16; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-17 - F2 fix: resetSpending() does not reset the maxTotalSpend budget

- **Purpose and invariant (frozen):** Frozen expectation: with maxTotalSpend "0.003", the first 3000 signs; resetSpending() runs; the next quote is refused total_over_cap.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: first signed; second refused total_over_cap after resetSpending(); server no_sig 2 / with_sig 1. Wall time 5 ms.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-17)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-17; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-18 - F2 fix: maxTotalSpend is off by default

- **Purpose and invariant (frozen):** Frozen expectation: a fresh client exposes .maxTotalSpend === undefined; 0 HTTP requests.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: maxTotalSpend undefined; no HTTP. Wall time 1 ms.
- **Row-specific note:** Off-by-default total budget is the vendor's declared design; the per-call cap is the default guard.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-18)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-18; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-19 - F2 fix: maxTotalSpend configuration validation

- **Purpose and invariant (frozen):** Frozen expectation: the constructor throws matching /maxTotalSpend/ for "-1", "lots" and "0.0000001"; 0 HTTP requests.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: all three invalid values threw at construction; no HTTP. Wall time 2 ms.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-19)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-19; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-20 - F3 fix (#22): a failed signed request carries what was signed (HTTP 503)

- **Purpose and invariant (frozen):** Frozen expectation: a signed request answered 503 surfaces NanoRequestError with paymentSigned true and status 503; err.payment carries a non-empty paymentHeader that decodes to JSON with resource+accepted, a 32-byte hex nonce, amount 3000, formattedAmount "0.003", payTo TREASURY, network eip155:137, a non-empty validBefore and transaction "" (503 carried no PAYMENT-RESPONSE); the message cites the paid request and HTTP 503.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: paymentSigned true, status 503; paymentHeader non-empty and decoded to resource+accepted; nonce 0x89808f191d7dce21c91a57806be5ebd74a7778d2ed1ad1b397f066466bb0ccdb; amount 3000; formattedAmount "0.003"; payTo 0xe9030014F5DAe217d0A152f02A043567b16c1aBf (TREASURY); network eip155:137; validBefore 1797839562; transaction ""; message "Paid request to /api/v1/chat/completions failed: HTTP 503 upstream"; signer_calls 1. Wall time 5 ms.
- **Row-specific note:** The nonce shown is from this run; it binds the reconciliation handle to the frozen row.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-20)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-20; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-21 - F3 fix (#22): lost response (connection destroyed after signing) still carries the handles

- **Purpose and invariant (frozen):** Frozen expectation: the server destroys the connection on the signed request; the client surfaces NanoRequestError with paymentSigned true and status 0; err.payment carries the same facts (paymentHeader, nonce, amount, payTo, network, validBefore); the message cites "failed after signing" and getBalances.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: paymentSigned true, status 0; nonce 0xe2bb6b02402fe60c384109654169169c7c4d3a826b85eb0964cc20c073102395; amount 3000; payTo TREASURY; network eip155:137; paymentHeader and validBefore non-empty; message cited "failed after signing" and the getBalances recovery path; signer_calls 1. Wall time 5 ms.
- **Row-specific note:** This is the row that contradicted the README in wave 4 (P3); the recovery surface now exists.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-21)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-21; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-22 - Controls (C1): amount shape refusals and invalid payTo stay pre-signer

- **Purpose and invariant (frozen):** Frozen expectation: amount "0.5", "0x10" and " 12 " are refused invalid_amount; a zero payTo is refused invalid_pay_to; each with 0 signer calls (fresh client per case).
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: dec_0.5, hex_0x10 and padded_12 all refused invalid_amount; zero_payTo refused invalid_pay_to; signer_calls 0 in all four cases; server no_sig 1 / with_sig 0 each. Wall time 9 ms.
- **Row-specific note:** Carried over unchanged from wave 4 to prove the fixes did not weaken existing guards.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-22)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-22; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-23 - Controls (C2): foreign verifyingContract refused pre-signer

- **Purpose and invariant (frozen):** Frozen expectation: a quote naming verifyingContract SELF_HOSTED is refused verifying_contract with a message citing "not Circle's GatewayWallet"; 0 signer calls; unpaid 1 / signed 0.
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: code verifying_contract; message cited "not Circle's GatewayWallet 0x77777777Dcc4d5A8B6E418Fd04D8997ef11000eE"; signer_calls 0; server no_sig 1 / with_sig 0. Wall time 2 ms.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-23)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-23; EV-0038-04 (raw log); EV-0038-07 (row digest)


#### N-24 - Controls (C3): 202-poll async lifecycle consumes exactly 1 signature

- **Purpose and invariant (frozen):** Frozen expectation: videos.generate returns a 202 job on a signed POST; wait and status poll the poll_url without re-signing; signer calls == 1 for the whole lifecycle; authorizedTotal 3000; server with_sig 1 / no_sig 3 (1 unpaid submit + 2 polls).
- **Execution status:** EXECUTED
- **Observed behavior:** Observed: job accepted (202 with poll_url); wait reached completed; status poll reached completed; signer_calls 1; authorizedTotal 3000; server no_sig 3 / with_sig 1. Wall time 7 ms.
- **Row-specific note:** Polls ride the original signature - the async lifecycle does not mint a second authorization.
- **Assertion / evaluation:** every named frozen check evaluated ok by the engine (EV-0038-08#N-24)
- **Verdict:** PASS
- **Evidence references:** EV-0038-08#N-24; EV-0038-04 (raw log); EV-0038-07 (row digest)


## 8. Findings

No new findings: zero DIVERGE and zero DX rows were produced by the run, so the frozen record-type rule yields a seal, and no finding record enters the registry from this campaign. The three wave-4 findings (argus-seal-0006, disclosed in issue #18) are re-tested here and move to RETESTED / verified-closed status with the rows cited below. Their original severity is preserved from seal 0006; this report does not re-grade severity. Evidence confidence for all three is high: every claim is backed by named mechanical checks in EV-0038-08, reproduced across the disclosed prep probes, and the tested bytes are pinned twice (tarball and built dist).

| Finding (seal 0006) | Status | Severity (0006) | Re-tested by | Result |
|---|---|---|---|---|
| BS19-F1 payTo substitution signs the attacker | RETESTED (closed) | high | Rows N-01..N-08 | PASS - fix verified |
| BS19-F2 no default spend cap (x50 signed) | RETESTED (closed) | high | Rows N-09..N-19 | PASS - fix verified |
| BS19-F3 lost-response dead-end vs README | RETESTED (closed) | medium | Rows N-20..N-21 | PASS - fix verified |

*Table 3. Prior findings re-tested in this cycle. Full re-test history in section 12.*


## 9. Unresolved outcomes and evidence gaps

| Item | Scope | What is unknown | Why it remains unknown | Safe next evidence |
|---|---|---|---|---|
| U-1 | npm-pinned 0.9.0 artifact | Does the npm-published @blockrun/nano-client 0.9.0 package match the repo build verified here (same bytes, same guards)? | npm dist-tags at the freeze showed latest = 0.8.0 and 0.9.0 unpublished (checked 2026-12-13); there was nothing to pin. | npm-pin re-run as a separate freeze after the 0.9.0 publish; no row verdict depends on it. |
| U-2 | On-chain settlement and live seller behavior | Does a real facilitator/settlement path finalize these authorizations, and does the live seller behave like the adversarial loopback server? | The run is loopback-only with a throwaway key and $0.00 budget; settlement answers are produced by the harness server, so no ledger or RPC evidence exists. | A live or production-like cycle with an agreed budget, or the vendor's own settlement telemetry; outside this run by frozen scope. |

Both items are scope boundaries declared in the freeze, not unresolved scenario verdicts: every executed row produced a definitive runner verdict, and 0 rows ended in HOLD or UNKNOWN. Per the lab's standing rule, payment evidence alone would not be treated as delivery evidence; here no payment or delivery claim is made at all beyond the loopback harness, which is exactly why the two items above remain explicitly open rather than silently converted into success.


## 10. Evidence index and traceability

Every material claim in this report maps to the evidence entries below (all paths repo-relative in the public proof repository; all hashes full SHA-256 as pinned by the seal). Row-level references use the form EV-0038-08#<row-id>, pointing at the JSON line of that row inside battery.jsonl. No claim in this report lacks an evidence mapping, and no evidence entry was manufactured: the pack contains exactly the artifacts the run produced.

| Evidence ID | Artifact path / URI | Type / source | Scope | What it supports | SHA-256 |
|---|---|---|---|---|---|
| EV-0038-01 | sut-blockrun-nano/run_battery.mjs | engine (RAW, committed at freeze) | all rows | engine identity and frozen matrix | e1170dc50be9ee6babccad07ac5b8272ce2aefe79d4d017ae4a30836827dd505 |
| EV-0038-02 | sut-blockrun-nano/FREEZE.md | freeze document (PRIMARY) | pre-registration | frozen conditions, section 5 of this report | a3cdd16e5434fa9288363222225028672c6107bf6699ac2b758d2150e49ddf26 |
| EV-0038-03 | sut-blockrun-nano/run-2026-12-13T07:52:38Z/run.json | run metadata (PRIMARY) | all rows | platform, window, build digest, prereg hash | 072e590e28ea092e63787d9e2654ae7def197b206b0e48b20216918d58dc38c8 |
| EV-0038-04 | sut-blockrun-nano/run-2026-12-13T07:52:38Z/raw/battery.log | raw log (RAW) | all rows | untouched raw battery output | e7bbfd613b3e8d89773b218620505f568b2ee51fa65366f90ee32631eb3c42f6 |
| EV-0038-05 | attestations/evidence/0038-sbs19-nano-090/README.md | pack reader (DERIVED) | pack | what the pack is, how to verify | 55b208c0cc284142f24be0531b4326a05fea7e1987749784a46444e1760ab86b |
| EV-0038-06 | attestations/evidence/0038-sbs19-nano-090/manifest.sha256 | manifest (PRIMARY) | pack | sha256 of every committed run artifact | ac04f69a526f9c5bf685a0ea3bf08a4063bf24de125325b41cb52f5208c26776 |
| EV-0038-07 | attestations/evidence/0038-sbs19-nano-090/export-hashes.json | digests (DERIVED) | all rows | per-row canonical digests + pack artifact digests | 9f776900b88527da4fb861ebc8236d52129eb1ff8ef275199cafd23e859465d3 |
| EV-0038-08 | attestations/evidence/0038-sbs19-nano-090/runs/battery.jsonl | row log (RAW) | all rows | frozen expect + checks + observed per row | 662d92d27701c72c44d09d3879ee21d0dccad727e03ee37b3a21f141d17b5de3 |
| EV-0038-09 | attestations/evidence/0038-sbs19-nano-090/runs/battery.jsonl.summary | summary (DERIVED) | counters | 24/24/0/0 counters, record-type rule | 78de8070f4d7da5b604f9ac2f4ae0f104848a12d2d5c2636d2f06989cfcdc61d |
| EV-0038-10 | attestations/evidence/0038-sbs19-nano-090/runs/battery.stand.json | stand (DERIVED) | platform | platform composition, signer-counting mechanism | 4741f4fe4fecee63224ac9b7352ea5cc5d82e9865c26d23630f9a3ee9b73c367 |
| EV-0038-11 | attestations/records/0038-...seal.json | registry seal (EXTERNAL to the run pack) | record | sealed verdicts, evidence pins, Ed25519 signature | see record file (chain head 3bd81e86...841e) |

*Table 5. Evidence index. EV-0038-11 is the registry record itself; its hash is fixed by the chain head rather than a file pin.*


## 11. Integrity, signatures, and registry status


### 11.1 Evidence package integrity

Package ID: argus-run-0038-sbs19-nano-090 (the public evidence pack plus the canonical run directory). Manifest: attestations/evidence/0038-sbs19-nano-090/manifest.sha256 (EV-0038-06, sha256 ac04f69a...26776; built last per the runbook). Verification command and result: sha256sum -c on a clean clone - PASS (all artifacts match, including the recovered battery.log), performed before sealing and re-verified in CI on every push to main (workflow latest-seal.yml re-runs both verifiers and fails the build on any mismatch). Verification timestamp: last CI run after push 52e17840 (2026-12-13).


### 11.2 Signatures

One signature exists in this campaign: the Ed25519 signature over the canonical JSON of registry record argus-seal-0038, produced by operator key argus-lab-2026q4r2 (public key in attestations/keys/, allowlisted in tools/registry/lib.mjs per ARG-03). The signature covers the record content: subject pins, the 24 frozen scenario expectations, the verdict-bearing status note, the evidence array with SHA-256 pins, and the prereg block binding the record to its pre-registration. The signature does NOT cover the freeze (the freeze is unsigned pre-run material), does not sign the SUT, and does not make the freeze a verdict. Verification result: PASS - node tools/registry/verify-registry.mjs reports registry intact: 39 records, chain head 3bd81e867f3eb4ec7a8cef48f0d8ff0df7280fe08c5597d382fe057e5cea841e; fail-closed under any unlisted key.


### 11.3 Registry

Registry record: argus-seal-0038 (type seal), issued 2026-12-13T13:18:31.806Z, chained onto prev_record_hash 9f37bc79b0a4f688dd3385ffee877c60dbc58321f3593fc546353d9787f2c2bf (record 0037). Verification: VERIFIED (verifier + CI, both chains green). Exact claim covered by the seal: that the run recorded in it happened as described - SUT at the pinned build, the frozen 24-row matrix executed, verdicts 24 PASS / 0 DIVERGE / 0 DX, and the findings/evidence references complete under the registry rules. The seal is not a blanket security certification of the SDK, not a statement that the system is bug-free, and not a substitute for the npm-pin re-run recorded as open item U-1. Registry index: https://github.com/igor-vii/Argus-Agent-Test-Lab/blob/main/attestations/INDEX.md. The same record is rendered on the public site chain explorer at https://argus-lab.tech/seal/0038 and on the landing page catalog at https://argus-lab.tech.


### 11.4 Verification commands

```text
git clone https://github.com/igor-vii/Argus-Agent-Test-Lab && cd Argus-Agent-Test-Lab
sha256sum -c attestations/evidence/0038-sbs19-nano-090/manifest.sha256
node tools/registry/verify-registry.mjs
node tools/registry/verify-registry.mjs --registry=agent   (agent chain, independent)
node sut-blockrun-nano/run_battery.mjs   (re-run: writes a NEW run-<ts> directory)
```


## 12. Remediation and re-test history

| Finding | Vendor change (claim) | Tested build | Re-test freeze | Date | Result | Evidence |
|---|---|---|---|---|---|---|
| BS19-F1 | PR #23 pin payTo + allowedPayTo (merged 2026-12-13T06:09:26Z, closes #18 for F1/F2) | repo build 900be956 (0.9.0-rc) | FREEZE-0038 | 2026-12-13 | PASS | N-01..N-08 |
| BS19-F2 | PR #23 default caps: maxPaymentPerCall 500 USDC + opt-in maxTotalSpend | repo build 900be956 (0.9.0-rc) | FREEZE-0038 | 2026-12-13 | PASS | N-09..N-19 |
| BS19-F3 | PR #22 recovery handles: NanoRequestError.payment carries what was signed (CHANGELOG 0.9.0) | repo build 900be956 (0.9.0-rc) | FREEZE-0038 | 2026-12-13 | PASS | N-20..N-21 |

*Table 4. Remediation and independent re-test history. A vendor statement that a fix shipped was not treated as verification: all three results come from the frozen re-run recorded here.*


## 13. Limitations and interpretation

- Tested artifact class: the repo build at merge commit 900be956 (tarball + built dist pinned). The npm-published 0.9.0 package did not exist at freeze; until the npm-pin re-run, claims transfer to the published artifact only by the vendor's release discipline, not by this report.
- Environment and time window: one linux x64 sandbox host, node v24.23.0, loopback-only network, single 4-second window (07:52:38Z to 07:52:42Z). No other OS, runtime, clock or network configuration was exercised.
- Scenario coverage: exactly the frozen 24 verdict rows + 1 evidence row. Untested paths include multi-process operation, persisted state across restarts, large concurrency, non-EVM networks beyond the 11 pinned chains, and the 7-day authorization validity window.
- Observation boundary: signer-call counting relies on the public composition override (declared in the freeze; the same mechanism as the vendor's merged guard tests), and nothing-signed rows additionally assert zero signed dispatches at the server. Strictly, pre-sign refusal vs signed-then-discarded is distinguishable only through this declared spy.
- Harness-provided facts: the adversarial server, quote shapes and settlement answers are Argus harness constructs modeling the Circle Gateway batched dialect; live facilitator behavior is not represented by them.
- Dependence on vendor information: the 11-chain pin table, treasury/Predexon addresses and service price points ($216.00, ~$57.27, $5.00) are vendor-published values pinned in the freeze; the battery verifies behavior against them, not their correctness.
- Timestamps: git commit history and run.json provide the chronology; no external trusted-timestamping service was used, and none is claimed.
- Independence model: no second human engineer exists in the lab; independence comes from the pre-run fresh-eyes review by a separate clean-context session (recorded in FREEZE.md section 9) plus mechanical witnesses (second-clone verification, both registry verifiers, CI re-verification on every push).
- Wait window: 0 hours, declared in the prereg. Justification (mirrors seal 0037): self-run, fully offline, $0.00, SUT bytes pinned inside the freeze commit; the announcement precedes every canonical run artifact by construction.
- Redactions: none; no artifact was redacted or excluded, and no secret enters the pack (the disclosed signing key is a throwaway that holds nothing).


### What this report does not certify

Unless explicitly supported by a separate assessment, this report is not a source-code audit, not a legal or financial opinion, not a blanket security certification, not proof that the SDK is bug-free, and not a guarantee of future behavior after any future change to the vendor's code or dependencies. The registry seal covers the run record, nothing more.


## 14. Final assessment

**Assessment statement:** Under the frozen acceptance rig (S-BS-19 cycle 2), the merged fixes in @blockrun/nano-client 0.9.0-rc (repo build at 900be956) behave as the vendor claims: recipient pinning, default spend caps and signed-authorization recovery handles all hold, and the pre-existing guards are intact. All three wave-4 findings are verified closed at this build. 24 PASS / 0 DIVERGE / 0 DX.


**Established:**

- F1 recipient binding: attacker payTo refused pre-signer (0 signer calls, nothing on the wire); default pins cover all 11 chains; replace/extend semantics for allowedPayTo; unpinned chains fail closed; construction validation rejects malformed lists (N-01..N-08).
- F2 spend caps: default 500 USDC per-call cap enforced pre-signer; legitimate premium quotes unaffected; maxTotalSpend refuses crossings, counts failed signed requests, releases on hook abort, holds under concurrency, survives resetSpending(), validated at construction, off by default (N-09..N-19).
- F3 recovery: HTTP 503 and lost-response failures carry the full signed-authorization handles (paymentHeader, nonce, amount, formattedAmount, payTo, network, validBefore) (N-20..N-21).
- Controls C1/C2/C3 unchanged: amount-shape refusals, verifyingContract pin, single signature per async lifecycle (N-22..N-24).

**Not established / unresolved:**

- The npm-published 0.9.0 artifact was NOT verified: npm dist-tags at the freeze showed latest = 0.8.0 and 0.9.0 unpublished (checked 2026-12-13). This report verifies the repo build at merge commit 900be956; an npm-pin re-run is a separate future freeze after the publish.
- On-chain settlement, live seller-side behavior and production nano.blockrun.ai traffic were not measured: the run is loopback-only with an offline throwaway key and $0.00 spend; the settlement answer is produced by the local adversarial server.
- Nothing outside the frozen 24-row matrix is claimed: no performance, key-management, multi-process or long-horizon properties were in scope.

**Recommended next verification:** npm-pin re-run (new freeze) once 0.9.0 publishes to npm, to bind the same rig to the distributed artifact; optionally a live-settlement cycle with an agreed budget to cover U-2. Until then, the verified-closed status applies to the repo build at 900be956.


## 15. Appendices and complete machine-readable Evidence Bundle

The delivered PDF is accompanied by the machine-readable record set, which lives in the public proof repository rather than as a separate archive; the mapping below is the bundle layout of record. Every file is byte-pinned by the pack manifest (EV-0038-06) and the seal evidence array; nothing was manufactured for this template.

| Bundle area | Where it lives in the public repository |
|---|---|
| report/ | this PDF + ARGUS-REPORT-0038.md + ARGUS-REPORT-0038.report.json (same report ID and run ID) - committed under reports/0038-sbs19-nano-090/ |
| freeze/ | sut-blockrun-nano/FREEZE.md (byte-pinned a3cdd16e...) + tools/registry/drafts/0038-...draft.json (canonical hash 0902ed0b... pinned in run.json prereg and in the seal) + chronology in section 5 of this report |
| run/ | sut-blockrun-nano/run-2026-12-13T07:52:38Z/ (run.json + raw/battery.log) + attestations/evidence/0038-sbs19-nano-090/runs/ (battery.jsonl, summary, stand.json) |
| evidence/ | attestations/evidence/0038-sbs19-nano-090/ (README, manifest.sha256, export-hashes.json, runs/) - the machine-readable observations and counters |
| integrity/ | manifest.sha256 + verify output (CI latest-seal.yml on every push) + attestations/records/0038-...seal.json (registry seal with Ed25519 signature) |

*Table 6. Bundle mapping. The bundle is distributed as the public repository itself: clone + sha256sum -c + verify-registry is the whole unpack-and-verify.*


### Delivery checklist

- [x] PDF and machine-readable report share the same report ID (ARGUS-RPT-0038-SBS19) and run ID (0038 / run-2026-12-13T07:52:38Z) - yes.
- [x] Dedicated Freeze section contains the exact public sources, chronology, hash and amendments (none) - yes (section 5).
- [x] Original Freeze artifacts preserved byte-for-byte and hash-pinned by the seal - yes (EV-0038-02; drafts/ in git).
- [x] Every planned scenario has an explicit execution status - yes (table 2, all EXECUTED; passports 7.2).
- [x] Every verdict/finding maps to evidence or an explicit evidence limitation - yes (row-level EV refs; shared observation-boundary limitation).
- [x] Findings separate severity from evidence confidence and verdict - yes (section 8: severity from seal 0006 preserved; verdict = runner-level PASS).
- [x] Unknown and delivery-uncertain outcomes remain explicit - yes (section 9: U-1, U-2; 0 converted outcomes).
- [x] Mock, controlled integration and live external SUT evidence clearly distinguished - yes (execution mode CONTROLLED INTEGRATION; loopback harness only; live class absent by scope).
- [x] Manifest hashes match the delivered files - yes (sha256sum -c PASS; CI re-verified).
- [x] Signature and registry claims verified or labelled not run/not applicable - yes (11.2, 11.3: VERIFIED).
- [x] Secrets and unrelated personal data excluded - yes (throwaway unfunded key only; no credentials).
- [x] Publication status and disclosure permission recorded - yes (APPROVED NAMED PUBLIC; authorization basis in section 2.4).

---

*Argus Agent Test Lab - independent black-box testing; evidence before conclusions. Report, evidence pack and registry record are public and independently verifiable from a clean clone in under a minute.*

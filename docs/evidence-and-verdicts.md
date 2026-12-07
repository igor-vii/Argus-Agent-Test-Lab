# Evidence, verdicts, and limitations

Argus is evidence-led. A verdict is a conclusion about a defined invariant under defined conditions — not a general opinion about a product.

## The evidence chain

A scoped run should make it possible to understand:

1. **What was tested:** target identity, endpoint/interface, version or commit where available, participant role, and environment.
2. **What was expected:** the invariant and scenario were selected before the relevant execution.
3. **What happened:** the permitted observations, protocol exchanges, state transitions, timestamps, and logs.
4. **What the evidence supports:** a verdict, a finding, an unresolved outcome, or a diagnostic limitation.
5. **What remains outside the test:** untested paths, missing observations, excluded actions, and environmental constraints.

The report must not claim more than the captured evidence establishes.

## Core principles

### Payment is not delivery

A payment event establishes only what that payment evidence actually proves. It does not, by itself, prove that execution completed or that the requested resource was delivered.

### UNKNOWN is a state, not a failure

If the available evidence cannot establish whether an operation completed, the honest result is unresolved/unknown. It must not be silently converted into either success or failure.

Where the system design permits, an unknown outcome should trigger reconciliation or a hold — not an automatic blind retry or a timed release based on missing evidence.

### Absence of evidence is not evidence of failure

A timeout, missing callback, or unavailable observer may leave the outcome unresolved. The report should distinguish:
- a proven invariant violation;
- a proven successful outcome;
- an unresolved result;
- a delivery state that cannot be confirmed;
- a diagnostic or harness problem that prevented a valid test.

### Test from the opposite participant role

Where the protocol exposes buyer/client and seller/resource-server roles, Argus selects the applicable counterparty role and tests the SUT through the external interface. If the role is ambiguous, the report preserves that ambiguity instead of guessing.

## Result vocabulary differs by interface

Do not collapse every interface into one label set. Use the vocabulary attached to the report.

### Argus Console

| Label | Meaning |
|---|---|
| `PASS` | The tested invariant held under the selected conditions and is supported by evidence. |
| `FAIL` | The tested invariant was violated; the report should identify the evidence. |
| `HOLD` | Unresolved within the observation window; missing evidence is not proof of failure. |
| `OBSERVED` | Behavior was recorded without an assigned verdict-bearing invariant. |
| `DX` | Diagnostic/environment issue; not automatically a defect in the SUT. |

### GitHub Action

The Action has its own check-run and session vocabulary, including `PASS`, `FAIL`, `DOCUMENTED`, and `HARNESS_ERROR`. In particular, a harness or setup error means the target may not have been measured; it must not be represented as a product failure. See the [Action verdict semantics](https://github.com/igor-vii/argus-action#verdict-semantics).

### Public signed registry

The public registry uses signed `seal`, `finding`, and `correction` records. A seal attests that a run was validly recorded and that the findings/evidence references are complete under the registry rules. It does **not** attest that the target is bug-free.

The registry is append-only in its record semantics: corrections are added as new records and do not silently rewrite a previously sealed record. See the [registry trust model](../attestations/README.md).

## Public evidence versus customer reports

Not every Argus run is public.

- The public repository contains selected records and evidence that have been deliberately published and sealed.
- Console self-service reports are customer run artifacts and are not automatically added to the public seal chain.
- Private engagements may remain confidential; no customer identity or evidence should be published without authorization.
- A public run page, a CI check, a downloadable report, and a signed registry seal are different artifacts. Do not describe them as interchangeable.

The public registry can be verified locally:

```bash
node tools/registry/verify-registry.mjs
```

## How to read a PASS

A PASS is bounded by:
- the exact target and version tested;
- the selected scenarios and assertions;
- the available observation points;
- the test environment and time window;
- any explicit exclusions or diagnostic caveats.

It is not a blanket certification, proof of complete security, or guarantee about future versions.

## How to read a FAIL

A FAIL should point to the violated invariant and supporting evidence. It is not automatically a claim of malicious behavior or intent. A failure may be caused by an implementation defect, configuration, integration behavior, or another factor identified in the report.

## How to read HOLD / UNKNOWN

A HOLD or UNKNOWN means the test did not establish a definitive outcome within its evidence boundary. The correct next step may be reconciliation, an additional observation, or a narrower re-test — not an invented conclusion.

## Independence and limitations

Argus tests observable behavior from outside the SUT boundary. This can complement source-code review, smart-contract audits, protocol conformance, penetration testing, and internal QA. It does not replace them.

A report is not:
- a guarantee of security or bug-freeness;
- a financial, legal, or regulatory opinion;
- proof that all code paths or deployments were tested;
- an insurance policy or remediation commitment.

The test owner and report must make authorization, scope, environment, and limitations clear.

# Argus Scenario Taxonomy

This document defines the public-facing semantic taxonomy used to describe Argus tests. It uses familiar software-testing concepts, but it is an Argus classification guide — **not a claim that one universal industry taxonomy or certification standard exists**.

A scenario may belong to more than one category. For example, a lost-response test can simultaneously be fault-injection, recovery, idempotency, and state-consistency testing. Reports should identify the primary category and any relevant secondary categories.

## 1. Common semantic test categories

| Category | What it examines | Argus-relevant examples |
|---|---|---|
| Positive / happy-path | Whether the expected operation completes under normal conditions | Baseline payment-to-execution-to-delivery flow |
| Negative testing | Whether invalid or disallowed inputs/actions are rejected safely | Invalid payment, malformed challenge, unauthorized participant |
| Boundary / edge testing | Behavior at limits and transitions | Exact amount, decimal precision, budget cap, expiry boundary |
| Fault injection | Behavior when a controlled component or communication edge fails | Dropped response, delayed response, process crash, unavailable dependency |
| Adversarial testing | Whether hostile or impatient participant behavior breaks assumptions | Bad client, bad seller, recipient mismatch, altered quote |
| Concurrency / race testing | Whether simultaneous operations violate invariants | Identical concurrent offers, parallel requests at a spending cap |
| Idempotency / retry testing | Whether repeated attempts for one logical operation create duplicate effects | Duplicate purchase, retry after timeout, same logical purchase across transport attempts |
| Recovery / resilience testing | Whether state and invariants survive interruption and restart | Crash after settlement, restart, reconciliation, recovery without a second economic action |
| State / consistency testing | Whether independently observed states remain coherent | Payment accepted but delivery uncertain; ledger vs receipt vs external rail |
| Authorization / identity testing | Whether the correct participant, signer, recipient, or authority is enforced | Wrong signer, pay-to mismatch, buyer/seller role confusion |
| Resource / economic-policy testing | Whether budgets, caps, quotas, and economic constraints are enforced | Over-budget request, concurrent cap bypass, amount mutation |
| Observability / evidence testing | Whether the system exposes enough trustworthy evidence to establish what happened | Missing settlement observation, delivery receipt, contradictory event sources |

### Category assignment rules

1. Choose one **primary category** that best describes the invariant under test.
2. Add secondary categories where they materially describe the trigger or failure mode.
3. Do not treat a scenario's trigger as its expected outcome. A timeout is a trigger/observation, not proof of failure or delivery uncertainty.
4. Distinguish the tested system's evidence from harness-generated or operator-supplied observations.
5. A category label does not mean every corresponding probe is implemented or available in every Argus interface.

## 2. Argus scenario passport

Every documented scenario should carry the following fields:

| Field | Required content |
|---|---|
| Scenario ID and title | Stable identifier and concise name |
| Primary / secondary category | Semantic classification from Section 1 |
| Purpose and invariant | What must remain true |
| Participants and roles | CLIENT/BUYER, RESOURCE_SERVER/SELLER, FACILITATOR, gateway, rail, etc. |
| Topology | Direct, intermediated, rail-mediated, inbound, or other |
| SUT identity and version | Exact target and immutable pin where available |
| Preconditions / readiness | State and baseline required before the trigger |
| Trigger / fault | Exact controlled action and fault location |
| Expected behavior | Pre-declared behavior, not post-hoc interpretation |
| Observation window | Defined interval and relevant clocks |
| Observable evidence | Primary evidence sources and provenance |
| Verdict logic | Assertion rule and exact runner vocabulary |
| Limitations | Missing channels, harness dependence, environment constraints |
| What this does NOT prove | Explicit boundaries on the conclusion |

## 3. Keep semantic category separate from architecture and execution status

Argus also uses internal architecture/execution groupings. They answer different questions from the semantic taxonomy above and must not be presented as standard industry test categories.

### Internal B4 topology / execution blocks

| Internal block | Meaning | Current examples / boundary |
|---|---|---|
| Block A | Direct bilateral topology: CLIENT ↔ RESOURCE_SERVER | S8/S9 x402 gate flows in the product-side B4 documentation |
| Block B | Intermediated topology: CLIENT → FACILITATOR → RESOURCE_SERVER | S1, S2, S5, S6, S7 |
| Block C | Current execution/evidence boundary: the intended semantic test cannot yet produce its required evidence chain in the canonical runtime | S3 and S4 in the B4 inventory; C is not a failure verdict |
| Block P | Payment-rail fault program; historical S-BC / S-BS families | S-BC: Argus acts as bad client; S-BS: Argus acts as bad server |
| Block D | Fiat-rail gateway scenarios using a controlled fault proxy and external rail boundary | S10 delivery-uncertain and S11 over-budget in the product-side Block D specification |

These blocks describe topology, program family, or current execution boundary. They do **not** replace semantic category labels such as concurrency, fault injection, or recovery.

### Execution maturity is a third, independent axis

A scenario's current implementation status must be reported separately:

- **EXECUTABLE** — the canonical scenario can currently produce the intended evidence chain under its documented conditions.
- **PARTIALLY EXECUTABLE** — some behavior is measurable, but one or more intended invariants or evidence channels remain unavailable.
- **NOT EXECUTABLE SEMANTICALLY** — the current canonical runtime cannot produce the evidence required to evaluate the intended behavior.
- **NOT ASSESSED** — no current implementation assessment is available.

Do not infer maturity from the A/B/C/P/D block. For example, Block B can contain executable, partially executable, and currently non-executable scenarios.

## 4. Illustrative mapping to Argus scenario families

The following is a classification aid, not a claim that every family is universally available or has identical coverage in all runners.

| Argus scenario family | Primary category | Possible secondary categories |
|---|---|---|
| Lost response after payment / execution | Fault injection | Recovery, idempotency, state consistency |
| Duplicate / concurrent retry | Idempotency | Concurrency, adversarial, economic-policy |
| Amount / quote mutation | Boundary / edge | Authorization, adversarial, economic-policy |
| Recipient / pay-to mismatch | Authorization / identity | Negative, adversarial |
| Crash after settlement | Recovery / resilience | Fault injection, state consistency, idempotency |
| Payment accepted, delivery uncertain | State / consistency | Fault injection, recovery, observability |
| Budget / cap enforcement | Resource / economic-policy | Boundary, concurrency, adversarial |
| Missing or contradictory observer evidence | Observability / evidence | State / consistency |

## 5. Verdict and evidence discipline

A category does not determine a verdict. The verdict must follow the actual runner's declared assertion model and the evidence captured for the tested SUT.

- **PASS** means the tested invariant held under the stated conditions and supported observations.
- **FAIL** means the tested invariant was violated under the stated conditions.
- **INCONCLUSIVE / UNKNOWN / HOLD / UNRESOLVED** must remain distinct where the applicable runner uses them. Do not translate one vocabulary into another without a documented mapping.
- **DELIVERY_UNKNOWN** describes an unresolved delivery state where that is an explicit state in the target/evaluation model; it is not inferred from timeout alone.
- A run-level execution status (completed, aborted, harness error) is not the same as a scenario verdict.
- Severity, evidence confidence, and verdict are separate fields.
- Payment acceptance is not proof of execution or delivery.
- Missing evidence is not proof that the corresponding event did not occur unless observer coverage justifies that conclusion.

## 6. Related documentation

- [Scenario guide](scenario-guide.md) — illustrative failure families and how scenarios become findings.
- [Evidence and verdicts](evidence-and-verdicts.md) — what the evidence can and cannot establish.
- [Pre-run Freeze and evidence package](pre-run-freeze-and-evidence-package.md) — public pre-registration and final report requirements.
- [Track record](../TRACK_RECORD.md) — public campaign history and evidence references.
- [Product-side B4 scenario inventory](https://github.com/igor-vii/Argus-Agent-Test-Lab-product/tree/main/docs/scenarios) — internal topology and execution-boundary classification.

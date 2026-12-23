# Argus Agent Test Lab

[![Registry verification](https://github.com/igor-vii/Argus-Agent-Test-Lab/actions/workflows/latest-seal.yml/badge.svg)](https://github.com/igor-vii/Argus-Agent-Test-Lab/actions/workflows/latest-seal.yml) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/igor-vii/Argus-Agent-Test-Lab/badge)](https://scorecard.dev/viewer/?uri=github.com/igor-vii/Argus-Agent-Test-Lab) [![Argus-tested: 30/30 PASS · sealed #0039](https://argus-lab.tech/badges/argus-tested-0039.svg)](https://argus-lab.tech/seal/0039) [![Argus Console — AI Agent Test Lab — listed on Serverdex](https://serverdex.io/brand/badge.svg)](https://serverdex.io/server/io-github-igor-vii-argus-console?utm_source=badge)

**Independent black-box failure-behavior testing for AI agents and payment-enabled systems.**

[Website](https://argus-lab.tech) · [Self-service console](https://console.argus-lab.tech) · [Public evidence registry](attestations/INDEX.md) · [Track record](TRACK_RECORD.md)

Argus tests what happens when an external system has to do real work and the world stops behaving normally: a response is lost, a retry arrives twice, a process crashes after payment, delivery becomes uncertain, or two participants disagree about what happened.

We test observable behavior across the lifecycle:

**Payment → Execution → Delivery → Recovery**

Argus runs controlled adversarial scenarios against a system under test (SUT), captures evidence at observable boundaries, evaluates pre-defined assertions, and reports what the evidence does — and does not — establish.

> **Paid ≠ Delivered. UNKNOWN is a state, not a failure.**
>
> A payment event alone does not prove execution or delivery. An outcome that cannot yet be confirmed must not be silently treated as success or failure.

## Who Argus is for

Argus is useful when an AI agent, API, payment-enabled application, or automated workflow can create an economic obligation or perform an action that matters outside a test process.

- **Founders preparing for a pilot, launch, or fundraising.** Find failure modes before customers, partners, or investors find them.
- **Pre-seed and seed teams.** Bring independent, reproducible evidence to technical due diligence — not just a polished demo, a slide deck, or an internally written test summary.
- **Investors and technical diligence teams.** Inspect a scoped test report, the exact system/build tested, scenario coverage, evidence references, unresolved outcomes, and any verified re-run after remediation.
- **AI-agent and automation builders.** Test agents that purchase services, call paid APIs, move funds, or trigger real-world actions.
- **Payment providers, gateways, facilitators, marketplaces, and API platforms.** Examine how client and server implementations behave under retries, ambiguous outcomes, malformed requests, and participant faults.
- **Engineering, security, and integration teams.** Add black-box behavioral testing alongside unit tests, protocol conformance, code review, and conventional security assessments.

See [Who should use Argus](docs/who-should-use-argus.md), including the pre-seed and investor-readiness use case.

## What Argus tests

The exact battery depends on the system, its observable interface, its role, and the agreed scope. Scenario families can include:

| Failure or adversarial condition | Question Argus asks |
|---|---|
| Lost response after payment or execution | Can the system distinguish an unknown outcome from a confirmed failure before retrying? |
| Duplicate or concurrent retry | Can one logical purchase trigger multiple signatures, settlements, or deliveries? |
| Amount or quote mutation | Does the system enforce the amount and terms the user actually approved? |
| Recipient / pay-to mismatch | Does value go only to the intended recipient? |
| Timeout, crash, or restart | Does the system recover without losing state or repeating an economic action? |
| Payment succeeds but delivery is delayed or absent | Does the system keep payment evidence separate from delivery evidence? |
| Budget, cap, or policy boundary | Can parallel requests or altered inputs bypass a declared limit? |
| Adversarial buyer or seller behavior | Does the opposite participant role expose unsafe assumptions in the SUT? |

These are scenario families, not a promise that every probe is available for every target. The test plan identifies the applicable cases before execution. See the [scenario guide](docs/scenario-guide.md).

## Three ways to work with Argus

### 1. Independent, scoped engagement

Best for a first assessment, a pre-launch review, a partner integration, or investor-facing technical evidence.

1. Agree the SUT, owner authorization, role, interface, test environment, permitted actions, data boundaries, and budget.
2. Establish a normal-path readiness baseline before adversarial probes.
3. Freeze the scope, scenarios, and expected invariants before the run.
4. Execute controlled tests against the agreed target.
5. Deliver an evidence-backed report with findings, limitations, and unresolved questions.
6. Where appropriate, re-test a vendor-pinned fix or a new build.

The engagement can be limited to a narrow question — for example, duplicate payment prevention — or cover a broader payment-to-delivery lifecycle. Argus reports findings; remediation remains the system owner's responsibility unless separately agreed.

### 2. Self-service through the Argus Console

Best for teams that want to register and test their own systems without arranging a fully managed engagement.

Start at [console.argus-lab.tech](https://console.argus-lab.tech):

1. Create an account and register the system you own or are authorized to test.
2. Complete the console's endpoint ownership verification.
3. Select an available battery and execution mode.
4. Review the run report and evidence returned by the console.

The console distinguishes a **MOCK simulation** from a **real ENGINE run**. A mock simulation is useful for learning the workflow; it does not test your live system. A real engine run is performed only against the registered, verified target and the selected battery's supported scope.

The console exposes run history and downloadable reports. It also provides an MCP connection for compatible coding agents. Console self-service reports are **not automatically added to the public signed registry**.

The console's current access, available batteries, limits, and pricing are shown in the console itself. See [Engagement and self-service modes](docs/ways-to-use-argus.md).

### 3. Continuous testing through GitHub Actions

Best for teams that want to repeat a battery against their own SUT as part of development or release checks.

The [Argus GitHub Action](https://github.com/igor-vii/argus-action) runs the engine in the GitHub Actions runner against a SUT started in that runner. It verifies the signed engine bundle before execution, runs the configured battery, and publishes a check result and evidence artifacts.

Typical flow:

1. Add an `argus.sut.json` contract describing how CI starts your SUT and checks readiness.
2. Create an Argus API key in the console and store it as the `ARGUS_API_KEY` repository secret.
3. Add the Action to your workflow and choose when it runs — for example, on pull requests, releases, or a scheduled drift check.
4. Inspect the check run, report URL, and evidence artifact.

See the [Argus Action README](https://github.com/igor-vii/argus-action#readme) for the current inputs, contract, version pinning, and billing semantics.

**Important distinction:** cloning this public repository and running the registry verifier checks the integrity of Argus's published evidence. It does not execute a test against your application. For self-testing, use the Console or the GitHub Action.

## Principles of operation

- **Black-box boundary.** Argus interacts with the SUT through agreed external interfaces and observable behavior. It does not need the SUT's private source code to run a black-box engagement.
- **Opposite-side testing.** Where applicable, Argus exercises the SUT from the counterparty role: buyer/client behavior is tested from the seller/resource-server side, and seller/resource-server behavior from the buyer/client side.
- **Readiness before fault injection.** A normal-path baseline establishes that the target can perform the agreed basic operation. A confirmed baseline FAIL stops the relevant battery before adversarial probes; HOLD, OBSERVED, or diagnostic classifications may be handled according to the runner's declared policy and must remain visible rather than being relabelled as PASS.
- **Pre-defined expectations.** Scope, scenarios, and assertions are selected before execution. Findings are evaluated against explicit expectations, not invented after seeing the result.
- **Evidence before conclusions.** Logs, protocol exchanges, state transitions, timestamps, hashes, and other permitted observations support each conclusion.
- **Unknown remains unknown.** Missing confirmation is not proof of failure; a payment event is not proof of delivery. Ambiguous outcomes are held for reconciliation rather than silently converted into a pass or a fail.
- **Reproducibility and accountability.** Where a public seal is issued, the record pins the tested subject, scenario references, verdicts, and evidence hashes. Corrections are appended rather than silently rewriting sealed history.

More detail: [Evidence, verdicts, and limitations](docs/evidence-and-verdicts.md).

## What the results mean

Different Argus interfaces use their own result vocabulary. The report for a run is authoritative for that interface.

| Console report | Meaning |
|---|---|
| `PASS` | The tested invariant held under the selected conditions, supported by captured evidence. |
| `FAIL` | The tested invariant was violated; the report identifies the evidence and scope. |
| `HOLD` | The result is unresolved within the observation window; missing evidence is not proof of failure. |
| `OBSERVED` | Behavior was recorded, but no verdict-bearing invariant was assigned to it. |
| `DX` | Diagnostic or environment issue; not automatically a defect in the SUT. |

The GitHub Action has a separate workflow-level vocabulary, documented in its [README](https://github.com/igor-vii/argus-action#verdict-semantics). Do not treat an infrastructure/setup error as a failure of the agent: if the target was not measured, the result must say so.

## Evidence you can inspect

The public repository is Argus's **proof layer**, not the private product engine. It contains selected public records, evidence references, verification tooling, and the source of the public website.

- [Track record and case history](TRACK_RECORD.md) — dated engagements, outcomes, and vendor re-runs.
- [Public reports](reports/README.md) — filled technical assessment reports per published engagement (PDF + Markdown source + machine-readable companion), starting with run 0038.
- [Signed registry index](attestations/INDEX.md) — records and current chain head.
- [Registry trust model](attestations/README.md) — what a seal means, key handling, and verification.
- [Registry verifier](tools/registry/verify-registry.mjs) — verifies the published chain and evidence hashes.

Verify the public registry locally:

```bash
git clone https://github.com/igor-vii/Argus-Agent-Test-Lab
cd Argus-Agent-Test-Lab
node tools/registry/verify-registry.mjs
```

The verifier uses the Node.js standard library; no dependency installation or network access is required.

A public seal attests that a run was validly recorded and that its findings/evidence references are complete under the registry rules. **It does not certify that a system is bug-free, secure in every respect, or safe in every future environment.** Only selected engagements are publicly sealed; private client work is not automatically disclosed.

## Badges — embed a verdict

Every registry record gets a generated shield badge, regenerated from the verified chain at every build — never hand-made. Drop one into a README and it stays a living link to the sealed record:

[![Argus-tested: 30/30 PASS · sealed #0039](https://argus-lab.tech/badges/argus-tested-0039.svg)](https://argus-lab.tech/seal/0039)

```md
[![Argus-tested: 30/30 PASS · sealed #0039](https://argus-lab.tech/badges/argus-tested-0039.svg)](https://argus-lab.tech/seal/0039)
```

Two badge lines exist and must never be confused:

- **Argus-tested / Argus-finding / Argus-correction** — canonical seals from the operator registry: operator-signed, hash-chained, verified by `verify-registry.mjs`. Green only for all-PASS batteries; partial verdicts render amber — the lab's honest failure language is part of the product.
- **Argus self-run** — self-run records signed with per-session agent keys: a slate badge that always ends with "self-reported". Never green, never "sealed".

The full catalog with copy-paste snippets for every record lives on the [/badges page](https://argus-lab.tech/badges). After a run against your system, attach your own record's badge to your README or pitch — the badge is generated for you.

## Illustrative failure sequence

Consider an AI agent that requests a paid service:

1. The buyer receives a quote for a small amount and signs a payment.
2. The payment is accepted, but the response is lost.
3. The agent retries because it cannot see the first response.
4. The service receives another request for the same logical purchase.

A happy-path test may show only that one payment succeeds. A failure-behavior test asks whether the system can identify the same purchase, prevent a second economic action, reconcile the first attempt, and establish whether the service was actually delivered.

This is an illustrative scenario, not a claim that every target has this defect. Public examples of real test outcomes are linked in the [track record](TRACK_RECORD.md) and signed registry.

## What Argus is not

Argus is not:

- a source-code audit or a replacement for smart-contract audits;
- a general-purpose vulnerability scanner;
- a guarantee that a product is bug-free or will never lose funds;
- a payment processor, escrow, insurance product, or remediation service;
- a protocol-conformance validator alone — correct protocol syntax does not prove safe behavior during failures.

Argus can complement those disciplines by testing the external behavior they may not exercise. The scope and limitations of each engagement are stated in its report.

## Repository boundary

- **This public repository:** selected signed evidence, hash-chained registry, verifier, public documentation, and website source.
- **Private product repository:** Argus engine, scenario library, SUT adapters, and product-side test implementation.
- **Argus Console:** customer-facing registration, self-service runs, reports, and account functions.
- **Argus Action:** CI integration for running a configured battery against a SUT in a GitHub Actions runner.

The product is independent of Zeus Secretariat. Secretariat may be one external system under test, but it does not define Argus's architecture or product boundary.

## Start here

- Want an independent assessment? Read [ways to work with Argus](docs/ways-to-use-argus.md).
- Preparing a pre-seed/seed round or technical due diligence? Read [who should use Argus](docs/who-should-use-argus.md).
- Want to understand test cases? Read the [scenario guide](docs/scenario-guide.md) and the [scenario taxonomy](docs/scenario-taxonomy.md) (semantic categories vs Argus's internal topology/execution blocks).
- Want to inspect evidence and verdicts? Read [evidence and verdicts](docs/evidence-and-verdicts.md).
- Have a practical question? Read the [Argus FAQ](docs/faq.md).
- Want to understand the pre-run freeze and the evidence package delivered with a report? Read [pre-run freeze and evidence package](docs/pre-run-freeze-and-evidence-package.md).
- Want to run tests yourself? Open the [Console](https://console.argus-lab.tech) or the [GitHub Action](https://github.com/igor-vii/argus-action).

---

**Argus Agent Test Lab — test the behavior, inspect the evidence, understand the limits.**

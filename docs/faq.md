# Argus FAQ

## What is Argus Agent Test Lab?

Argus is an independent black-box testing laboratory. It tests how an external system behaves when payment, execution, delivery, or recovery does not follow the expected path. It runs controlled scenarios, captures observable evidence, and reports conclusions bounded by the tested scope.

## Is Argus only an x402 testing tool?

No. x402 is an important public evidence and integration track, but it does not define the product boundary. Argus is designed for external AI-agent systems, payment-enabled applications, APIs, and workflows where retries, execution, delivery, and economic state must remain consistent. The exact target and scenario coverage depend on available adapters, observable interfaces, and the agreed engagement scope.

## Does Argus need access to my source code?

A black-box test is performed through an agreed external interface and does not require the SUT's private source code. The team may still need to provide endpoint details, a test environment, test credentials, logs or state observations that are part of the agreed evidence plan, and permission to run the selected scenarios.

## Can Argus test a live production system?

Only when the system owner explicitly authorizes that scope and the risks, allowed operations, budget, and safeguards are agreed in advance. Many tests can be performed against a sandbox, testnet, local CI instance, or controlled endpoint. A live payment or irreversible action must never be assumed to be authorized merely because an endpoint is reachable.

## What is the difference between MOCK and ENGINE in the Console?

A MOCK simulation rehearses the testing workflow against a deterministic simulated target. It does not test your live system. An ENGINE run invokes the real Argus engine against the registered target within the selected battery's supported scope.

## Can my team run Argus without a managed engagement?

Yes, where the target and battery are supported:
- register and verify a target in the [Argus Console](https://console.argus-lab.tech); or
- configure the [Argus GitHub Action](https://github.com/igor-vii/argus-action) to start and test your SUT in a GitHub Actions runner.

For a custom target, scenario, or evidence plan, a scoped engagement may be more appropriate. See [ways to work with Argus](ways-to-use-argus.md).

## Can I run the public GitHub repository against my own application?

No. The public repository is the proof layer: it contains selected records and a verifier for the integrity of Argus's published evidence. Cloning it and running the verifier does not test your application. Use the Console or GitHub Action to test your SUT.

## What does PASS mean?

PASS means the tested invariant held under the selected conditions and the report has evidence supporting that conclusion. It is limited to the tested target, build/version, scenarios, environment, and observation window. It is not a blanket security certification.

## What does UNKNOWN or HOLD mean?

It means the available evidence did not establish a definitive outcome within the observation window. Missing confirmation is not proof of failure. Depending on the system, the next step may be reconciliation, an additional observation, or a scoped re-test — not an automatic blind retry.

## Does payment confirmation prove delivery?

No. A payment event is evidence about payment. It does not by itself prove that execution completed or the requested resource was delivered. Argus keeps payment, execution, and delivery evidence conceptually separate.

## Is every Argus report published publicly?

No. Only selected records are published in the public signed registry. Console reports and private engagements are not automatically made public. Customer identity, test data, and evidence must not be published without authorization.

## Does Argus replace a smart-contract audit or penetration test?

No. Argus complements code review, smart-contract audits, protocol conformance, penetration testing, internal QA, and resilience testing by focusing on externally observable failure behavior. It is not a substitute for those disciplines.

## Can an Argus report help with fundraising or investor due diligence?

It can provide an independent technical evidence input. A report can show what system/build was tested, which failure scenarios were exercised, what evidence was captured, what was found, and what remains unresolved. It is not an investment recommendation, financial audit, legal opinion, or guarantee that the product is risk-free.

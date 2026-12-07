# Who should use Argus

Argus is for teams whose software can spend money, consume paid services, execute tasks, or create obligations that must be fulfilled — especially when an AI agent or automated workflow acts without a human approving every step.

## 1. Founders preparing for a pilot or launch

A product can look convincing in a demo and still fail when a response disappears, a retry races with the original request, a process restarts, or payment and delivery become separated.

Argus helps founders ask a more useful pre-launch question:

**Can we show, with independent evidence, how the product behaves when the expected path breaks?**

A scoped assessment can help a team:
- find failure modes before a customer pilot;
- distinguish product defects from test-environment or integration problems;
- document what was tested and what remains unknown;
- re-test a pinned fix rather than relying only on a developer's statement that it is fixed.

## 2. Pre-seed and seed teams preparing for investors

For an early-stage company, technical credibility is often presented through a live demo, architecture diagram, roadmap, and founder explanation. Those materials are useful, but they do not independently establish how the system behaves under failure.

Argus can provide an additional evidence layer for technical diligence.

A useful investor-facing package may include:
- the identity and version/commit of the tested system;
- the agreed test boundary and authorization;
- the normal-path readiness result;
- the scenario list and why each scenario matters;
- observed results and evidence references;
- PASS, FAIL, HOLD, or other applicable classifications;
- limitations, excluded cases, and unresolved questions;
- a re-test record tied to a vendor-pinned build, where remediation has been completed.

This gives an investor or technical reviewer something more concrete than a polished marketing wrapper: a bounded set of reproducible observations that can be inspected and challenged.

**What it does not provide:** Argus is not an investment recommendation, financial audit, legal opinion, regulatory certification, or guarantee of future performance. A successful scoped test is evidence about the tested build, interface, scenarios, and conditions — not proof that the entire company or product is risk-free.

## 3. Investors, accelerators, and technical diligence teams

Investors and ecosystem programs can use Argus as an independent technical diligence input when a portfolio company:
- operates AI agents that buy or sell services;
- connects to payment rails, wallets, facilitators, or paid APIs;
- executes actions with external consequences;
- relies on retries, asynchronous delivery, or multi-party settlement;
- claims production readiness based mainly on internal tests or demonstrations.

A diligence reviewer can request a scoped test and inspect the evidence. The company should remain involved in defining the target and authorizing the test; Argus does not test systems without permission.

## 4. Builders of AI agents and autonomous workflows

Relevant systems include:
- agents that purchase data, compute, API calls, or other services;
- agent marketplaces and tool-use platforms;
- buyer and seller agents that negotiate or execute paid tasks;
- workflows that trigger refunds, bookings, fulfillment, or other external actions;
- MCP-connected agents and services where tool execution has economic consequences.

## 5. Payment and infrastructure providers

Argus can complement protocol and code-level work for:
- payment gateways and facilitators;
- x402 and other agentic payment implementations;
- API providers with pay-per-call models;
- marketplaces, billing systems, and settlement services;
- SDKs and orchestration layers that sign, retry, verify, settle, or deliver.

The goal is not to repeat a conventional code audit. It is to observe whether the external system preserves its stated economic and operational invariants when the other participant behaves badly or the environment becomes unreliable.

## 6. Security, QA, and integration teams

Argus can add a failure-behavior layer alongside:
- unit and integration tests;
- protocol conformance tests;
- smart-contract and source-code audits;
- penetration testing;
- chaos and resilience engineering;
- vendor acceptance testing.

These disciplines answer different questions. Argus focuses on externally observable behavior and evidence across payment, execution, delivery, and recovery.

## When Argus is probably not the right tool

Argus may not be the right first step if:
- the system has no external action, payment, delivery, or stateful workflow to test;
- the owner cannot provide authorization or a safe test environment;
- the only requirement is source-code review or formal protocol conformance;
- the target cannot expose enough observable behavior to support a meaningful verdict.

A readiness discussion can establish whether a target is testable before a paid engagement is scoped.

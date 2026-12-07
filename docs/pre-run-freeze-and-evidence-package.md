# Pre-run freeze and evidence package

Argus treats a test report as the human-readable view of a defined, reproducible run. The report must remain traceable to the conditions fixed before execution and to the machine-readable evidence captured during the run.

## 1. Pre-run freeze

Before the measured run, the engagement should freeze and record:

- the authorized system under test (SUT), endpoint/interface, version or build where available;
- the declared SUT role and the counterparty role exercised by Argus;
- scope, exclusions, permitted actions, and safety limits;
- exact scenario IDs and the applicable scenario-definition references;
- expected invariants and the pre-existing evaluation policy;
- environment, execution mode, adapters, configuration, and observation windows;
- evidence sources, data handling, and retention/redaction rules.

The freeze record establishes what was intended to be tested before results are known. Material changes require a new recorded revision; the original conditions must not be silently rewritten after execution.

A freeze is not a readiness check, a test run, or a post-run registry seal. The applicable readiness gate is performed separately. The available gate and its enforcement depend on the execution path; a local mock smoke test must not be presented as proof that an external SUT is ready.

## 2. Run and evidence lifecycle

`DRAFT → AUTHORIZED → FROZEN → READINESS CHECK → EXECUTION → EVALUATION → SEALED (where supported) → EXPORTED`

The report must disclose deviations, skipped scenarios, failed readiness checks, missing observers, and harness errors. A scenario that was not validly measured must not be represented as a successful test.

## 3. PDF plus machine-readable evidence

A delivered PDF report must be accompanied by the corresponding machine-readable run package. The PDF explains the result; it is not the evidence itself.

The package should include, where generated and permitted by the engagement:

- the frozen plan or immutable reference to it;
- run metadata, engine/version references, and effective configuration reference;
- structured scenario results and assertion outcomes;
- raw or primary machine-readable observations, event streams, logs, receipts, and ledgers;
- evidence references used by every finding and verdict;
- a package manifest with artifact names, sizes, and SHA-256 digests;
- a registry seal and verification output only when the run was actually sealed and verified through that process.

The package must not manufacture missing artifacts to fill a template. If a data source was unavailable, the report states that limitation.

## 4. Integrity and privacy

A hash proves that a delivered file matches the hashed content; it does not, by itself, prove who approved the test plan or who produced the evidence. A signature and its trust model must be identified before making an authentication claim.

Credentials, private keys, tokens, cookies, and unrelated personal data must not be included in a customer-facing package. Redacted or derived artifacts must be labelled as such and hashed in their delivered form. Restricted originals may be retained separately under the agreed data policy.

## 5. Keep three artifacts distinct

- **Run package:** machine-readable records and evidence delivered for a specific run.
- **PDF report:** human-readable interpretation contained in or linked to that package.
- **Registry seal:** a signed, hash-chained public attestation, where the registry workflow is used.

A Console report is not automatically a public registry seal. A public registry seal is not a blanket security certification. Private client work is not published without authorization.

## 6. Current implementation boundary

Argus already has campaign-level pre-registration, role-specific Block B readiness gates, machine-readable run artifacts, and signed registry records that pin evidence hashes. However, the available documentation and campaign layouts do not establish that every execution path currently emits one universal freeze manifest or one standardized complete export package.

This guide describes the reporting contract and the intended operator discipline. It does not claim that a universal freeze generator, PDF generator, or package validator is already implemented, and it does not change scenario definitions, assertion logic, verdict semantics, or the registry trust model.

For the detailed operator procedure and audit notes, see the private product documentation maintained with the engine.
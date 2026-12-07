# Pre-run freeze, report and evidence package

Argus treats the final report as a human-readable compilation of the complete evidentiary record for a run. It must connect the public pre-run declaration of conditions to the measured observations, evaluation, and verifiable evidence artifacts.

## 1. Public pre-run freeze

Before the measured run, Argus may publish a separate, public pre-registration document and machine-readable freeze object in the repository. This fixes the SUT/version pins, scope, roles, scenario IDs, expected invariants, test parameters, budgets, observation windows, safety limits, and other material conditions before the results are known.

The public freeze is **not** a run verdict, a PASS/FAIL decision, or a post-run registry seal. It is pre-run evidence of what Argus committed to testing.

The established publication pattern is:
1. commit the preregistration document and machine-readable freeze file to the public repository;
2. publish the repository commit reference and canonical preregistration hash in the relevant public issue/thread before the first measured SUT call;
3. preserve the public post URL, author, timestamp, commit SHA, file path, and hash in the run package;
4. execute only under those frozen conditions, or publicly disclose a material amendment before the affected work.

The repository commit and public pre-run post provide inspectable chronology. The hash binds the announced freeze to the exact content. A hash alone does not identify who approved the conditions. Any signature on a freeze file must be described according to its actual key model; it does not make the freeze a registry verdict.

Existing public examples include:
- [HookGuard freeze 0031](../sut-hookguard/freeze-0031.signed.json)
- [Fiangshi preregistration 0032](../sut-fiangshi-census/PREREG-0032.md) and [machine-readable freeze](../sut-fiangshi-census/freeze-0032.signed.json)
- [Paidfor preregistration 0035](../sut-paidfor/freeze-0035.prereg.json)
- [x402-lens rerun preregistration 0036](../sut-x402-lens-rerun/freeze-0036.prereg.json)

The campaigns use different formats and signing mechanics. The final report must describe the actual method used for its run, not assume a universal signature mechanism.

## 2. Dedicated freeze section in the final PDF

Every full technical report should include a dedicated **Pre-Run Freeze & Public Pre-Registration** section with:

- freeze ID and revision;
- repository file path and public commit SHA;
- public preregistration post URL, author, and timestamp;
- canonical freeze/preregistration hash and hash algorithm;
- SUT/version pins and provenance;
- frozen scope, roles, scenario IDs, expected invariants, test parameters, observation windows, budgets, and safety limits;
- vendor-provided conditions pinned before execution;
- amendments and their chronology;
- a clear statement that the freeze is a pre-run declaration, not a verdict or registry seal.

The PDF links to the original public Markdown/JSON freeze artifacts. The exact original freeze files and verification metadata are included in the machine-readable evidence package.

## 3. Run and evidence lifecycle

`PUBLIC PRE-REGISTRATION / FREEZE → READINESS CHECK → EXECUTION → EVALUATION → POST-RUN REGISTRY SEAL (where supported) → REPORT & EXPORT`

The report must disclose deviations, skipped scenarios, failed readiness checks, missing observers, and harness errors. A scenario that was not validly measured must not be represented as a successful test.

Freeze and readiness are separate. A local mock smoke test must not be presented as proof that an external SUT is ready.

## 4. PDF plus machine-readable evidence

A delivered PDF report must be accompanied by the corresponding machine-readable run package. The PDF compiles and explains the evidentiary record; it is not the evidence itself.

The package should include, where generated and permitted by the engagement:

- the exact public freeze/preregistration artifacts and their public chronology;
- run metadata, engine/version references, and effective configuration reference;
- structured scenario results and assertion outcomes;
- raw or primary machine-readable observations, event streams, logs, receipts, and ledgers;
- evidence references used by every finding and verdict;
- a package manifest with artifact names, sizes, and SHA-256 digests;
- a registry seal and verification output only when the run was actually sealed and verified through that process.

The package must not manufacture missing artifacts to fill a template. If a data source was unavailable, the report states that limitation.

## 5. Integrity and privacy

A hash proves that a delivered file matches the hashed content; it does not, by itself, prove who approved the test plan or who produced the evidence. A signature and its trust model must be identified before making an authentication claim.

Credentials, private keys, tokens, cookies, and unrelated personal data must not be included in a customer-facing package. Redacted or derived artifacts must be labelled as such and hashed in their delivered form. Restricted originals may be retained separately under the agreed data policy.

## 6. Keep the three evidentiary stages distinct

- **Public freeze:** pre-run declaration of conditions and expectations.
- **Run evidence and report:** what was actually observed, how it was evaluated, and what the evidence supports.
- **Registry seal:** a separate post-run public attestation, where the registry workflow is used.

A Console report is not automatically a public registry seal. A public registry seal is not a blanket security certification. Private client work is not published without authorization.

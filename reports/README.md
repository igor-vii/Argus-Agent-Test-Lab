# Argus Lab — Published Reports

Human-readable, evidence-backed technical assessment reports for published
engagements. This directory is the public landing place for report
deliverables. Each report compiles the complete evidentiary record of one
run: freeze chronology, measured results, findings, unresolved gaps, and the
registry binding — following the canonical template
(`ARGUS-TECHNICAL-ASSESSMENT-REPORT.md`) and the
`argus-technical-report-v1` schema.

## Layout convention

```text
reports/<seq>-<slug>/
  ARGUS-REPORT-<seq>.pdf            the delivered PDF report
  ARGUS-REPORT-<seq>.md             Markdown source of the same content
  ARGUS-REPORT-<seq>.report.json    machine-readable companion (schema v1)
```

## Rules

- A report is published here only when the underlying run is sealed in the
  registry and the disclosure class permits it (`APPROVED NAMED PUBLIC` or
  `REDACTED PUBLIC`). Private client work is never auto-published.
- A published report never rewrites sealed history. Corrections go through
  the registry correction path (`amends`); a superseded report stays in
  place with `report_status: SUPERSEDED` in its metadata and JSON companion.
- Every material claim in a report must map to the evidence pack of the
  corresponding seal (`attestations/evidence/<seq>-<slug>/`), and the
  PDF/Markdown/JSON trio must share the same report ID and run ID.
- Binary deliverables are committed from a trusted environment by the
  operator; the Markdown source and the JSON companion are authoritative
  for content at all times.

## Index

| Report | Run | Subject | Result | Files |
|---|---|---|---|---|
| ARGUS-RPT-0038-SBS19 v1.0 | 0038 — S-BS-19 cycle 2 (run-2026-12-13T07:52:38Z) | @blockrun/nano-client 0.9.0-rc (repo build @ 900be956) — F1/F2/F3 fix verification | 24 PASS / 0 DIVERGE / 0 DX; seal [argus-seal-0038](../attestations/records/0038-s-bs-19-cycle-2-vs-blockrun-nano-client-0-9-0-rc-repo-build-.seal.json) | [PDF](0038-sbs19-nano-090/ARGUS-REPORT-0038.pdf) · [MD](0038-sbs19-nano-090/ARGUS-REPORT-0038.md) · [JSON](0038-sbs19-nano-090/ARGUS-REPORT-0038.report.json) |

On-site rendering of the record: [argus-lab.tech/seal/0038](https://argus-lab.tech/seal/0038).

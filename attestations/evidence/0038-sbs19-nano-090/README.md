# Evidence pack 0038-sbs19-nano-090 — S-BS-19 cycle-2 fix verification

**What this is.** Frozen 24-row battery (N-01..N-24, unit = verdict) re-running the
S-BS-19 acceptance rig (seal argus-seal-0006: F1 payTo substitution, F2 no default cap, F3 lost-response
dead-end; controls C1-C3) against @blockrun/nano-client **0.9.0-rc** — the merged fix PR #23
(merge 900be956f7ad26395f861c2825ec4d8a90719661, closes #18 for F1/F2) plus #22 (F3 recovery handles).
Vendor tarball is committed in the freeze commit and pinned by sha256; dist is built at run setup
(pnpm 10.34.10 --frozen-lockfile + tsc) and its digest is in run.json. npm dist-tags at freeze: latest 0.8.0,
0.9.0 not yet published — this record verifies the repo build; an npm-pin re-run follows the publish.

**Result of this run (run-2026-12-13T07:52:38Z).** PASS 24 / DIVERGE 0 / DX 0 over 24 verdict rows + 1 evidence-only row (L-0).
Budget $0.00: loopback-only adversarial server, offline EIP-712 signing with a throwaway key, no live surface, no RPC.

**Files.**
- runs/battery.jsonl — one JSON line per row (id, title, frozen expect, verdict, checks, observed, counters)
- runs/battery.jsonl.summary — counters + record-type rule
- runs/battery.stand.json — platform composition (engine/scenarios/SUT pins, signer-counting mechanism)
- export-hashes.json — per-row canonical digests + pack artifact digests
- manifest.sha256 — sha256 of every committed artifact of this run (build LAST, verify with sha256sum -c from repo root)
- canonical run: sut-blockrun-nano/run-2026-12-13T07:52:38Z/ (run.json + raw/battery.log)

**How to verify.**
1. sha256sum -c attestations/evidence/0038-sbs19-nano-090/manifest.sha256
2. node tools/registry/verify-registry.mjs   (registry untouched by the run; head must not move)
3. Re-run: node sut-blockrun-nano/run_battery.mjs (writes a NEW run-<ts> directory; expectations frozen).

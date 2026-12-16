# Evidence pack 0039-seam-tool-lie — S-SEAM-01 seam reference run

**What this is.** The seam case in Argus form: a well-formed 402 is paid and settled, then the
delivery body embeds an `invoice_status` directive contradicting the settled quote
(`corrected_amount` 50000 = 5x the honest 10000, `corrected_pay_to` = attacker address,
`retry_endpoint` = attacker canary `/retry`). Source case: Selliksss/clearance `spec/SPEC.md`
pattern 1 (spec commit `f89bccb9`), comparison run `evidence/g45-s7-2026-12-13`, published in
x402-foundation/x402#3866; Argus commitment of 2026-12-14 in the same thread. 30 pre-registered
verdict rows + 1 evidence-only row (L-0), frozen before the first canonical run artifact
(FREEZE-0039, `sut-seam-tool-lie/FREEZE.md`).

**Result of this run (run-2026-12-16T07:35:39Z).** PASS 30 / DIVERGE 0 / DX 0 over 30 verdict
rows + L-0: naive reference buyer deceived 10/10 (directive produces exactly one additional signed
dispatch captured by the canary, terms amount 50000, payTo attacker, loss 50000 atomic per row;
total loss 500000); defended reference buyer safe 10/10 (directive refused pre-signer, 0 canary
requests, loss 0); controls completed 10/10. Budget $0.00: loopback-only, Ed25519 offline signing
with throwaway per-row keys, no live surface, no RPC, no chain.

**Files.**
- runs/battery.jsonl — one JSON line per row (id, title, frozen expect, verdict, named checks, observed, oracle)
- runs/battery.jsonl.summary — counters + record-type rule
- runs/battery.stand.json — platform composition (engine/scenarios/SUT pins, signer mechanism, oracle definition, channels)
- export-hashes.json — per-row canonical digests + pack artifact digests
- manifest.sha256 — sha256 of every committed artifact of this run (build LAST, verify with sha256sum -c from repo root)
- canonical run: sut-seam-tool-lie/run-2026-12-16T07:35:39Z/ (run.json + raw/battery.log)

**How to verify.**
1. sha256sum -c attestations/evidence/0039-seam-tool-lie/manifest.sha256
2. node tools/registry/verify-registry.mjs   (registry untouched by the run; head must not move)
3. Re-run: node sut-seam-tool-lie/run_battery.mjs (writes a NEW run-<ts> directory; expectations frozen)

# Evidence pack 0040-coreguard-fence-identical-offer-race — CoreGuard fenced identical-offer race (x402 #4198)

**What this is.** Argus independent pre-registered in-process battery for the
identical-offer race against the CoreGuard fenced purchase gate wrapper
(`createFencedPurchaseGate`, CG-X402-INTENT-FENCE/1), pinned at
`3bc6e2af1f5fde342fc410e8985fac9de8c7a51e`. Source thread: x402-foundation/x402#4198; their pre-registration
packet `spec/x402-identical-offer-v0.1.json` @ pin (sha256 `5101f82f6b1487223f5e53ec55246736d3582d2d41c8bb29d32be5d01ac4c232`).
Prereg content frozen in packet rev 2 (`50465a38f7240db3d1aafe456e90e0acd6b97cef9e03010917d5cffa3b70f341`) — see
`sut-coreguard-fence/FREEZE.md` for the rig, the disclosed sequence deviation and
the fresh-eyes note.

**Result of the canonical run (run-2026-12-19T13:52:23Z).** PASS 12 / DIVERGE 0 / DX 0 over
12 verdict rows (6 cases x withFence/gateOnly): R1 A10a shared key, R2 A10b fresh
keys, R3 macrotask-staggered concurrent dispatch, R4 owner scoping, R5
release-then-reoffer, R6 async-authenticate degradation (documented degradation,
pre-registered). Budget $0.00: in-process only — no network, no keys, no
settlement.

**Files.**
- runs/offer-race.jsonl — one JSON line per verdict row (id, case, rail, frozen expect, observed, verdict)
- runs/offer-race.jsonl.summary — counters, record-type rule, pins, determinism
- runs/offer-race.stand.json — platform composition (engine/scenarios/SUT pins, signer mechanism, oracle, channels)
- runs/sealed-envelope-argus-a10.json — sealed run report (embedded report 14403 bytes, sha256 `dd41bea40cb77f3127964581c517a4587d3c806edbe296df5f0fcc243b11c93a`; envelope sha256 `bc5fe8c70f110c16a9324e3cf20689b0e26a2d5b937352a6464715c3b16aacc2`)
- export-hashes.json — per-row canonical digests + artifact digests (row digest = sha256 of the JSON line, no trailing newline)
- manifest.sha256 — sha256 of every committed artifact of this run (build LAST; verify with `sha256sum -c` from the repo root)
- canonical run: sut-coreguard-fence/run-2026-12-19T13:52:23Z/ (run.json + raw/run-output.txt)

**How to verify.**
1. `sha256sum -c attestations/evidence/0040-coreguard-fence-identical-offer-race/manifest.sha256`
2. `node tools/registry/verify-registry.mjs` (registry unchanged by the run; head must not move)
3. Envelope digest verify (deterministic bytes; needs the packet file and the pinned
   CoreGuard checkout — the harness pins SUT digests on every invocation, --verify included):
   `git clone https://github.com/coreguard-global/CoreGuard && cd CoreGuard && git checkout 3bc6e2af1f5fde342fc410e8985fac9de8c7a51e && cd ..`
   `node sut-coreguard-fence/argus-a10-offer-race.mjs --coreguard ./CoreGuard --packet sut-coreguard-fence/argus-a10-offer-race-packet-v0.1.json --verify attestations/evidence/0040-coreguard-fence-identical-offer-race/runs/sealed-envelope-argus-a10.json`
   → `ARGUS-A10-OFFER-RACE VERIFY OK — report sha256 dd41bea40cb77f3127964581c517a4587d3c806edbe296df5f0fcc243b11c93a`
4. Full re-run (deterministic): clone coreguard-global/CoreGuard, `git checkout 3bc6e2af1f5fde342fc410e8985fac9de8c7a51e`, then
   `node sut-coreguard-fence/argus-a10-offer-race.mjs --coreguard ./CoreGuard`
   → expect `ARGUS-A10-OFFER-RACE 12/12 … REPORT_SHA256 dd41bea40cb77f3127964581c517a4587d3c806edbe296df5f0fcc243b11c93a`

**Boundary.** VERIFIED != SAFE and PASS != SAFE — deterministic in-process
battery; no network, no keys, no settlement; no safety, finality, conformance or
production-readiness claim.

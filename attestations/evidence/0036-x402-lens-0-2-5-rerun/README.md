# 0036-x402-lens-0-2-5-rerun — evidence pack

Rerun of the frozen D-01…D-21 corpus (seal-0023) against the published npm artifact
`@x402-lens/*` **0.2.5**, per the pre-registration freeze posted in
Rozenberg888/x402-lens#1 at 2026-12-02T05:54:17Z.

- Window: 2026-12-02T06:23:51.104Z → 2026-12-02T06:24:16.793Z UTC (clean canonical run, v24.22.3).
- Verdict line: **21 sealed sessions: 19 PASS / 2 DOCUMENTED / 0 FAIL.**
- The two vendor-pinned fixes are confirmed:
  - `l_settle_pending` DOCUMENTED→PASS: `payment.settle_failed` now carries the populated
    non-terminal finding (`code: settlement_pending`, severity warn) via `settleResponseFromError`.
  - `l_facilitator_flat_headers` DOCUMENTED→PASS: a flat `facilitatorHeaders` object throws
    `ConfigError` (field `facilitatorHeaders`) at config resolution — the SUT process fails to
    start before any request; zero facilitator contact, zero delivery.
  - `l_settle_fail_auth` stays DOCUMENTED (the D-05 authorization-flow trade-off is unchanged),
    and the diagnosis-path check passes: populated terminal finding (`code: settlement_failed`,
    severity error).
- CLI hardening (PASS→DOCUMENTED, vendor-documented in the shipped README §CORS):
  `cors: true` sets only the payment expose/allow headers and does not set
  `Access-Control-Allow-Origin`; `x402-lens inspect` detects it and the exit code gates on
  report issues (D-20 contract held). 0023 observed exit 0 because the 0.2.0 report lacked the
  Allow-Origin check.
- Zero new divergences: mechanical comparison against the sealed 0023 fixture
  (fixture-seal-0023.json, sha256 c7ebea04737851c5882c1037289ed1d7e8c0ae1d6591588f9a97c45259b64216); three allowed deltas, none unexplained.

## Files
- `run.json` — run window, pin verification (installed integrity == freeze pins, enforced
  pre-run by the battery: exit 2 on mismatch), rerun-expectation summary.
- `x402-lens-0036.fixture.json` — the canonical clean-run fixture (sealed evidence):
  per-session facts, ledgers summaries, rerun_expectations block with verbatim evidence.
- `x402-lens-0036.fixture.run1.json` — the first-run fixture, preserved as METHODOLOGY
  evidence (see the methodology note in the record): one non-PASS session
  (`l_cli_inspect_doctor` FAIL) attributed to a matcher artifact (the matcher pinned the
  0.2.0 CLI report shape); per the seal-0023 methodology the matcher was updated to the
  shipped 0.2.5 documented contract and the clean run is sealed. Run-1 raw ledgers stay
  lab-local (/tmp), as at 0023.
- `manifest.sha256` — hashes of every file in this directory.

## Reproduce
```
# stand: sut-x402-lens-rerun/ (battery kit + package-lock with the pinned artifacts)
cd sut-x402-lens-rerun && npm ci
ARGUS_LAB_COMMIT=a4a69cbabf8358383df9c8188b2b57c0874bcad5 node battery-lens-a10-rerun.mjs
```
$0.00 end to end: mock facilitator on 127.0.0.1, settlement mocked, throwaway unfunded
keys, no live chain, no external network.

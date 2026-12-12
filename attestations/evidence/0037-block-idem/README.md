# Evidence pack 0037 — Block-I payment-identifier replay ladder

Canonical run: `sut-block-idem/run-2026-12-12T19:04:12Z` (window 2026-12-12T19:04:12Z .. 2026-12-12T19:04:12Z, exit 0).
Superseded run kept on disk: `sut-block-idem/run-2026-12-12T19:02:33Z` — checker-defect execution (three false DIVERGEs:
two settle-count timing bugs in I-05/I-06 checks, one mis-modeled predicate in I-03).
Rows and the expected column were identical in both runs; only the checker changed,
so run-1 is retained as raw history and run-2 is the canonical one.

## What ran
`node sut-block-idem/battery.mjs sut-block-idem/run-2026-12-12T19:04:12Z` — self-contained mirror of the
payment-identifier enforcement contract (shapes A/B, persisted settlement-reference
lock, TTL 10 min, emulated authorizationState observer). Mock rail, $0.00: no wallet,
no live seller, no network calls.

## Results
12/12 PASS on the frozen expected column; OBSERVED spec-gap rows I-09 (malformed id =
silent no-op, indistinguishable from absent) and I-11 ("never settle twice" is
per-(method, path), not per-id globally) conform to the declared contract and are
graded as spec-gap candidates for x402#4198, not mirror defects.

## How to verify
    sha256sum -c manifest.sha256        # from the repository root
    node tools/registry/verify-registry.mjs
    node sut-block-idem/battery.mjs <fresh-dir>   # deterministic re-run, 12/12 expected

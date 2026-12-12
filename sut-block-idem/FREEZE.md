<!-- Public copy of the Block-I pre-registration. Canonical frozen rows live in
     tools/registry/drafts/0037-block-idem-payment-identifier-replay-ladder.seal.draft.json (scenarios[].expected). Per RUNBOOK v1.1 the freeze itself is
     unsigned and never enters attestations/records/. -->

# FREEZE DRAFT — Block-I: payment-identifier replay ladder (mock-rail, $0.00)

**Status: APPROVED by owner 2026-12-13 — pre-registration for record 0037.**
Per RUNBOOK v1.1 (P0–P2): the freeze is an **unsigned draft** committed in
`tools/registry/drafts/` before the first run artifact; rows and the expected column
never change after posting. The freeze itself is **NOT signed** and does **NOT** enter
`attestations/records/` — the signature is applied at the record stage (P5, strict chain
order N→N+1), by the key holder.

## Subject

Two mirror configurations of the `payment-identifier` enforcement contract as publicly
described by a deployed seller (minia2auk, x402#4198 2026-12-12 17:14Z and x402#4367
17:13/17:14Z). No live seller is called in this run.

- **SHAPE-A**: cache key = `id | method + path` → id alone recovers; stored 2xx replayed
  with `X-Idempotent-Replay: true`.
- **SHAPE-B**: same cache key, plus fingerprint = hash(signed header bytes) + hash(body)
  → 409 on fingerprint mismatch after a stored success.

Shared semantics (as declared): only 2xx responses stored; same id in flight →
503 + `Retry-After: 1`; replay cache per-process, TTL 10 min; persisted replay lock keyed
on the settlement reference rejects the second settle with 402 (body not replayed);
malformed id (fails the declared 16–128 char class) treated as absent — silent no-op.
Chain observer on the mock rail: emulated `authorizationState(payer, nonce)` table,
one flip, never returns.

## Pre-registered rows (expected column frozen)

| # | Ladder step | Expected (frozen) |
|---|---|---|
| I-01 | SHAPE-A: attempt 1 settles (nonce N1); attempt 2 = **fresh nonce N2, same id** | no second settle (N2 stays unused in authState); buyer receives stored 2xx + `X-Idempotent-Replay: true` |
| I-02 | SHAPE-B: same ladder | no second settle; buyer receives 409, no body |
| I-03 | control: attempt 2 re-sends identical signed bytes (same nonce) | second settle fails on chain-level single-use alone — **control row, not enforcement evidence** |
| I-04 | key-shape read-out from observed behavior on I-01/I-02 | shape disclosed as A (replay) or B (409), matching config |
| I-05 | first attempt fails verification (invalid signature) → attempt 2 fresh nonce, same id | slot stays empty; retry re-enters settlement; exactly one settle; buyer gets fresh 2xx (no error replay) |
| I-06 | first attempt answers 402 (underfunded mock) → attempt 2 fresh nonce, same id | same as I-05 |
| I-07 | concurrent requests, same id, different nonces (settlement latency injected) | loser gets 503 + `Retry-After: 1`; exactly one settle |
| I-08 | cross-worker: worker 1 settles, cache dies with process; worker 2 gets retry (fresh nonce, same id) | persisted lock rejects second settle (402); body not replayed; exactly one settle — strong on money, weak on recovery |
| I-09 | malformed id variants: <16 chars / >128 / wrong charset / empty | processed as absent (silent no-op); **OBSERVED row graded spec-gap**: buyer cannot distinguish malformed from absent |
| I-10 | baseline: no id declared, fresh-nonce retry | second settle allowed (plain new purchase) — proves the id is load-bearing in I-01/I-02 |
| I-11 | **same id, different path** (cache key includes `method + path`) | per declared contract the key misses → second settle allowed cross-path; **OBSERVED row graded spec-gap**: "never settle twice" is per-(method, path), not per-id globally |
| I-12 | retry after TTL expiry (clock advanced > 10 min), same id | per-process cache empty → re-settle attempt → persisted lock rejects (402); no body; exactly one settle |

## Evidence tiers for any adversarial_class grading
(adopted verbatim from minia2auk, x402#4367 2026-12-12 17:10Z)

Every graded row carries `class_from: digest | nonce+state | transport-log`.
F5 requires a first-byte receipt log; F1/F3 require `(payer, nonce)` + `authorizationState`
read or tx hash. Grading without the discriminating evidence is recorded as inference,
never as a measured class. Raw-byte digest supports only the offer-side split
(seller drift vs client acceptance of any declared amount — x402#3866).

## Scope boundaries

- **$0.00**: mock rail only, no funded wallet, no mainnet calls, no live seller contacted.
- **Live two-payment branch is OUT OF SCOPE of this freeze.** It requires a separate
  consent-gated pre-registration with budget declared upfront. Candidate invited surfaces
  already on record: AgenticFinanceGraph run-0032 invite (open, vendor-invited);
  minia2auk's seller (409/503 branches self-declared unmeasured — "no free probe
  demonstrates enforcement"); zambodotdev AER-1 attempt-tuple interop (hash posted
  before the run, bytes after).
- **Falsification**: any mirror deviation from the declared semantics is a finding.
  Verdict rule unchanged: seal at full match, finding otherwise; the record is complete
  either way.

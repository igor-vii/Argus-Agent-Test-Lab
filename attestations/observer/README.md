# Observer registry — third trust root

What it is: signed records of **passive observations** of public x402
resource-server responses. The observer says exactly one thing and nothing
more: *“we sent an unpaid GET to this public URL at this time, here is the
result of the pre-registered 12-check spec.”* It never says the service is
good, secure, or endorsed. Site wording everywhere: **“observed, not
tested”** — observer badges never render green.

## The three trust roots (never merge)

| Registry | Path | Signer | Attests | Site look |
|---|---|---|---|---|
| Main | `attestations/records` | operator (offline key) | full pre-registered battery | green / amber seal |
| Self-run | `attestations/agent/records` | per-session agent key | self-report | slate, “self-reported” |
| **Observer** | `attestations/observer/records` | observer key (CI secret) | *a passive observation happened* | blue/gray/amber, **“observed, not tested”** |

Mechanism is identical to the agent self-test registry (reused verbatim): own
hash chain (genesis `prev_record_hash: null`), every record pins
`main_head_at_issuance` = SHA-256 of the main-registry head at signing time
(tamper-evident ordering without merging), and `verify-registry.mjs` accepts
each namespace only in its own mode. The verifier is three-way: main mode
rejects `argus-agent-self-*` and `argus-observer-*` record_ids; agent and
observer modes reject each other.

## Pre-registration: CHECK-SPEC-v1.json → v2 → CHECK-SPEC-v3.json

The 12 passive checks are defined **only** by `CHECK-SPEC-v<N>.json`. Every
observation record pins `check_spec: { version, sha256 }`; the verifier
recomputes the file hash and rejects any mismatch. The check set can never
silently drift under existing observations — a changed check set is a new
`CHECK-SPEC-v3.json` (and new records pin that). Checks do not adapt to
targets; that is the whole point.

**v2 (2026-12-22)** fixed the v1 network-family scoping defect: EVM-only
validation rules had been applied to non-EVM accept entries (mixed
`accepts[]` dragged Solana/XRPL/Lightning entries into EIP-712 domain and
EVM address grammar). v2 adds an explicit per-check status model
(`pass | fail | not_applicable | unknown`) and a per-family format table;
entries whose network namespace the spec does not define are reported
`unknown`, never `fail`. v1 records stand unchanged under v1; where v1
verdicts misrepresent a service, a signed **correction record** in this
chain declares exactly which checks on which records are superseded
(rig-side, not vendor-side), and re-observations under v2 reference the
superseded v1 record by hash (`supersedes`).

**v3 (2026-12-25)** fixes the transport defect: x402 v2 carries the payment
challenge in the base64-encoded JSON `PAYMENT-REQUIRED` response header, while
v1/v2 read only the 402 body. Servers that put terms in the header and return
an empty or hint body were scored against the body (e.g. `2/12` or `4/12`)
even though the challenge was valid on the wire. v3 resolves the effective
challenge from `PAYMENT-REQUIRED` when present (authoritative, standard or
URL-safe base64, padding optional), falls back to the 402 body only when the
header is absent, and fails closed — `UNKNOWN`, no draft, no record, no email —
if a present header cannot be decoded to a JSON object. Records now carry
`challenge_source: "header" | "body" | null`; `raw_402` stores the effective
challenge that was judged. v2 records stand unchanged under v2; a signed
correction record declares the affected body-only verdicts superseded, and
re-observations under v3 reference the superseded records by hash (`supersedes`).

## Ladder = transition between registries, never a mutable field

```
observer record            (crawler, passive checks — no authorization needed)
   ↓ owner claims the listing + consents, engine battery runs against it
observer record #2         (battery outcome, same observer root — operator-signed)
   ↓ operator reviews; only the operator root can vouch
main record                (references the observer records by hash)
```

There is no `tier` column anywhere. “Silver” is not a status bit that gets
flipped — it is the *presence of a signed record in a stricter registry*.
The console cannot mint it; the operator signs it or it does not exist.

## Key custody

The observer private key lives in GitHub Actions secrets
(`OBSERVER_PRIVATE_KEY_B64`, base64 of the `<key_id>.priv.json` bytes) —
never in the repository. Generate with
`node tools/registry/observer-keygen.mjs <key-id>`: the pub file lands in
`attestations/observer/keys/` (committed), the private file is written
outside the repo. Rotation follows the correction #0022 procedure: new key id,
pub file added, old pub file kept (records keep verifying under their own
signer_key_id); the rotation is recorded in the observer chain, never in main.
Losing the observer key cannot affect main-registry validity.

## What the crawler must never do

- no payment signatures, no funded transactions, no EIP-3009 authorization
- no fault injection, no replay, no flood — one GET per resource (+ /info)
- no simulation battery: the seeded battery says nothing about a live target
- no email: outreach is console-side, Phase 0 manual, never from UNKNOWN
- `UNKNOWN ≠ FAILURE`: gray badge, no red, no outreach on a single observation

Verify:

```
node tools/registry/verify-registry.mjs --registry=observer
```

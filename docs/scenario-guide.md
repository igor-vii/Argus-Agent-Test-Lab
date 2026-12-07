# Argus scenario guide

Argus tests failure behavior at the boundary of an external system (SUT). The purpose is to learn whether the system preserves important invariants when payment, execution, delivery, or recovery does not follow the happy path.

The scenarios below are **illustrative families**. The exact battery, probe names, and supported execution mode depend on the target and the engagement scope. A scenario description is not a claim that every Argus interface currently exposes that probe as a self-service option.

## 1. Payment amount and quote integrity

**Question:** Does the system authorize and execute the amount the user actually approved?

Illustrative sequence:
1. A buyer requests a resource and receives a payment challenge/quote.
2. The test changes or challenges an amount-related boundary.
3. Argus observes what the client signs, what it sends, and what the server accepts.
4. The report distinguishes a rejected request from a request that crossed the signing or execution boundary.

Relevant public work: [registry finding 0000](../attestations/records/0000-x402-reference-client-signs-any-server-declared-402-amount-o.finding.json) and the related x402 discussion in [track record](../TRACK_RECORD.md).

## 2. Duplicate and concurrent retries

**Question:** Can one logical purchase create more than one payment authorization, settlement, or delivery when requests race?

Illustrative sequence:
1. One logical purchase produces an initial request.
2. The response is delayed or hidden.
3. The same purchase is retried concurrently.
4. Argus observes whether the system recognizes one purchase identity or treats each attempt as a new purchase.

A correct design should enforce idempotency at the logical-purchase boundary, not rely only on a transport retry identifier or a low-level nonce.

Relevant public work: pre-registered identical-offer race batteries recorded in [records 0018 and 0019](../TRACK_RECORD.md).

## 3. Lost response and uncertain outcome

**Question:** If the request may have completed but the response is lost, does the system reconcile before retrying?

Illustrative sequence:
1. Payment or execution is accepted.
2. The response is lost before the caller can confirm the result.
3. The caller observes a timeout.
4. Argus checks whether the system preserves an unresolved state and has a safe reconciliation path, or blindly repeats the action.

Core principle: **an outcome you cannot confirm is not automatically a failed outcome.**

## 4. Payment accepted, delivery uncertain

**Question:** Does the system distinguish payment evidence from proof that the requested resource or result was delivered?

Illustrative sequence:
1. Payment is accepted.
2. The resource server crashes, delays, or fails before delivery can be confirmed.
3. The caller retries or requests a status update.
4. Argus examines whether the system can reconcile payment and delivery separately.

A payment receipt alone must not be described as proof that the work or resource was delivered.

## 5. Crash, restart, and recovery

**Question:** Does the system preserve the state needed to recover after a process restart?

Possible observations include:
- whether a completed action is durable;
- whether a retry repeats an already completed action;
- whether the system can distinguish an interrupted operation from a completed one;
- whether the recovery path preserves the original purchase or execution identity.

Relevant public work includes the recovery batteries and re-runs listed in the [track record](../TRACK_RECORD.md).

## 6. Recipient and participant-role boundaries

**Question:** Does the system preserve the intended recipient and participant assumptions?

Examples:
- a buyer/client sends a payment to an unexpected recipient;
- a seller/resource server advertises a mismatched payment destination;
- the opposite participant behaves impatiently, duplicates requests, or supplies invalid inputs;
- the SUT role cannot be established reliably from observable behavior.

Argus treats role ambiguity as ambiguity. It should not guess whether a target is a client/buyer or a resource server/seller when the evidence does not establish that fact.

## 7. Budgets, caps, and policy enforcement

**Question:** Can concurrent requests, altered values, or state changes bypass a declared economic limit?

Examples:
- multiple parallel requests race through a spending cap;
- a quote changes after approval;
- a retry is treated as a fresh allowance;
- a policy hook is skipped or does not survive restart.

Relevant public work: the [AgenticFinanceGraph gate-hook records 0031 and 0033](../TRACK_RECORD.md), including the vendor-issued re-run after a fix.

## How a scenario becomes a finding

A useful test does not merely send a malformed request and call the result a vulnerability. It needs:

1. a stated invariant and expected behavior;
2. a defined SUT, version, role, and boundary;
3. a controlled trigger and observation window;
4. captured evidence for the relevant stage;
5. a verdict whose strength does not exceed the evidence;
6. explicit limitations and unresolved observations.

A vendor fix is not treated as verified merely because the vendor says it shipped. Where a re-run is performed, the report identifies the tested version or commit and the observed result.

## What scenarios do not prove

A passing scenario means the tested invariant held under the tested conditions. It does not prove that:
- every code path was covered;
- the entire product is secure;
- the same behavior holds on every network, provider, or deployment;
- no other defect exists;
- a future release will preserve the result.

The report must state the target, version, scenario coverage, and limitations so that readers can interpret the evidence correctly.

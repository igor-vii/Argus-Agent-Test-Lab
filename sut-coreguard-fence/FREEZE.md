# FREEZE-0040 — CoreGuard fenced identical-offer race (A10, x402 #4198)

**Frozen:** packet rev 2 `argus-a10-offer-race-packet-v0.1.json`
(sha256 `50465a38f7240db3d1aafe456e90e0acd6b97cef9e03010917d5cffa3b70f341`, 12322 bytes) + harness `argus-a10-offer-race.mjs`
(sha256 `fe4c7bd3aa3f5d594d99f4e6dafdb6fc4ecf55341f706f4d55cbdd13904806d4`). The harness pins the packet digest, the CoreGuard pin and
every CoreGuard module digest and refuses to run on a mismatch.

**SUT (pinned):** coreguard-global/CoreGuard @ `3bc6e2af1f5fde342fc410e8985fac9de8c7a51e` —
`createFencedPurchaseGate` (CG-X402-INTENT-FENCE/1); module digests:
{
  "packages/x402/intent-fence.mjs": "b4570d6b4ee8c3e72c6479f6beb38c9caeac48f70fbf8c85d39393887f73d282",
  "packages/x402/idempotency.mjs": "eb8676d2d5023e9e2c46c821a2f718314b46bf34819103a6c61ac4993ed271c6",
  "packages/canonical/index.js": "68170a05e18f17124127848068eb8f518d4f366b1fb255fd1829ced0f1716060"
}

Their pre-registration packet `spec/x402-identical-offer-v0.1.json` @ pin
(sha256 `5101f82f6b1487223f5e53ec55246736d3582d2d41c8bb29d32be5d01ac4c232`, 4673 bytes).

**Rig:** in-process deterministic battery; fixed logical clock at 1000 (no
wall-clock data in the report); macrotask-staggered dispatch (second offer from
a later event-loop turn while the first signer is still in flight); deterministic
in-process signer stub — no keys, no network, no settlement.

**Oracle:** the harness asserts every frozen expectation field
(signerCalls, maxSignerInFlight, commitments, gateRows, rowlessOffers, outcomes,
replayCode, settled, fenceAfterSettle, fenceStoreSize; R4/R5 fence-state fields);
the report is serialized deterministically and sealed under sha256 —
`--verify` recomputes the digest offline without a rerun.

**Budget:** $0.00 — loopback/in-process only; no live seller, no RPC, no funded wallet.

**Wait window:** 0 hours — self-run, offline in-process against a pinned public commit.

**Row unit:** verdict (12 rows = 6 cases x withFence/gateOnly).

**Shakeout (disclosed in packet revisionNote):** rev 2 corrected R5 gateOnly
`maxSignerInFlight` 1 -> 2 measured in a discarded harness-shakeout run whose
other mismatches were harness ordering bugs (replay probe must run pre-settle to
observe REPLAY). No module-under-test behavior changed.

**Sequence deviation (disclosed, not backdated):** the packet was frozen (rev 2)
BEFORE the recorded run, but the public announcement push happened AFTER the run
executed on 2026-12-19 (canonical run window 2026-12-19T13:52:10Z–13:52:23Z UTC,
from artifact mtimes; the report itself carries no wall-clock data). The battery
is offline and in-process ($0.00, no external effects); mechanical witnesses:
REPORT_SHA256 `dd41bea40cb77f3127964581c517a4587d3c806edbe296df5f0fcc243b11c93a` reproduced byte-identically on two consecutive
runs, offline envelope verify, full sha256 pins in the evidence pack.

**Fresh-eyes review (RUNBOOK v1.3 §11.3):** skipped — no unseen-reviewer pass
before the recorded run; disclosed as a process deviation. Compensating controls:
frozen packet rev 2 predates the run, deterministic sealed report, offline
verification, full pins.

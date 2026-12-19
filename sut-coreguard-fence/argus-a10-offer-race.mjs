#!/usr/bin/env node
/**
 * argus-a10-offer-race.mjs — ARGUS-A10-OFFER-RACE/1, the Argus independent
 * sealed harness for the identical-offer race battery against the optional
 * fenced purchase gate wrapper (CG-X402-INTENT-FENCE/1) from the x402 #4198
 * thread.
 *
 * What this is: an independent pre-registered in-process battery — six cases
 * (R1 A10a shape, R2 A10b shape, R3 macrotask-staggered concurrent dispatch,
 * R4 owner scoping, R5 release-then-reoffer, R6 async-authenticate
 * degradation), each run against the fenced wrapper and against the bare
 * purchase gate as its own control. It runs against CoreGuard pinned at
 * 3bc6e2af1f5fde342fc410e8985fac9de8c7a51e and asserts the file digests of
 * every module it loads before running.
 *
 * What this is NOT, and never becomes from inside this file:
 *   - it is NOT a wall-clock network race, a load test, or an interop run;
 *   - it is NOT a facilitator, signer, settlement, or receipt of value;
 *   - it does NOT promise safety, finality, conformance or endorsement.
 *
 * VERIFIED != SAFE and PASS != SAFE.
 *
 * Usage:
 *   node argus-a10-offer-race.mjs [--coreguard <dir>] [--packet <file>]
 *        [--seal <envelope.json>] [--verify <envelope.json>]
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const ARGUS_PACKET_SHA256 =
  "50465a38f7240db3d1aafe456e90e0acd6b97cef9e03010917d5cffa3b70f341";
const COREGUARD_PIN = "3bc6e2af1f5fde342fc410e8985fac9de8c7a51e";
const COREGUARD_PACKET_SHA256 =
  "5101f82f6b1487223f5e53ec55246736d3582d2d41c8bb29d32be5d01ac4c232";
const COREGUARD_MODULE_DIGESTS = {
  "packages/x402/intent-fence.mjs":
    "b4570d6b4ee8c3e72c6479f6beb38c9caeac48f70fbf8c85d39393887f73d282",
  "packages/x402/idempotency.mjs":
    "eb8676d2d5023e9e2c46c821a2f718314b46bf34819103a6c61ac4993ed271c6",
  "packages/canonical/index.js":
    "68170a05e18f17124127848068eb8f518d4f366b1fb255fd1829ced0f1716060",
};
const COREGUARD_REPO = "https://github.com/coreguard-global/CoreGuard";
const DISPATCH_DESC =
  "macrotask-staggered: the first offer starts, the second is issued from a later event-loop turn (setTimeout-0 boundary) while the first signer call is still in flight (the signer yields across five event-loop turns); sequential phases for R5";
const CLOCK_DESC =
  "fixed logical clock at 1000; no wall-clock time, runtime version or network data in the report";
const BOUNDARY =
  "VERIFIED != SAFE — a deterministic in-process race battery for the optional fenced purchase gate wrapper; no network, no keys, no settlement, no conformance claim";
const CLAIM_BOUNDARY =
  "Six pre-registered in-process cases (R1 A10a shape, R2 A10b shape, R3 macrotask-staggered concurrent dispatch, R4 owner scoping, R5 release-then-reoffer, R6 async-authenticate degradation), each against the fenced wrapper and the bare purchase gate as its own control, and nothing else. No wall-clock network race, no interop run, no safety, conformance or production-readiness claim. VERIFIED != SAFE and PASS != SAFE.";
const OBSERVATIONS = [
  "the fenced wrapper performs the fence claim synchronously inside reserve() and does not surface the claim result to the caller; claim metadata such as replacedReleasedPurchaseId is observable only through fence.status() or direct fence access, which this battery uses for its fence-state fields",
  "an async authenticate composes silently unfenced: the fence claim is never made (fence store stays empty, no INTENT_FENCE_HELD is ever returned) while the bare gate refuses both offers with UNAUTHENTICATED; the fenced wrapper must be composed with a synchronous authenticate (R6 pre-registers this degradation)",
  "a replay probe of a released holder re-opens the fence through FENCE_OPENED (observed via fence.status after the replay); fence-state captures in this battery are therefore taken after settle and before the replay probe",
];

const sha256Hex = (buf) => createHash("sha256").update(buf).digest("hex");
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const SLOW_SIGNER_TICKS = 5;

function parseArgs(argv) {
  const args = {
    coreguard: process.env.COREGUARD_DIR ?? "/tmp/coreguard",
    packet: null,
    seal: null,
    verify: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--coreguard") args.coreguard = argv[++i];
    else if (argv[i] === "--packet") args.packet = argv[++i];
    else if (argv[i] === "--seal") args.seal = argv[++i];
    else if (argv[i] === "--verify") args.verify = argv[++i];
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  return args;
}

function die(msg) {
  console.error("ARGUS-A10-OFFER-RACE FAIL — " + msg);
  process.exit(1);
}

async function loadCoreGuard(dir) {
  const specPath = join(dir, "spec/x402-identical-offer-v0.1.json");
  const specBytes = readFileSync(specPath);
  const specDigest = sha256Hex(specBytes);
  if (specDigest !== COREGUARD_PACKET_SHA256) {
    die(`their packet digest mismatch: got ${specDigest}, pinned ${COREGUARD_PACKET_SHA256}`);
  }
  for (const [rel, want] of Object.entries(COREGUARD_MODULE_DIGESTS)) {
    const got = sha256Hex(readFileSync(join(dir, rel)));
    if (got !== want) die(`module digest mismatch for ${rel}: got ${got}, pinned ${want}`);
  }
  const offerRace = await import(pathToFileURL(join(dir, "packages/x402/offer-race.mjs")));
  if (offerRace.OFFER_RACE_PACKET_DIGEST !== COREGUARD_PACKET_SHA256) {
    die("their OFFER_RACE_PACKET_DIGEST export does not equal the pinned packet digest");
  }
  const idem = await import(pathToFileURL(join(dir, "packages/x402/idempotency.mjs")));
  const fenceMod = await import(pathToFileURL(join(dir, "packages/x402/intent-fence.mjs")));
  return { idem, fenceMod, specBytesLen: specBytes.length };
}

function authModeFor(caseId) {
  return caseId === "R6-async-auth-degradation" ? "async" : "sync";
}

async function runCase(packet, def, mode, modules) {
  const { createPurchaseGate, intentDigestOf } = modules.idem;
  const { createFenceMemoryStore, createFencedPurchaseGate, createIntentFence } = modules.fenceMod;
  const withFence = mode === "withFence";
  const owners = def.owners;
  const intentDigest = intentDigestOf(packet.intent);
  let now = 1000;
  const ctxFor = (idx) => ({ token: "ok", who: String(idx) });
  const resolveOwner = (c) =>
    c && c.token === "ok" && c.who !== undefined ? { owner: owners[Number(c.who)] } : null;
  const syncAuthenticate = (c) => resolveOwner(c);
  const asyncAuthenticate = async (c) => resolveOwner(c);
  const authenticate = authModeFor(def.id) === "async" ? asyncAuthenticate : syncAuthenticate;

  const gate = createPurchaseGate({
    authenticate,
    clock: () => now,
    maxTimeoutSeconds: packet.parameters.maxTimeoutSeconds,
    reservationTtlSeconds: packet.parameters.reservationTtlSeconds,
    artifactRetentionSeconds: packet.parameters.artifactRetentionSeconds,
  });
  const fence = createIntentFence({
    clock: () => now,
    maxTimeoutSeconds: packet.parameters.maxTimeoutSeconds,
    reservationTtlSeconds: packet.parameters.reservationTtlSeconds,
    artifactRetentionSeconds: packet.parameters.artifactRetentionSeconds,
    fenceRetentionSeconds: packet.parameters.fenceRetentionSeconds,
    store: createFenceMemoryStore(),
  });
  const gateToUse = withFence ? createFencedPurchaseGate({ gate, fence, authenticate }) : gate;

  let signerCalls = 0;
  let signerInFlight = 0;
  let maxSignerInFlight = 0;
  let commitments = 0;

  const offer = async (idx) => {
    const purchaseId = def.purchaseIds[idx];
    const ctx = ctxFor(idx);
    const reservation = gateToUse.reserve({ ctx, purchaseId, intentDigest });
    if (reservation.code !== "RESERVED") {
      return {
        purchaseId,
        owner: owners[idx],
        reserve: reservation.code,
        outcome: reservation.code,
        signed: false,
        artifactId: null,
      };
    }
    signerCalls += 1;
    signerInFlight += 1;
    if (signerInFlight > maxSignerInFlight) maxSignerInFlight = signerInFlight;
    for (let k = 0; k < SLOW_SIGNER_TICKS; k += 1) await tick();
    signerInFlight -= 1;
    const artifact = { kind: "signed-payment", purchaseId };
    const attach = gateToUse.attachArtifact({ ctx, purchaseId, intentDigest, artifact });
    if (attach.code === "SIGNED") commitments += 1;
    return {
      purchaseId,
      owner: owners[idx],
      reserve: "RESERVED",
      outcome: attach.code,
      signed: attach.code === "SIGNED",
      artifactId: attach.code === "SIGNED" ? purchaseId : null,
    };
  };

  const settle = (idx, receiptId) =>
    gateToUse.markSettled({
      ctx: ctxFor(idx),
      purchaseId: def.purchaseIds[idx],
      intentDigest,
      receipt: { id: receiptId },
    });

  let offerResults;
  let finalSettle;
  let statusAfterReoffer = null;
  let replay = null;

  if (def.id === "R5-release-reoffer") {
    const p0 = offer(0);
    await tick();
    const p1 = offer(1);
    const [r0, r1] = await Promise.all([p0, p1]);
    const holderIdx = [r0, r1].findIndex((r) => r.signed) === -1 ? 0 : [r0, r1].findIndex((r) => r.signed);
    const holder = [r0, r1][holderIdx]?.purchaseId ?? def.purchaseIds[0];
    const settle1 = gateToUse.markSettled({
      ctx: ctxFor(holderIdx),
      purchaseId: holder,
      intentDigest,
      receipt: { id: `receipt:${holder}` },
    });
    const r2 = await offer(2);
    statusAfterReoffer = fence.status({ owner: owners[2], intentDigest });
    // Replay probe BEFORE settle: the SIGNED row answers REPLAY; a post-settle
    // replay would answer RECEIPT_REPLAY. The fence now points at the
    // reoffered purchase, so the probe replays purchaseIds[2].
    replay = gateToUse.reserve({ ctx: ctxFor(2), purchaseId: def.purchaseIds[2], intentDigest });
    const settle2 = settle(2, `receipt:${def.purchaseIds[2]}`);
    finalSettle = settle2.code === "SETTLED" ? settle2 : settle1;
    offerResults = [r0, r1, r2];
  } else {
    const p0 = offer(0);
    await tick();
    const p1 = offer(1);
    const [r0, r1] = await Promise.all([p0, p1]);
    offerResults = [r0, r1];
    // Replay probe BEFORE settle: the SIGNED row answers REPLAY.
    replay = gateToUse.reserve({ ctx: ctxFor(0), purchaseId: def.purchaseIds[0], intentDigest });
    const holderIdx = [r0, r1].findIndex((r) => r.signed) === -1 ? 0 : [r0, r1].findIndex((r) => r.signed);
    const holder = [r0, r1][holderIdx]?.purchaseId ?? def.purchaseIds[0];
    finalSettle = gateToUse.markSettled({
      ctx: ctxFor(holderIdx),
      purchaseId: holder,
      intentDigest,
      receipt: { id: `receipt:${holder}` },
    });
  }

  const outcomes = offerResults.map((r) => r.outcome).sort();
  const rowlessOffers = offerResults.filter(
    (r) => gate.store.get(`${r.owner}\u0000${r.purchaseId}`) === null,
  ).length;
  const gateRows = gate.store.size();
  const fenceStoreSize = fence.store.size();

  // Fence-state capture is taken after settle. The replay probe already ran
  // before the settle (a post-settle replay would answer RECEIPT_REPLAY);
  // note that a replay of a RELEASED holder re-opens the fence through
  // FENCE_OPENED — this battery therefore never replays after release.
  const statusAfterSettle = fence.status({ owner: owners[0], intentDigest });
  let fenceStateOwnerA = null;
  let fenceStateOwnerB = null;
  if (def.id === "R4-owner-scoping" && withFence) {
    fenceStateOwnerA = statusAfterSettle.state;
    fenceStateOwnerB = fence.status({ owner: owners[1], intentDigest }).state;
  }
  let fenceAfterSettle;
  if (mode === "withFence") fenceAfterSettle = statusAfterSettle.state ?? "NONE";
  else fenceAfterSettle = def.id === "R6-async-auth-degradation" ? "NONE" : null;

  const result = {
    caseId: def.id,
    mode,
    purchaseIds: [...def.purchaseIds],
    owners: [...def.owners],
    dispatch: DISPATCH_DESC,
    outcomes,
    signerCalls,
    maxSignerInFlight,
    commitments,
    gateRows,
    rowlessOffers,
    replayCode: replay.code,
    replayArtifactId: replay.artifact?.purchaseId ?? null,
    settled: finalSettle.code,
    fenceAfterSettle,
    fenceStoreSize,
    offers: offerResults,
  };
  if (def.id === "R4-owner-scoping" && withFence) result.fenceStateOwnerA = fenceStateOwnerA;
  if (def.id === "R4-owner-scoping" && withFence) result.fenceStateOwnerB = fenceStateOwnerB;
  if (def.id === "R5-release-reoffer" && withFence) {
    result.fenceStateAfterReoffer = statusAfterReoffer?.state ?? "NONE";
    result.fenceHolderAfterReoffer = statusAfterReoffer?.purchaseId ?? null;
  }
  return result;
}

function compareExpectation(result, expected) {
  const mismatches = [];
  for (const key of Object.keys(expected)) {
    const got = JSON.stringify(result[key]);
    const want = JSON.stringify(expected[key]);
    if (got !== want) mismatches.push(`${key}: got ${got}, expected ${want}`);
  }
  return mismatches;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const here = dirname(fileURLToPath(import.meta.url));
  const packetPath = args.packet ?? join(here, "argus-a10-offer-race-packet-v0.1.json");
  const packetBytes = readFileSync(packetPath);
  const packetDigest = sha256Hex(packetBytes);
  if (packetDigest !== ARGUS_PACKET_SHA256) {
    die(`packet digest mismatch: got ${packetDigest}, pinned ${ARGUS_PACKET_SHA256}`);
  }
  const packet = JSON.parse(packetBytes.toString("utf8"));

  const modules = await loadCoreGuard(args.coreguard);

  if (args.verify) {
    const env = JSON.parse(readFileSync(args.verify, "utf8"));
    const recomputed = sha256Hex(Buffer.from(JSON.stringify(env.report), "utf8"));
    const ok = recomputed === env.reportSha256;
    console.log(`ARGUS-A10-OFFER-RACE VERIFY ${ok ? "OK" : "FAIL"} — report sha256 ${recomputed}`);
    console.log(
      `  packet ${env.packetId} · coreguard pin ${env.coreguardPin} · sealed report bytes ${env.reportBytesLength}`,
    );
    if (!ok) process.exit(1);
    return;
  }

  const caseResults = [];
  let passed = 0;
  let total = 0;
  const mismatchesAll = [];
  for (const def of packet.cases) {
    const exp = packet.expectations[def.id];
    for (const mode of ["withFence", "gateOnly"]) {
      total += 1;
      const result = await runCase(packet, def, mode, modules);
      const mismatches = compareExpectation(result, exp[mode]);
      const ok = mismatches.length === 0;
      if (ok) passed += 1;
      else mismatchesAll.push(`${def.id}/${mode}: ${mismatches.join("; ")}`);
      caseResults.push(result);
      const line =
        `${ok ? "ok  " : "FAIL"} ${def.id.padEnd(26)} ${mode.padEnd(9)} ` +
        `signer=${result.signerCalls}/${exp[mode].signerCalls}` +
        ` inFlight=${result.maxSignerInFlight}/${exp[mode].maxSignerInFlight}` +
        ` rows=${result.gateRows}/${exp[mode].gateRows}` +
        ` rowless=${result.rowlessOffers}/${exp[mode].rowlessOffers}` +
        ` outcomes=${result.outcomes.join(",")}`;
      console.log(line + (ok ? "" : `\n     mismatches: ${mismatches.join("; ")}`));
    }
  }

  const report = {
    packetId: packet.packetId,
    spec: packet.spec,
    status: "PREREGISTERED_RUN",
    coreguard: {
      repository: COREGUARD_REPO,
      pin: COREGUARD_PIN,
      theirPacket: "spec/x402-identical-offer-v0.1.json",
      theirPacketDigest: COREGUARD_PACKET_SHA256,
      theirPacketBytes: modules.specBytesLen,
      moduleDigests: { ...COREGUARD_MODULE_DIGESTS },
    },
    packet: { id: packet.packetId, sha256: packetDigest, bytes: packetBytes.length },
    dispatch: DISPATCH_DESC,
    clock: CLOCK_DESC,
    parameters: { ...packet.parameters },
    intent: { ...packet.intent },
    boundary: BOUNDARY,
    claimBoundary: CLAIM_BOUNDARY,
    observations: [...OBSERVATIONS],
    cases: caseResults,
    summary: {
      totalChecks: total,
      passedChecks: passed,
      allPreRegisteredExpectationsMet: passed === total,
      mismatches: mismatchesAll,
    },
  };

  const reportJson = JSON.stringify(report);
  const reportSha256 = sha256Hex(Buffer.from(reportJson, "utf8"));

  console.log("");
  console.log(`ARGUS-A10-OFFER-RACE ${passed}/${total} — coreguard pin ${COREGUARD_PIN}`);
  console.log(
    `ARGUS packet ${packetDigest.slice(0, 16)}… (${packetBytes.length} bytes) · their packet ${COREGUARD_PACKET_SHA256.slice(0, 16)}… (${modules.specBytesLen} bytes)`,
  );
  console.log(`REPORT_SHA256 ${reportSha256}`);
  console.log(`VERIFIED != SAFE · PASS != SAFE — ${CLAIM_BOUNDARY}`);

  if (args.seal) {
    const envelope = {
      packetId: packet.packetId,
      spec: packet.spec,
      coreguardPin: COREGUARD_PIN,
      packetSha256: packetDigest,
      reportSha256,
      reportBytesLength: Buffer.byteLength(reportJson, "utf8"),
      report,
    };
    writeFileSync(args.seal, JSON.stringify(envelope, null, 2) + "\n", "utf8");
    console.log(`SEALED_ENVELOPE ${args.seal}`);
  }

  if (passed !== total) process.exit(1);
}

main().catch((e) => die(e?.stack ?? String(e)));

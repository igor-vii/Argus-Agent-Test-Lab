/**
 * SEALS CATALOG — build-time generation from the sealed registry.
 *
 * The chain explorer (site catalog) used to be a hand-maintained SEALS array
 * in src/lib/lab-data.ts: every new seal meant a manual copy-paste entry, and
 * the site could silently drift from attestations/records/. This script makes
 * the registry itself the single source of truth:
 *
 *   1. Runs tools/registry/verify-registry.mjs (same gate as gen-latest-seal.mjs):
 *      a tampered / broken seal fails the build, never silently renders.
 *   2. Maps every record — seals, findings, corrections — into a Seal-shaped entry.
 *   3. Merges optional editorial overrides from src/data/seals-editorial.json
 *      (object keyed by seq — title/summary/verdicts/findings/links/evidence;
 *      omitted fields fall through to the registry-derived defaults).
 *   4. Writes src/data/seals-catalog.json, imported by lab-data.ts.
 *
 * Consequences:
 *   - A newly sealed record reaches the public site catalog with ZERO manual
 *     site edits: sign → build-index → verify → commit → push is the whole job.
 *     CI (latest-seal.yml) regenerates this file after verification and commits
 *     the result with [skip ci]; "prebuild" also runs it locally.
 *   - The output is deterministic (no timestamps) so CI regeneration is
 *     idempotent — a commit only happens when a record actually changed.
 *
 * Corrections (type "correction") are part of the chain: they render in the
 * catalog like any other record, so the explorer always reaches the chain head.
 * The one-line pointer on the LATEST SEAL card (see gen-latest-seal.mjs) is
 * kept as well.
 *
 * Env: REGISTRY_ROOT (default: auto-detect — repo root, cwd, or cwd/..; the
 * site lives at <repo>/site, the registry at <repo>/attestations).
 * Wired via package.json "prebuild" and .github/workflows/latest-seal.yml.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();

function resolveRegistryRoot() {
  if (process.env.REGISTRY_ROOT) return process.env.REGISTRY_ROOT;
  for (const base of [ROOT, path.join(ROOT, ".."), path.join(ROOT, "repo")]) {
    if (fs.existsSync(path.join(base, "attestations", "records"))) return base;
  }
  return path.join(ROOT, "repo");
}

const REGISTRY_ROOT = resolveRegistryRoot();
const RECORDS_DIR = path.join(REGISTRY_ROOT, "attestations", "records");
const REPO_URL = "https://github.com/igor-vii/Argus-Agent-Test-Lab";

/* 1 — verify the whole registry (signatures + hash chain + evidence hashes) */
try {
  const verifyOut = execFileSync("node", [path.join("tools", "registry", "verify-registry.mjs")], {
    cwd: REGISTRY_ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  console.log(String(verifyOut).trim());
} catch (err) {
  console.error("\n[SEALS CATALOG] registry verification FAILED — refusing to generate.\n");
  if (err.stdout) console.error(err.stdout);
  process.exit(1);
}

/* 2 — editorial overlay (optional overrides, keyed by seq) */
const overlayPath = path.join(ROOT, "src", "data", "seals-editorial.json");
const overlay = fs.existsSync(overlayPath)
  ? JSON.parse(fs.readFileSync(overlayPath, "utf8"))
  : {};

/* findings_summary is an array of {id, severity, title} in most seals, but
 * seal #0029 carries it as a free-text string ("F1 …; F2 …; …"). Records are
 * immutable (signed + hash-chained), so the generator normalizes both shapes
 * instead of assuming one schema. */
function findingsItems(raw) {
  if (Array.isArray(raw)) {
    return raw.map((x) => ({
      id: x?.id ?? "",
      severity: x?.severity ?? "info",
      text: x?.title ?? "",
    }));
  }
  if (typeof raw === "string" && raw.trim()) {
    return raw
      .split(";")
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((chunk) => {
        const m = chunk.match(/^[A-Za-z0-9_.-]+/); // leading "F1"–"F4"-style id
        return m
          ? { id: m[0], severity: "info", text: chunk.slice(m[0].length).trim() }
          : { id: "note", severity: "info", text: chunk };
      });
  }
  if (raw && typeof raw === "object") {
    /* nested blocks (by_session / by_row / live_evidence_only) rendered as
     * "[object Object]" junk rows — keep scalar counters and strings only */
    return Object.entries(raw)
      .filter(([, v]) => v == null || typeof v !== "object")
      .map(([id, text]) => ({
        id,
        severity: "info",
        text: String(text),
      }));
  }
  return [];
}

const toneOf = (verdict) => {
  const v = String(verdict).toUpperCase();
  if (v.startsWith("PASS")) return "pass";
  if (v.startsWith("FAIL")) return "fail";
  if (v.startsWith("HOLD")) return "hold";
  if (v.startsWith("OBSERVED")) return "observed";
  if (v.startsWith("DX")) return "dx";
  return "info";
};

/* 3 — registry → Seal-shaped entries */
if (!fs.existsSync(RECORDS_DIR)) {
  console.error(`[SEALS CATALOG] records dir not found: ${RECORDS_DIR}`);
  process.exit(1);
}
const files = fs.readdirSync(RECORDS_DIR).filter((f) => f.endsWith(".json")).sort();
const entries = [];
let editorialCount = 0;

for (const f of files) {
  const rec = JSON.parse(fs.readFileSync(path.join(RECORDS_DIR, f), "utf8"));

  /* verdict chips: keep short outcome tokens; shorten long frozen/observed
   * text via findings_summary.by_session / .by_row ("PASS — …", "MATCH — …",
   * "DOCUMENTED — …"); the full text lands in verdict_details so the chain
   * explorer can show it collapsed. (#0036: 21 chips × ~300 frozen-expectation
   * characters blew up the explorer panel.) */
  const CHIP_MAX = 48;
  const fsAny = rec.findings_summary ?? {};
  const sessionOutcomes =
    [fsAny.by_session, fsAny.by_row].find(
      (m) => m && typeof m === "object" && !Array.isArray(m),
    ) ?? null;
  const outcomeToken = (text) => String(text).split(/\s+[—–]\s+/)[0].trim();
  const verdictDetails = [];
  const chipFor = (s) => {
    const frozen = String(s.verdict ?? s.expected ?? "").trim();
    if (frozen.length > 0 && frozen.length <= CHIP_MAX) {
      return { verdict: frozen, tone: toneOf(frozen) };
    }
    if (sessionOutcomes) {
      const key = Object.keys(sessionOutcomes).find(
        (k) => k === s.id || k.startsWith(`${s.id}_`) || k.startsWith(`${s.id}-`),
      );
      if (key) {
        const token = outcomeToken(sessionOutcomes[key]);
        if (token && token.length <= CHIP_MAX) {
          verdictDetails.push({
            id: s.id ?? "",
            ...(s.case ? { case: String(s.case) } : {}),
            ...(s.doc_refs ? { doc_refs: String(s.doc_refs) } : {}),
            detail: frozen,
          });
          return { verdict: token, tone: toneOf(token) };
        }
      }
    }
    /* nothing shorter derivable — truncate the chip to a word boundary and
     * keep the full text in verdict_details (never a generic dead label) */
    if (frozen.length > CHIP_MAX) {
      const cut = frozen.slice(0, CHIP_MAX - 1).replace(/\s+\S*$/, "");
      const chipText = `${cut}…`;
      verdictDetails.push({
        id: s.id ?? "",
        ...(s.case ? { case: String(s.case) } : {}),
        ...(s.doc_refs ? { doc_refs: String(s.doc_refs) } : {}),
        detail: frozen,
      });
      return { verdict: chipText, tone: toneOf(frozen) };
    }
    return { verdict: frozen, tone: toneOf(frozen) };
  };

  // registry-derived verdicts; corrections carry no scenarios, so fall back to
  // their status (editorial overlay may override anyway)
  const derivedVerdicts =
    (rec.scenarios ?? []).length > 0
      ? (rec.scenarios ?? []).map((s) => {
          const chip = chipFor(s);
          return { id: s.id ?? "", verdict: chip.verdict, tone: chip.tone };
        })
      : rec.type === "correction"
        ? [{ id: "correction status", verdict: rec.status?.state ?? "applied", tone: "info" }]
        : [];

  const raw = {
    seq: rec.seq,
    date: String(rec.issued_at ?? "").slice(0, 10),
    type: rec.type, // "seal" | "finding" | "correction"
    title: rec.title,
    /* subject must be a string for React rendering: #0028+ records carry a
     * structured subject object ({component, source_url, ...}). Prefer the
     * .repo / .component fields; fall back to a plain string subject. */
    subject:
      rec.subject?.repo ??
      rec.subject?.component ??
      (typeof rec.subject === "string" ? rec.subject : ""),
    /* notes may be a free-text string or an array of note paragraphs (#0029+);
     * join arrays so `summary` stays a string for the Seal type and rendering */
    summary: Array.isArray(rec.notes)
      ? rec.notes.map((n) => String(n)).join("\n\n")
      : rec.notes != null && typeof rec.notes === "object"
        ? JSON.stringify(rec.notes)
        : (rec.notes ?? ""),
    verdicts: derivedVerdicts,
    /* full frozen/observed text for chips shortened to an outcome token */
    ...(verdictDetails.length ? { verdict_details: verdictDetails } : {}),
    findings: findingsItems(rec.findings_summary),
    evidence: (rec.evidence ?? []).filter((e) => e.kind === "file" && e.path).length,
    links: [
      {
        label: `record #${rec.seq}`,
        href: `${REPO_URL}/blob/main/attestations/records/${f}`,
      },
    ],
  };

  const ed = overlay[rec.seq];
  if (ed) editorialCount++;
  const merged = ed ? { ...raw, ...ed } : raw;

  /* normalize field order to the Seal interface; drop empty links */
  entries.push({
    seq: merged.seq,
    date: merged.date,
    type: merged.type,
    title: merged.title,
    subject: merged.subject,
    summary: merged.summary,
    verdicts: merged.verdicts,
    ...(Array.isArray(merged.verdict_details) && merged.verdict_details.length
      ? { verdict_details: merged.verdict_details }
      : {}),
    findings: merged.findings,
    evidence: merged.evidence,
    ...(Array.isArray(merged.links) && merged.links.length ? { links: merged.links } : {}),
  });
}

/* 4 — write the catalog (deterministic: sorted by filename == seq order) */
const outPath = path.join(ROOT, "src", "data", "seals-catalog.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(entries, null, 2) + "\n");
console.log(
  `[SEALS CATALOG] ${entries.length} entries → ${path.relative(ROOT, outPath)} ` +
    `(${editorialCount} editorial, ${entries.length - editorialCount} registry-derived)`
);

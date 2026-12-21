/**
 * BADGES — build-time badge.svg generation from the VERIFIED registries.
 *
 * The viral loop: a vendor (or we) drops a shield badge into a README —
 *
 *     [![Argus-tested: 30/30 PASS · sealed #0039](https://argus-lab.tech/badges/argus-seal-0039.svg)](https://argus-lab.tech/seal/0039)
 *
 * — and the badge is a living link: one SVG per registry record, regenerated
 * from the verified attestation chain at every build/CI run, never hand-made.
 *
 * TWO SEPARATE BADGE LINES, TWO SEPARATE TRUST ROOTS (must never be confused):
 *
 *   1. Canonical seals — attestations/records/ (operator-signed, hash-chained,
 *      verified by `verify-registry.mjs`). Left label "Argus-tested" / "Argus-finding" /
 *      "Argus-correction". Green right cell only for all-PASS batteries; partial
 *      verdicts and documented divergences render amber — the lab's honest
 *      failure language is part of the product. Links to the /seal/<seq> permalink.
 *
 *   2. Self-run records — attestations/agent/records/ (per-session agent keys,
 *      SELF-REPORTED, own chain, verified by `verify-registry.mjs --registry=agent`).
 *      Left label "Argus self-run", slate right cell, right text ends with
 *      "self-reported". Never green, never "sealed": the slate/wording combo
 *      makes the two lines distinguishable at a glance and reserves the
 *      canonical seal look for the operator registry. Links to the raw record
 *      in the repo (self-runs have no /seal/<seq> permalink by design).
 *
 * Gates:
 *   - Both registries are verified FIRST (same gate as gen-seals-catalog.mjs);
 *     a tampered / broken chain fails the build and no badges are generated.
 *   - Stale SVGs in public/badges/ are pruned, so a removed record cannot
 *     leave a zombie badge behind.
 *
 * Outputs (deterministic — no timestamps, CI regeneration is idempotent):
 *   site/public/badges/<file>.svg
 *   site/src/data/badges.json   (consumed by the /badges page)
 *
 * Env: REGISTRY_ROOT (default: auto-detect repo root), SITE_URL_BASE
 * (default https://argus-lab.tech). Wired via package.json "prebuild" and
 * .github/workflows/latest-seal.yml.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const SITE_URL_BASE = process.env.SITE_URL_BASE || "https://argus-lab.tech";
const REPO_URL = "https://github.com/igor-vii/Argus-Agent-Test-Lab";

function resolveRegistryRoot() {
  if (process.env.REGISTRY_ROOT) return process.env.REGISTRY_ROOT;
  for (const base of [ROOT, path.join(ROOT, ".."), path.join(ROOT, "repo")]) {
    if (fs.existsSync(path.join(base, "attestations", "records"))) return base;
  }
  return path.join(ROOT, "repo");
}

const REGISTRY_ROOT = resolveRegistryRoot();
const MAIN_RECORDS = path.join(REGISTRY_ROOT, "attestations", "records");
const AGENT_RECORDS = path.join(REGISTRY_ROOT, "attestations", "agent", "records");
const OUT_DIR = path.join(ROOT, "public", "badges");
const DATA_OUT = path.join(ROOT, "src", "data", "badges.json");

/* ---- 1. verify both trust roots (fail the build before rendering anything) */
for (const args of [[], ["--registry=agent"]]) {
  try {
    const out = execFileSync("node", [path.join("tools", "registry", "verify-registry.mjs"), ...args], {
      cwd: REGISTRY_ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    });
    console.log(String(out).trim().split("\n").pop());
  } catch (err) {
    console.error(
      `\n[BADGES] registry verification FAILED (args: ${args.join(" ") || "main"}) — refusing to generate badges.\n`,
    );
    if (err.stdout) console.error(err.stdout);
    process.exit(1);
  }
}

/* ---- 2. verdict derivation ------------------------------------------------
 * Cascade (matches the record schema evolution 0001→0040):
 *   a) status.note "N/N PASS"            — 0037+ frozen-expectation runs
 *   b) per-scenario verdict tokens        — 0001–0033 battery rows
 *   c) title "N-pass" + scenario count    — 0034–0036 corpus reruns
 * Anything else → counts: null (badge shows the sealed/documented fact only).
 * All-PASS ⇒ green; partial ⇒ amber (a partial battery is still a sellable
 * finding, not a failure of the chain); no counts ⇒ neutral slate. */
function deriveCounts(rec) {
  const note = String(rec.status?.note ?? "");
  let m = note.match(/(\d+)\s*\/\s*(\d+)\s*PASS/i);
  if (m) {
    const pass = parseInt(m[1], 10);
    const total = parseInt(m[2], 10);
    return { text: `${pass}/${total} PASS`, pass, total, all: pass === total && total > 0 };
  }
  const scenarios = Array.isArray(rec.scenarios) ? rec.scenarios : [];
  const withVerdict = scenarios.filter((s) => s && s.verdict != null);
  if (withVerdict.length > 0) {
    const pass = withVerdict.filter((s) => String(s.verdict).trim().toUpperCase().startsWith("PASS")).length;
    const total = withVerdict.length;
    return { text: `${pass}/${total} PASS`, pass, total, all: pass === total && total > 0 };
  }
  m = String(rec.title ?? "").match(/(\d+)\s*[- ]pass/i);
  if (m && scenarios.length > 0) {
    const pass = parseInt(m[1], 10);
    const total = scenarios.length;
    return { text: `${pass}/${total} PASS`, pass, total, all: pass === total && total > 0 };
  }
  return { text: null, pass: null, total: null, all: false };
}

/* ---- 3. SVG rendering (shields-style flat badge, deterministic) ----------- */

/* approximate Verdana glyph advance at font-size 110, in scale(.1) units.
 * Deterministic width estimation: no DOM, no font metrics, stable output. */
function textUnits(str) {
  const NARROW = new Set("iljtfrI.,:;|!'`()[]{}-·".split(""));
  const WIDE = new Set("mwMW".split(""));
  let w = 0;
  for (const ch of str) {
    if (NARROW.has(ch)) w += 38;
    else if (WIDE.has(ch)) w += 102;
    else if (ch >= "A" && ch <= "Z") w += 78;
    else if (ch >= "0" && ch <= "9") w += 70;
    else if (ch === " ") w += 36;
    else w += 66;
  }
  return w;
}

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const PAD = 55; // scale-units inner padding per side (~5.5px)
function renderBadge({ label, text, labelFill, textFill, alt }) {
  const lt = textUnits(label);
  const rt = textUnits(text);
  const lw = Math.round(lt / 10 + PAD / 5);
  const rw = Math.round(rt / 10 + PAD / 5);
  const width = lw + rw;
  const lc = Math.round(lw * 5); // label center, scale-units
  const rc = Math.round((lw + rw / 2) * 10);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${esc(alt)}">
  <title>${esc(alt)}</title>
  <clipPath id="r"><rect width="${width}" height="20" rx="3"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${lw}" height="20" fill="${labelFill}"/>
    <rect x="${lw}" width="${rw}" height="20" fill="${textFill}"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="110">
    <text x="${lc}" y="150" transform="scale(.1)" fill="#010101" fill-opacity=".3">${esc(label)}</text>
    <text x="${lc}" y="140" transform="scale(.1)">${esc(label)}</text>
    <text x="${rc}" y="150" transform="scale(.1)" fill="#010101" fill-opacity=".3">${esc(text)}</text>
    <text x="${rc}" y="140" transform="scale(.1)">${esc(text)}</text>
  </g>
</svg>
`;
}

/* palette — canonical dark ink + outcome colors; slate reserved for self-reported */
const INK = "#1F2A26";
const GREEN = "#2DA44E";
const AMBER = "#B7791F";
const SLATE = "#57606A";

function badgeFor(kind, rec, file) {
  const counts = deriveCounts(rec);
  const seq = String(rec.seq);
  const date = String(rec.issued_at ?? "").slice(0, 10);

  let label, text, fill, alt, linkUrl;
  if (kind === "seal") {
    label = "Argus-tested";
    text = counts.text ? `${counts.text} · sealed #${seq}` : `sealed #${seq}`;
    fill = counts.text ? (counts.all ? GREEN : AMBER) : SLATE;
    alt = `Argus-tested: ${text}`;
    linkUrl = `${SITE_URL_BASE}/seal/${seq}`;
  } else if (kind === "finding") {
    label = "Argus-finding";
    text = `finding #${seq} · documented`;
    fill = AMBER;
    alt = `Argus-finding: ${text}`;
    linkUrl = `${SITE_URL_BASE}/seal/${seq}`;
  } else if (kind === "correction") {
    label = "Argus-correction";
    const state = String(rec.status?.state ?? "applied");
    text = `correction #${seq} · ${state}`;
    fill = SLATE;
    alt = `Argus-correction: ${text}`;
    linkUrl = `${SITE_URL_BASE}/seal/${seq}`;
  } else {
    /* kind === "self-run" — slate + explicit "self-reported", never "sealed" */
    label = "Argus self-run";
    text = `self-run #${seq} · self-reported`;
    fill = SLATE;
    alt = `Argus self-run: ${text}`;
    linkUrl = `${REPO_URL}/blob/main/attestations/agent/records/${file}`;
  }

  const recordUrl =
    kind === "self-run"
      ? linkUrl
      : `${REPO_URL}/blob/main/attestations/records/${file}`;

  const badgeFile = `${label.toLowerCase().replace(/\s+/g, "-")}-${seq}.svg`;
  const badgeUrl = `${SITE_URL_BASE}/badges/${badgeFile}`;
  const md = `[![${alt}](${badgeUrl})](${linkUrl})`;
  const html = `<a href="${linkUrl}"><img alt="${alt}" src="${badgeUrl}"></a>`;

  return {
    seq,
    type: rec.type,
    date,
    title: String(rec.title ?? ""),
    subject: rec.subject?.repo ?? rec.subject?.component ?? "",
    counts: counts.text,
    all_pass: counts.all,
    badge_file: badgeFile,
    badge_url: badgeUrl,
    badge_width: renderBadge({ label, text, labelFill: INK, textFill: fill, alt }).match(/width="(\d+)"/)?.[1],
    link_url: linkUrl,
    record_url: recordUrl,
    alt,
    markdown: md,
    html,
    svg: renderBadge({ label, text, labelFill: INK, textFill: fill, alt }),
  };
}

/* ---- 4. read both registries ---------------------------------------------- */
if (!fs.existsSync(MAIN_RECORDS)) {
  console.error(`[BADGES] records dir not found: ${MAIN_RECORDS}`);
  process.exit(1);
}

const seals = [];
for (const f of fs.readdirSync(MAIN_RECORDS).filter((x) => x.endsWith(".json")).sort()) {
  const rec = JSON.parse(fs.readFileSync(path.join(MAIN_RECORDS, f), "utf8"));
  const kind = rec.type === "seal" ? "seal" : rec.type === "finding" ? "finding" : "correction";
  seals.push(badgeFor(kind, rec, f));
}

const selfRuns = [];
if (fs.existsSync(AGENT_RECORDS)) {
  for (const f of fs.readdirSync(AGENT_RECORDS).filter((x) => x.endsWith(".json")).sort()) {
    const rec = JSON.parse(fs.readFileSync(path.join(AGENT_RECORDS, f), "utf8"));
    if (rec.type !== "self-test") continue;
    selfRuns.push(badgeFor("self-run", rec, f));
  }
}

/* ---- 5. write SVGs (prune stale) ------------------------------------------ */
fs.mkdirSync(OUT_DIR, { recursive: true });
const wanted = new Set();
for (const b of [...seals, ...selfRuns]) {
  wanted.add(b.badge_file);
  fs.writeFileSync(path.join(OUT_DIR, b.badge_file), b.svg);
}
let pruned = 0;
for (const f of fs.readdirSync(OUT_DIR)) {
  if (!wanted.has(f)) {
    fs.unlinkSync(path.join(OUT_DIR, f));
    pruned++;
  }
}

/* ---- 6. write the page-consumable index ----------------------------------- */
const dataOut = {
  site_url: SITE_URL_BASE,
  repo_url: REPO_URL,
  seals: seals.map(({ svg, ...rest }) => rest),
  self_runs: selfRuns.map(({ svg, ...rest }) => rest),
};
fs.mkdirSync(path.dirname(DATA_OUT), { recursive: true });
fs.writeFileSync(DATA_OUT, JSON.stringify(dataOut, null, 2) + "\n");

console.log(
  `[BADGES] ${seals.length} canonical + ${selfRuns.length} self-run badges → public/badges/ ` +
    `(${pruned} stale pruned), index → ${path.relative(ROOT, DATA_OUT)}`,
);

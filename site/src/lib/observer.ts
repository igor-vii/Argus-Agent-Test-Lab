/**
 * Observer registry — site-side primitives.
 *
 * canonical() MUST stay byte-identical to tools/registry/lib.mjs canonical():
 * signatures and chain hashes are computed over this exact serialization.
 * The badge route re-verifies the Ed25519 signature of an observer record on
 * every request (fail-closed: a bad signature renders no badge, ever), which
 * is what makes on-demand badges safe without committing 900 SVGs/month.
 */
import crypto from "node:crypto";

export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  const keys = Object.keys(value as Record<string, unknown>).sort();
  return (
    "{" +
    keys
      .map((k) => JSON.stringify(k) + ":" + canonical((value as Record<string, unknown>)[k]))
      .join(",") +
    "}"
  );
}

export interface ObserverRecordLike {
  signature?: string | null; // plain base64, same format as main/agent records
  signer_key_id?: string;
  public_jwk?: JsonWebKey | null;
  [k: string]: unknown;
}

/** Fail-closed Ed25519 verification of an observer record against its signer JWK. */
export function verifyObserverRecord(rec: ObserverRecordLike): boolean {
  const sig = typeof rec.signature === "string" ? rec.signature : rec.signature?.["sig"];
  if (!sig || !rec.public_jwk) return false;
  try {
    const { signature, public_jwk, ...payload } = rec;
    const pub = crypto.createPublicKey({ key: public_jwk, format: "jwk" });
    return crypto.verify(null, Buffer.from(canonical(payload)), pub, Buffer.from(String(sig), "base64"));
  } catch {
    return false;
  }
}

/* Badge palette — the observer line is NEVER green: green is the canonical
 * seal contract ("all-PASS battery"). Blue = observation, amber/red = flagged
 * issues (3+ days), gray = unknown. */
const INK = "#1F2A26";
export const OBSERVER_COLORS = {
  observed: "#0969DA",
  flagged: "#CF222E",
  unknown: "#6E7781",
} as const;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Shields-style flat badge, same geometry as scripts/gen-badges.mjs. */
export function observerBadgeSvg(opts: { text: string; textFill: string; alt: string }): string {
  const label = "Argus-observed";
  const lw = Math.round(label.length * 6.6 + 20);
  const rw = Math.round(opts.text.length * 6.6 + 20);
  const w = lw + rw;
  const lc = Math.round(lw / 2 * 10);
  const rc = Math.round((lw + rw / 2) * 10);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${esc(opts.alt)}">
  <title>${esc(opts.alt)}</title>
  <clipPath id="r"><rect width="${w}" height="20" rx="3"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${lw}" height="20" fill="${INK}"/>
    <rect x="${lw}" width="${rw}" height="20" fill="${opts.textFill}"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="110">
    <text x="${lc}" y="150" transform="scale(.1)" fill="#010101" fill-opacity=".3">${esc(label)}</text>
    <text x="${lc}" y="140" transform="scale(.1)">${esc(label)}</text>
    <text x="${rc}" y="150" transform="scale(.1)" fill="#010101" fill-opacity=".3">${esc(opts.text)}</text>
    <text x="${rc}" y="140" transform="scale(.1)">${esc(opts.text)}</text>
  </g>
</svg>
`;
}

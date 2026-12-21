"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/**
 * COPY BOX — one-click copy for badge embed snippets.
 * Server pages (badges, seal permalinks) stay static/indexable; the only
 * client island is this copy interaction.
 */
export function CopyBox({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard denied — the text is still selectable inside the box */
    }
  };

  return (
    <div className="flex items-stretch gap-0">
      <code className="min-w-0 flex-1 select-all overflow-x-auto whitespace-nowrap rounded-l-md border border-al-line bg-[#0D1512] px-2 py-1.5 font-mono text-[10px] leading-relaxed text-al-muted">
        {text}
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : `Copy ${label ?? "snippet"}`}
        className={`flex shrink-0 items-center gap-1 rounded-r-md border border-l-0 border-al-line px-2.5 font-mono text-[10px] transition-colors ${
          copied ? "bg-al-accent/20 text-al-accent" : "bg-al-panel2 text-al-muted hover:text-al-text"
        }`}
      >
        {copied ? <Check className="h-3 w-3" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />}
        {copied ? "copied" : "copy"}
      </button>
    </div>
  );
}

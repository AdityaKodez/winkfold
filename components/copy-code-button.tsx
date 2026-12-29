"use client";

import { useCopied } from "@/lib/motion";
import { CopyIcon } from "./icons";

export default function CopyCodeButton({ code, label }: { code: string; label: string }) {
  const { copied, copy } = useCopied();
  return (
    <button
      type="button"
      className="wf-code-copy"
      data-copied={copied ? "true" : undefined}
      onClick={() => copy(code)}
      aria-label={copied ? "Copied to clipboard" : `Copy ${label} code`}
      title={copied ? "Copied" : "Copy code"}
    >
      <span className="wf-code-copy-icon" aria-hidden="true">
        <CopyIcon sheetsClass="wf-code-copy-sheets" checkClass="wf-code-copy-check" />
      </span>
    </button>
  );
}

"use client";

import { memo, useEffect, useRef, useState } from "react";
import { copyText } from "@/lib/clipboard";
import { triggerGitHubStarNudge } from "@/lib/github";
import { trackEvent } from "@/lib/tracwell";
import { CopyIcon } from "./icons";
import IntentLink from "./intent-link";
import LinkArrow from "./link-arrow";

export default memo(function InstallCommand({ packageName, onHoverChange, onCopied }: {
  packageName: string;
  onHoverChange?: (hovering: boolean) => void;
  onCopied?: () => void;
}) {
  const command = `npm i ${packageName}`;
  const code = useRef<HTMLElement>(null);
  const reset = useRef<number | undefined>(undefined);
  const attempt = useRef(0);
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const [nudge, setNudge] = useState<"star" | "heart" | null>(null);

  useEffect(() => () => { attempt.current++; window.clearTimeout(reset.current); }, []);

  async function copy() {
    const id = ++attempt.current;
    let result: "copied" | "error" = "error";
    try { await copyText(command); result = "copied"; } catch {}
    if (id !== attempt.current) return;
    if (result === "error" && code.current) window.getSelection()?.selectAllChildren(code.current);
    if (result === "copied") {
      trackEvent("install_command_copied", { package_name: packageName });
      onCopied?.();
      if (!nudge) {
        setNudge("star");
        triggerGitHubStarNudge();
      } else if (nudge === "star" && status !== "copied") {
        setNudge("heart");
      }
    }
    setStatus(result);
    window.clearTimeout(reset.current);
    reset.current = window.setTimeout(() => setStatus("idle"), result === "copied" ? 1600 : 4000);
  }

  return (
    <div className="wf-install" data-status={status}>
      <button
        type="button"
        className="wf-command"
        data-collider-pill=""
        onClick={copy}
        onMouseEnter={() => onHoverChange?.(true)}
        onMouseLeave={() => onHoverChange?.(false)}
        aria-label="Copy npm install command"
        title={command}
      >
        <span className="wf-pill-content wf-command-inner">
          <code ref={code} className="wf-command-code">
            <span className="wf-command-prefix">npm i </span>
            <span className="wf-command-package">{packageName}</span>
          </code>
          <span className="wf-copy-badge" aria-hidden="true">
            <span className="wf-copy-icon">
              <CopyIcon sheetsClass="wf-copy-sheets" checkClass="wf-copy-check" />
            </span>
          </span>
        </span>
      </button>
      {nudge === "heart" && (
        <IntentLink className="wf-install-sponsor" href="/sponsor" aria-label="Sponsor Winkfold">
          <span className="wf-install-heart" aria-hidden="true" />
          <span className="wf-install-sponsor-tip" aria-hidden="true">Sponsor Winkfold <LinkArrow /></span>
        </IntentLink>
      )}
      <span className="wf-copy-status" role="status">
        {status === "copied" ? "Copied" : status === "error" ? "Command selected. Copy it manually." : ""}
      </span>
    </div>
  );
});

"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export default function InstallCommand({
  path,
  onHoverChange,
}: {
  path: string;
  onHoverChange?: (hovering: boolean) => void;
}) {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  const target = origin + path;
  const filenameStart = target.lastIndexOf("/");
  const command = `npm i ${target}`;
  const code = useRef<HTMLElement>(null);
  const reset = useRef<number | undefined>(undefined);
  const attempt = useRef(0);
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => () => {
    attempt.current++;
    window.clearTimeout(reset.current);
  }, []);

  async function copy() {
    const currentAttempt = ++attempt.current;
    let result: "copied" | "error";
    try {
      await navigator.clipboard.writeText(command);
      result = "copied";
    } catch {
      result = "error";
    }
    if (currentAttempt !== attempt.current) return;
    if (result === "error" && code.current) {
      window.getSelection()?.selectAllChildren(code.current);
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
            <span className="wf-command-prefix">npm i{" "}</span>
            <span className="wf-command-address">
              <span className="wf-command-base"><bdi dir="ltr">{target.slice(0, filenameStart)}</bdi></span>
              <span className="wf-command-filename">{target.slice(filenameStart)}</span>
            </span>
          </code>
          <span className="wf-copy-badge" aria-hidden="true">
            <span className="wf-copy-icon">
              <svg className="wf-copy-sheets" viewBox="0 0 18 18" fill="none">
                <rect x="6" y="6" width="9" height="9" rx="1.75" />
                <path d="M11.5 3.75A1.75 1.75 0 0 0 9.75 2H4a2 2 0 0 0-2 2v5.75a1.75 1.75 0 0 0 1.75 1.75" />
              </svg>
              <svg className="wf-copy-check" viewBox="0 0 18 18" fill="none">
                <path d="m4 9.25 3.25 3.25L14 5.75" />
              </svg>
            </span>
          </span>
        </span>
      </button>
      <span className="wf-copy-status" role="status">
        {status === "copied" ? "Copied" : status === "error" ? "Command selected. Copy it manually." : ""}
      </span>
    </div>
  );
}

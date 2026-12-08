"use client";

import { useMemo } from "react";
import { highlightCode, type CodeLanguage } from "@/lib/highlight";
import { useCopied } from "@/lib/motion";
import { CopyIcon } from "./icons";
import "./code-block.css";

const LANGUAGE_LABELS: Record<CodeLanguage, string> = {
  tsx: "TSX",
  jsx: "JSX",
  ts: "TypeScript",
  js: "JavaScript",
  bash: "Bash",
  html: "HTML",
};

export function LanguageLogo({ language }: { language: CodeLanguage }) {
  if (language === "tsx" || language === "jsx") {
    return (
      <svg className="wf-code-lang-icon wf-code-lang-react" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="2.1" fill="currentColor" />
        <ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="currentColor" strokeWidth="1.5" />
        <ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="currentColor" strokeWidth="1.5" transform="rotate(60 12 12)" />
        <ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="currentColor" strokeWidth="1.5" transform="rotate(120 12 12)" />
      </svg>
    );
  }
  if (language === "ts") {
    return (
      <svg className="wf-code-lang-icon wf-code-lang-ts" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="16" height="16" rx="3.5" fill="currentColor" />
        <path
          d="M5.75 9.25h4.5M8 9.25v5.5M14.75 10.6c-.3-.55-.85-.85-1.5-.85-.85 0-1.45.45-1.45 1.15 0 .65.45.95 1.35 1.25l.45.15c.75.25 1.2.55 1.2 1.25 0 .85-.7 1.35-1.7 1.35-.85 0-1.5-.35-1.85-1"
          stroke="#ffffff"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (language === "js") {
    return (
      <svg className="wf-code-lang-icon wf-code-lang-js" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="16" height="16" rx="3.5" fill="currentColor" />
        <path
          d="M9.2 9.25v3.95c0 .95-.5 1.55-1.4 1.55-.65 0-1.1-.3-1.35-.75M14.8 10.5c-.25-.5-.8-.8-1.45-.8-.8 0-1.35.42-1.35 1.08 0 .6.4.9 1.25 1.18l.42.14c.75.25 1.18.55 1.18 1.22 0 .82-.68 1.33-1.65 1.33-.8 0-1.42-.32-1.78-.92"
          stroke="#1e1b18"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (language === "html") {
    return (
      <svg className="wf-code-lang-icon wf-code-lang-html" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="m6.75 6.25-3.5 3.75 3.5 3.75M13.25 6.25l3.5 3.75-3.5 3.75M11.25 4.5l-2.5 11"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg className="wf-code-lang-icon wf-code-lang-bash" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2.25" y="3.25" width="15.5" height="13.5" rx="3" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="m6.25 8 2.5 2-2.5 2M10.5 12.25h3.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CodeBlock({
  code,
  language,
  compact = false,
}: {
  code: string;
  language: CodeLanguage;
  compact?: boolean;
}) {
  const cleanCode = useMemo(() => code.replace(/^\n+|\n+$/g, ""), [code]);
  const tokens = useMemo(() => highlightCode(cleanCode, language), [cleanCode, language]);
  const { copied, copy } = useCopied();
  const displayLabel = LANGUAGE_LABELS[language];

  const copyButton = (
    <button
      type="button"
      className="wf-code-copy"
      onClick={() => copy(cleanCode)}
      aria-label={copied ? "Copied to clipboard" : `Copy ${displayLabel} code`}
      title={copied ? "Copied" : "Copy code"}
    >
      <span className="wf-code-copy-icon" aria-hidden="true">
        <CopyIcon sheetsClass="wf-code-copy-sheets" checkClass="wf-code-copy-check" />
      </span>
    </button>
  );

  return (
    <div
      className="wf-code-tray"
      data-compact={compact ? "true" : undefined}
      data-copied={copied ? "true" : undefined}
    >
      {!compact && (
        <div className="wf-code-header">
          <div className="wf-code-lang">
            <LanguageLogo language={language} />
            <span className="wf-code-lang-name">{displayLabel}</span>
          </div>
          {copyButton}
        </div>
      )}

      <div className="wf-code-card">
        <pre className="wf-code-pre" tabIndex={0} role="group" aria-label={`${displayLabel} code`}>
          <code className="wf-code-body">
            {tokens.map((token, idx) =>
              token.type === "plain" ? (
                <span key={idx}>{token.value}</span>
              ) : (
                <span key={idx} className={`wf-tok-${token.type}`}>
                  {token.value}
                </span>
              )
            )}
          </code>
        </pre>
        {compact && copyButton}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import Avatar, { type ProfileReaction } from "@winkfold/avatars";
import { toJsxAttr } from "@/lib/avatar-api";
import { useCopied } from "@/lib/motion";
import type { Sponsor } from "@/lib/title-sponsor";
import CodeBlock from "./code-block";
import { CopyIcon } from "./icons";
import { SponsorSlot } from "./sponsor-pill";

const subscribe = () => () => {};
const REACTIONS: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
const PLAYGROUND_VARIANTS = ["doodles", "blocks", "profiles", "bloom", "stamps", "pixels"] as const;
const PLAYGROUND_FALLBACK_NAME = "Maria Mitchell";

export function TryNameLabel({ htmlFor }: { htmlFor: string }) {
  return (
    <label htmlFor={htmlFor} className="wf-docs-try-callout">
      <span className="wf-docs-try-callout-text">Try a name</span>
      <svg viewBox="0 0 46 26" fill="none" aria-hidden="true" className="wf-docs-try-arrow wf-docs-try-arrow-side">
        <path d="M2.5 5.5C15 3.5 25.5 11.5 41.5 17.5" />
        <path d="M36.8 11.8L42 17.7L34.6 19.8" />
      </svg>
      <svg viewBox="0 0 22 18" fill="none" aria-hidden="true" className="wf-docs-try-arrow wf-docs-try-arrow-down">
        <path d="M3.5 3C9.5 3.5 13 8 13.5 14.5" />
        <path d="M9.6 10.9L13.6 15.2L17.2 10.6" />
      </svg>
    </label>
  );
}

export function NamePlayground() {
  const [rawName, setRawName] = useState(PLAYGROUND_FALLBACK_NAME);
  const [variant, setVariant] = useState<(typeof PLAYGROUND_VARIANTS)[number]>("blocks");
  const name = rawName.trim() || PLAYGROUND_FALLBACK_NAME;

  return (
    <div className="wf-docs-try">
      <div className="wf-docs-try-input-wrap">
        <TryNameLabel htmlFor="wf-docs-name-input" />
        <input
          id="wf-docs-name-input"
          type="text"
          className="wf-docs-try-input"
          value={rawName}
          onChange={(e) => setRawName(e.target.value)}
          placeholder="Type a name…"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={48}
        />
      </div>

      <div className="wf-docs-preview-row wf-docs-try-row" role="group" aria-label="Avatar style">
        {PLAYGROUND_VARIANTS.map((option) => (
          <button
            key={option}
            type="button"
            className="wf-docs-preview-item wf-docs-try-pick"
            aria-pressed={variant === option}
            onClick={() => setVariant(option)}
          >
            <span className="wf-docs-try-avatar">
              <Avatar name={name} variant={option} size={56} interactive embedStyles={false} />
            </span>
            <span className="wf-docs-caption">{option}</span>
          </button>
        ))}
      </div>

      <CodeBlock language="tsx" code={`import Avatar from "@winkfold/avatars";\n\n<Avatar name=${toJsxAttr(name)} variant="${variant}" interactive />`} compact />
    </div>
  );
}

export function CopyImportRow({
  copy: textToCopy,
  meta,
  sponsor,
  sponsorHref,
  sponsorLabel,
  children,
}: {
  copy: string;
  meta: string;
  sponsor?: Sponsor;
  sponsorHref?: string;
  sponsorLabel?: string;
  children: ReactNode;
}) {
  const { copied, copy } = useCopied();
  return (
    <li className="wf-docs-list-item">
      <div className="wf-docs-row" data-copied={copied ? "true" : undefined} data-has-sponsor={sponsor || sponsorHref ? "true" : undefined}>
        <button type="button" className="wf-docs-row-hit" onClick={() => copy(textToCopy)} title={copied ? "Copied" : "Copy import"} aria-label={`Copy import: ${textToCopy}`} />
        {children}
        <div className="wf-docs-row-aside">
          <span className="wf-docs-row-end">
            <span className="wf-docs-row-meta">{meta}</span>
            <span className="wf-docs-row-copy" aria-hidden="true">
              <CopyIcon sheetsClass="wf-docs-row-copy-sheets" checkClass="wf-docs-row-copy-check" />
            </span>
          </span>
          {(sponsor || sponsorHref) && (
            <SponsorSlot
              sponsor={sponsor}
              href={sponsorHref ?? "/sponsor"}
              label={sponsor ? "by" : ""}
              placeholder="Your brand"
              hint={sponsorLabel ? `Sponsor ${sponsorLabel} · $9 / month` : "Sponsor this pack · $9 / month"}
              variant="bare"
              className="wf-docs-row-sponsor-link"
            />
          )}
        </div>
      </div>
      <span className="wf-docs-sr" aria-live="polite">{copied ? "Import copied to clipboard" : ""}</span>
    </li>
  );
}

export interface DocsTocItem {
  readonly id: string;
  readonly label: string;
}

export function DocsToc({ items }: { items: readonly DocsTocItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");

  useEffect(() => {
    const headings = items.map((item) => document.getElementById(item.id)).filter((el): el is HTMLElement => el !== null);
    if (!headings.length) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      let current = headings[0].id;
      const offset = 148;
      for (const h of headings) {
        if (h.getBoundingClientRect().top <= offset) current = h.id;
        else break;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
        current = headings[headings.length - 1].id;
      }
      setActiveId((prev) => (prev === current ? prev : current));
    };

    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [items]);

  return (
    <aside className="wf-docs-toc">
      <nav className="wf-docs-toc-inner" aria-label="On this page">
        <span className="wf-docs-toc-label">On this page</span>
        <ul className="wf-docs-toc-list">
          {items.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} className="wf-docs-toc-link" aria-current={activeId === item.id ? "location" : undefined}>
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

export function InteractivePreview() {
  const [reactionIndex, setReactionIndex] = useState(-1);
  const [tick, setTick] = useState(0);
  const activeReaction = reactionIndex >= 0 ? REACTIONS[reactionIndex] : null;

  return (
    <div className="wf-docs-preview-row">
      <div className="wf-docs-preview-item">
        <Avatar avatar="blocks/bright-eyed" size={56} interactive embedStyles={false} title="Eye-tracking block" />
        <span className="wf-docs-caption">eye tracking</span>
      </div>
      <div className="wf-docs-preview-item">
        <button
          type="button"
          className="wf-docs-bare-btn"
          onClick={() => { setReactionIndex((i) => (i + 1) % REACTIONS.length); setTick((n) => n + 1); }}
          aria-label="Trigger profile avatar reaction"
          title="Click to trigger reaction"
        >
          <Avatar key={tick} avatar="profiles/blue-boater" size={56} shape="circle" interactive embedStyles={false} reaction={activeReaction} />
        </button>
        <span className="wf-docs-caption">{activeReaction ? `click · ${activeReaction}` : "click to react"}</span>
      </div>
      <div className="wf-docs-preview-item">
        <Avatar avatar="doodles/starry-grin" size={56} interactive embedStyles={false} title="Tilt and pop doodle" />
        <span className="wf-docs-caption">tilt &amp; pop</span>
      </div>
      <div className="wf-docs-preview-item">
        <Avatar avatar="stamps/wink" size={56} interactive embedStyles={false} title="Ink press and gaze stamp" />
        <span className="wf-docs-caption">press &amp; gaze</span>
      </div>
    </div>
  );
}

export function UrlApiExample() {
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => "");
  const queryPath = "/api/avatar?name=Maria+Mitchell&variant=blocks&shape=circle&size=64";
  const fullUrl = `${origin || "https://winkfold.akoder.xyz"}${queryPath}`;

  return (
    <>
      <CodeBlock language="html" code={`<img src="${fullUrl}" width="64" height="64" alt="Maria Mitchell" />`} />
      <div className="wf-docs-preview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={queryPath} alt="Maria Mitchell" width={56} height={56} className="wf-docs-live-img" />
      </div>
    </>
  );
}

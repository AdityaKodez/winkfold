"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Avatar, { type ProfileReaction } from "@winkfold/avatars";
import type { Sponsor } from "@/lib/title-sponsor";
import CodeBlock from "./code-block";
import { SponsorSlot } from "./sponsor-pill";

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

const REACTIONS: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];

const PLAYGROUND_VARIANTS = ["doodles", "blocks", "profiles", "bloom"] as const;
type PlaygroundVariant = (typeof PLAYGROUND_VARIANTS)[number];
const PLAYGROUND_FALLBACK_NAME = "Maria Mitchell";

function toJsxAttr(value: string) {
  return /["\\{}]/.test(value) ? `{${JSON.stringify(value)}}` : `"${value}"`;
}

export function TryNameLabel({ htmlFor }: { htmlFor: string }) {
  return (
    <label htmlFor={htmlFor} className="wf-docs-try-callout">
      <span className="wf-docs-try-callout-text">Try a name</span>
      <svg
        viewBox="0 0 46 26"
        fill="none"
        aria-hidden="true"
        className="wf-docs-try-arrow wf-docs-try-arrow-side"
      >
        <path d="M2.5 5.5C15 3.5 25.5 11.5 41.5 17.5" />
        <path d="M36.8 11.8L42 17.7L34.6 19.8" />
      </svg>
      <svg
        viewBox="0 0 22 18"
        fill="none"
        aria-hidden="true"
        className="wf-docs-try-arrow wf-docs-try-arrow-down"
      >
        <path d="M3.5 3C9.5 3.5 13 8 13.5 14.5" />
        <path d="M9.6 10.9L13.6 15.2L17.2 10.6" />
      </svg>
    </label>
  );
}

export function NamePlayground() {
  const [rawName, setRawName] = useState(PLAYGROUND_FALLBACK_NAME);
  const [variant, setVariant] = useState<PlaygroundVariant>("blocks");
  const name = rawName.trim() || PLAYGROUND_FALLBACK_NAME;
  const code = `<Avatar name=${toJsxAttr(name)} variant="${variant}" interactive />`;

  return (
    <div className="wf-docs-try">
      <div className="wf-docs-try-input-wrap">
        <TryNameLabel htmlFor="wf-docs-name-input" />
        <input
          id="wf-docs-name-input"
          type="text"
          className="wf-docs-try-input"
          value={rawName}
          onChange={(event) => setRawName(event.target.value)}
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
              <Avatar name={name} variant={option} size={56} interactive />
            </span>
            <span className="wf-docs-caption">{option}</span>
          </button>
        ))}
      </div>

      <CodeBlock language="tsx" code={code} compact />
    </div>
  );
}

export function CopyImportRow({
  copy,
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
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => window.clearTimeout(timerRef.current);
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(copy);
      setCopied(true);
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <li className="wf-docs-list-item">
      <div
        className="wf-docs-row"
        data-copied={copied ? "true" : undefined}
        data-has-sponsor={sponsor || sponsorHref ? "true" : undefined}
      >
        <button
          type="button"
          className="wf-docs-row-hit"
          onClick={handleCopy}
          title={copied ? "Copied" : "Copy import"}
          aria-label={`Copy import: ${copy}`}
        />
        {children}
        <div className="wf-docs-row-aside">
          <span className="wf-docs-row-end">
            <span className="wf-docs-row-meta">{meta}</span>
            <span className="wf-docs-row-copy" aria-hidden="true">
              <svg className="wf-docs-row-copy-sheets" viewBox="0 0 18 18" fill="none">
                <rect x="6" y="6" width="9" height="9" rx="1.75" />
                <path d="M11.5 3.75A1.75 1.75 0 0 0 9.75 2H4a2 2 0 0 0-2 2v5.75a1.75 1.75 0 0 0 1.75 1.75" />
              </svg>
              <svg className="wf-docs-row-copy-check" viewBox="0 0 18 18" fill="none">
                <path d="m4 9.25 3.25 3.25L14 5.75" />
              </svg>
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
      <span className="wf-docs-sr" aria-live="polite">
        {copied ? "Import copied to clipboard" : ""}
      </span>
    </li>
  );
}

export interface DocsTocItem {
  id: string;
  label: string;
}

const TOC_ACTIVATION_OFFSET = 120;

export function DocsToc({ items }: { items: readonly DocsTocItem[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    let frame = 0;

    function update() {
      frame = 0;
      const scrollBottom = window.scrollY + window.innerHeight;
      const atBottom = scrollBottom >= document.documentElement.scrollHeight - 2;
      let current: string | null = null;

      for (const item of items) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= TOC_ACTIVATION_OFFSET) {
          current = item.id;
        }
      }

      if (atBottom && items.length > 0) {
        current = items[items.length - 1].id;
      }

      setActiveId(current);
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    schedule();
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
              <a
                href={`#${item.id}`}
                className="wf-docs-toc-link"
                aria-current={activeId === item.id ? "location" : undefined}
              >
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

  function cycleReaction() {
    const next = (reactionIndex + 1) % REACTIONS.length;
    setReactionIndex(next);
    setTick((n) => n + 1);
  }

  return (
    <div className="wf-docs-preview-row">
      <div className="wf-docs-preview-item">
        <Avatar avatar="blocks/bright-eyed" size={56} interactive title="Eye-tracking block" />
        <span className="wf-docs-caption">eye tracking</span>
      </div>

      <div className="wf-docs-preview-item">
        <button
          type="button"
          className="wf-docs-bare-btn"
          onClick={cycleReaction}
          aria-label="Trigger profile avatar reaction"
          title="Click to trigger reaction"
        >
          <Avatar
            key={tick}
            avatar="profiles/blue-boater"
            size={56}
            shape="circle"
            interactive
            reaction={activeReaction}
          />
        </button>
        <span className="wf-docs-caption">
          {activeReaction ? `click · ${activeReaction}` : "click to react"}
        </span>
      </div>

      <div className="wf-docs-preview-item">
        <Avatar avatar="doodles/starry-grin" size={56} interactive title="Tilt and pop doodle" />
        <span className="wf-docs-caption">tilt &amp; pop</span>
      </div>
    </div>
  );
}

export function UrlApiExample() {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  const queryPath = "/api/avatar?name=Maria+Mitchell&variant=blocks&shape=circle&size=64";
  const fullUrl = origin ? `${origin}${queryPath}` : `https://winkfold.dev${queryPath}`;

  return (
    <>
      <CodeBlock
        language="html"
        code={`<img src="${fullUrl}" width="64" height="64" alt="Maria Mitchell" />`}
      />
      <div className="wf-docs-preview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={queryPath}
          alt="Maria Mitchell"
          width={56}
          height={56}
          className="wf-docs-live-img"
        />
      </div>
    </>
  );
}

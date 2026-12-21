"use client";

import { memo, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import WinkfoldAvatar from "@winkfold/avatars/art/react";
import { AVATAR_COLLECTIONS, PALETTES, SEASONS, resolveArtAvatar as resolveAvatar, type AvatarPack, type ProfileReaction } from "@winkfold/avatars/art";
import { FALLBACK_NAME, MAX_NAME_LENGTH, updateLibrarySession, useLibraryDisplaySession, useLibraryPlaygroundSession } from "@/lib/library-session";
import { paletteColors } from "@/lib/library-palettes";
import { buildAvatarHref, escapeHtmlAttr, toJsxAttr } from "@/lib/avatar-api";
import { useCopied } from "@/lib/motion";
import type { Sponsor } from "@/lib/title-sponsor";
import CodeBlock from "./code-block";
import { CopyIcon } from "./icons";
import PackSponsorStrip from "./pack-sponsor-strip";
import { SponsorSlot } from "./sponsor-pill";

const subscribe = () => () => {};
const Avatar = memo(WinkfoldAvatar);
const REACTIONS: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
const PLAYGROUND_VARIANTS = ["doodles", "blocks", "profiles", "bloom", "stamps", "pixels", "blots", "bauhaus"] as const;
const SIZES = [24, 32, 40, 56, 80] as const;
const SHAPES = ["auto", "circle", "squircle", "square"] as const;
const EXAMPLES = {
  variant: PLAYGROUND_VARIANTS.map((variant) => ({ label: variant, override: { variant } })),
  shape: SHAPES.map((shape) => ({ label: shape, override: { shape } })),
  size: SIZES.map((size) => ({ label: size, override: { size } })),
};
const CHOICES = {
  collection: AVATAR_COLLECTIONS.map(collection => ({ label: collection, override: { collection } })),
  season: (["auto", ...SEASONS] as const).map(season => ({ label: season, override: { season } })),
};

function useIdentity() {
  const { rawName, previewName, pack } = useLibraryPlaygroundSession();
  const { shape, palette } = useLibraryDisplaySession();
  const name = previewName.trim() || FALLBACK_NAME;
  const colors = paletteColors(palette);
  const props = { name, variant: pack, shape, colors };
  const nameAttr = `name=${toJsxAttr(rawName.trim() || FALLBACK_NAME)}`;
  const attrs = `${nameAttr} variant="${pack}"`
    + (shape === "auto" ? "" : ` shape="${shape}"`)
    + (typeof colors === "object" ? ` colors={${JSON.stringify(colors)}}` : colors ? ` colors="${colors}"` : "");
  return { rawName, props, attrs, nameAttr, palette };
}

function TryNameLabel({ htmlFor }: { htmlFor: string }) {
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

export function NamePlayground({ packSponsors }: { packSponsors: Partial<Record<AvatarPack, Sponsor>> }) {
  const { rawName, props, attrs } = useIdentity();
  return (
    <div className="wf-docs-try">
      <div className="wf-docs-try-input-wrap">
        <TryNameLabel htmlFor="wf-docs-name-input" />
        <input
          id="wf-docs-name-input"
          type="text"
          className="wf-docs-try-input"
          value={rawName}
          onChange={(e) => updateLibrarySession({ rawName: e.target.value })}
          placeholder="Type a name…"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={MAX_NAME_LENGTH}
        />
        <PackSponsorStrip packSponsors={packSponsors} compact />
      </div>

      <div className="wf-docs-preview-row wf-docs-try-row" role="group" aria-label="Avatar style">
        {PLAYGROUND_VARIANTS.map((option) => (
          <button
            key={option}
            type="button"
            className="wf-docs-preview-item wf-docs-try-pick"
            aria-pressed={props.variant === option}
            onClick={() => updateLibrarySession({ pack: option })}
          >
            <span className="wf-docs-try-avatar">
              <Avatar {...props} variant={option} size={56} interactive embedStyles={false} role="presentation" tabIndex={-1} />
            </span>
            <span className="wf-docs-caption">{option}</span>
          </button>
        ))}
      </div>

      <CodeBlock language="tsx" code={`import Avatar from "@winkfold/avatars";\n\n<Avatar ${attrs} interactive />`} compact />
    </div>
  );
}

export function MigrationExample() {
  const [pack, setPack] = useState<(typeof PLAYGROUND_VARIANTS)[number]>("blocks");
  const code = `import Avatar from "@winkfold/avatars";

export function UserAvatar({ name }: { name: string }) {
  return (
    <Avatar name={name} size={40} variant="${pack}"
      colors="boring" square={false} />
  );
}`;

  return (
    <>
      <table className="wf-docs-comparison" aria-label="Avatar prop migration">
        <thead>
          <tr>
            <th scope="col">
              boring-avatars
              <svg viewBox="0 0 46 20" fill="none" aria-hidden="true" className="wf-docs-try-arrow">
                <path d="M2 14Q19 4 43 10M36 3l7.5 7-9 5.5" />
              </svg>
            </th>
            <th scope="col">@winkfold/avatars</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row"><code>name, size, colors, title</code></th>
            <td>
              Keep all four props.
              <p>Use <code>colors=&quot;boring&quot;</code> for the original palette or choose a preset from <code>PALETTES</code>.</p>
            </td>
          </tr>
          <tr>
            <th scope="row"><code>variant</code><p>beam, marble</p></th>
            <td>
              <code aria-live="polite">variant=&quot;{pack}&quot;</code> <span className="wf-docs-prop-default">default &quot;all&quot;</span>
              <div className="wf-docs-migration-packs" role="group" aria-label="Migration example pack">
                {PLAYGROUND_VARIANTS.map((option) => (
                  <button key={option} type="button" className="wf-docs-preview-item wf-docs-try-pick" aria-pressed={pack === option} onClick={() => setPack(option)}>
                    <Avatar name="Alex" variant={option} size={32} motion="hover" embedStyles={false} role="presentation" />
                    <span className="wf-docs-caption">{option}</span>
                  </button>
                ))}
              </div>
            </td>
          </tr>
          <tr>
            <th scope="row">
              <code>square</code>
              <p><code>true</code> → square<br /><code>false</code> → circle</p>
            </th>
            <td>
              <code>square</code> or <code>shape</code>
              <div className="wf-docs-migration-shapes">
                {SHAPES.filter((shape) => shape !== "auto").map((shape) => (
                  <span key={shape}>
                    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                      <rect x="1.5" y="1.5" width="13" height="13" rx={shape === "circle" ? 6.5 : shape === "squircle" ? 3.12 : 0} fill="none" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                    {shape}
                  </span>
                ))}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <CodeBlock language="tsx" code={code} />
    </>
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

export function DocsToc({ items, onActiveChange }: {
  items: readonly DocsTocItem[];
  onActiveChange?: (id: string) => void;
}) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");

  useEffect(() => {
    const headings = items.map((item) => document.getElementById(item.id)).filter((el): el is HTMLElement => el !== null);
    if (!headings.length) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      let current = "";
      const offset = 148;
      for (const h of headings) {
        if (h.getBoundingClientRect().top <= offset) current = h.id;
        else break;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
        current = headings[headings.length - 1].id;
      }
      // Before the first heading, keep the first link highlighted while the Library dock rotates sponsors.
      setActiveId(current || headings[0].id);
      onActiveChange?.(current);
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
  }, [items, onActiveChange]);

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

function InteractivePreview({ props }: Pick<ReturnType<typeof useIdentity>, "props">) {
  const [reactionIndex, setReactionIndex] = useState(-1);
  const [tick, setTick] = useState(0);
  const activeReaction = reactionIndex >= 0 ? REACTIONS[reactionIndex] : null;

  return (
    <div className="wf-docs-preview-row">
      <div className="wf-docs-preview-item">
        <Avatar {...props} variant="blocks" size={56} interactive embedStyles={false} title="Eye-tracking block" />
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
          <Avatar key={tick} {...props} variant="profiles" size={56} role="presentation" tabIndex={-1} interactive embedStyles={false} reaction={activeReaction} />
        </button>
        <span className="wf-docs-caption">{activeReaction ? `click · ${activeReaction}` : "click to react"}</span>
      </div>
      <div className="wf-docs-preview-item">
        <Avatar {...props} variant="doodles" size={56} interactive embedStyles={false} title="Tilt and pop doodle" />
        <span className="wf-docs-caption">tilt &amp; pop</span>
      </div>
      <div className="wf-docs-preview-item">
        <Avatar {...props} variant="stamps" size={56} interactive embedStyles={false} title="Ink press and gaze stamp" />
        <span className="wf-docs-caption">press &amp; gaze</span>
      </div>
    </div>
  );
}

export function ChoiceExample({ kind }: { kind: keyof typeof CHOICES }) {
  const { props, attrs, nameAttr } = useIdentity();
  const [selected, setSelected] = useState(0);
  const choices = CHOICES[kind];
  const acrossPacks = kind === "collection";
  const code = `<Avatar ${acrossPacks ? nameAttr : attrs} ${kind}="${choices[selected].label}" />`;
  return (
    <>
      <CodeBlock language="tsx" code={code} compact />
      <div className={`wf-docs-preview-row wf-docs-${kind}s`} role="group" aria-label={`Avatar ${kind}`}>
        {choices.map(({ label, override }, index) => (
          <button key={label} type="button" className="wf-docs-preview-item wf-docs-try-pick"
            aria-pressed={selected === index} onClick={() => setSelected(index)}>
            <Avatar {...(acrossPacks ? { name: props.name } : props)} {...override} size={48} motion="hover" embedStyles={false} role="presentation" />
            <span className="wf-docs-caption">{label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

type ExampleKind = "usage" | "name" | "variant" | "size" | "shape" | "colors" | "motion" | "interactive";

export function IdentityExample({ kind }: { kind: ExampleKind }) {
  const { props, attrs, palette } = useIdentity();
  const examples = kind === "colors"
    ? [...new Set([props.colors ?? "vivid", "editorial", "ocean", "mono", "vivid"] as const)].slice(0, 4)
        .map((colors) => ({ label: typeof colors === "string" ? colors : palette, override: { colors, size: 48 } }))
    : kind === "variant" || kind === "shape" || kind === "size" ? EXAMPLES[kind] : [];
  const extra = kind === "size" ? " size={80}" : kind === "motion" ? ' motion="hover"' : kind === "interactive" ? " interactive" : "";
  const code = kind === "usage"
    ? `import Avatar from "@winkfold/avatars";\n\nexport function UserAvatar() {\n  return <Avatar ${attrs} size={56} interactive />;\n}`
    : `<Avatar ${attrs}${kind === "colors" && !props.colors ? ' colors="vivid"' : ""}${extra} />`;

  return (
    <>
      <CodeBlock language="tsx" code={code} compact={kind !== "usage"} />
      {kind === "usage" || kind === "name" ? (
        <div className="wf-docs-preview"><Avatar {...props} size={kind === "usage" ? 56 : 52} interactive={kind === "usage"} title embedStyles={false} /></div>
      ) : kind === "motion" ? (
        <div className="wf-docs-preview-row">
          <div className="wf-docs-preview-item"><Avatar {...props} size={56} motion="hover" title embedStyles={false} /><span className="wf-docs-caption">hover to play</span></div>
        </div>
      ) : kind === "interactive" ? <InteractivePreview props={props} /> : (
        <div className={`wf-docs-preview-row${kind === "size" ? " wf-docs-preview-row-baseline" : ""}`}>
          {examples.map(({ label, override }) => (
            <div key={label} className="wf-docs-preview-item">
              <Avatar {...props} size={52} {...override} motion="hover" embedStyles={false} title={`${props.name} (${label})`} />
              <span className="wf-docs-caption" data-active={label === 40 ? "true" : undefined}>{label}</span>
              {"colors" in override && (
                <span className="wf-docs-swatches" aria-hidden="true">
                  {(typeof override.colors === "string" ? PALETTES[override.colors] : override.colors).slice(0, 5).map((hex, index) => (
                    <span key={index} className="wf-docs-swatch" style={{ background: hex }} />
                  ))}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// Resolve locally so a name or email is never sent by the live image preview.
function useImageExample(size: number) {
  const { props, palette } = useIdentity();
  const { id, color } = resolveAvatar(props);
  const path = buildAvatarHref({ avatar: id, shape: props.shape, palette, size, color });
  return { path, props };
}

export function UrlApiLink() {
  const { path } = useImageExample(96);
  return <a href={path} className="wf-docs-link">/api/avatar</a>;
}

export function UrlApiExample() {
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => "");
  const { path, props } = useImageExample(64);
  const fullUrl = `${origin || "https://winkfold.akoder.xyz"}${path}`;
  const options = JSON.stringify({ ...props, size: 96 }, null, 2);
  return (
    <>
      <CodeBlock language="html" code={`<img src="${fullUrl}" width="64" height="64" alt="${escapeHtmlAttr(props.name)}" />`} />
      <div className="wf-docs-preview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={path} alt={props.name} width={56} height={56} className="wf-docs-live-img" />
      </div>
      <CodeBlock language="ts" code={`import { renderAvatarSvg } from "@winkfold/avatars/core";\n\nconst svg = renderAvatarSvg(${options});`} />
    </>
  );
}

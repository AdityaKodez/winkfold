"use client";

import { memo, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { assignAvatars } from "@winkfold/avatars/assign";
import WinkfoldAvatar from "@winkfold/avatars/art/react";
import { AVATAR_COLLECTIONS, PALETTES, SEASONS, resolveArtAvatar as resolveAvatar, type AvatarPack, type ProfileReaction } from "@winkfold/avatars/art";
import { FALLBACK_NAME, MAX_NAME_LENGTH, updateLibrarySession, useLibraryDisplaySession, useLibraryPlaygroundSession } from "@/lib/library-session";
import { paletteColors, paletteJsx } from "@/lib/library-palettes";
import { buildAvatarHref, escapeHtmlAttr, toJsxAttr } from "@/lib/avatar-api";
import { findAvatarPack, LIBRARY_PACKS } from "@/lib/avatar-packs";
import { useCopied, useReducedMotion } from "@/lib/motion";
import type { Sponsor } from "@/lib/title-sponsor";
import CodeBlock from "./code-block";
import { CopyIcon } from "./icons";
import PackSponsorStrip from "./pack-sponsor-strip";
import { SponsorSlot } from "./sponsor-pill";

const subscribe = () => () => {};
const Avatar = memo(WinkfoldAvatar);
const REACTIONS: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
const PLAYGROUND_VARIANTS = LIBRARY_PACKS.map(pack => pack.id);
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

function packExample(pack: AvatarPack) {
  const meta = findAvatarPack(pack);
  if (!meta) throw new Error(`Missing avatar pack: ${pack}`);
  return {
    component: meta.component,
    importLine: `import { ${meta.component} } from "@winkfold/avatars/${pack}";`,
  };
}

function useIdentity() {
  const { rawName, previewName, pack } = useLibraryPlaygroundSession();
  const { shape, palette } = useLibraryDisplaySession();
  const name = previewName.trim() || FALLBACK_NAME;
  const colors = paletteColors(palette);
  const props = { name, variant: pack, shape, colors };
  const nameAttr = `name=${toJsxAttr(name)}`;
  const attrs = nameAttr
    + (shape === "auto" ? "" : ` shape="${shape}"`)
    + paletteJsx(colors);
  return { rawName, props, attrs, nameAttr, palette, ...packExample(pack) };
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

function PackChoices({ pack, onPick, children }: {
  pack: AvatarPack;
  onPick: (option: AvatarPack) => void;
  children: (option: AvatarPack) => ReactNode;
}) {
  const reduced = useReducedMotion();
  const selected = useRef<SVGSVGElement>(null);

  function animatePick(button: HTMLButtonElement) {
    if (reduced) return;
    const face = button.querySelector(".wf-docs-try-avatar");
    face?.getAnimations().forEach(animation => animation.cancel());
    face?.animate([
      { transform: "none" },
      { transform: "scale(1.06,.82)", offset: .19 },
      { transform: "translateY(-4px) scale(.98,1.05) rotate(-4deg)", offset: .54 },
      { transform: "none" },
    ], { duration: 430, easing: "ease-in-out" });

    const previous = selected.current;
    const next = button.querySelector(".wf-docs-pack-line");
    if (!previous || !next || previous === next) return;

    // Read the visible stroke before cancelling an interrupted selection.
    const from = previous.getBoundingClientRect();
    previous.getAnimations().forEach(animation => animation.cancel());
    next.getAnimations().forEach(animation => animation.cancel());
    const to = next.getBoundingClientRect();
    if (!to.width) return;
    if (Math.abs(from.top - to.top) > 6) {
      const easing = "cubic-bezier(.22,.78,.25,1)";
      previous.animate([
        { opacity: 1, transform: "none" },
        { opacity: 1, transform: "translateX(50%) scaleX(.01)" },
      ], { duration: 145, easing });
      next.animate([
        { transform: "translateX(50%) scaleX(.02)" },
        { transform: "translateX(-4%) scaleX(1.08)", offset: .69 },
        { transform: "none" },
      ], { duration: 365, delay: 55, fill: "backwards", easing });
      return;
    }
    const dx = from.left - to.left;
    const stretch = Math.min(2.55, 1 + Math.abs(dx) * .38 / to.width);
    next.animate([
      { transform: `translateX(${dx}px) scaleX(${from.width / to.width})` },
      { transform: `translateX(${(dx - to.width * (stretch - 1)) / 2}px) scaleX(${stretch})`, offset: .4 },
      { transform: `translateX(${-Math.sign(dx) * 4}px) scaleX(.95)`, offset: .77 },
      { transform: "none" },
    ], { duration: 450, easing: "cubic-bezier(.32,0,.2,1)" });
  }

  return PLAYGROUND_VARIANTS.map(option => (
    <button key={option} type="button" className="wf-docs-preview-item wf-docs-try-pick"
      aria-pressed={pack === option} onClick={event => { animatePick(event.currentTarget); onPick(option); }}>
      <span className="wf-docs-try-avatar">{children(option)}</span>
      <span className="wf-docs-caption wf-docs-pack-label">
        {option}
        <svg ref={pack === option ? selected : null} className="wf-docs-pack-line" aria-hidden="true" viewBox="0 0 60 7" preserveAspectRatio="none">
          <path d="M2 4.6Q23 .5 58 3.9" fill="none" stroke="#ffca3a" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      </span>
    </button>
  ));
}

export function NamePlayground({ packSponsors }: { packSponsors: Partial<Record<AvatarPack, Sponsor>> }) {
  const { rawName, props, attrs, component, importLine } = useIdentity();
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
        <PackChoices pack={props.variant} onPick={pack => updateLibrarySession({ pack })}>
          {option => <Avatar {...props} variant={option} size={56} interactive embedStyles={false} role="presentation" tabIndex={-1} />}
        </PackChoices>
      </div>

      <CodeBlock language="tsx" code={`${importLine}\n\n<${component} ${attrs} size={56} interactive />`} compact />
    </div>
  );
}

// Mia and Leo both resolve to bauhaus/dizzy. Their stable IDs make the collision reproducible.
const team = [
  { id: "u3", name: "Ada Chen", role: "Owner" },
  { id: "u7", name: "Sam Rivera", role: "Editor" },
  { id: "u29", name: "Mia Park", role: "Editor" },
  { id: "u20", name: "Leo Kim", role: null },
];
const originalTeam = team.slice(0, -1);
const saved = assignAvatars(originalTeam.map(member => member.id), { variant: "bauhaus" }).assignments;

export function TeamExample() {
  const stage = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<"waiting" | "playing" | "done">("waiting");
  const [joined, setJoined] = useState(false);
  const [reuse, setReuse] = useState(true);
  const reduced = useReducedMotion();
  const roster = joined ? team : originalTeam;
  const { assignments } = assignAvatars(roster.map(member => member.id), {
    variant: "bauhaus", existing: reuse ? saved : undefined,
  });

  const swap = useRef<{ locked: boolean; flights: Animation[] } | null>(null);
  function animateSwap(panel: HTMLUListElement | null) {
    if (!panel) return;
    const previous = swap.current;
    if (!joined || reduced) {
      previous?.flights.forEach(flight => flight.cancel());
      swap.current = null;
      return;
    }
    if (previous?.locked === reuse) return;
    const flights: Animation[] = [];
    swap.current = { locked: reuse, flights };
    if (!previous) return;

    const [mia, leo] = panel.querySelectorAll<HTMLElement>("li:nth-last-child(-n+2) .wf-team-face");
    const distance = leo.offsetTop - mia.offsetTop;
    const active = previous.flights[0];
    const elapsed = active?.playState === "running" ? Number(active.currentTime) : null;
    const reversing = elapsed !== null && active.playbackRate > 0;
    previous.flights.forEach(flight => flight.cancel());

    // React has mounted the new assignments. Animate each face from its old row,
    // retracing the same arc if the switch changes again before landing.
    [mia, leo].forEach((face, index) => {
      face.getAnimations().forEach(animation => animation.cancel());
      if (reversing && elapsed <= 60) return;
      const sign = (index ? 1 : -1) * (reversing ? -1 : 1);
      function pose(offset: number, x: number, y: number, angle = 0, sx = 1, sy = sx) {
        const dy = y + (reversing ? distance : 0);
        return { offset, transform: `translate(${x * sign}px, ${dy * sign}px) rotate(${angle * sign}deg) scale(${sx}, ${sy})` };
      }
      const flight = face.animate([
        pose(0, 0, -distance),
        pose(.13, -2, -distance * 1.04, 0, 1.04, .91),
        pose(.35, -15, -distance * .8, -14, .95),
        pose(.52, -19, -distance * .5, -19, .94),
        pose(.68, -15, -distance * .2, -12, .96),
        pose(.86, 0, 2, 4, 1.04, .95),
        pose(1, 0, 0),
      ], { duration: 590, delay: 60, easing: "cubic-bezier(.36,0,.26,1)", fill: "backwards" });
      if (reversing) flight.playbackRate = -1;
      if (elapsed !== null) flight.currentTime = elapsed;
      flights.push(flight);
    });
  }

  const finished = preview === "done";
  useEffect(() => {
    const el = stage.current;
    if (!el || reduced || finished || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setPreview(current => current === "done" ? current : entry.intersectionRatio >= 0.7 ? "playing" : "waiting");
    }, { threshold: 0.7 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [finished, reduced]);

  function takeControl() {
    setPreview("done");
  }

  return (
    <div className="wf-team-demo" ref={stage} onPointerDown={takeControl} onFocus={takeControl}>
      <div className="wf-code-tray">
        <div className="wf-code-header">
          <h3 className="wf-docs-prop-title">Design team</h3>
          <button type="button" role="switch" aria-checked={reuse} onClick={() => { takeControl(); setReuse(!reuse); }}>
            Lock avatars<span aria-hidden="true" />
          </button>
        </div>
        <ul className="wf-code-card wf-team-panel" ref={animateSwap}>
          {roster.map(member => (
            <li key={member.id}>
              <span key={assignments[member.id]} className="wf-team-face">
                <Avatar avatar={assignments[member.id]!} name={member.name} shape="auto" size={32} motion="off" embedStyles={false} role="presentation" />
              </span>
              {member.name}
              {member.role && <span className="wf-team-role">{member.role}</span>}
            </li>
          ))}
        </ul>
        <button type="button" className="wf-team-add" onClick={() => { takeControl(); setJoined(!joined); }}>
          {!joined && (
            <span className="wf-team-placeholder">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                <path d="M8 3v10M3 8h10" />
              </svg>
            </span>
          )}
          {joined ? "Undo" : "Add Leo"}
          {preview === "playing" && !reduced && (
            <svg className="wf-team-pointer" aria-hidden="true" width="24" height="26" viewBox="0 0 24 26"
              onAnimationEnd={() => { takeControl(); setJoined(true); }}>
              <path d="M2 3Q1.5 1 3.5 2L21 14Q23 15.5 20 16L12 16.5 7 23Q5.5 25 5 22Z" fill="#222" stroke="white" strokeWidth="1.7" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
      <p role="status">{!joined ? "Add Leo and watch Mia’s avatar." : reuse
        ? "Mia keeps her avatar. Unlock to compare."
        : "Leo gets Mia’s avatar. Mia gets a new one."}</p>
    </div>
  );
}

export function MigrationExample() {
  const [pack, setPack] = useState<AvatarPack>("blocks");
  const { component, importLine } = packExample(pack);
  const code = `${importLine}

export function UserAvatar({ name }: { name: string }) {
  return (
    <${component} name={name} size={40}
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
              <p>Use <code>colors=&quot;boring&quot;</code> for the original palette or pass another preset name.</p>
            </td>
          </tr>
          <tr>
            <th scope="row"><code>variant</code><p>beam, marble</p></th>
            <td>
              <code aria-live="polite">{component}</code> <span className="wf-docs-prop-default">omit variant</span>
              <div className="wf-docs-migration-packs" role="group" aria-label="Migration example pack">
                <PackChoices pack={pack} onPick={setPack}>
                  {option => <Avatar name="Alex" variant={option} size={32} motion="hover" embedStyles={false} role="presentation" />}
                </PackChoices>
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
        <Avatar {...props} variant="bauhaus" size={56} interactive embedStyles={false} title="Bauhaus tilt and pop" />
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
  const { props, attrs, nameAttr, component } = useIdentity();
  const [selected, setSelected] = useState(0);
  const choices = CHOICES[kind];
  const acrossPacks = kind === "collection";
  const code = `<${acrossPacks ? "Avatar" : component} ${acrossPacks ? nameAttr : attrs} ${kind}="${choices[selected].label}" size={48} motion="hover" />`;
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
  const { props, attrs, palette, component, importLine } = useIdentity();
  const examples = kind === "colors"
    ? [...new Set([props.colors ?? "vivid", "editorial", "ocean", "mono", "vivid"] as const)].slice(0, 4)
        .map((colors) => ({ label: typeof colors === "string" ? colors : palette, override: { colors, size: 48 } }))
    : kind === "variant" || kind === "shape" || kind === "size" ? EXAMPLES[kind] : [];
  const code = {
    usage: `${importLine}\n\nexport function UserAvatar() {\n  return <${component} ${attrs} size={56} interactive />;\n}`,
    name: `<${component} ${attrs} size={52} />`,
    variant: `<Avatar ${attrs} variant="${props.variant}" size={52} motion="hover" />`,
    size: `<${component} ${attrs} size={80} motion="hover" />`,
    shape: `<${component} ${attrs}${props.shape === "auto" ? ' shape="auto"' : ""} size={52} motion="hover" />`,
    colors: `<${component} ${attrs}${props.colors ? "" : ' colors="vivid"'} size={48} motion="hover" />`,
    motion: `<${component} ${attrs} size={56} motion="hover" />`,
    interactive: `<${component} ${attrs} size={56} interactive />`,
  }[kind];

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

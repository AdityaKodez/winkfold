"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { AvatarPack, AvatarSeason, ProfileReaction } from "@winkfold/avatars/art";
import { currentSeason } from "@/packages/avatars/dist/seasons/calendar.js";
import { subscribeSeason } from "@/packages/avatars/dist/seasons/clock.js";
import { PALETTES } from "@/lib/avatar-engine";
import { MAX_NAME_LENGTH, updateLibrarySession, useLibraryDisplaySession, useLibraryPlaygroundSession } from "@/lib/library-session";
import { paletteJsx } from "@/lib/library-palettes";
import { buildAvatarHref, escapeHtmlAttr, toJsxAttr } from "@/lib/avatar-api";
import { docsIdentity, identityPreviews, seasonOptions, seasonPreview, teamPreview, teamRoster, type IdentityKind } from "@/lib/docs-previews";
import { useCopied, useReducedMotion } from "@/lib/motion";
import { SITE_URL } from "@/lib/site";
import type { Sponsor } from "@/lib/title-sponsor";
import CodeBlock from "./code-block";
import { DocsAvatar, DocsDeferredAvatar, useDocsPreviewArt, useDocsPreviews, useDocsVisibility } from "./docs-preview";
import { CopyIcon } from "./icons";
import { packExample } from "./pack-choices";
import PackLineup from "./pack-lineup";
import PackSponsorStrip from "./pack-sponsor-strip";
import { SponsorSlot } from "./sponsor-pill";

const subscribe = () => () => {};
const REACTIONS: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
const HOVER = ' motion="hover"';

function useIdentity() {
  const { rawName, previewName, pack } = useLibraryPlaygroundSession();
  const { shape, palette } = useLibraryDisplaySession();
  const props = docsIdentity(previewName, pack, shape, palette);
  const { name, colors } = props;
  const attrs = `name=${toJsxAttr(name)}`
    + (shape === "auto" ? "" : ` shape="${shape}"`)
    + paletteJsx(colors);
  const { component, importLine } = packExample(pack);
  const jsx = (size: number, before = "", after = HOVER, tag = component) => `<${tag} ${attrs}${before} size={${size}}${after} />`;
  return { rawName, props, jsx, palette, importLine };
}

export function NamePlayground({ packSponsors }: { packSponsors: Partial<Record<AvatarPack, Sponsor>> }) {
  const { rawName, props, jsx, importLine } = useIdentity();
  return (
    <div className="wf-docs-try">
      <div className="wf-lineup-stage">
        <PackLineup {...props} onPick={pack => updateLibrarySession({ pack })} />
        <div className="wf-docs-try-field">
          <label htmlFor="wf-docs-name-input" className="wf-docs-try-label">Try a name</label>
          <span className="wf-docs-try-name">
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
            <svg className="wf-docs-try-stroke" viewBox="0 0 120 7" preserveAspectRatio="none" fill="none" aria-hidden="true">
              <path d="M2 4.6Q46 1 118 3.9" />
              <path d="M2 4.6Q46 1 118 3.9" />
            </svg>
          </span>
          <PackSponsorStrip packSponsors={packSponsors} compact />
        </div>
      </div>

      <CodeBlock language="tsx" code={`${importLine}\n\n${jsx(56, "", " interactive")}`} compact />
    </div>
  );
}

export function TeamExample() {
  const stage = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<"waiting" | "playing" | "done">("waiting");
  const [joined, setJoined] = useState(false);
  const [reuse, setReuse] = useState(true);
  const reduced = useReducedMotion();
  const roster = teamRoster(joined, reuse);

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
          {roster.map(member => {
            const avatar = teamPreview(member);
            return (
              <li key={member.id}>
                <span key={member.avatar} className="wf-team-face"><DocsDeferredAvatar eager={joined || !reuse} {...avatar} /></span>
                {member.name}
                {member.role && <span className="wf-team-role">{member.role}</span>}
              </li>
            );
          })}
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

export function GroupExample({ names, max }: { names: readonly string[]; max: number }) {
  const size = 44;
  const count = Math.min(max, names.length);
  const width = count * size - Math.max(0, count - 1) * Math.round(size * 0.2)
    + (names.length > max ? Math.round(size * 0.72) + Math.round(size * 0.12) : 0);
  const { edited } = useDocsPreviews();
  const { show, ref } = useDocsVisibility(edited);
  const [Group, setGroup] = useState<typeof import("@winkfold/avatars/blots").BlotsAvatarGroup>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!show) return;
    let active = true;
    void import("@winkfold/avatars/blots").then(({ BlotsAvatarGroup }) => {
      if (active) setGroup(() => BlotsAvatarGroup);
    }, () => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [show]);
  return (
    <div className="wf-docs-preview wf-docs-preview-group">
      <div className="wf-docs-stack">
        {Group ? <Group names={names} avoidDuplicates size={size} max={max} shape="circle" interactive embedStyles={false} />
          : <span ref={ref} aria-hidden={failed ? undefined : "true"} className={failed ? "wf-docs-caption" : undefined}
              style={{ display: "block", width, maxWidth: "100%", height: size }}>
              {failed ? "Preview unavailable" : null}
            </span>}
      </div>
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

function InteractivePreview({ props }: Pick<ReturnType<typeof useIdentity>, "props">) {
  const [reactionIndex, setReactionIndex] = useState(-1);
  const [tick, setTick] = useState(0);
  const activeReaction = reactionIndex >= 0 ? REACTIONS[reactionIndex] : null;
  const [blocks, profiles, bauhaus, stamps] = identityPreviews("interactive", props, "default");

  return (
    <div className="wf-docs-preview-row">
      <div className="wf-docs-preview-item">
        <DocsDeferredAvatar {...blocks.avatar} />
        <span className="wf-docs-caption">{blocks.label}</span>
      </div>
      <div className="wf-docs-preview-item">
        <button
          type="button"
          className="wf-docs-bare-btn"
          onClick={() => { setReactionIndex((i) => (i + 1) % REACTIONS.length); setTick((n) => n + 1); }}
          aria-label="Trigger profile avatar reaction"
          title="Click to trigger reaction"
        >
          <DocsDeferredAvatar key={tick} eager={tick > 0} {...profiles.avatar} reaction={activeReaction} />
        </button>
        <span className="wf-docs-caption">{activeReaction ? `click · ${activeReaction}` : profiles.label}</span>
      </div>
      <div className="wf-docs-preview-item">
        <DocsDeferredAvatar {...bauhaus.avatar} />
        <span className="wf-docs-caption">{bauhaus.label}</span>
      </div>
      <div className="wf-docs-preview-item">
        <DocsDeferredAvatar {...stamps.avatar} />
        <span className="wf-docs-caption">{stamps.label}</span>
      </div>
    </div>
  );
}

export function SeasonExample() {
  const { props, jsx } = useIdentity();
  const { snapshot } = useDocsPreviews();
  const automaticSeason = useSyncExternalStore(subscribeSeason, () => currentSeason(), () => snapshot.season);
  const [season, setSeason] = useState<AvatarSeason>("auto");
  if (props.variant === "petals" || props.variant === "planets") {
    return <p>{props.variant === "petals" ? "Petals" : "Planets"} keep their original artwork year-round. Choose a palette to recolor them.</p>;
  }
  return (
    <>
      <CodeBlock language="tsx" code={jsx(48, ` season="${season}"`)} compact />
      <div className="wf-docs-preview-row wf-docs-seasons" role="group" aria-label="Avatar season">
        {seasonOptions.map(option => (
          <button key={option} type="button" className="wf-docs-preview-item wf-docs-try-pick"
            aria-pressed={season === option} onClick={() => setSeason(option)}>
            <DocsDeferredAvatar eager={season !== "auto"} {...seasonPreview(props, option === "auto" ? automaticSeason : option)} />
            <span className="wf-docs-caption">{option}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function observePreview(preview: HTMLDivElement | null) {
  if (!preview) return;
  if (!window.IntersectionObserver) return void preview.removeAttribute("data-paused");
  const observer = new IntersectionObserver(([entry]) => preview.toggleAttribute("data-paused", !entry.isIntersecting));
  observer.observe(preview);
  return () => observer.disconnect();
}

export function IdentityExample({ kind }: { kind: IdentityKind }) {
  const { props, jsx, palette, importLine } = useIdentity();
  const examples = identityPreviews(kind, props, palette);
  const interactive = jsx(56, "", " interactive");
  const code = {
    usage: `${importLine}\n\nexport function UserAvatar() {\n  return ${interactive};\n}`,
    name: jsx(52, "", ""),
    variant: jsx(52, ` variant="${props.variant}"`, HOVER, "Avatar"),
    size: jsx(80),
    shape: jsx(52, props.shape === "auto" ? ' shape="auto"' : ""),
    colors: jsx(48, props.colors ? "" : ' colors="vivid"'),
    motion: jsx(56),
    interactive,
  }[kind];

  return (
    <>
      <CodeBlock language="tsx" code={code} compact={kind !== "usage"} />
      {kind === "usage" || kind === "name" ? (
        <div className="wf-docs-preview" ref={observePreview} data-paused="">
          {kind === "usage" ? <DocsAvatar slot="usage:0" {...examples[0].avatar} /> : <DocsDeferredAvatar {...examples[0].avatar} />}
        </div>
      ) : kind === "motion" ? (
        <div className="wf-docs-preview-row">
          <div className="wf-docs-preview-item"><DocsDeferredAvatar {...examples[0].avatar} /><span className="wf-docs-caption">{examples[0].label}</span></div>
        </div>
      ) : kind === "interactive" ? <InteractivePreview props={props} /> : (
        <div className={`wf-docs-preview-row${kind === "size" ? " wf-docs-preview-row-baseline" : ""}`}>
          {examples.map(({ label, avatar, swatches }) => (
            <div key={label} className="wf-docs-preview-item">
              <DocsDeferredAvatar {...avatar} />
              <span className="wf-docs-caption" data-active={label === 40 ? "true" : undefined}>{label}</span>
              {swatches && (
                <span className="wf-docs-swatches" aria-hidden="true">
                  {(typeof swatches === "string" ? PALETTES[swatches] : swatches).slice(0, 5).map((hex, index) => (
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
  const { snapshot } = useDocsPreviews();
  const signature = JSON.stringify(props);
  const changed = signature !== JSON.stringify(snapshot.identity.props);
  const art = useDocsPreviewArt(changed, signature);
  const preview = changed && art ? { props, palette, resolved: art.resolveArtAvatar(props) } : snapshot.identity;
  const { id, color } = preview.resolved;
  const path = buildAvatarHref({ avatar: id, shape: preview.props.shape, palette: preview.palette, size, color });
  return { path, props: preview.props };
}

export function UrlApiLink() {
  const { path } = useImageExample(96);
  return <a href={path} className="wf-docs-link">/api/avatar</a>;
}

export function UrlApiExample() {
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => "");
  const { path, props } = useImageExample(64);
  const { edited } = useDocsPreviews();
  const { show, ref } = useDocsVisibility(edited);
  const fullUrl = `${origin || SITE_URL}${path}`;
  const options = JSON.stringify({ ...props, size: 96 }, null, 2);
  return (
    <>
      <CodeBlock language="html" code={`<img src="${fullUrl}" width="64" height="64" alt="${escapeHtmlAttr(props.name)}" />`} />
      <div className="wf-docs-preview">
        {show ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={path} alt={props.name} width={56} height={56} className="wf-docs-live-img" />
        ) : <span ref={ref} aria-hidden="true" style={{ display: "block", width: 56, height: 56 }} />}
      </div>
      <CodeBlock language="ts" code={`import { renderAvatarSvg } from "@winkfold/avatars/core";\n\nconst svg = renderAvatarSvg(${options});`} />
    </>
  );
}

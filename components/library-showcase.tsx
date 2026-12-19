"use client";

import dynamic from "next/dynamic";
import IntentLink from "@/components/intent-link";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEventHandler } from "react";
import {
  ALL_AVATAR_ART as ALL_AVATARS, buildAvatarSvg, escapeXml,
  resolveArtAvatar as resolveAvatar, type AvatarPack, type AvatarShape,
} from "@winkfold/avatars/art";
import InteractiveAvatarZone from "./interactive-avatar-zone";
import { buildAvatarHref, buildZipHref, toJsxAttr } from "@/lib/avatar-api";
import { PACKS, avatarAnchorId } from "@/lib/avatar-packs";
import { packPrice } from "@/lib/sponsor-placements";
import { copyText } from "@/lib/clipboard";
import {
  FALLBACK_NAME,
  MAX_NAME_LENGTH,
  updateLibrarySession,
  useLibraryDisplaySession,
  useLibraryPlaygroundSession,
} from "@/lib/library-session";
import { LIBRARY_PALETTES, paletteColors, paletteExpression, type PaletteSelection } from "@/lib/library-palettes";
import { useCopied, useReducedMotion } from "@/lib/motion";
import { isSponsorActive, type Sponsor, type TitleSponsor } from "@/lib/title-sponsor";
import type { InspectorTarget, OpenInspector } from "./avatar-inspector";
import CodeBlock from "./code-block";
import { DocsToc, type DocsTocItem, TryNameLabel } from "./docs-demos";
import HarvestGarden from "./harvest-garden";
import { animateDownload, DownloadIcon, ExternalArrow } from "./icons";
import PackSponsorCard from "./pack-sponsor-card";
import SponsorPill, { SponsorSlot } from "./sponsor-pill";

let inspectorPreload: Promise<unknown> | null = null;
function preloadInspector() {
  inspectorPreload ??= import("./avatar-inspector");
}
const AvatarInspector = dynamic(() => import("./avatar-inspector"), { ssr: false });

interface CachedGridSvg {
  readonly viewBox: string;
  readonly className: string;
  readonly dataAttributes: Record<string, string>;
  readonly html: { readonly __html: string };
}

const gridSvgCache = new Map<string, CachedGridSvg>();

function getGridSvg(
  avatar: string,
  name: string,
  shape: AvatarShape,
  palette: PaletteSelection,
  colors: ReturnType<typeof paletteColors>,
  size: number,
  interactive: boolean,
  motion: "hover" | "auto",
  title: string | undefined,
  idPrefix: string
): CachedGridSvg {
  const key = `${idPrefix}|${avatar}|${name}|${shape}|${palette}|${size}|${interactive ? 1 : 0}|${motion}`;
  const cached = gridSvgCache.get(key);
  if (cached) return cached;
  const built = buildAvatarSvg(
    ALL_AVATARS,
    { name, avatar, shape, colors, size, motion, interactive, title, idPrefix },
    undefined,
    false
  );
  const titleTag = built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "";
  const entry: CachedGridSvg = {
    viewBox: built.viewBox,
    className: built.rootClass ? `wf-lib-grid-svg ${built.rootClass}` : "wf-lib-grid-svg",
    dataAttributes: built.dataAttributes,
    html: { __html: `${titleTag}${built.innerMarkup}` },
  };
  if (gridSvgCache.size >= 1200) gridSvgCache.clear();
  gridSvgCache.set(key, entry);
  return entry;
}

// Ultra-lean, zero-hook avatar renderer for Library grid cards, playground, and Shape Matrix cells.
// Avoids mounting React hooks/effects per SVG while emitting identical DOM markup.
const GridAvatar = memo(function GridAvatar({
  avatar, name, shape, palette, colors, size, interactive = false, motion = "hover", title, idPrefix,
}: {
  avatar: string;
  name: string;
  shape: AvatarShape;
  palette: PaletteSelection;
  colors?: ReturnType<typeof paletteColors>;
  size: number;
  interactive?: boolean;
  motion?: "hover" | "auto";
  title?: string;
  idPrefix: string;
}) {
  const svg = getGridSvg(avatar, name, shape, palette, colors, size, interactive, motion, title, idPrefix);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={svg.viewBox}
      width={size}
      height={size}
      fill="none"
      {...svg.dataAttributes}
      data-wf-motion={motion}
      role="presentation"
      tabIndex={-1}
      aria-hidden="true"
      className={svg.className}
      dangerouslySetInnerHTML={svg.html}
    />
  );
});

interface LibraryAvatarItem {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
}

// The renderer already has the ordered catalog. Avoid a second copy in the page payload.
const itemsByPack: Record<AvatarPack, LibraryAvatarItem[]> = { doodles: [], blocks: [], profiles: [], bloom: [], stamps: [], pixels: [], blots: [] };
for (const item of ALL_AVATARS) itemsByPack[item.pack].push(item);
const totalCount = ALL_AVATARS.length;

function linkedAvatar() {
  const { hash } = window.location;
  if (!hash.startsWith("#avatar-")) return;
  return ALL_AVATARS.find(item => avatarAnchorId(item.id) === hash.slice(1));
}

const SHAPES: readonly { readonly id: AvatarShape; readonly label: string; readonly title: string; readonly tooltip: string }[] = [
  { id: "auto", label: "auto", title: "Auto", tooltip: "Auto (native silhouettes)" },
  { id: "circle", label: "circle", title: "Circle", tooltip: "Circle" },
  { id: "squircle", label: "squircle", title: "Squircle", tooltip: "Squircle" },
  { id: "square", label: "square", title: "Square", tooltip: "Square" },
];

const VISIBLE_PALETTES = [
  "sunny", "vivid", "pastel", "editorial", "ocean", "tonal", "balanced", "vibrant",
  "cobalt", "fig", "berry", "emerald", "cherry", "sage", "mono",
] as const;
const PALETTE_OPTIONS: readonly { readonly id: PaletteSelection; readonly label: string; readonly swatches: readonly string[] }[] = [
  { id: "default", label: "default", swatches: ["#F2B562", "#108DFB", "#EE774D", "#f7c5ad"] },
  ...VISIBLE_PALETTES.map((name) => ({ id: name, label: name, swatches: LIBRARY_PALETTES[name] })),
];

const SAMPLE_NAMES = [
  "Maria Mitchell", "Ada Lovelace", "Alan Turing", "Katherine Johnson",
  "Grace Hopper", "Hedy Lamarr", "Mary Edwards", "Alice Paul",
] as const;

function buildAvatarSnippet(avatarId: string, name: string, shape: AvatarShape, palette: PaletteSelection): string {
  const parts = [`avatar="${avatarId}"`];
  if (shape !== "auto") parts.push(`shape="${shape}"`);
  if (palette !== "default") parts.push(`name=${toJsxAttr(name)}`, `colors={${paletteExpression(palette)}}`);
  parts.push("interactive");
  return `<Avatar ${parts.join(" ")} />`;
}

function ShapeGlyph({ shape, active }: { shape: AvatarShape; active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="wf-lib-shape-glyph">
      <g className="wf-lib-shape-outline">
        {shape === "auto" ? <path d="M8.1 3.6a4.65 4.65 0 0 1 7.8 0 4.65 4.65 0 0 1 5 5.9 4.65 4.65 0 0 1-1.7 7.6 4.65 4.65 0 0 1-7.2 3.4 4.65 4.65 0 0 1-7.2-3.4 4.65 4.65 0 0 1-1.7-7.6 4.65 4.65 0 0 1 5-5.9Z" />
          : shape === "circle" ? <circle cx="12" cy="12" r="9.6" />
          : <rect x="3" y="3" width="18" height="18" rx={shape === "squircle" ? 5.8 : 1.1} />}
      </g>
      <path d="M8.4 10v2" strokeWidth="2.1" />
      {active ? <path d="m16.8 9.6-2.7 1.6 2.6 1.1" /> : <path d="M15.6 10v2" strokeWidth="2.1" />}
      <path d="M10 14.6q2 2 4 0" />
    </svg>
  );
}

function PaletteSwatches({ colors }: { colors: readonly string[] }) {
  return (
    <span className="wf-lib-palette-swatches" aria-hidden="true">
      {colors.slice(0, 4).map((hex) => <span key={hex} style={{ background: hex }} />)}
    </span>
  );
}

const handleDockArrows: KeyboardEventHandler<HTMLDivElement> = (event) => {
  const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1
    : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
  if (!step || !(event.target instanceof HTMLButtonElement)) return;
  event.preventDefault();
  const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
  const next = options[(options.indexOf(event.target) + step + options.length) % options.length];
  next.focus();
  next.click();
};

const LibraryAvatarCard = memo(function LibraryAvatarCard({
  item, shape, palette, isCopied, onInspect, onCopy,
}: {
  item: LibraryAvatarItem;
  shape: AvatarShape;
  palette: PaletteSelection;
  isCopied: boolean;
  onInspect: OpenInspector;
  onCopy: (id: string, snippet: string) => void;
}) {
  const svgHref = buildAvatarHref({ avatar: item.id, shape, palette, download: true, name: item.name });

  return (
    <li
      id={avatarAnchorId(item.id)}
      className="wf-lib-card"
      data-avatar-card={item.id}
      data-copied={isCopied ? "true" : undefined}
    >
      <button
        type="button"
        className="wf-lib-card-stage wf-lib-avatar-trigger"
        onPointerEnter={preloadInspector}
        onFocus={preloadInspector}
        onClick={event => onInspect(item, event.currentTarget)}
        aria-label={`Open ${item.name} details`}
        title={`View ${item.name}`}
      >
        <GridAvatar
          name={item.name}
          avatar={item.id}
          shape={shape}
          palette={palette}
          colors={paletteColors(palette)}
          size={56}
          interactive
          title={item.name}
          idPrefix={`wf-c-${item.id.replace("/", "-")}`}
        />
      </button>
      <span className="wf-docs-caption wf-lib-card-name">{item.name}</span>
      <div className="wf-lib-card-actions">
        <button
          type="button"
          className="wf-lib-mini-link"
          data-copied={isCopied ? "true" : undefined}
          onClick={() => onCopy(item.id, buildAvatarSnippet(item.id, item.name, shape, palette))}
          title={isCopied ? "Copied JSX" : `Copy JSX for ${item.name}`}
          aria-label={`Copy JSX for ${item.name}`}
        >
          {isCopied ? "copied" : "copy"}
        </button>
        <span aria-hidden="true" className="wf-docs-subtitle-sep">·</span>
        <a href={svgHref} download className="wf-lib-mini-link" title={`Download ${item.name} SVG`} aria-label={`Download ${item.name} SVG`}>
          svg
        </a>
      </div>
    </li>
  );
});

const LibraryPackSection = memo(function LibraryPackSection({
  pack, items, sponsor, shape, palette, copiedId, onInspect, onCopy, sectionRef,
}: {
  pack: (typeof PACKS)[number];
  items: readonly LibraryAvatarItem[];
  sponsor?: Sponsor;
  shape: AvatarShape;
  palette: PaletteSelection;
  copiedId: string | null;
  onInspect: OpenInspector;
  onCopy: (id: string, snippet: string) => void;
  sectionRef?: (el: HTMLElement | null) => void;
}) {
  const activeSponsor = isSponsorActive(sponsor) ? sponsor : undefined;
  return (
    <section ref={sectionRef} data-pack-section={pack.id} className="wf-docs-section" aria-labelledby={pack.id}>
      <div className="wf-lib-pack-head">
        <div className="wf-lib-pack-title-row">
          <h2 id={pack.id} className="wf-docs-section-title"><IntentLink href={`/library/${pack.id}`} className="wf-lib-pack-title-link">{pack.label}</IntentLink></h2>
          <span className="wf-docs-prop-default">{items.length} {pack.unit}</span>
          <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
          <SponsorSlot
            sponsor={sponsor}
            href={`/sponsor/checkout/${pack.id}`}
            label={activeSponsor ? "by" : ""}
            placeholder="Your brand"
            hint={`Sponsor ${pack.label} · $9 / month`}
            variant="bare"
          />
        </div>
        <a
          href={buildZipHref(pack.id, shape, palette)}
          download
          onClick={animateDownload}
          className="wf-lib-zip-btn"
          title={`Download ${pack.label} pack (${items.length} SVGs · ${shape})`}
          aria-label={`Download ${pack.label} pack as ZIP (${items.length} SVGs, ${shape} shape)`}
        >
          <DownloadIcon />
          <span className="wf-lib-zip-label"><span className="wf-lib-zip-label-prefix">Download </span>ZIP</span>
        </a>
      </div>
      <InteractiveAvatarZone>
        <ul className="wf-lib-grid" aria-label={`${pack.label} avatars`}>
          {activeSponsor && <PackSponsorCard pack={pack.id} packLabel={pack.label} sponsor={activeSponsor} />}
          {items.map((item) => (
            <LibraryAvatarCard
              key={item.id}
              item={item}
              shape={shape}
              palette={palette}
              isCopied={copiedId === item.id}
              onInspect={onInspect}
              onCopy={onCopy}
            />
          ))}
        </ul>
      </InteractiveAvatarZone>
    </section>
  );
});

const ShapeMatrixSection = memo(function ShapeMatrixSection({
  palette, colors, onInspect,
}: {
  palette: PaletteSelection;
  colors: ReturnType<typeof paletteColors>;
  onInspect: OpenInspector;
}) {
  const { previewName } = useLibraryPlaygroundSession();
  const seedName = previewName.trim() || FALLBACK_NAME;
  // The session also changes on pack selection, but the matrix always shows every pack.
  return useMemo(() => (
    <section className="wf-docs-section" aria-labelledby="shapes">
      <h2 id="shapes" className="wf-docs-section-title">Shapes</h2>
      <div className="wf-lib-matrix" role="table" aria-label="Shape adaptation across packs">
        <div className="wf-lib-matrix-head" role="row">
          <span className="wf-lib-matrix-corner" role="columnheader">Pack</span>
          {SHAPES.map((o) => <span key={o.id} className="wf-lib-matrix-col" role="columnheader">{o.label}</span>)}
        </div>
        <div className="wf-lib-matrix-rows" role="rowgroup">
          {PACKS.map((pack) => {
            const { id, slug, name } = resolveAvatar({ name: seedName, variant: pack.id });
            return (
              <div key={pack.id} className="wf-lib-matrix-row" role="row">
                <div className="wf-lib-matrix-label" role="rowheader">
                  <a href={`#${pack.id}`} className="wf-lib-matrix-pack">{pack.label}</a>
                </div>
                <div className="wf-lib-matrix-cells">
                  {SHAPES.map((option) => (
                    <div key={option.id} className="wf-lib-matrix-cell" role="cell">
                      <button
                        type="button"
                        className="wf-lib-avatar-trigger wf-lib-matrix-trigger"
                        aria-label={`Open ${name} (${option.label}) details`}
                        onClick={event => onInspect({ id, slug, name, pack: pack.id, seedName, shapeOverride: option.id }, event.currentTarget)}
                      >
                        <GridAvatar
                          avatar={id}
                          name={seedName}
                          shape={option.id}
                          palette={palette}
                          colors={colors}
                          size={48}
                          idPrefix={`wf-mx-${pack.id}-${option.id}`}
                        />
                      </button>
                      <span className="wf-lib-matrix-cell-caption">{option.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  ), [seedName, palette, colors, onInspect]);
});

const LibraryNamePlayground = memo(function LibraryNamePlayground({
  onInspect, packSponsors,
}: {
  onInspect: OpenInspector;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
}) {
  const { rawName, previewName, pack: selectedPack } = useLibraryPlaygroundSession();
  const { palette: previewPalette, selectedShape: shape, selectedPalette: palette } = useLibraryDisplaySession();
  const sampleIndexRef = useRef(0);
  const reducedMotion = useReducedMotion();
  const { copied: shared, copy: copyShare } = useCopied();
  const activeName = rawName.trim() || FALLBACK_NAME;
  const previewSeed = previewName.trim() || FALLBACK_NAME;
  const activeColors = paletteColors(palette);
  const previewColors = paletteColors(previewPalette);

  const matchedByPack = useMemo(() => {
    const map = {} as Record<AvatarPack, ReturnType<typeof resolveAvatar>>;
    for (const pack of PACKS) {
      map[pack.id] = resolveAvatar({ name: activeName, variant: pack.id, shape, colors: activeColors });
    }
    return map;
  }, [activeName, shape, activeColors]);

  function handleShuffleName(button: HTMLButtonElement) {
    if (!reducedMotion) {
      button.querySelectorAll("path").forEach((path, index) => {
        path.getAnimations().forEach(animation => animation.cancel());
        const direction = index === 0 ? 1 : -1;
        path.animate([
          { transform: "none" },
          { transform: `translateY(${-direction * 2}px) rotate(${direction * 12}deg)`, offset: 0.24 },
          { transform: `translateY(${direction * 2}px) rotate(${-direction * 36}deg)`, offset: 0.58 },
          { transform: "none" },
        ], { duration: 320, easing: "ease-in-out" });
      });
    }
    const idx = SAMPLE_NAMES.indexOf(activeName as (typeof SAMPLE_NAMES)[number]);
    const next = ((idx >= 0 ? idx : sampleIndexRef.current) + 1) % SAMPLE_NAMES.length;
    sampleIndexRef.current = next;
    updateLibrarySession({ rawName: SAMPLE_NAMES[next] });
  }

  function handleCopyShareLink() {
    const params = new URLSearchParams({ name: activeName, pack: selectedPack, shape, palette });
    void copyShare(`${window.location.origin}/library?${params}`);
  }

  const selectedMatch = matchedByPack[selectedPack];
  const playgroundCode = [
    `<Avatar name=${toJsxAttr(activeName)} variant="${selectedPack}"`,
    shape !== "auto" ? ` shape="${shape}"` : "",
    palette !== "default" ? ` colors={${paletteExpression(palette)}}` : "",
    " interactive />",
  ].join("");

  return (
    <section id="try-a-name" className="wf-docs-section wf-lib-try-section" aria-label="Try a name">
      <div className="wf-docs-try">
        <div className="wf-docs-try-input-wrap">
          <TryNameLabel htmlFor="wf-lib-name-input" />
          <div className="wf-lib-input-row">
            <input
              id="wf-lib-name-input"
              type="text"
              className="wf-docs-try-input wf-lib-name-input"
              value={rawName}
              onChange={(e) => updateLibrarySession({ rawName: e.target.value })}
              placeholder="Type any name, email, or user ID…"
              aria-label="Avatar name"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={MAX_NAME_LENGTH}
            />
            <button type="button" className="wf-lib-shuffle-btn" onClick={event => handleShuffleName(event.currentTarget)} title="Try another sample name" aria-label="Try another sample name">
              <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M2.75 5.25h2.1c1.2 0 2.05.6 2.85 1.85l2.6 3.8c.8 1.25 1.65 1.85 2.85 1.85h2.1M13 10.75l2.25 2L13 14.75" />
                <path d="M2.75 12.75h2.1c.95 0 1.7-.4 2.35-1.15M10.8 6.4c.65-.75 1.4-1.15 2.35-1.15h2.1M13 3.25l2.25 2L13 7.25" />
              </svg>
              <span>Shuffle</span>
            </button>
          </div>
        </div>

        <InteractiveAvatarZone>
        <div className="wf-lib-name-grid" role="group" aria-label="Deterministic avatars for entered name">
          {PACKS.map((pack) => {
            const resolved = matchedByPack[pack.id];
            const isSelected = selectedPack === pack.id;
            const packSponsor = packSponsors[pack.id];
            return (
              <div key={pack.id} className="wf-lib-name-slot" data-active={isSelected ? "true" : undefined}>
                <button
                  type="button"
                  className="wf-docs-try-avatar wf-lib-avatar-trigger wf-lib-name-avatar-btn"
                  aria-label={`Open ${resolved.name} (${pack.label}) details`}
                  onClick={event => {
                    updateLibrarySession({ pack: pack.id });
                    onInspect({ id: resolved.id, slug: resolved.slug, pack: pack.id, name: resolved.name, seedName: activeName }, event.currentTarget);
                  }}
                >
                  <GridAvatar avatar={resolved.id} name={previewSeed} shape={shape} palette={previewPalette} colors={previewColors} size={60} interactive motion="auto" idPrefix={`wf-try-${pack.id}`} />
                </button>
                <button type="button" className="wf-docs-preview-item wf-docs-try-pick wf-lib-name-pick" aria-pressed={isSelected} onClick={() => updateLibrarySession({ pack: pack.id })}>
                  <span className="wf-docs-caption wf-lib-name-pack">{pack.label}</span>
                </button>
                <SponsorSlot
                  sponsor={packSponsor}
                  href={`/sponsor/checkout/${pack.id}`}
                  label={packSponsor ? "by" : ""}
                  placeholder="Your brand"
                  hint={`Sponsor ${pack.label} · $9 / month`}
                  variant="compact"
                  className="wf-lib-name-sponsor"
                />
              </div>
            );
          })}
        </div>
        </InteractiveAvatarZone>

        <div className="wf-lib-snippet-row">
          <div className="wf-lib-snippet-code">
            <CodeBlock language="tsx" code={playgroundCode} compact />
          </div>
          <div className="wf-lib-action-group">
            <a
              href={buildAvatarHref({ avatar: selectedMatch.id, shape, palette, download: true, color: selectedMatch.color })}
              download
              onClick={animateDownload}
              className="wf-lib-action-card"
              title={`Download ${selectedMatch.name} animated SVG`}
            >
              <DownloadIcon />
              <span>SVG</span>
            </a>
            <a
              href={buildAvatarHref({ avatar: selectedMatch.id, shape, palette, format: "png", download: true, color: selectedMatch.color })}
              download
              className="wf-lib-action-card wf-lib-action-card-secondary"
              title={`Download ${selectedMatch.name} PNG (256px)`}
            >
              <span>PNG</span>
            </a>
            <button
              type="button"
              className="wf-lib-action-card wf-lib-action-card-secondary"
              onClick={handleCopyShareLink}
              title={shared ? "Share link copied" : "Copy shareable link"}
              aria-label={shared ? "Share link copied" : "Copy shareable link"}
              data-copied={shared ? "true" : undefined}
            >
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M6.75 9.25 9.25 6.75M5.5 7.25l-1.3 1.3a2.4 2.4 0 1 0 3.4 3.4l1.3-1.3M10.5 8.75l1.3-1.3a2.4 2.4 0 0 0-3.4-3.4l-1.3 1.3" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
});

function DockSponsorStrip({ activePack, packSponsors, paused }: {
  activePack?: (typeof PACKS)[number];
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
  paused: boolean;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const booked = PACKS.filter((pack) => isSponsorActive(packSponsors[pack.id]));
  const rotation = booked.length ? booked : PACKS;
  const pack = activePack ?? rotation[index % rotation.length];

  useEffect(() => {
    if (activePack || paused || rotation.length < 2) return;
    const timer = window.setInterval(() => {
      if (document.hidden || stripRef.current?.matches(":hover, :focus-within, :active")) return;
      setIndex((current) => (current + 1) % rotation.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activePack, paused, rotation.length]);

  return (
    <div ref={stripRef} className="wf-lib-sponsor-strip">
      <DockSponsor key={pack.id} pack={pack} sponsor={packSponsors[pack.id]} />
    </div>
  );
}

function DockSponsor({ pack, sponsor }: { pack: (typeof PACKS)[number]; sponsor?: Sponsor }) {
  if (isSponsorActive(sponsor)) {
    return (
      <SponsorPill
        className="wf-lib-dock-sponsor"
        sponsor={sponsor}
        label={`${pack.label} sponsored by`}
        variant="hero"
      />
    );
  }
  return (
    <IntentLink className="wf-lib-dock-sponsor" href={`/sponsor/checkout/${pack.id}`}>
      <svg className="wf-lib-dock-heart" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#ff637f" d="M12 22C10 21 1 15 1 8.5 1 2 8.5.5 12 6 15.5.5 23 2 23 8.5 23 15 14 21 12 22Z" />
        <path d="M8 9.5v2m8-2-2.5 1.3 2.5 1M10 14q2 2 4 0" fill="none" stroke="#252324" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <strong>Sponsor {pack.label}</strong>
      <span>{packPrice} / month</span>
      <ExternalArrow className="wf-lib-dock-arrow" strokeWidth={1.25} />
    </IntentLink>
  );
}

export default function LibraryShowcase({
  toc, titleSponsor, packSponsors,
}: {
  toc: readonly DocsTocItem[];
  titleSponsor: TitleSponsor | null;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
}) {
  const { shape, palette, selectedShape, selectedPalette } = useLibraryDisplaySession();
  const [sectionId, setSectionId] = useState("");
  const [packShapes, setPackShapes] = useState<Record<AvatarPack, AvatarShape>>(() => ({
    doodles: selectedShape,
    blocks: selectedShape,
    profiles: selectedShape,
    bloom: selectedShape,
    stamps: selectedShape,
    pixels: selectedShape,
    blots: selectedShape,
  }));
  const packNodesRef = useRef<Partial<Record<AvatarPack, HTMLElement>>>({});
  const visiblePacksRef = useRef<Set<AvatarPack>>(new Set(["doodles"]));
  const prevShapeRef = useRef<AvatarShape>(selectedShape);

  const setPackRef = useCallback((packId: AvatarPack) => (el: HTMLElement | null) => {
    if (el) packNodesRef.current[packId] = el;
    else delete packNodesRef.current[packId];
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const vis = visiblePacksRef.current;
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) delete el.dataset.wfOffscreen;
          else el.dataset.wfOffscreen = "true";
          const id = el.dataset.packSection as AvatarPack | undefined;
          if (!id) continue;
          if (entry.isIntersecting) vis.add(id);
          else vis.delete(id);
        }
        if (!vis.size) vis.add("doodles");
      },
      { rootMargin: "300px 0px" }
    );
    for (const pack of PACKS) {
      const node = packNodesRef.current[pack.id];
      if (node) observer.observe(node);
    }
    const playground = document.getElementById("try-a-name");
    if (playground) observer.observe(playground);
    return () => observer.disconnect();
  }, []);

  // Visible packs render selectedShape before first paint; offscreen packs drain after paint, 1 per frame.
  useLayoutEffect(() => {
    if (prevShapeRef.current === selectedShape) return;
    prevShapeRef.current = selectedShape;
    const visible = visiblePacksRef.current;
    setPackShapes((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of visible) {
        if (prev[id] !== selectedShape) { next[id] = selectedShape; changed = true; }
      }
      return changed ? next : prev;
    });
    const remaining = PACKS.map((p) => p.id).filter((id) => !visible.has(id));
    if (!remaining.length) return;
    let rafId = 0;
    let timerId = 0;
    let cursor = 0;
    const flushNext = () => {
      const id = remaining[cursor++];
      if (!id) return;
      setPackShapes((prev) => (prev[id] === selectedShape ? prev : { ...prev, [id]: selectedShape }));
      if (cursor < remaining.length) rafId = window.requestAnimationFrame(flushNext);
    };
    rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(flushNext, 0);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [selectedShape]);


  const activePack = PACKS.find((pack) => pack.id === sectionId);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inspected, setInspected] = useState<InspectorTarget | null>(null);
  const [inspectorSession, setInspectorSession] = useState(0);
  const [palettePhase, setPalettePhase] = useState<"closed" | "open" | "closing">("closed");
  const paletteOpen = palettePhase === "open";
  const dockRef = useRef<HTMLDivElement | null>(null);
  const paletteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const copyTimerRef = useRef<number | undefined>(undefined);
  const paletteCloseTimerRef = useRef<number | undefined>(undefined);

  const openPalette = useCallback(() => {
    window.clearTimeout(paletteCloseTimerRef.current);
    setPalettePhase("open");
  }, []);

  const closePalette = useCallback((instant = false) => {
    window.clearTimeout(paletteCloseTimerRef.current);
    if (instant) {
      setPalettePhase("closed");
      return;
    }
    setPalettePhase((curr) => (curr === "open" ? "closing" : curr));
    paletteCloseTimerRef.current = window.setTimeout(() => setPalettePhase("closed"), 130);
  }, []);

  useEffect(() => () => {
    window.clearTimeout(copyTimerRef.current);
    window.clearTimeout(paletteCloseTimerRef.current);
  }, []);

  useEffect(() => {
    if (!paletteOpen) return;
    const onOutside = (e: PointerEvent | FocusEvent) => {
      if (!(e.target instanceof Node && dockRef.current?.contains(e.target))) closePalette();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      closePalette(true);
      paletteTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("focusin", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("focusin", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [paletteOpen, closePalette]);

  const handleCopySnippet = useCallback(async (id: string, snippet: string) => {
    try {
      await copyText(snippet);
      setCopiedId(id);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  }, []);

  const inspectorOpener = useRef<HTMLButtonElement | null>(null);
  const inspectorScrollY = useRef<number | null>(null);
  const showInspector = useCallback((target: InspectorTarget) => {
    inspectorScrollY.current = window.history.state?.wfInspectorScrollY ?? null;
    closePalette(true);
    setInspectorSession((session) => session + 1);
    setInspected(target);
  }, [closePalette]);

  const openInspector = useCallback<OpenInspector>((target, opener) => {
    inspectorOpener.current = opener;
    const hash = `#${avatarAnchorId(target.id)}`;
    if (linkedAvatar()) window.history.replaceState(window.history.state, "", hash);
    else window.history.pushState({ wfInspectorScrollY: window.scrollY }, "", hash);
    showInspector(target);
  }, [showInspector]);

  const closeInspector = useCallback(() => {
    // Only go back for entries we pushed. Shared links may have no library entry behind them.
    if (inspectorScrollY.current !== null) return window.history.back();
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setInspected(null);
  }, []);

  useEffect(() => {
    function syncInspector() {
      const target = linkedAvatar();
      if (target) return showInspector(target);
      // Going back to a pack hash can scroll to its heading instead of the opener.
      if (window.location.hash && inspectorScrollY.current !== null) {
        window.scrollTo({ top: inspectorScrollY.current, behavior: "instant" });
      }
      inspectorScrollY.current = null;
      setInspected(null);
    }
    syncInspector();
    window.addEventListener("hashchange", syncInspector);
    return () => window.removeEventListener("hashchange", syncInspector);
  }, [showInspector]);

  // A keyed dialog can unmount while its replacement is opening.
  useEffect(() => {
    if (inspected) return;
    inspectorOpener.current?.focus({ preventScroll: true });
    inspectorOpener.current = null;
  }, [inspected]);

  const activeShapeIndex = Math.max(0, SHAPES.findIndex((o) => o.id === selectedShape));
  const activePaletteIndex = PALETTE_OPTIONS.findIndex((option) => option.id === selectedPalette);
  const swatches = palette === "default" ? PALETTE_OPTIONS[0].swatches : LIBRARY_PALETTES[palette];
  const activeColors = paletteColors(palette);

  return (
    <>
      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">Library</h1>
          <div className="wf-docs-subtitle-row">
            <span>{totalCount} SVGs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>{PACKS.length} packs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>animated &amp; still</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <IntentLink href="/sponsor" className="wf-docs-link">Sponsor a pack</IntentLink>
          </div>
        </div>
        <p className="wf-docs-summary">
          Browse every avatar across Doodles, Blocks, Profiles, Bloom, Stamps, Pixels, and Blots. Download{" "}
          <a href={buildZipHref("all", selectedShape, selectedPalette)} download className="wf-docs-link">all {totalCount} SVGs (.zip)</a>{" "}
          or jump to the <IntentLink href="/docs" className="wf-docs-link">docs</IntentLink>.
        </p>
        <div className="wf-docs-intro-sponsor">
          <SponsorSlot
            sponsor={titleSponsor}
            href="/sponsor/checkout/title"
            label={titleSponsor ? "Sponsor" : "Title sponsor"}
            placeholder="Your brand"
            placeholderTagline="A short one-line tagline about what you’re building."
            hint="Become the Title Sponsor · $49 for 3 months"
            variant="banner"
          />
        </div>
      </header>

      <div className="wf-docs-sections">
        <DocsToc items={toc} onActiveChange={setSectionId} />
        <LibraryNamePlayground
          onInspect={openInspector}
          packSponsors={packSponsors}
        />
        <ShapeMatrixSection palette={palette} colors={activeColors} onInspect={openInspector} />

        {PACKS.map((pack) => {
          const prefix = `${pack.id}/`;
          return (
            <LibraryPackSection
              key={pack.id}
              pack={pack}
              items={itemsByPack[pack.id]}
              sponsor={packSponsors[pack.id]}
              shape={packShapes[pack.id]}
              palette={palette}
              copiedId={copiedId?.startsWith(prefix) ? copiedId : null}
              onInspect={openInspector}
              onCopy={handleCopySnippet}
              sectionRef={setPackRef(pack.id)}
            />
          );
        })}
      </div>

      <HarvestGarden shape={shape} palette={palette} onInspect={openInspector} />

      <div ref={dockRef} className="wf-lib-shape-dock-wrap">
        <DockSponsorStrip activePack={activePack} packSponsors={packSponsors} paused={!!inspected || paletteOpen} />
        <div className="wf-lib-shape-dock">
          <div
            className="wf-lib-shape-switch"
            role="radiogroup"
            aria-label="Avatar shape"
            onKeyDown={handleDockArrows}
            style={{ "--shape-idx": activeShapeIndex } as CSSProperties}
          >
            <span className="wf-lib-shape-pill-bg" aria-hidden="true" />
            {SHAPES.map((option) => {
              const active = selectedShape === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  value={option.id}
                  role="radio"
                  aria-checked={active}
                  aria-label={option.tooltip}
                  title={option.tooltip}
                  tabIndex={active ? 0 : -1}
                  className="wf-lib-shape-pill"
                  onClick={() => updateLibrarySession({ shape: option.id })}
                >
                  <ShapeGlyph shape={option.id} active={active} />
                  {option.title}
                </button>
              );
            })}
          </div>
          <button
            ref={paletteTriggerRef}
            type="button"
            className="wf-lib-palette-trigger"
            aria-expanded={paletteOpen}
            aria-label={`Color palette: ${palette}`}
            title="Switch color palette"
            onClick={() => (paletteOpen ? closePalette() : openPalette())}
          >
            <PaletteSwatches colors={swatches} />
            <span className="wf-lib-palette-trigger-label">
              <span key={palette}>{palette}</span>
              <svg className="wf-lib-palette-chevron" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M3 7.5 6 4.5 9 7.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
        </div>

        {palettePhase !== "closed" && (
          <div
            className="wf-lib-palette-popover"
            data-closing={palettePhase === "closing" ? "true" : undefined}
            inert={!paletteOpen}
            role="radiogroup"
            aria-label="Color palette"
            onKeyDown={handleDockArrows}
          >
            {PALETTE_OPTIONS.map((option, index) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selectedPalette === option.id}
                tabIndex={index === Math.max(0, activePaletteIndex) ? 0 : -1}
                className="wf-lib-palette-option"
                onClick={() => updateLibrarySession({ palette: option.id })}
              >
                <PaletteSwatches colors={option.swatches} />
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {inspectorSession > 0 && (
        <AvatarInspector
          session={inspectorSession}
          items={inspected ? itemsByPack[inspected.pack] : []}
          target={inspected}
          shape={selectedShape}
          palette={selectedPalette}
          onClose={closeInspector}
        />
      )}
      <span className="wf-docs-sr" aria-live="polite">{copiedId ? "Avatar JSX copied to clipboard" : ""}</span>
    </>
  );
}

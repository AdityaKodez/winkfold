"use client";

import dynamic from "next/dynamic";
import IntentLink from "@/components/intent-link";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Avatar from "@winkfold/avatars";
import { ALL_AVATARS, resolveAvatar, type AvatarPack, type AvatarShape } from "@winkfold/avatars/core";
import { buildAvatarHref, buildZipHref, toJsxAttr } from "@/lib/avatar-api";
import { PACKS } from "@/lib/avatar-packs";
import { copyText } from "@/lib/clipboard";
import {
  DEFAULT_SESSION,
  FALLBACK_NAME,
  MAX_NAME_LENGTH,
  isPack,
  isPalette,
  isShape,
  updateLibrarySession,
  useLibraryDisplaySession,
  useLibraryPlaygroundSession,
} from "@/lib/library-session";
import { LIBRARY_PALETTES, paletteColors, paletteExpression, type PaletteSelection } from "@/lib/library-palettes";
import { useCopied, useReducedMotion } from "@/lib/motion";
import { isSponsorActive, type Sponsor, type TitleSponsor } from "@/lib/title-sponsor";
import type { InspectorTarget } from "./avatar-inspector";
import CodeBlock from "./code-block";
import { TryNameLabel } from "./docs-demos";
import HarvestGarden from "./harvest-garden";
import { animateDownload, DownloadIcon } from "./icons";
import PackSponsorCard from "./pack-sponsor-card";
import { SponsorSlot } from "./sponsor-pill";

const AvatarInspector = dynamic(() => import("./avatar-inspector"), { ssr: false });
const PlaygroundAvatar = memo(Avatar);

interface LibraryAvatarItem {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
}

// The renderer already has the ordered catalog. Avoid a second copy in the page payload.
const itemsByPack: Record<AvatarPack, LibraryAvatarItem[]> = { doodles: [], blocks: [], profiles: [], bloom: [], stamps: [], pixels: [] };
for (const item of ALL_AVATARS) itemsByPack[item.pack].push(item);
const totalCount = ALL_AVATARS.length;

const SHAPES: readonly { readonly id: AvatarShape; readonly label: string; readonly title: string; readonly tooltip: string }[] = [
  { id: "auto", label: "auto", title: "Auto", tooltip: "Auto (native silhouettes)" },
  { id: "circle", label: "circle", title: "Circle", tooltip: "Circle" },
  { id: "squircle", label: "squircle", title: "Squircle", tooltip: "Squircle" },
  { id: "square", label: "square", title: "Square", tooltip: "Square" },
];

const VISIBLE_PALETTES = ["sunny", "vivid", "pastel", "editorial", "ocean", "tonal", "balanced", "vibrant", "mono"] as const;
const PALETTE_OPTIONS: readonly { readonly id: PaletteSelection; readonly label: string; readonly swatches: readonly string[] }[] = [
  { id: "default", label: "default", swatches: ["#F2B562", "#108DFB", "#EE774D", "#f7c5ad"] },
  ...VISIBLE_PALETTES.map((name) => ({ id: name, label: name, swatches: LIBRARY_PALETTES[name].slice(0, 4) })),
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

function ShapeGlyph({ shape }: { shape: AvatarShape }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="wf-lib-shape-glyph">
      {shape === "circle" ? <circle cx="8" cy="8" r="5.75" />
        : shape === "squircle" ? <rect x="2.25" y="2.25" width="11.5" height="11.5" rx="3.75" />
        : shape === "square" ? <rect x="2.5" y="2.5" width="11" height="11" rx="0.75" />
        : <path d="M8 1.75c1.9 0 2.5 1.35 3.9 2.35 1.4 1 2.45 1.65 2.35 3.9-.1 2.25-1.4 2.65-2.35 3.9-.95 1.25-1.8 2.35-3.9 2.35s-2.95-1.1-3.9-2.35C3.15 10.65 1.85 10.25 1.75 8c-.1-2.25.95-2.9 2.35-3.9 1.4-1 2-2.35 3.9-2.35Z" />}
    </svg>
  );
}

const LibraryAvatarCard = memo(function LibraryAvatarCard({
  item, shape, palette, isCopied, onInspect, onCopy,
}: {
  item: LibraryAvatarItem;
  shape: AvatarShape;
  palette: PaletteSelection;
  isCopied: boolean;
  onInspect: (target: InspectorTarget) => void;
  onCopy: (id: string, snippet: string) => void;
}) {
  const svgHref = buildAvatarHref({ avatar: item.id, shape, palette, download: true, name: item.name });

  return (
    <li
      id={`avatar-${item.id.replace("/", "-")}`}
      className="wf-lib-card"
      data-avatar-card={item.id}
      data-copied={isCopied ? "true" : undefined}
    >
      <button
        type="button"
        className="wf-lib-card-stage wf-lib-avatar-trigger"
        onClick={() => onInspect(item)}
        aria-label={`Open ${item.name} details`}
        title={`View ${item.name}`}
      >
        <Avatar
          name={item.name}
          avatar={item.id}
          embedStyles={false}
          shape={shape}
          colors={paletteColors(palette)}
          size={56}
          motion="hover"
          interactive
          title={item.name}
          role="presentation"
          tabIndex={-1}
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
  pack, items, sponsor, shape, palette, copiedId, onInspect, onCopy,
}: {
  pack: (typeof PACKS)[number];
  items: readonly LibraryAvatarItem[];
  sponsor?: Sponsor;
  shape: AvatarShape;
  palette: PaletteSelection;
  copiedId: string | null;
  onInspect: (target: InspectorTarget) => void;
  onCopy: (id: string, snippet: string) => void;
}) {
  const activeSponsor = isSponsorActive(sponsor) ? sponsor : undefined;
  return (
    <section className="wf-docs-section" aria-labelledby={pack.id}>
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
    </section>
  );
});

const ShapeMatrixSection = memo(function ShapeMatrixSection({
  colors, onInspect,
}: {
  colors: ReturnType<typeof paletteColors>;
  onInspect: (target: InspectorTarget) => void;
}) {
  const { rawName } = useLibraryPlaygroundSession();
  const seedName = rawName.trim() || FALLBACK_NAME;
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
                        onClick={() => onInspect({ id, slug, name, pack: pack.id, seedName, shapeOverride: option.id })}
                      >
                        <Avatar
                          avatar={id}
                          name={seedName}
                          embedStyles={false}
                          shape={option.id}
                          colors={colors}
                          size={48}
                          motion="hover"
                          role="presentation"
                          tabIndex={-1}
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
  ), [seedName, colors, onInspect]);
});

const LibraryNamePlayground = memo(function LibraryNamePlayground({
  shape, palette, onInspect, packSponsors,
}: {
  shape: AvatarShape;
  palette: PaletteSelection;
  onInspect: (target: InspectorTarget) => void;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
}) {
  const { rawName, pack: selectedPack } = useLibraryPlaygroundSession();
  const sampleIndexRef = useRef(0);
  const reducedMotion = useReducedMotion();
  const { copied: shared, copy: copyShare } = useCopied();
  const activeName = rawName.trim() || FALLBACK_NAME;
  const activeColors = paletteColors(palette);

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
    const params = new URLSearchParams();
    if (activeName !== FALLBACK_NAME) params.set("name", activeName);
    if (selectedPack !== DEFAULT_SESSION.pack) params.set("pack", selectedPack);
    if (shape !== DEFAULT_SESSION.shape) params.set("shape", shape);
    if (palette !== DEFAULT_SESSION.palette) params.set("palette", palette);
    const query = params.toString();
    void copyShare(`${window.location.origin}/library${query ? `?${query}` : ""}`);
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
                  onClick={() => {
                    updateLibrarySession({ pack: pack.id });
                    onInspect({ id: resolved.id, slug: resolved.slug, pack: pack.id, name: resolved.name, seedName: activeName });
                  }}
                >
                  <PlaygroundAvatar name={activeName} variant={pack.id} embedStyles={false} shape={shape} colors={activeColors} size={60} motion="auto" interactive role="presentation" tabIndex={-1} />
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

export default function LibraryShowcase({
  toc, titleSponsor, packSponsors,
}: {
  toc: ReactNode;
  titleSponsor: TitleSponsor | null;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
}) {
  const { shape, palette } = useLibraryDisplaySession();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inspected, setInspected] = useState<InspectorTarget | null>(null);
  const [inspectorSession, setInspectorSession] = useState(0);
  const [palettePhase, setPalettePhase] = useState<"closed" | "open" | "closing">("closed");
  const paletteOpen = palettePhase === "open";
  const dockRef = useRef<HTMLDivElement | null>(null);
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

  useEffect(() => {
    if (!window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    const patch: { rawName?: string; pack?: AvatarPack; shape?: AvatarShape; palette?: PaletteSelection } = {};
    const qName = params.get("name"), qPack = params.get("pack"), qShape = params.get("shape"), qPalette = params.get("palette");
    if (qName !== null) patch.rawName = qName.slice(0, MAX_NAME_LENGTH);
    if (isPack(qPack)) patch.pack = qPack;
    if (isShape(qShape)) patch.shape = qShape;
    if (isPalette(qPalette)) patch.palette = qPalette;
    if (Object.keys(patch).length) {
      updateLibrarySession(patch);
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }
  }, []);

  useEffect(() => () => {
    window.clearTimeout(copyTimerRef.current);
    window.clearTimeout(paletteCloseTimerRef.current);
  }, []);

  useEffect(() => {
    if (!paletteOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!(e.target instanceof Node && dockRef.current?.contains(e.target))) closePalette();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closePalette(true); };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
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

  const openInspector = useCallback((target: InspectorTarget) => {
    closePalette(true);
    setInspectorSession((session) => session + 1);
    setInspected(target);
  }, [closePalette]);
  const closeInspector = useCallback(() => setInspected(null), []);

  const activeShapeIndex = Math.max(0, SHAPES.findIndex((o) => o.id === shape));
  const activeShapeMeta = SHAPES[activeShapeIndex];
  const activePaletteMeta = palette === "default" ? PALETTE_OPTIONS[0] : { id: palette, label: palette, swatches: LIBRARY_PALETTES[palette] };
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
          Browse every avatar across Doodles, Blocks, Profiles, Bloom, Stamps, and Pixels. Download{" "}
          <a href={buildZipHref("all", shape, palette)} download className="wf-docs-link">all {totalCount} SVGs (.zip)</a>{" "}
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
        {toc}
        <LibraryNamePlayground
          shape={shape}
          palette={palette}
          onInspect={openInspector}
          packSponsors={packSponsors}
        />
        <ShapeMatrixSection colors={activeColors} onInspect={openInspector} />

        {PACKS.map((pack) => {
          const prefix = `${pack.id}/`;
          return (
            <LibraryPackSection
              key={pack.id}
              pack={pack}
              items={itemsByPack[pack.id]}
              sponsor={packSponsors[pack.id]}
              shape={shape}
              palette={palette}
              copiedId={copiedId?.startsWith(prefix) ? copiedId : null}
              onInspect={openInspector}
              onCopy={handleCopySnippet}
            />
          );
        })}
      </div>

      <HarvestGarden shape={shape} palette={palette} onInspect={openInspector} />

      <div className="wf-lib-shape-dock-wrap">
        <div ref={dockRef} className="wf-lib-dock-anchor">
          {palettePhase !== "closed" && (
            <div className="wf-lib-palette-popover" data-closing={palettePhase === "closing" ? "true" : undefined} role="radiogroup" aria-label="Color palette">
              <div className="wf-lib-palette-popover-card">
                <div className="wf-lib-palette-grid">
                  {PALETTE_OPTIONS.map((option) => {
                    const active = palette === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className="wf-lib-palette-option"
                        data-active={active ? "true" : undefined}
                        onClick={() => updateLibrarySession({ palette: option.id })}
                      >
                        <span className="wf-lib-palette-swatches" aria-hidden="true">
                          {option.swatches.map((hex) => <span key={hex} style={{ background: hex }} />)}
                        </span>
                        <span className="wf-lib-palette-option-label">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="wf-lib-shape-dock">
            <div className="wf-lib-dock-segment wf-lib-dock-segment-shape">
              <span className="wf-lib-shape-dock-label" aria-hidden="true">
                <span key={activeShapeMeta.id} className="wf-lib-shape-dock-label-text">{activeShapeMeta.title}</span>
              </span>
              <div className="wf-lib-shape-switch" role="radiogroup" aria-label="Avatar shape" style={{ "--shape-idx": activeShapeIndex } as CSSProperties}>
                <span className="wf-lib-shape-pill-bg" aria-hidden="true" />
                {SHAPES.map((option) => {
                  const active = shape === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={option.tooltip}
                      title={option.tooltip}
                      className="wf-lib-shape-pill"
                      data-active={active ? "true" : undefined}
                      onClick={() => updateLibrarySession({ shape: option.id })}
                    >
                      <span className="wf-lib-shape-pill-content"><ShapeGlyph shape={option.id} /></span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="wf-lib-dock-segment">
              <button
                type="button"
                className="wf-lib-palette-trigger"
                aria-expanded={paletteOpen}
                aria-haspopup="true"
                aria-label={`Color palette: ${activePaletteMeta.label}`}
                title="Switch color palette"
                data-open={paletteOpen ? "true" : undefined}
                onClick={() => (paletteOpen ? closePalette() : openPalette())}
              >
                <span className="wf-lib-palette-dots" aria-hidden="true">
                  {activePaletteMeta.swatches.slice(0, 3).map((hex) => <span key={hex} style={{ background: hex }} />)}
                </span>
                <span className="wf-lib-palette-trigger-label">
                  <span key={activePaletteMeta.id} className="wf-lib-shape-dock-label-text">{activePaletteMeta.label}</span>
                </span>
                <svg className="wf-lib-palette-chevron" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M3 7.5 6 4.5 9 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {inspectorSession > 0 && (
        <AvatarInspector
          session={inspectorSession}
          items={inspected ? itemsByPack[inspected.pack] : []}
          target={inspected}
          shape={shape}
          palette={palette}
          onClose={closeInspector}
        />
      )}
      <span className="wf-docs-sr" aria-live="polite">{copiedId ? "Avatar JSX copied to clipboard" : ""}</span>
    </>
  );
}

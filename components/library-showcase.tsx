"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Avatar from "@winkfold/avatars";
import { PALETTES, resolveAvatar, type AvatarPack, type AvatarShape, type PaletteName } from "@winkfold/avatars/core";
import { buildAvatarHref, buildZipHref, toJsxAttr } from "@/lib/avatar-api";
import { PACKS } from "@/lib/avatar-packs";
import { copyText } from "@/lib/clipboard";
import { useCopied, useReducedMotion } from "@/lib/motion";
import { isSponsorActive, type Sponsor, type TitleSponsor } from "@/lib/title-sponsor";
import type { InspectorTarget } from "./avatar-inspector";
import CodeBlock from "./code-block";
import { TryNameLabel } from "./docs-demos";
import { DownloadIcon } from "./icons";
import PackSponsorCard from "./pack-sponsor-card";
import { SponsorSlot } from "./sponsor-pill";

const AvatarInspector = dynamic(() => import("./avatar-inspector"), { ssr: false });

export interface LibraryAvatarItem {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
}

type PaletteSelection = "default" | PaletteName;

const SHAPES: readonly { readonly id: AvatarShape; readonly label: string; readonly title: string; readonly tooltip: string }[] = [
  { id: "auto", label: "auto", title: "Auto", tooltip: "Auto (native silhouettes)" },
  { id: "circle", label: "circle", title: "Circle", tooltip: "Circle" },
  { id: "squircle", label: "squircle", title: "Squircle", tooltip: "Squircle" },
  { id: "square", label: "square", title: "Square", tooltip: "Square" },
];

const PALETTE_OPTIONS: readonly { readonly id: PaletteSelection; readonly label: string; readonly swatches: readonly string[] }[] = [
  { id: "default", label: "default", swatches: ["#F2B562", "#108DFB", "#EE774D", "#f7c5ad"] },
  ...(Object.keys(PALETTES) as PaletteName[]).map((name) => ({ id: name, label: name, swatches: PALETTES[name].slice(0, 4) })),
];

const SAMPLE_NAMES = [
  "Maria Mitchell", "Ada Lovelace", "Alan Turing", "Katherine Johnson",
  "Grace Hopper", "Hedy Lamarr", "Mary Edwards", "Alice Paul",
] as const;

const FALLBACK_NAME = "Maria Mitchell";
const MAX_NAME_LENGTH = 64;
const LIBRARY_SESSION_KEY = "winkfold:library:v1";

interface LibrarySessionState {
  readonly rawName: string;
  readonly pack: AvatarPack;
  readonly shape: AvatarShape;
  readonly palette: PaletteSelection;
}

const DEFAULT_SESSION: LibrarySessionState = { rawName: FALLBACK_NAME, pack: "blocks", shape: "auto", palette: "default" };
const sessionListeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: LibrarySessionState = DEFAULT_SESSION;
let memoryFallback: LibrarySessionState | null = null;

const isPack = (v: unknown): v is AvatarPack => v === "doodles" || v === "blocks" || v === "profiles" || v === "bloom";
const isShape = (v: unknown): v is AvatarShape => v === "auto" || v === "circle" || v === "squircle" || v === "square";
const isPalette = (v: unknown): v is PaletteSelection => v === "default" || (typeof v === "string" && v in PALETTES);

function sanitizeSession(raw: unknown): LibrarySessionState {
  if (typeof raw !== "object" || raw === null) return DEFAULT_SESSION;
  const r = raw as Record<string, unknown>;
  const rawName = typeof r.rawName === "string" ? r.rawName.slice(0, MAX_NAME_LENGTH) : DEFAULT_SESSION.rawName;
  const pack = isPack(r.pack) ? r.pack : DEFAULT_SESSION.pack;
  const shape = isShape(r.shape) ? r.shape : DEFAULT_SESSION.shape;
  const palette = isPalette(r.palette) ? r.palette : DEFAULT_SESSION.palette;
  if (rawName === DEFAULT_SESSION.rawName && pack === DEFAULT_SESSION.pack && shape === DEFAULT_SESSION.shape && palette === DEFAULT_SESSION.palette) {
    return DEFAULT_SESSION;
  }
  return { rawName, pack, shape, palette };
}

function getSession(): LibrarySessionState {
  if (typeof window === "undefined") return DEFAULT_SESSION;
  try {
    const raw = window.sessionStorage.getItem(LIBRARY_SESSION_KEY);
    if (raw === null) {
      cachedRaw = null;
      cachedState = DEFAULT_SESSION;
      return memoryFallback ?? DEFAULT_SESSION;
    }
    if (raw === cachedRaw) return cachedState;
    cachedRaw = raw;
    cachedState = sanitizeSession(JSON.parse(raw));
    memoryFallback = null;
    return cachedState;
  } catch {
    return memoryFallback ?? DEFAULT_SESSION;
  }
}

function updateSession(patch: Partial<LibrarySessionState>) {
  const next = sanitizeSession({ ...getSession(), ...patch });
  try {
    if (next === DEFAULT_SESSION) {
      window.sessionStorage.removeItem(LIBRARY_SESSION_KEY);
      cachedRaw = null;
      cachedState = DEFAULT_SESSION;
    } else {
      const serialized = JSON.stringify(next);
      window.sessionStorage.setItem(LIBRARY_SESSION_KEY, serialized);
      cachedRaw = serialized;
      cachedState = next;
    }
    memoryFallback = null;
  } catch {
    memoryFallback = next;
  }
  for (const listener of sessionListeners) listener();
}

const subscribeSession = (listener: () => void) => {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
};
const getServerSession = () => DEFAULT_SESSION;

function buildAvatarSnippet(avatarId: string, name: string, shape: AvatarShape, palette: PaletteSelection): string {
  const parts = [`avatar="${avatarId}"`];
  if (shape !== "auto") parts.push(`shape="${shape}"`);
  if (palette !== "default") parts.push(`name=${toJsxAttr(name)}`, `colors={PALETTES.${palette}}`);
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
  item, shape, palette, isCopied, isLocated, onInspect, onCopy,
}: {
  item: LibraryAvatarItem;
  shape: AvatarShape;
  palette: PaletteSelection;
  isCopied: boolean;
  isLocated: boolean;
  onInspect: (target: InspectorTarget) => void;
  onCopy: (id: string, snippet: string) => void;
}) {
  const snippet = buildAvatarSnippet(item.id, item.name, shape, palette);
  const svgHref = buildAvatarHref({ avatar: item.id, shape, palette, download: true, name: item.name });

  return (
    <li
      id={`avatar-${item.id.replace("/", "-")}`}
      className="wf-lib-card"
      data-avatar-card={item.id}
      data-copied={isCopied ? "true" : undefined}
      data-located={isLocated ? "true" : undefined}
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
          colors={palette === "default" ? undefined : palette}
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
          onClick={() => onCopy(item.id, snippet)}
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

const ShapeMatrixSection = memo(function ShapeMatrixSection({
  itemsByPack, colors, onInspect,
}: {
  itemsByPack: Record<AvatarPack, readonly LibraryAvatarItem[]>;
  colors?: PaletteName;
  onInspect: (target: InspectorTarget) => void;
}) {
  return (
    <section className="wf-docs-section" aria-labelledby="shapes">
      <h2 id="shapes" className="wf-docs-section-title">Shapes</h2>
      <div className="wf-lib-matrix" role="table" aria-label="Shape adaptation across packs">
        <div className="wf-lib-matrix-head" role="row">
          <span className="wf-lib-matrix-corner" role="columnheader">Pack</span>
          {SHAPES.map((o) => <span key={o.id} className="wf-lib-matrix-col" role="columnheader">{o.label}</span>)}
        </div>
        <div className="wf-lib-matrix-rows" role="rowgroup">
          {PACKS.map((pack) => {
            const sample = itemsByPack[pack.id].find((e) => e.id === pack.sampleId) ?? itemsByPack[pack.id][0];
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
                        aria-label={`Open ${sample?.name ?? pack.label} (${option.label}) details`}
                        onClick={() => sample && onInspect({ ...sample, shapeOverride: option.id })}
                      >
                        <Avatar
                          avatar={pack.sampleId}
                          name={sample?.name}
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
  );
});

function LibraryNamePlayground({
  rawName, selectedPack, shape, palette, onNameChange, onPackChange, onInspect, packSponsors, scrollToAvatar,
}: {
  rawName: string;
  selectedPack: AvatarPack;
  shape: AvatarShape;
  palette: PaletteSelection;
  onNameChange: (name: string) => void;
  onPackChange: (pack: AvatarPack) => void;
  onInspect: (target: InspectorTarget) => void;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
  scrollToAvatar: (avatarId: string) => void;
}) {
  const sampleIndexRef = useRef(0);
  const { copied: shared, copy: copyShare } = useCopied();
  const activeName = rawName.trim() || FALLBACK_NAME;
  const activeColors = palette === "default" ? undefined : palette;

  const matchedByPack = useMemo(() => {
    const map = {} as Record<AvatarPack, ReturnType<typeof resolveAvatar>>;
    for (const pack of PACKS) {
      map[pack.id] = resolveAvatar({ name: activeName, variant: pack.id, shape, colors: activeColors });
    }
    return map;
  }, [activeName, shape, activeColors]);

  function handleShuffleName() {
    const idx = SAMPLE_NAMES.indexOf(activeName as (typeof SAMPLE_NAMES)[number]);
    const next = ((idx >= 0 ? idx : sampleIndexRef.current) + 1) % SAMPLE_NAMES.length;
    sampleIndexRef.current = next;
    onNameChange(SAMPLE_NAMES[next]);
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
    palette !== "default" ? ` colors={PALETTES.${palette}}` : "",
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
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Type any name, email, or user ID…"
              aria-label="Avatar name"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={MAX_NAME_LENGTH}
            />
            <button type="button" className="wf-lib-shuffle-btn" onClick={handleShuffleName} title="Try another sample name" aria-label="Try another sample name">
              <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M2.75 5.25h2.1c1.2 0 2.05.6 2.85 1.85l2.6 3.8c.8 1.25 1.65 1.85 2.85 1.85h2.1M13 3.25l2.25 2L13 7.25M13 10.75l2.25 2L13 14.75M2.75 12.75h2.1c.95 0 1.7-.4 2.35-1.15M10.8 6.4c.65-.75 1.4-1.15 2.35-1.15h2.1" />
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
                  title={`View ${resolved.name}`}
                  onClick={() => {
                    onPackChange(pack.id);
                    onInspect({ id: resolved.id, slug: resolved.slug, pack: pack.id, name: resolved.name, seedName: activeName });
                  }}
                >
                  <Avatar name={activeName} variant={pack.id} shape={shape} colors={activeColors} size={60} motion="auto" interactive role="presentation" tabIndex={-1} />
                </button>
                <button type="button" className="wf-docs-preview-item wf-docs-try-pick wf-lib-name-pick" aria-pressed={isSelected} onClick={() => onPackChange(pack.id)}>
                  <span className="wf-lib-name-meta">
                    <span className="wf-docs-caption wf-lib-name-pack">{pack.label}</span>
                    <span className="wf-lib-name-char">{resolved.name}</span>
                  </span>
                </button>
                <div className="wf-lib-name-links">
                  <button type="button" className="wf-lib-mini-link" onClick={() => scrollToAvatar(resolved.id)}>locate</button>
                  <span aria-hidden="true" className="wf-docs-subtitle-sep">·</span>
                  <a href={buildAvatarHref({ avatar: resolved.id, shape, palette, download: true, color: resolved.color })} download className="wf-lib-mini-link">svg</a>
                </div>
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
}

export default function LibraryShowcase({
  itemsByPack, totalCount, toc, titleSponsor, packSponsors,
}: {
  itemsByPack: Record<AvatarPack, readonly LibraryAvatarItem[]>;
  totalCount: number;
  toc: ReactNode;
  titleSponsor: TitleSponsor | null;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
}) {
  const reducedMotion = useReducedMotion();
  const { rawName, pack: selectedPack, shape, palette } = useSyncExternalStore(subscribeSession, getSession, getServerSession);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [locatedId, setLocatedId] = useState<string | null>(null);
  const [inspected, setInspected] = useState<InspectorTarget | null>(null);
  const [hasOpenedInspector, setHasOpenedInspector] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | undefined>(undefined);
  const locateTimerRef = useRef<number | undefined>(undefined);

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
      updateSession(patch);
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }
  }, []);

  useEffect(() => () => {
    window.clearTimeout(copyTimerRef.current);
    window.clearTimeout(locateTimerRef.current);
  }, []);

  useEffect(() => {
    if (!paletteOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!(e.target instanceof Node && dockRef.current?.contains(e.target))) setPaletteOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPaletteOpen(false); };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [paletteOpen]);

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

  const scrollToAvatar = useCallback((avatarId: string) => {
    const el = document.getElementById(`avatar-${avatarId.replace("/", "-")}`);
    if (!el) return;
    el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
    el.addEventListener("blur", () => el.removeAttribute("tabindex"), { once: true });
    setLocatedId(avatarId);
    window.clearTimeout(locateTimerRef.current);
    locateTimerRef.current = window.setTimeout(() => setLocatedId(null), 900);
  }, [reducedMotion]);

  const openInspector = useCallback((target: InspectorTarget) => {
    setPaletteOpen(false);
    setHasOpenedInspector(true);
    setInspected(target);
  }, []);
  const closeInspector = useCallback(() => setInspected(null), []);

  const activeShapeIndex = Math.max(0, SHAPES.findIndex((o) => o.id === shape));
  const activeShapeMeta = SHAPES[activeShapeIndex];
  const activePaletteMeta = PALETTE_OPTIONS.find((o) => o.id === palette) ?? PALETTE_OPTIONS[0];
  const activeColors = palette === "default" ? undefined : palette;

  return (
    <>
      <header className="wf-docs-intro">
        <div className="wf-docs-title-group">
          <h1 className="wf-docs-title">Library</h1>
          <div className="wf-docs-subtitle-row">
            <span>{totalCount} SVGs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>4 packs</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <span>animated &amp; still</span>
            <span className="wf-docs-subtitle-sep" aria-hidden="true">·</span>
            <Link href="/sponsor" className="wf-docs-link">Sponsor a pack</Link>
          </div>
        </div>
        <p className="wf-docs-summary">
          Browse every avatar across Doodles, Blocks, Profiles, and Bloom. Download{" "}
          <a href={buildZipHref("all", shape, palette)} download className="wf-docs-link">all {totalCount} SVGs (.zip)</a>{" "}
          or jump to the <Link href="/docs" className="wf-docs-link">docs</Link>.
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
          rawName={rawName}
          selectedPack={selectedPack}
          shape={shape}
          palette={palette}
          onNameChange={(name) => updateSession({ rawName: name })}
          onPackChange={(pack) => updateSession({ pack })}
          onInspect={openInspector}
          packSponsors={packSponsors}
          scrollToAvatar={scrollToAvatar}
        />
        <ShapeMatrixSection itemsByPack={itemsByPack} colors={activeColors} onInspect={openInspector} />

        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/library/avatar-styles.css" />
        {PACKS.map((pack) => {
          const items = itemsByPack[pack.id];
          const sponsor = packSponsors[pack.id];
          const activeSponsor = isSponsorActive(sponsor) ? sponsor : undefined;
          return (
            <section key={pack.id} className="wf-docs-section" aria-labelledby={pack.id}>
              <div className="wf-lib-pack-head">
                <div className="wf-lib-pack-title-row">
                  <h2 id={pack.id} className="wf-docs-section-title">{pack.label}</h2>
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
                    isLocated={locatedId === item.id}
                    onInspect={openInspector}
                    onCopy={handleCopySnippet}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="wf-lib-shape-dock-wrap">
        <div ref={dockRef} className="wf-lib-dock-anchor">
          {paletteOpen && (
            <div className="wf-lib-palette-popover" role="radiogroup" aria-label="Color palette">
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
                        onClick={() => updateSession({ palette: option.id })}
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
                    onClick={() => updateSession({ shape: option.id })}
                  >
                    <span className="wf-lib-shape-pill-content"><ShapeGlyph shape={option.id} /></span>
                  </button>
                );
              })}
            </div>
            <span className="wf-lib-dock-sep" aria-hidden="true" />
            <button
              type="button"
              className="wf-lib-palette-trigger"
              aria-expanded={paletteOpen}
              aria-haspopup="true"
              aria-label={`Color palette: ${activePaletteMeta.label}`}
              title="Switch color palette"
              data-open={paletteOpen ? "true" : undefined}
              onClick={() => setPaletteOpen((o) => !o)}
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

      {hasOpenedInspector && <AvatarInspector target={inspected} shape={shape} palette={palette} onClose={closeInspector} />}
      <span className="wf-docs-sr" aria-live="polite">{copiedId ? "Avatar JSX copied to clipboard" : ""}</span>
    </>
  );
}

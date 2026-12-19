"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import Avatar, { useAvatarSeason } from "@winkfold/avatars/art/react";
import { SEASONS, resolveArtAvatar as resolveAvatar, type AvatarPack, type AvatarSeason, type AvatarShape, type ProfileReaction, type Season } from "@winkfold/avatars/art";
import { renderAvatarSvg } from "@winkfold/avatars/core";
import { buildAvatarHref, escapeHtmlAttr } from "@/lib/avatar-api";
import { avatarAnchorId } from "@/lib/avatar-packs";
import { LIBRARY_PALETTES, paletteColors, paletteExpression, type PaletteSelection } from "@/lib/library-palettes";
import { copyText } from "@/lib/clipboard";
import { trackEvent } from "@/lib/tracwell";
import type { CodeLanguage } from "@/lib/highlight";
import { useFlipIndicator, useMediaQuery, useReducedMotion } from "@/lib/motion";
import { HighlightedCode, LanguageLogo } from "./code-block";
import { animateDownload, CopyIcon, DownloadIcon } from "./icons";
import "./avatar-inspector.css";

export interface InspectorTarget {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
  readonly seedName?: string;
  readonly shapeOverride?: AvatarShape;
}

export type OpenInspector = (target: InspectorTarget, opener: HTMLButtonElement) => void;

type ExportTab = "react" | "rsc" | "html" | "js" | "url";
type SurfaceMode = "auto" | "light" | "dark";
type CopySlot = "svg" | "snippet" | "id" | "color";

const InspectorAvatar = memo(Avatar);
const REACTIONS: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
const SEASON_OPTIONS = [undefined, ...SEASONS] as const;
const PREVIEW_SIZES = [16, 24, 32, 48] as const;
type PreviewSize = (typeof PREVIEW_SIZES)[number];

const PACK_LABELS: Record<AvatarPack, string> = { doodles: "Doodles", blocks: "Blocks", profiles: "Profiles", bloom: "Bloom", stamps: "Stamps", pixels: "Pixels", blots: "Blots" };
const SUBPATH_EXPORT: Record<AvatarPack, string> = { doodles: "DoodlesAvatar", blocks: "BlocksAvatar", profiles: "ProfilesAvatar", bloom: "BloomAvatar", stamps: "StampsAvatar", pixels: "PixelsAvatar", blots: "BlotsAvatar" };
const EXPORT_TABS: readonly { readonly id: ExportTab; readonly label: string; readonly language: CodeLanguage; readonly codeLabel: string; readonly filename: string }[] = [
  { id: "react", label: "React", language: "tsx", codeLabel: "TSX", filename: "subpath" },
  { id: "rsc", label: "RSC", language: "tsx", codeLabel: "TSX", filename: "server" },
  { id: "html", label: "HTML", language: "html", codeLabel: "HTML", filename: "web component" },
  { id: "js", label: "JS", language: "ts", codeLabel: "JS", filename: "core" },
  { id: "url", label: "URL", language: "html", codeLabel: "HTML", filename: "hosted api" },
];

function ChevronIcon({ rotated = false }: { rotated?: boolean }) {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="wf-inspector-chevron" data-rotated={rotated ? "true" : undefined}>
      <path d="M6.25 4.25 10 8l-3.75 3.75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BrowseArrow() {
  return (
    <svg className="wf-inspector-arrow" width="28" height="24" viewBox="0 0 28 24" fill="none"
      stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g>
        <path d="M7 12h14" />
        <path d="m15.5 6.5 5.5 5.5-5.5 5.5" />
      </g>
    </svg>
  );
}

function buildSnippet(
  target: InspectorTarget,
  tab: ExportTab,
  shape: AvatarShape,
  palette: PaletteSelection,
  size: number,
  season?: AvatarSeason
): string {
  const pal = paletteColors(palette);
  const seed = target.seedName ?? target.name;
  const nameJsx = pal ? ` name={${JSON.stringify(seed)}}` : "";
  const shapeAttr = shape !== "auto" ? ` shape="${shape}"` : "";
  const seasonAttr = season ? ` season="${season}"` : "";
  const palJsx = palette !== "default" ? ` colors={${paletteExpression(palette)}}` : "";
  const comp = SUBPATH_EXPORT[target.pack];
  const palImport = typeof pal === "string" ? ", PALETTES" : "";

  if (tab === "react") return `import { ${comp}${palImport} } from "@winkfold/avatars/${target.pack}";\n\n<${comp} avatar="${target.id}"${nameJsx}${shapeAttr}${seasonAttr}${palJsx} size={${size}} interactive />`;
  if (tab === "rsc") return `import { ${comp}${palImport} } from "@winkfold/avatars/server";\n\n<${comp} avatar="${target.id}"${nameJsx}${shapeAttr}${seasonAttr}${palJsx} size={${size}} />`;
  if (tab === "html") {
    const nameHtml = pal ? ` name="${escapeHtmlAttr(seed)}"` : "";
    return `<script type="module">\n  import "@winkfold/avatars/web/register";\n</script>\n\n<winkfold-avatar avatar="${target.id}"${nameHtml}${shapeAttr}${seasonAttr}${pal ? ` colors="${pal}"` : ""} size="${size}" interactive></winkfold-avatar>`;
  }
  if (tab === "js") {
    const opts = [`avatar: "${target.id}"`, pal && `name: ${JSON.stringify(seed)}`, shape !== "auto" && `shape: "${shape}"`, season && `season: "${season}"`, pal && `colors: ${JSON.stringify(pal)}`, `size: ${size}`].filter(Boolean).join(", ");
    return `import { renderAvatarSvg } from "@winkfold/avatars/core";\n\nconst svg = renderAvatarSvg({ ${opts} });`;
  }
  const origin = typeof window !== "undefined" ? window.location.origin : "https://winkfold.akoder.xyz";
  const nameParam = target.seedName ?? (pal ? target.name : undefined);
  const svgUrl = origin + buildAvatarHref({ avatar: target.id, shape, palette, season, format: "svg", size: 128, name: nameParam });
  const pngUrl = origin + buildAvatarHref({ avatar: target.id, shape, palette, season, format: "png", size: 128, name: nameParam });
  return `<!-- SVG -->\n<img src="${svgUrl}" width="${size}" height="${size}" alt="${target.name}" />\n\n<!-- PNG -->\n<img src="${pngUrl}" width="${size}" height="${size}" alt="${target.name}" />`;
}

function InspectorStage({
  target, seed, effectiveShape, colors, season, accentHex, surface, reaction, reactionTick,
  seasonsOpen, autoSeason, onSeasonChange,
  isMobile, selectedSize, onSelectedSizeChange, onPointerDown, pinned, onUnpin, onStep, children,
}: {
  target: InspectorTarget;
  seed: string;
  effectiveShape: AvatarShape;
  colors: ReturnType<typeof paletteColors>;
  season?: Season;
  seasonsOpen: boolean;
  autoSeason: boolean;
  onSeasonChange: (season?: AvatarSeason) => void;
  accentHex: string;
  surface: SurfaceMode;
  reaction: ProfileReaction | null;
  reactionTick: number;
  isMobile: boolean;
  selectedSize: PreviewSize;
  onSelectedSizeChange: (size: PreviewSize) => void;
  onPointerDown: (e: ReactPointerEvent) => void;
  pinned: InspectorTarget | null;
  onUnpin: () => void;
  onStep: (delta: number) => void;
  children: ReactNode;
}) {
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const compare = pinned && pinned.id !== target.id;
  return (
    <div
      className="wf-inspector-stage"
      data-surface={surface}
      style={{ "--wf-inspector-accent": accentHex } as CSSProperties}
      onPointerDown={(e) => {
        if (e.target instanceof Element && e.target.closest("button, a, svg, label, .wf-inspector-hero-wrap")) return;
        onPointerDown(e);
      }}
    >
      <div
        className="wf-inspector-hero-wrap"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          swipe.current = e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchCancel={() => { swipe.current = null; }}
        onTouchEnd={(e) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const touch = e.changedTouches[0];
          const dx = touch.clientX - start.x;
          if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(touch.clientY - start.y) * 1.5) onStep(dx < 0 ? 1 : -1);
        }}
      >
        <span className="wf-inspector-hero-glow" aria-hidden="true" />
        {compare && (
          <div className="wf-inspector-hero wf-inspector-pinned" title={`Pinned · ${pinned.name}`}>
            <InspectorAvatar name={pinned.seedName ?? pinned.name} avatar={pinned.id} shape={effectiveShape}
              colors={colors} season={season} embedStyles={false} size={80} title={`Pinned ${pinned.name}`} />
            <button type="button" className="wf-inspector-compare-label" aria-label={`Unpin ${pinned.name}`} onClick={onUnpin}>
              Pinned <span aria-hidden="true">×</span>
            </button>
          </div>
        )}
        <div key={`${target.id}-${effectiveShape}-${colors}`} className="wf-inspector-hero">
          <InspectorAvatar
            key={`${target.id}-${reactionTick}`}
            name={seed}
            avatar={target.id}
            embedStyles={false}
            shape={effectiveShape}
            colors={colors}
            season={season}
            size={compare ? 80 : isMobile ? 88 : 112}
            motion="auto"
            interactive
            reaction={target.pack === "profiles" ? reaction : undefined}
            title={target.name}
          />
          {compare && <span className="wf-inspector-compare-label">Selected</span>}
        </div>
      </div>
      {children}

      {seasonsOpen ? (
        <div className="wf-inspector-seasons" role="radiogroup" aria-label="Avatar season">
          {SEASON_OPTIONS.map((option) => {
            const label = option ?? "original";
            return (
              <label key={label}>
                <input
                  type="radio"
                  name="avatar-season"
                  value={label}
                  checked={!autoSeason && season === option}
                  aria-current={autoSeason && season === option ? "true" : undefined}
                  onChange={() => onSeasonChange(option)}
                />
                <span className="wf-inspector-season-preview" aria-hidden="true">
                  <InspectorAvatar
                    avatar={target.id} name={seed} shape={effectiveShape} colors={colors} season={option}
                    size={30} motion="off" embedStyles={false} role="presentation"
                  />
                </span>
                {label[0].toUpperCase() + label.slice(1)}
              </label>
            );
          })}
        </div>
      ) : (
        <div className="wf-inspector-sizes" role="group" aria-label="Preview sizes">
          {PREVIEW_SIZES.map((px) => {
            const isSelected = selectedSize === px;
            return (
              <button
                key={px}
                type="button"
                className="wf-inspector-size-item"
                data-active={isSelected ? "true" : undefined}
                aria-pressed={isSelected}
                aria-label={`Use ${px}px in snippet`}
                title={`Set snippet size to ${px}px`}
                onClick={() => onSelectedSizeChange(px)}
              >
                <span key={target.id} className="wf-inspector-size-avatar">
                  <InspectorAvatar name={seed} avatar={target.id} embedStyles={false} shape={effectiveShape} colors={colors} season={season} size={px} motion="hover" role="presentation" tabIndex={-1} />
                </span>
                <span className="wf-inspector-size-label">{px}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const InspectorHeader = memo(function InspectorHeader({
  target, accentHex, usesPaintedPalette, copiedSlot, onCopy,
}: {
  target: InspectorTarget;
  accentHex: string;
  usesPaintedPalette: boolean;
  copiedSlot: CopySlot | null;
  onCopy: (slot: CopySlot, value: string) => void;
}) {
  return (
    <div className="wf-inspector-head">
      <div className="wf-inspector-breadcrumb">
        <span>{PACK_LABELS[target.pack]}</span>
        <ChevronIcon />
        <span className="wf-inspector-slug">{target.slug}</span>
      </div>

      <div className="wf-inspector-title-row">
        <div className="wf-inspector-title-group">
          <h3 id="wf-inspector-title" aria-live="polite" className="wf-inspector-title">{target.name}</h3>
          <button
            type="button"
            className="wf-inspector-id-copy"
            data-copied={copiedSlot === "id" ? "true" : undefined}
            onClick={() => onCopy("id", target.id)}
            title={copiedSlot === "id" ? "Copied ID" : `Copy "${target.id}"`}
            aria-label={`Copy avatar ID ${target.id}`}
          >
            <span className="wf-inspector-copy-icon" aria-hidden="true">
              <CopyIcon sheetsClass="wf-inspector-copy-sheets" checkClass="wf-inspector-copy-check" />
            </span>
          </button>
        </div>

        {usesPaintedPalette ? (
          <span className="wf-inspector-color-swatch wf-inspector-color-swatch-static" title="Bloom painted gradient palette">
            <span className="wf-inspector-color-dot wf-inspector-color-dot-bloom" aria-hidden="true" />
            <span>Painted</span>
          </span>
        ) : (
          <button
            type="button"
            className="wf-inspector-color-swatch"
            data-copied={copiedSlot === "color" ? "true" : undefined}
            onClick={() => onCopy("color", accentHex)}
            title={copiedSlot === "color" ? `Copied ${accentHex}` : `Copy ${accentHex}`}
            aria-label={`Copy color ${accentHex}`}
          >
            <span className="wf-inspector-color-dot" style={{ background: accentHex }} aria-hidden="true" />
            <span key={copiedSlot === "color" ? "copied" : accentHex} className="wf-inspector-swap-label">
              {copiedSlot === "color" ? "Copied" : accentHex}
            </span>
          </button>
        )}
      </div>
    </div>
  );
});

const InspectorExport = memo(function InspectorExport({
  tab, onTabChange, selectedSize, snippet, copied, reducedMotion, onClearSnippetCopy, onCopy,
}: {
  tab: ExportTab;
  onTabChange: (tab: ExportTab) => void;
  selectedSize: PreviewSize;
  snippet: string;
  copied: boolean;
  reducedMotion: boolean;
  onClearSnippetCopy: () => void;
  onCopy: (slot: CopySlot, value: string) => void;
}) {
  const activeTabRef = useFlipIndicator(tab, reducedMotion);
  const activeTabMeta = EXPORT_TABS.find((i) => i.id === tab) ?? EXPORT_TABS[0];

  return (
    <div className="wf-inspector-export">
      <div className="wf-inspector-tabs" role="tablist" aria-label="Export format">
        {EXPORT_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className="wf-inspector-tab"
              data-active={active ? "true" : undefined}
              onClick={() => { onTabChange(item.id); onClearSnippetCopy(); }}
            >
              {active && <span ref={activeTabRef} className="wf-inspector-tab-bg" aria-hidden="true" />}
              <span className="wf-inspector-tab-label">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="wf-code-tray wf-inspector-code-tray" data-copied={copied ? "true" : undefined}>
        <div className="wf-code-header">
          <div className="wf-code-lang">
            <LanguageLogo language={activeTabMeta.language} />
            <span className="wf-code-lang-name">{activeTabMeta.codeLabel}</span>
            <span className="wf-code-lang-dot" aria-hidden="true">·</span>
            <span className="wf-code-filename">{activeTabMeta.filename}</span>
          </div>
          <button
            type="button"
            className="wf-code-copy"
            onClick={() => void onCopy("snippet", snippet)}
            aria-label={copied ? "Copied to clipboard" : `Copy ${activeTabMeta.label} snippet`}
            title={copied ? "Copied" : "Copy code"}
          >
            <span className="wf-code-copy-icon" aria-hidden="true">
              <CopyIcon sheetsClass="wf-code-copy-sheets" checkClass="wf-code-copy-check" />
            </span>
          </button>
        </div>
        <div className="wf-code-card">
          <pre key={`${tab}-${selectedSize}`} className="wf-code-pre wf-inspector-code" tabIndex={0} role="group" aria-label={`${activeTabMeta.label} code`}>
            <HighlightedCode code={snippet} language={activeTabMeta.language} />
          </pre>
        </div>
      </div>
    </div>
  );
});

const InspectorDetails = memo(function InspectorDetails({
  pack, effectiveShape, palette, usesPaintedPalette, surface, onSurfaceChange, reaction, onSelectReaction,
}: {
  pack: AvatarPack;
  effectiveShape: AvatarShape;
  palette: PaletteSelection;
  usesPaintedPalette: boolean;
  surface: SurfaceMode;
  onSurfaceChange: (surface: SurfaceMode) => void;
  reaction: ProfileReaction | null;
  onSelectReaction: (reaction: ProfileReaction) => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  return (
    <div className="wf-inspector-details">
      <button type="button" className="wf-inspector-details-toggle" aria-expanded={detailsOpen} onClick={() => setDetailsOpen((o) => !o)}>
        <span>{pack === "profiles" ? "Details & reactions" : "Details"}</span>
        <ChevronIcon rotated={detailsOpen} />
      </button>

      <div className="wf-inspector-details-body" data-open={detailsOpen ? "true" : undefined} aria-hidden={!detailsOpen} inert={!detailsOpen}>
        <div className="wf-inspector-details-clip">
          <div className="wf-inspector-details-inner">
            <div className="wf-inspector-details-row">
              <span className="wf-inspector-details-label">Stage</span>
              <div className="wf-inspector-inline-options" role="group" aria-label="Preview surface">
                {(["auto", "light", "dark"] as const).map((mode, i) => (
                  <span key={mode} className="wf-inspector-inline-item">
                    {i > 0 && <span aria-hidden="true" className="wf-inspector-sep">·</span>}
                    <button type="button" className="wf-inspector-inline-opt" data-active={surface === mode ? "true" : undefined} onClick={() => onSurfaceChange(mode)}>
                      {mode}
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {pack === "profiles" && (
              <div className="wf-inspector-details-row">
                <span className="wf-inspector-details-label">Reaction</span>
                <div className="wf-inspector-inline-options" role="group" aria-label="Test profile reactions">
                  {REACTIONS.map((item, i) => (
                    <span key={item} className="wf-inspector-inline-item">
                      {i > 0 && <span aria-hidden="true" className="wf-inspector-sep">·</span>}
                      <button type="button" className="wf-inspector-inline-opt" data-active={reaction === item ? "true" : undefined} onClick={() => onSelectReaction(item)}>
                        {item}
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="wf-inspector-meta-line">
              <span>{pack}</span>
              <span aria-hidden="true" className="wf-inspector-sep">·</span>
              <span>{effectiveShape}</span>
              <span aria-hidden="true" className="wf-inspector-sep">·</span>
              <span>{palette !== "default" ? `${palette} (${LIBRARY_PALETTES[palette].length})` : usesPaintedPalette ? "painted" : "default palette"}</span>
              <span aria-hidden="true" className="wf-inspector-sep">·</span>
              <span>animated svg</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

function findTabStop(controls: NodeListOf<HTMLElement>, edge: "first" | "last") {
  for (let i = 0; i < controls.length; i++) {
    const element = controls[edge === "first" ? i : controls.length - 1 - i];
    if (!element.closest("[inert]") && element.getClientRects().length) return element;
  }
}

function AvatarInspectorDialog({
  target: initial, items, pinned, onPin, shape, palette, season, onSeasonChange, tab, onTabChange, selectedSize, onSelectedSizeChange, surface, onSurfaceChange, isMobile, onClose,
}: {
  target: InspectorTarget;
  items: readonly InspectorTarget[];
  pinned: InspectorTarget | null;
  onPin: (target: InspectorTarget | null) => void;
  shape: AvatarShape;
  palette: PaletteSelection;
  season?: AvatarSeason;
  onSeasonChange: (season?: AvatarSeason) => void;
  tab: ExportTab;
  onTabChange: (tab: ExportTab) => void;
  selectedSize: PreviewSize;
  onSelectedSizeChange: (size: PreviewSize) => void;
  surface: SurfaceMode;
  onSurfaceChange: (surface: SurfaceMode) => void;
  isMobile: boolean;
  onClose: () => void;
}) {
  // Keep positions continuous across pack boundaries so overlapping faces can slide in place.
  const [position, setPosition] = useState(() => items.findIndex((item) => item.id === initial.id));
  const index = ((position % items.length) + items.length) % items.length;
  const target = useMemo(() => ({
    ...items[index], seedName: initial.seedName, shapeOverride: initial.shapeOverride,
  }), [index, items, initial]);
  useEffect(() => {
    const hash = `#${avatarAnchorId(target.id)}`;
    if (window.location.hash !== hash) window.history.replaceState(window.history.state, "", hash);
  }, [target.id]);
  const reducedMotion = useReducedMotion();
  const [reaction, setReaction] = useState<ProfileReaction | null>(null);
  const [reactionTick, setReactionTick] = useState(0);
  const [seasonsOpen, setSeasonsOpen] = useState(false);
  const seasonsButtonRef = useRef<HTMLButtonElement>(null);
  const [copiedSlot, setCopiedSlot] = useState<CopySlot | null>(null);
  const [downloadPaper, setDownloadPaper] = useState<ReactNode>(null);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const copyRequest = useRef(0);
  const copyTimerRef = useRef<number | undefined>(undefined);
  const closeTimerRef = useRef<number | undefined>(undefined);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const isPinned = pinned?.id === target.id;
  function changePin(next: InspectorTarget | null) {
    const panel = panelRef.current;
    if (panel && !reducedMotion) {
      const pin = panel.querySelector(".wf-inspector-pin svg");
      pin?.getAnimations().forEach(animation => animation.cancel());
      pin?.animate([
        { transform: "rotate(-12deg)" },
        { transform: "translateY(-3px) rotate(-22deg)", offset: 0.32 },
        { transform: "translateY(1px) scale(.87)", offset: 0.68 },
        { transform: "none" },
      ], { duration: 300, direction: next ? "normal" : "reverse", easing: "ease-in-out" });

      // Removing the comparison recenters the selected avatar and restores its full size.
      if (pinned && !isPinned) {
        const selected = panel.querySelector(".wf-inspector-hero:not(.wf-inspector-pinned)");
        selected?.animate([
          { transform: `translate(48px, -12px) scale(${80 / (isMobile ? 88 : 112)})` },
          { transform: "translateX(-2px) scale(1.02)", offset: 0.76 },
          { transform: "none" },
        ], { duration: 280, easing: "ease-out" });
      }
    }
    onPin(next);
  }
  const clearCopy = useCallback(() => {
    copyRequest.current++;
    window.clearTimeout(copyTimerRef.current);
    setCopiedSlot(null);
  }, []);

  const step = useCallback((delta: number) => {
    if (closingRef.current || !delta) return;
    // Keep focus in the dialog when the preview is replaced or a thumbnail slides out.
    const panel = panelRef.current;
    if (panel && document.activeElement?.closest(".wf-inspector-hero-wrap, .wf-inspector-strip")) {
      panel.focus({ preventScroll: true });
    }
    if (panel && !reducedMotion) {
      const side = delta < 0 ? "first-child" : "last-child";
      const arrow = panel.querySelector(`.wf-inspector-browse > button:${side} .wf-inspector-arrow g`);
      arrow?.getAnimations().forEach(animation => animation.cancel());
      arrow?.animate([
        { transform: "none" },
        { transform: "translateX(-1px) scaleX(0.78)", offset: 0.22 },
        { transform: "translateX(1px) scaleX(1.14)", offset: 0.56 },
        { transform: "none" },
      ], { duration: 280, easing: "ease-in-out" });
    }
    setPosition((current) => current + delta);
    clearCopy();
    setReaction(null);
  }, [clearCopy, reducedMotion]);
  const replay = () => setReactionTick((tick) => tick + 1);
  const selectReaction = useCallback((item: ProfileReaction) => {
    setReaction(item);
    setReactionTick((n) => n + 1);
  }, []);

  const effectiveShape = target.shapeOverride ?? shape;
  const colors = paletteColors(palette);
  const seed = target.seedName ?? target.name;

  const edition = useAvatarSeason(season);
  const changeSeason = (value?: AvatarSeason) => { clearCopy(); onSeasonChange(value); };
  const resolved = useMemo(
    () => resolveAvatar({ name: seed, avatar: target.id, shape: effectiveShape, colors, season: edition }),
    [seed, target.id, effectiveShape, colors, edition]
  );
  const snippet = useMemo(
    () => buildSnippet(target, tab, effectiveShape, palette, selectedSize, season),
    [target, tab, effectiveShape, palette, selectedSize, season]
  );

  const isMobileRef = useRef(isMobile);
  const reducedMotionRef = useRef(reducedMotion);
  useEffect(() => {
    isMobileRef.current = isMobile;
    reducedMotionRef.current = reducedMotion;
  }, [isMobile, reducedMotion]);

  const requestClose = useCallback((opts?: { instant?: boolean; fromDrag?: boolean }) => {
    if (opts?.instant) {
      closingRef.current = true;
      window.clearTimeout(closeTimerRef.current);
      onClose();
      return;
    }
    if (closingRef.current) return;
    closingRef.current = true;
    if (!opts?.fromDrag) {
      const panel = panelRef.current;
      const backdrop = backdropRef.current;
      if (panel) {
        panel.style.animation = "";
        panel.style.transition = "";
        panel.style.transform = "";
        panel.style.willChange = "";
      }
      if (backdrop) {
        backdrop.style.animation = "";
        backdrop.style.transition = "";
        backdrop.style.opacity = "";
      }
    }
    setClosing(true);
    const delay = opts?.fromDrag ? 260 : reducedMotionRef.current ? 130 : isMobileRef.current ? 260 : 140;
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(onClose, delay);
  }, [onClose]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (seasonsOpen) {
        setSeasonsOpen(false);
        seasonsButtonRef.current?.focus({ preventScroll: true });
      } else {
        requestClose({ instant: true });
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [requestClose, seasonsOpen]);

  useEffect(() => () => {
    dragCleanupRef.current?.();
    copyRequest.current++;
    window.clearTimeout(copyTimerRef.current);
    window.clearTimeout(closeTimerRef.current);
  }, []);

  const copyValue = useCallback(async (slot: CopySlot, value: string) => {
    const request = ++copyRequest.current;
    window.clearTimeout(copyTimerRef.current);
    setCopiedSlot(null);
    try {
      await copyText(value);
      if (request !== copyRequest.current) return;
      setCopiedSlot(slot);
      trackEvent("avatar_copied", {
        pack: target.pack,
        avatar_id: target.id,
        slot,
      });
      copyTimerRef.current = window.setTimeout(() => setCopiedSlot(null), 1700);
    } catch {
      if (request === copyRequest.current) setCopiedSlot(null);
    }
  }, [target.id, target.pack]);

  const handleCopySvg = useCallback(() => {
    const rawSvg = renderAvatarSvg({
      name: seed, avatar: target.id, shape: effectiveShape, colors, season, size: 128, motion: "auto", title: target.name,
    });
    void copyValue("svg", rawSvg);
  }, [seed, target.id, target.name, effectiveShape, colors, season, copyValue]);

  function handleDownload(format: "svg" | "png", event: ReactMouseEvent<HTMLAnchorElement>) {
    trackEvent("avatar_downloaded", {
      pack: target.pack,
      avatar_id: target.id,
      format,
    });
    if (reducedMotion || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const panel = panelRef.current;
    const face = panel?.querySelector(".wf-inspector-hero:not(.wf-inspector-pinned) > svg")?.getBoundingClientRect();
    const arrow = event.currentTarget.querySelector("svg");
    if (!panel || !face || !arrow) return animateDownload(event);

    const bounds = panel.getBoundingClientRect();
    const icon = arrow.getBoundingClientRect();
    // Leave room for the open folder beside the format label.
    const x = icon.left + icon.width / 2 - 11;
    const y = icon.top + icon.height / 2;
    const faceY = face.top + face.height / 2;
    // On short screens the drawer can scroll the preview out of view.
    if (faceY < bounds.top || faceY > bounds.bottom) return animateDownload(event);

    // Snapshot the selection so browsing mid-flight cannot change the exported face.
    setDownloadPaper(
      <span key={event.timeStamp} aria-hidden="true" className="wf-download"
        style={{
          left: x - bounds.left, top: y - bounds.top,
          "--from-x": `${face.left + face.width / 2 - x}px`,
          "--from-y": `${faceY - y}px`,
          "--lift": `${Math.min(78, (faceY - bounds.top) * 0.44)}px`,
          "--face-scale": face.width / 36,
        } as CSSProperties}
      >
        <span className="wf-download-folder" />
        <span className="wf-download-flight">
          <span className="wf-download-paper">
            <InspectorAvatar avatar={target.id} name={seed} shape={effectiveShape} colors={colors} season={edition}
              size={36} motion="off" embedStyles={false} role="presentation" />
            <span>{event.currentTarget.textContent}</span>
          </span>
        </span>
        <span className="wf-download-folder wf-download-cover"
          onAnimationEnd={e => { if (e.target === e.currentTarget) setDownloadPaper(null); }}
        >
          <svg width="22" height="12" viewBox="0 0 22 12" fill="#422b20">
            <g className="wf-download-eyes">
              <ellipse cx="5" cy="5" rx="1.45" ry="2.25" />
              <ellipse cx="17" cy="5" rx="1.45" ry="2.25" />
            </g>
            <path d="M9 7.5Q11 10.5 13 7.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </span>
      </span>
    );
    animateDownload(event, 745);
    arrow.animate([{ opacity: 1 }, { opacity: 0, offset: .14 }, { opacity: 0, offset: .86 }, { opacity: 1 }],
      { duration: 665, delay: 280 });
  }

  const startDrawerDrag = useCallback((e: ReactPointerEvent) => {
    if (!isMobile || reducedMotion || closingRef.current || !panelRef.current) return;
    if (e.button !== 0 || activePointerIdRef.current !== null) return;
    dragCleanupRef.current?.();

    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    const captureEl = e.currentTarget as HTMLElement;
    const pointerId = e.pointerId;
    activePointerIdRef.current = pointerId;
    try { captureEl.setPointerCapture(pointerId); } catch {}

    const computedMatrix = window.getComputedStyle(panel).transform;
    let initialOffset = 0;
    if (computedMatrix && computedMatrix !== "none") {
      const parsed = new DOMMatrixReadOnly(computedMatrix);
      if (Number.isFinite(parsed.m42)) initialOffset = parsed.m42;
    }

    const panelHeight = Math.max(240, panel.getBoundingClientRect().height);
    const startY = e.clientY;
    let lastY = startY;
    let lastT = performance.now();
    let vy = 0;
    let currentOffset = initialOffset;
    panel.style.animation = "none";
    panel.style.transition = "none";
    panel.style.willChange = "transform";
    if (backdrop) {
      backdrop.style.animation = "none";
      backdrop.style.transition = "none";
    }

    const releaseListeners = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onCancel);
      if (activePointerIdRef.current === pointerId) activePointerIdRef.current = null;
      try { if (captureEl.hasPointerCapture(pointerId)) captureEl.releasePointerCapture(pointerId); } catch {}
      dragCleanupRef.current = null;
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      vy = (ev.clientY - lastY) / dt;
      lastY = ev.clientY;
      lastT = now;
      const rawDy = initialOffset + (ev.clientY - startY);
      currentOffset = rawDy >= 0 ? rawDy : -Math.pow(-rawDy, 0.72);
      panel.style.transform = `translateY(${currentOffset.toFixed(1)}px)`;
      if (backdrop) {
        const progress = Math.max(0, Math.min(1, currentOffset / panelHeight));
        backdrop.style.opacity = String(1 - progress * 0.85);
      }
    };

    const snapBack = () => {
      panel.style.transition = "transform 360ms var(--ease-drawer)";
      panel.style.transform = "translateY(0px)";
      if (backdrop) {
        backdrop.style.transition = "opacity 280ms var(--ease-out)";
        backdrop.style.opacity = "1";
      }
      const onSettled = (ev: TransitionEvent) => {
        if (ev.target !== panel || ev.propertyName !== "transform") return;
        panel.removeEventListener("transitionend", onSettled);
        if (activePointerIdRef.current !== null || closingRef.current) return;
        panel.style.transition = "";
        panel.style.transform = "";
        panel.style.willChange = "";
        if (backdrop) {
          backdrop.style.transition = "";
          backdrop.style.opacity = "";
        }
      };
      panel.addEventListener("transitionend", onSettled);
    };

    const onEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      releaseListeners();
      const releaseVy = performance.now() - lastT <= 100 ? vy : 0;
      const dismissThreshold = Math.min(140, panelHeight * 0.28);
      if ((currentOffset > 20 && releaseVy > 0.11) || currentOffset > dismissThreshold) {
        panel.style.transition = "transform 260ms var(--ease-drawer)";
        panel.style.transform = "translateY(100%)";
        if (backdrop) {
          backdrop.style.transition = "opacity 220ms var(--ease-out)";
          backdrop.style.opacity = "0";
        }
        requestClose({ fromDrag: true });
      } else {
        snapBack();
      }
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      releaseListeners();
      snapBack();
    };

    dragCleanupRef.current = () => {
      releaseListeners();
      panel.style.transition = "";
      panel.style.transform = "";
      panel.style.willChange = "";
      if (backdrop) {
        backdrop.style.transition = "";
        backdrop.style.opacity = "";
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onCancel);
  }, [isMobile, reducedMotion, requestClose]);

  const browse = useMemo(() => (
    <div className="wf-inspector-browse" role="group" aria-label={`Browse ${PACK_LABELS[target.pack]}`}>
      <button type="button" aria-label="Previous avatar" title="Previous (←)" onClick={() => step(-1)}><BrowseArrow /></button>
      <div className="wf-inspector-strip">
        {/* Two offscreen slots on either side cover the longest thumbnail jump. */}
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((delta) => {
          const item = items[(index + delta + items.length) % items.length];
          return (
            <button key={position + delta} type="button" aria-label={`Show ${item.name}`} title={item.name}
              inert={Math.abs(delta) > 2} style={{ "--offset": delta } as CSSProperties}
              aria-current={delta === 0 ? "true" : undefined} onClick={() => step(delta)}>
              <InspectorAvatar avatar={item.id} name={initial.seedName ?? item.name} colors={colors} season={edition}
                shape={effectiveShape} size={22} motion="off" embedStyles={false} role="presentation" />
            </button>
          );
        })}
      </div>
      <button type="button" aria-label="Next avatar" title="Next (→)" onClick={() => step(1)}><BrowseArrow /></button>
    </div>
  ), [target.pack, step, items, index, position, initial.seedName, colors, edition, effectiveShape]);

  const accentHex = resolved.color.toUpperCase();
  const usesPaintedPalette = target.pack === "bloom" && palette === "default";
  const dlName = target.seedName ?? (palette !== "default" ? target.name : undefined);
  const svgDownloadHref = buildAvatarHref({ avatar: target.id, shape: effectiveShape, palette, season, format: "svg", size: 128, download: true, name: dlName });
  const pngDownloadHref = buildAvatarHref({ avatar: target.id, shape: effectiveShape, palette, season, format: "png", size: 256, download: true, name: dlName });
  const githubHref = `https://github.com/adityakodez/winkfold/blob/main/packages/avatars/assets/${target.pack}/animated/${target.slug}.svg`;

  return (
    <div
      ref={backdropRef}
      className="wf-inspector-backdrop"
      data-drawer={isMobile ? "true" : undefined}
      data-closing={closing ? "true" : undefined}
      role="presentation"
      onClick={(e) => { if (e.target === e.currentTarget) requestClose(); }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="wf-inspector-panel"
        data-drawer={isMobile ? "true" : undefined}
        data-closing={closing ? "true" : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wf-inspector-title"
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            const controls = e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled), a[href], [tabindex="0"]'
            );
            if (e.shiftKey && (e.target === e.currentTarget || e.target === findTabStop(controls, "first"))) {
              e.preventDefault();
              findTabStop(controls, "last")?.focus();
            } else if (!e.shiftKey && e.target === findTabStop(controls, "last")) {
              e.preventDefault();
              findTabStop(controls, "first")?.focus();
            }
            return;
          }
          if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
          if (!(e.target instanceof HTMLElement || e.target instanceof SVGElement)) return;
          if (e.target.closest("input, textarea, select, [contenteditable], pre")) return;
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            step(e.key === "ArrowLeft" ? -1 : 1);
          } else if (e.key === " " && e.target === e.currentTarget) {
            e.preventDefault();
            replay();
          }
        }}
      >
        {isMobile && (
          <div className="wf-inspector-drawer-handle-area" onPointerDown={startDrawerDrag}>
            <span className="wf-inspector-drawer-handle" aria-hidden="true" />
          </div>
        )}

        <div className="wf-inspector-layout">
          <InspectorStage
            target={target}
            seed={seed}
            effectiveShape={effectiveShape}
            colors={colors}
            season={edition}
            seasonsOpen={seasonsOpen}
            autoSeason={season === "auto"}
            onSeasonChange={changeSeason}
            accentHex={accentHex}
            surface={surface}
            reaction={reaction}
            reactionTick={reactionTick}
            isMobile={isMobile}
            selectedSize={selectedSize}
            onSelectedSizeChange={(size) => { clearCopy(); onSelectedSizeChange(size); }}
            onPointerDown={startDrawerDrag}
            pinned={pinned}
            onUnpin={() => {
              panelRef.current?.focus({ preventScroll: true });
              changePin(null);
            }}
            onStep={step}
          >
            {browse}
            <div className="wf-inspector-tools">
              {seasonsOpen ? (
                <label className="wf-inspector-auto-season" title="Follow the seasons automatically. Downloads keep the current look.">
                  <input type="checkbox" role="switch" checked={season === "auto"}
                    onChange={(e) => changeSeason(e.target.checked ? "auto" : edition)} />
                  Auto season
                </label>
              ) : (
                <>
                  <button type="button" title="Replay (Space)" onClick={replay}>
                    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M2.5 2v4h4M2.7 6A5.5 5.5 0 1 1 3 10.5" />
                    </svg>
                    Replay
                  </button>
                  <button type="button" className="wf-inspector-pin" aria-pressed={isPinned} onClick={() => changePin(isPinned ? null : target)}
                    title={isPinned ? `Unpin ${target.name}` : pinned ? `Replace ${pinned.name} with ${target.name}` : "Pin this face to compare as you browse"}>
                    <svg viewBox="0 0 16 16" width="14" height="14" fill={isPinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 2h6l-1 5 2.5 2v1h-9V9L6 7zM8 10v4" />
                    </svg>
                    {isPinned ? "Unpin" : "Pin"}
                  </button>
                </>
              )}
              <button type="button" className="wf-inspector-season-trigger" ref={seasonsButtonRef}
                aria-expanded={seasonsOpen} onClick={() => setSeasonsOpen((open) => !open)}
                title={seasonsOpen ? "Back to preview sizes" : `Seasons · ${season ?? "original"}`}>
                {seasonsOpen ? (
                  <>
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="m3 8 3.4 3.4L13 4.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Done
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M9 9H6a5 5 0 0 1-5-5V1h3a5 5 0 0 1 5 5z" fill="#F494B7" />
                      <path d="M11 9V6a5 5 0 0 1 5-5h3v3a5 5 0 0 1-5 5z" fill="#63CAB4" />
                      <path d="M11 11h3a5 5 0 0 1 5 5v3h-3a5 5 0 0 1-5-5z" fill="#FFA454" />
                      <path d="M9 11v3a5 5 0 0 1-5 5H1v-3a5 5 0 0 1 5-5z" fill="#7ABFE9" />
                    </svg>
                    {edition ? edition[0].toUpperCase() + edition.slice(1) : "Seasons"}
                  </>
                )}
              </button>
            </div>
          </InspectorStage>

          <div className="wf-inspector-main">
            {!isMobile && (
              <button type="button" className="wf-inspector-close" onClick={() => requestClose()} aria-label="Close dialog">
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M4.25 4.25 11.75 11.75M11.75 4.25 4.25 11.75" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
                </svg>
              </button>
            )}

            <InspectorHeader
              target={target}
              accentHex={accentHex}
              usesPaintedPalette={usesPaintedPalette}
              copiedSlot={copiedSlot}
              onCopy={copyValue}
            />

            <div className="wf-inspector-actions">
              <button type="button" className="wf-inspector-primary-btn" data-copied={copiedSlot === "svg" ? "true" : undefined} onClick={handleCopySvg}>
                {copiedSlot === "svg" && <span className="wf-inspector-rim" aria-hidden="true" />}
                <span className="wf-inspector-btn-inner">
                  <span className="wf-inspector-copy-icon wf-inspector-primary-copy-icon" aria-hidden="true">
                    <CopyIcon sheetsClass="wf-inspector-copy-sheets" checkClass="wf-inspector-copy-check" />
                  </span>
                  <span key={copiedSlot === "svg" ? "copied" : "copy"} className="wf-inspector-swap-label">
                    {copiedSlot === "svg" ? "Copied SVG" : "Copy SVG"}
                  </span>
                </span>
              </button>
              <div className="wf-inspector-secondary-row">
                <a href={svgDownloadHref} download onClick={(e) => handleDownload("svg", e)} className="wf-inspector-action-btn"><DownloadIcon size={15} /><span>SVG</span></a>
                <a href={pngDownloadHref} download onClick={(e) => handleDownload("png", e)} className="wf-inspector-action-btn"><DownloadIcon size={15} /><span>PNG</span></a>
                <a href={githubHref} target="_blank" rel="noopener noreferrer" className="wf-inspector-action-icon-btn" title="View source SVG on GitHub" aria-label="View source SVG on GitHub">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" clipRule="evenodd" d="M8 1.25a6.75 6.75 0 0 0-2.134 13.154c.338.062.462-.146.462-.325 0-.16-.006-.585-.01-1.148-1.878.408-2.275-.905-2.275-.905-.307-.78-.75-.988-.75-.988-.613-.419.046-.41.046-.41.678.047 1.035.696 1.035.696.603 1.033 1.582.735 1.968.562.061-.437.236-.735.43-.904-1.5-.17-3.076-.75-3.076-3.337 0-.737.263-1.34.695-1.812-.07-.17-.302-.858.066-1.788 0 0 .567-.182 1.857.692a6.47 6.47 0 0 1 3.38 0c1.29-.874 1.856-.692 1.856-.692.369.93.137 1.618.067 1.788.433.472.694 1.075.694 1.812 0 2.594-1.579 3.165-3.084 3.332.243.209.459.621.459 1.251 0 .904-.008 1.633-.008 1.855 0 .18.122.39.465.324A6.75 6.75 0 0 0 8 1.25Z" />
                  </svg>
                </a>
              </div>
            </div>

            <InspectorExport
              tab={tab}
              onTabChange={onTabChange}
              selectedSize={selectedSize}
              snippet={snippet}
              copied={copiedSlot === "snippet"}
              reducedMotion={reducedMotion}
              onClearSnippetCopy={clearCopy}
              onCopy={copyValue}
            />

            <InspectorDetails
              pack={target.pack}
              effectiveShape={effectiveShape}
              palette={palette}
              usesPaintedPalette={usesPaintedPalette}
              surface={surface}
              onSurfaceChange={onSurfaceChange}
              reaction={reaction}
              onSelectReaction={selectReaction}
            />
          </div>
        </div>
        {downloadPaper}
      </div>
    </div>
  );
}

export default function AvatarInspector({
  session, target, items, shape, palette, onClose,
}: {
  session: number;
  target: InspectorTarget | null;
  items: readonly InspectorTarget[];
  shape: AvatarShape;
  palette: PaletteSelection;
  onClose: () => void;
}) {
  const isMobile = useMediaQuery("(max-width: 720px)");
  const [pinned, setPinned] = useState<InspectorTarget | null>(null);
  const [tab, setTab] = useState<ExportTab>("react");
  const [selectedSize, setSelectedSize] = useState<PreviewSize>(48);
  const [season, setSeason] = useState<AvatarSeason>();
  const [surface, setSurface] = useState<SurfaceMode>("auto");

  if (!target) return null;
  return (
    <AvatarInspectorDialog
      key={session}
      items={items}
      pinned={pinned}
      onPin={setPinned}
      target={target}
      shape={shape}
      palette={palette}
      tab={tab}
      onTabChange={setTab}
      season={season}
      onSeasonChange={setSeason}
      selectedSize={selectedSize}
      onSelectedSizeChange={setSelectedSize}
      surface={surface}
      onSurfaceChange={setSurface}
      isMobile={isMobile}
      onClose={onClose}
    />
  );
}

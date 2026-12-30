"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode, type MouseEvent as ReactMouseEvent } from "react";
import { useTheme } from "next-themes";
import Avatar, { useAvatarSeason } from "@winkfold/avatars/art/react";
import type { AvatarProps } from "@winkfold/avatars/art/react";
import { SEASONS, resolveArtAvatar as resolveAvatar, type AvatarPack, type AvatarSeason, type AvatarShape, type ProfileReaction, type Season } from "@winkfold/avatars/art";
import { pickStampInk, renderAvatarSvg } from "@winkfold/avatars/core";
import type { AvatarBaseOptions, RenderAvatarSvgOptions, ResolvedAvatar } from "@winkfold/avatars/core";
import { isSeasonless } from "@/lib/avatar-engine";
import { buildAvatarHref, escapeHtmlAttr } from "@/lib/avatar-api";
import { PACKS, avatarAnchorId } from "@/lib/avatar-packs";
import { LIBRARY_PALETTES, paletteColors, paletteJsx, type PaletteSelection } from "@/lib/library-palettes";
import { copyText } from "@/lib/clipboard";
import { trackEvent } from "@/lib/tracwell";
import type { CodeLanguage } from "@/lib/highlight";
import { createSpringSystem, useFlipIndicator, useMediaQuery, useReducedMotion } from "@/lib/motion";
import { SITE_URL } from "@/lib/site";
import { HighlightedCode, LanguageLogo } from "./code-block";
import { FruitGridAvatar } from "./pack-grids/fruits";
import { animateDownload, animateThemeIcon, CopyIcon, DownloadIcon, ThemeIcon } from "./icons";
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

export interface FruitRenderer {
  readonly shape: AvatarShape;
  readonly Avatar: ComponentType<AvatarProps>;
  readonly resolve: (options: Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background">) => ResolvedAvatar;
  readonly renderSvg: (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season">) => string;
}

type ExportTab = "react" | "rsc" | "html" | "js" | "url";
type SurfaceMode = "light" | "dark";
type CopySlot = "svg" | "snippet" | "id" | "color";

const InspectorAvatar = memo(Avatar);
const REACTIONS: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
const SEASON_OPTIONS = [undefined, ...SEASONS] as const;
const PREVIEW_SIZES = [16, 24, 32, 48] as const;
type PreviewSize = (typeof PREVIEW_SIZES)[number];

const PACK_BY_ID = Object.fromEntries(PACKS.map(pack => [pack.id, pack]));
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
      <path d="M7 12h14" />
      <path d="m15.5 6.5 5.5 5.5-5.5 5.5" />
    </svg>
  );
}

function animateBrowse(panel: HTMLElement, direction: number) {
  // Keep the tips attached to their 14px shafts while the arrows stretch in opposite directions.
  panel.querySelectorAll(".wf-inspector-arrow").forEach((arrow, index) => {
    const active = index === (direction > 0 ? 1 : 0);
    const [shaft, tip] = arrow.querySelectorAll("path");
    const stretch = [1, active ? 1.68 : .69, active ? .84 : 1.08, 1];
    const timing = { duration: 430, easing: "ease-in-out" };
    arrow.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    shaft.animate(stretch.map(scale => ({ transform: `scaleX(${scale})` })), timing);
    tip.animate(stretch.map(scale => ({ transform: `translateX(${7 * (scale - 1)}px)` })), timing);
  });

  const ring = panel.querySelector(".wf-inspector-selection");
  ring?.getAnimations().forEach(animation => animation.cancel());
  ring?.animate([
    { transform: "none" }, { transform: "scale(1.18,.94)" },
    { transform: "scale(.93,1.05)" }, { transform: "none" },
  ], { duration: 385, easing: "ease-in-out" });
  panel.querySelector(".wf-inspector-hero:not(.wf-inspector-pinned)")?.animate([
    { transform: `translateX(${direction * 17}px) rotate(${direction * 9}deg) scale(.84)`, opacity: .1 },
    { transform: `translateX(${-direction * 2}px) rotate(${-direction * 2}deg) scale(1.03)`, opacity: 1, offset: .68 },
    { transform: "none", opacity: 1 },
  ], { duration: 350, easing: "cubic-bezier(.22,.78,.25,1)" });
}

function animateSnippetSize(panel: HTMLElement, tab: ExportTab, size: PreviewSize) {
  const label = panel.querySelector('.wf-inspector-size-item[aria-pressed="true"] .wf-inspector-size-label');
  const chip = panel.querySelector(".wf-inspector-size-flight");
  const code = panel.querySelector(".wf-inspector-code");
  if (!label || !chip || !code) return;

  // Size is the last numeric option, even when the user's name is also a number.
  // The URL example instead sets width and height on both images.
  const values = Array.from(code.querySelectorAll(".wf-tok-number, .wf-tok-string"))
    .filter(token => token.textContent === String(size) || token.textContent === `"${size}"`);
  const target = tab === "url" ? values[0] : values.at(-1);
  if (!target) return;

  const bounds = panel.getBoundingClientRect();
  const drawer = panel.dataset.drawer === "true";
  const viewport = panel.querySelector(drawer ? ".wf-inspector-layout" : ".wf-inspector-main");
  if (!viewport) return;
  // Reveal the value inside long snippets first. On short phones, scroll only
  // the remaining distance inside the drawer, keeping the pressed size in view.
  const frame = viewport.getBoundingClientRect();
  const bottom = code.getBoundingClientRect().bottom;
  code.scrollTop += Math.max(0, target.getBoundingClientRect().bottom - bottom + 10);
  const from = label.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const shift = Math.max(0, to.bottom - frame.bottom + 12);
  if (to.top < frame.top || (drawer && from.top - shift < frame.top + 24)) return;
  if (shift) viewport.scrollBy({ top: shift, behavior: "smooth" });
  const x = from.left + from.width / 2 - bounds.left;
  const y = from.top + from.height / 2 - bounds.top;
  const endX = to.left + to.width / 2 - bounds.left;
  const endY = to.top + to.height / 2 - bounds.top - shift;
  const flight = chip.animate([
    { transform: `translate(${x}px,${y}px) scale(.72)`, opacity: 0 },
    { transform: `translate(${x + (endX - x) * .16}px,${y + (endY - y) * .16 - 26}px) rotate(-9deg)`, opacity: 1, offset: .25 },
    { transform: `translate(${endX}px,${endY}px) scale(.88)`, opacity: 1, offset: .82 },
    { transform: `translate(${endX}px,${endY}px) scale(.72)`, opacity: 0 },
  ], { duration: 510, easing: "cubic-bezier(.32,0,.24,1)" });
  const flash = target.animate([
    { backgroundColor: "#ffda60", color: "#252324" },
    { backgroundColor: "transparent", color: getComputedStyle(target).color },
  ], { duration: 430, delay: 315, easing: "ease-out" });
  return () => { flight.cancel(); flash.cancel(); };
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
  const palJsx = paletteJsx(pal);
  const comp = PACK_BY_ID[target.pack].component;
  const isFruits = target.pack === "fruits";
  const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;
  const nameParam = target.seedName ?? (pal ? target.name : undefined);

  if (tab === "react" || tab === "rsc") {
    const subpath = isFruits
      ? tab === "react" ? target.id : "fruits/server"
      : tab === "react" ? target.pack : "server";
    const avatarAttr = isFruits && tab === "react" ? "" : ` avatar="${target.id}"`;
    return `import { ${comp} } from "@winkfold/avatars/${subpath}";\n\n<${comp}${avatarAttr}${nameJsx}${shapeAttr}${isFruits ? "" : seasonAttr}${palJsx} size={${size}}${tab === "react" ? " interactive" : ""} />`;
  }
  if (tab === "html") {
    if (isFruits) {
      const svgUrl = origin + buildAvatarHref({ avatar: target.id, shape, palette, format: "svg", size: 128, name: nameParam });
      return `<img src="${svgUrl}" width="${size}" height="${size}" alt="${target.name}" />`;
    }
    const nameHtml = pal ? ` name="${escapeHtmlAttr(seed)}"` : "";
    return `<script type="module">\n  import "@winkfold/avatars/web/register";\n</script>\n\n<winkfold-avatar avatar="${target.id}"${nameHtml}${shapeAttr}${seasonAttr}${pal ? ` colors="${pal}"` : ""} size="${size}" interactive></winkfold-avatar>`;
  }
  if (tab === "js") {
    const opts = [!isFruits && `avatar: "${target.id}"`, pal && `name: ${JSON.stringify(seed)}`, shape !== "auto" && `shape: "${shape}"`, !isFruits && season && `season: "${season}"`, pal && `colors: ${JSON.stringify(pal)}`, `size: ${size}`].filter(Boolean).join(", ");
    if (isFruits) {
      return `import { renderFruitsSvg } from "@winkfold/avatars/${target.id}";\n\nconst svg = renderFruitsSvg({ ${opts} });`;
    }
    return `import { renderAvatarSvg } from "@winkfold/avatars/core";\n\nconst svg = renderAvatarSvg({ ${opts} });`;
  }
  const svgUrl = origin + buildAvatarHref({ avatar: target.id, shape, palette, season, format: "svg", size: 128, name: nameParam });
  const pngUrl = origin + buildAvatarHref({ avatar: target.id, shape, palette, season, format: "png", size: 128, name: nameParam });
  return `<!-- SVG -->\n<img src="${svgUrl}" width="${size}" height="${size}" alt="${target.name}" />\n\n<!-- PNG -->\n<img src="${pngUrl}" width="${size}" height="${size}" alt="${target.name}" />`;
}

function InspectorStage({
  target, seed, effectiveShape, colors, season, accentHex, reaction, reactionTick,
  seasonsOpen, autoSeason, onSeasonChange,
  isMobile, selectedSize, onSelectedSizeChange, pinned, onUnpin, onStep, AvatarComponent, palette, children,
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
  reaction: ProfileReaction | null;
  reactionTick: number;
  isMobile: boolean;
  selectedSize: PreviewSize;
  onSelectedSizeChange: (size: PreviewSize) => void;
  pinned: InspectorTarget | null;
  onUnpin: () => void;
  onStep: (delta: number) => void;
  AvatarComponent: ComponentType<AvatarProps>;
  palette: PaletteSelection;
  children: ReactNode;
}) {
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const compare = pinned && pinned.id !== target.id;
  return (
    <div
      className="wf-inspector-stage"
      style={{ "--wf-inspector-accent": accentHex } as CSSProperties}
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
            {pinned.pack === "fruits" ? (
              <FruitGridAvatar name={pinned.seedName ?? pinned.name} avatar={pinned.id} shape={effectiveShape}
                colors={colors} palette={palette} idPrefix="wf-pinned" size={80} title={`Pinned ${pinned.name}`} />
            ) : (
              <InspectorAvatar name={pinned.seedName ?? pinned.name} avatar={pinned.id} shape={effectiveShape}
                colors={colors} season={season} embedStyles={false} size={80} title={`Pinned ${pinned.name}`} />
            )}
            <button type="button" className="wf-inspector-compare-label" aria-label={`Unpin ${pinned.name}`} onClick={onUnpin}>
              Pinned <span aria-hidden="true">×</span>
            </button>
          </div>
        )}
        <div key={`${target.id}-${effectiveShape}-${colors}`} className="wf-inspector-hero">
          <AvatarComponent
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
                  <AvatarComponent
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
                  <AvatarComponent name={seed} avatar={target.id} embedStyles={false} shape={effectiveShape} colors={colors} season={season} size={px} motion="hover" role="presentation" tabIndex={-1} />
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
  target, accentHex, usesPaintedPalette, copiedSlot, onCopy, AvatarComponent, shape,
}: {
  target: InspectorTarget;
  accentHex: string;
  usesPaintedPalette: boolean;
  copiedSlot: CopySlot | null;
  onCopy: (slot: CopySlot, value: string) => void;
  AvatarComponent: ComponentType<AvatarProps>;
  shape: AvatarShape;
}) {
  return (
    <div className="wf-inspector-head">
      <div className="wf-inspector-breadcrumb">
        <span>{PACK_BY_ID[target.pack].label}</span>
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
          <span className="wf-inspector-color-swatch wf-inspector-color-swatch-static" title={target.pack === "planets" ? "Original planet palette" : target.pack === "petals" ? "Original flower colors" : target.pack === "fruits" ? "Original fruit colors" : "Bloom painted gradient palette"}>
            {isSeasonless(target.pack) ? (
              <AvatarComponent avatar={target.id} size={12} shape={target.pack === "fruits" ? shape : "circle"} motion="off" embedStyles={false} role="presentation" />
            ) : (
              <span className="wf-inspector-color-dot wf-inspector-color-dot-bloom" aria-hidden="true" />
            )}
            <span>{isSeasonless(target.pack) ? "Original" : "Painted"}</span>
          </span>
        ) : (
          <button
            type="button"
            className="wf-inspector-color-swatch"
            style={{ "--swatch-color": accentHex, "--swatch-ink": pickStampInk(accentHex) } as CSSProperties}
            data-copied={copiedSlot === "color" ? "true" : undefined}
            onClick={() => onCopy("color", accentHex)}
            title={copiedSlot === "color" ? `Copied ${accentHex}` : `Copy ${accentHex}`}
            aria-label={copiedSlot === "color" ? `Copied color ${accentHex}` : `Copy color ${accentHex}`}
          >
            <span className="wf-inspector-color-dot" aria-hidden="true" />
            <span className="wf-inspector-color-hex">{accentHex}</span>
            <span className="wf-inspector-color-result" aria-hidden="true" data-label="Copied">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path pathLength="1" d="m2 8 4 4 8-8" />
              </svg>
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
  pack, effectiveShape, palette, reaction, onSelectReaction,
}: {
  pack: AvatarPack;
  effectiveShape: AvatarShape;
  palette: PaletteSelection;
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
              <span>{palette !== "default" ? `${palette} (${LIBRARY_PALETTES[palette].length})` : pack === "bloom" ? "painted" : "default palette"}</span>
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

// The sheet moves independently of the scrim so both border rings stay opaque.
function attachDrawerMotion(panel: HTMLElement, scrim: HTMLElement, requestClose: (velocity: number) => void, onClose: () => void) {
  const layout = panel.querySelector<HTMLElement>(".wf-inspector-layout")!;
  const hiddenY = () => scrim.offsetHeight - panel.offsetTop;
  let travel = hiddenY();
  let offset = travel;
  let dismissing = false;
  const setMoving = (moving: boolean) => panel.toggleAttribute("data-drawer-moving", moving);
  let drag: {
    id: number; x: number; y: number; start: number; handle: boolean;
    moving: boolean; time: number; velocity: number;
  } | null = null;

  // The medium sheet in Skywt2003/rounded-drawer carries release velocity
  // into the same spring for both dismissal and snap-back.
  const spring = createSpringSystem({
    y: { stiffness: 400, damping: 42, mass: 1, precision: 0.5 },
  }, ({ y }) => {
    offset = y;
    panel.style.transform = `translateY(${y}px)`;
    scrim.style.opacity = String(1 - Math.max(0, Math.min(1, y / travel)));
    if (y === 0 && !drag?.moving && !dismissing) setMoving(false);
    if (dismissing && y >= travel) {
      dismissing = false;
      onClose();
    }
  });
  setMoving(true);
  spring.jump({ y: travel });
  spring.set("y", 0);

  function start(e: PointerEvent) {
    if (drag || dismissing || !e.isPrimary || e.button !== 0 || !(e.target instanceof Element)) return;
    if (e.target.closest("button, a, label, input, pre")) return;
    const handle = !!e.target.closest(".wf-inspector-drawer-handle-area");
    if (!handle && layout.scrollTop > 0) return;
    travel = hiddenY();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: offset, handle, moving: false, time: e.timeStamp, velocity: 0 };
    // Keep touch capture on its original target. Transferring it mid-swipe
    // fires lostpointercapture on the avatar and would cancel the drag.
    e.target.setPointerCapture(e.pointerId);
    if (handle) spring.stop();
  }

  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const dy = e.clientY - drag.y;
    if (!drag.moving && !drag.handle) {
      // Leave horizontal avatar browsing and upward content scrolling alone.
      const dx = Math.abs(e.clientX - drag.x);
      if (Math.max(dx, Math.abs(dy)) < 5) return;
      if (dy <= dx) { drag = null; return; }
      drag.start = offset;
      spring.stop();
    }
    if (!drag.moving) setMoving(true);
    drag.moving = true;
    const distance = drag.start + dy;
    const next = distance >= 0 ? distance : -Math.pow(-distance, 0.72);
    const dt = e.timeStamp - drag.time;
    drag.velocity = dt > 0 && dt <= 80 ? (next - offset) * 1000 / dt : 0;
    drag.time = e.timeStamp;
    spring.jump({ y: next });
  }

  function preventPan(e: TouchEvent) {
    if (drag?.moving && e.cancelable) e.preventDefault();
  }

  function end(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const { moving, handle, time, velocity } = drag;
    drag = null;
    if (!moving && !handle) return;
    const released = e.type === "pointerup" && moving;
    // Ignore momentum after a pause and bound spikes from coalesced moves.
    const speed = released && e.timeStamp - time <= 80 ? Math.max(-4000, Math.min(4000, velocity)) : 0;
    const threshold = Math.min(140, travel * 0.28);
    if (released && offset > 20 && (speed > 600 || (offset > threshold && speed > -600))) requestClose(speed);
    else if (offset === 0 && speed === 0) setMoving(false);
    else spring.set("y", 0, speed);
  }

  const events = new AbortController();
  const { signal } = events;
  panel.addEventListener("pointerdown", start, { signal });
  panel.addEventListener("pointermove", move, { signal });
  panel.addEventListener("touchmove", preventPan, { signal, passive: false });
  panel.addEventListener("pointerup", end, { signal });
  panel.addEventListener("pointercancel", end, { signal });
  panel.addEventListener("lostpointercapture", end, { signal });

  return {
    dismiss(velocity: number) {
      drag = null;
      travel = hiddenY();
      if (offset >= travel) return onClose();
      dismissing = true;
      setMoving(true);
      // Aim just beyond the edge to avoid waiting for the last pixels of spring decay.
      spring.set("y", travel + 32, velocity);
    },
    dispose() {
      events.abort();
      spring.stop();
      setMoving(false);
      panel.style.transform = "";
      scrim.style.opacity = "";
    },
  };
}

function AvatarInspectorDialog({
  target: initial, items, pinned, onPin, shape, palette, season: selectedSeason, onSeasonChange, tab, onTabChange, selectedSize, onSelectedSizeChange, surface, onSurfaceChange, isMobile, onClose, fruitRenderer,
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
  surface?: SurfaceMode;
  onSurfaceChange: (surface: SurfaceMode) => void;
  isMobile: boolean;
  onClose: () => void;
  fruitRenderer?: FruitRenderer | null;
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
  const supportsSeasons = !isSeasonless(target.pack);
  const season = supportsSeasons ? selectedSeason : undefined;
  const [showSeasons, setSeasonsOpen] = useState(false);
  const seasonsOpen = supportsSeasons && showSeasons;
  const seasonsButtonRef = useRef<HTMLButtonElement>(null);
  const surfaceIcon = useRef<SVGSVGElement>(null);
  const { resolvedTheme } = useTheme();
  const [copiedSlot, setCopiedSlot] = useState<CopySlot | null>(null);
  const [downloadPaper, setDownloadPaper] = useState<ReactNode>(null);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const copyRequest = useRef(0);
  const copyTimerRef = useRef<number | undefined>(undefined);
  const drawerRef = useRef<ReturnType<typeof attachDrawerMotion> | null>(null);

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

  const lastPosition = useRef(position);
  useLayoutEffect(() => {
    const direction = Math.sign(position - lastPosition.current);
    lastPosition.current = position;
    if (direction && !reducedMotion && panelRef.current) animateBrowse(panelRef.current, direction);
  }, [position, reducedMotion]);

  const step = useCallback((delta: number) => {
    if (closingRef.current || !delta) return;
    // Keep focus in the dialog when the preview is replaced or a thumbnail slides out.
    const panel = panelRef.current;
    if (panel && document.activeElement?.closest(".wf-inspector-hero-wrap, .wf-inspector-strip")) {
      panel.focus({ preventScroll: true });
    }
    setPosition((current) => current + delta);
    clearCopy();
    setReaction(null);
  }, [clearCopy]);
  const replay = () => setReactionTick((tick) => tick + 1);
  const selectReaction = useCallback((item: ProfileReaction) => {
    setReaction(item);
    setReactionTick((n) => n + 1);
  }, []);

  const effectiveShape = target.shapeOverride ?? shape;
  const colors = paletteColors(palette);
  const seed = target.seedName ?? target.name;
  const AvatarComponent = (target.pack === "fruits" && fruitRenderer ? fruitRenderer.Avatar : InspectorAvatar) as ComponentType<AvatarProps>;

  const edition = useAvatarSeason(season);
  const changeSeason = (value?: AvatarSeason) => { clearCopy(); onSeasonChange(value); };
  const resolved = useMemo(
    () => target.pack === "fruits" && fruitRenderer
      ? fruitRenderer.resolve({ name: seed, avatar: target.id, shape: effectiveShape, colors })
      : resolveAvatar({ name: seed, avatar: target.id, shape: effectiveShape, colors, season: edition }),
    [seed, target.id, effectiveShape, colors, edition, target.pack, fruitRenderer]
  );
  const snippet = useMemo(
    () => buildSnippet(target, tab, effectiveShape, palette, selectedSize, season),
    [target, tab, effectiveShape, palette, selectedSize, season]
  );
  const previousSize = useRef(selectedSize);
  useLayoutEffect(() => {
    const changed = previousSize.current !== selectedSize;
    previousSize.current = selectedSize;
    if (changed && panelRef.current && !reducedMotion) {
      return animateSnippetSize(panelRef.current, tab, selectedSize);
    }
  }, [selectedSize, tab, snippet, reducedMotion]);

  const requestClose = useCallback((velocity = 0) => {
    if (closingRef.current) return;
    closingRef.current = true;
    drawerRef.current?.dismiss(velocity);
    setClosing(true);
  }, []);

  useLayoutEffect(() => {
    if (!isMobile || reducedMotion || closingRef.current || !panelRef.current || !scrimRef.current) return;
    const drawer = attachDrawerMotion(panelRef.current, scrimRef.current, requestClose, onClose);
    drawerRef.current = drawer;
    return () => {
      drawer.dispose();
      drawerRef.current = null;
    };
  }, [isMobile, reducedMotion, requestClose, onClose]);

  useEffect(() => {
    if (!closing || drawerRef.current) return;
    const timer = window.setTimeout(onClose, reducedMotion ? 130 : 140);
    return () => window.clearTimeout(timer);
  }, [closing, isMobile, reducedMotion, onClose]);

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
      } else if (isMobile) requestClose();
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isMobile, onClose, requestClose, seasonsOpen]);

  useEffect(() => () => {
    copyRequest.current++;
    window.clearTimeout(copyTimerRef.current);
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
    const rawSvg = target.pack === "fruits" && fruitRenderer
      ? fruitRenderer.renderSvg({ name: seed, avatar: target.id, shape: effectiveShape, colors, size: 128, motion: "auto", title: target.name })
      : renderAvatarSvg({ name: seed, avatar: target.id, shape: effectiveShape, colors, season, size: 128, motion: "auto", title: target.name });
    void copyValue("svg", rawSvg);
  }, [seed, target.id, target.name, target.pack, effectiveShape, colors, season, copyValue, fruitRenderer]);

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
            <AvatarComponent avatar={target.id} name={seed} shape={effectiveShape} colors={colors} season={edition}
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

  const browse = useMemo(() => (
    <div className="wf-inspector-browse" role="group" aria-label={`Browse ${PACK_BY_ID[target.pack].label}`}>
      <button type="button" aria-label="Previous avatar" title="Previous (←)" onClick={() => step(-1)}><BrowseArrow /></button>
      <div className="wf-inspector-strip">
        <span className="wf-inspector-selection" aria-hidden="true" />
        {/* Two offscreen slots on either side cover the longest thumbnail jump. */}
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((delta) => {
          const item = items[(index + delta + items.length) % items.length];
          return (
            <button key={position + delta} type="button" aria-label={`Show ${item.name}`} title={item.name}
              inert={Math.abs(delta) > 2} style={{ "--offset": delta } as CSSProperties}
              aria-current={delta === 0 ? "true" : undefined} onClick={() => step(delta)}>
              <AvatarComponent avatar={item.id} name={initial.seedName ?? item.name} colors={colors} season={edition}
                shape={effectiveShape} size={22} motion="off" embedStyles={false} role="presentation" />
            </button>
          );
        })}
      </div>
      <button type="button" aria-label="Next avatar" title="Next (→)" onClick={() => step(1)}><BrowseArrow /></button>
    </div>
  ), [target.pack, step, items, index, position, initial.seedName, colors, edition, effectiveShape, AvatarComponent]);

  const accentHex = resolved.color.toUpperCase();
  const usesPaintedPalette = (target.pack === "bloom" || isSeasonless(target.pack)) && palette === "default";
  const download = {
    avatar: target.id, shape: effectiveShape, palette, season, download: true,
    name: palette !== "default" ? seed : target.seedName,
  };
  const svgDownloadHref = buildAvatarHref({ ...download, format: "svg", size: 128 });
  const pngDownloadHref = buildAvatarHref({ ...download, format: "png", size: 256 });
  const githubHref = `https://github.com/adityakodez/winkfold/blob/main/packages/avatars/assets/${target.pack}/animated/${target.slug}.svg`;

  const closeButton = (
    <button type="button" className="wf-inspector-close" onClick={() => requestClose()} aria-label="Close dialog">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M4.25 4.25 11.75 11.75M11.75 4.25 4.25 11.75" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
      </svg>
    </button>
  );

  const stageDark = (surface ?? resolvedTheme) === "dark";
  const surfaceButton = (
    <button type="button" className="wf-inspector-surface" data-surface-mode={stageDark ? "dark" : "light"}
      aria-label="Dark stage" aria-pressed={stageDark} title={stageDark ? "Switch stage to light" : "Switch stage to dark"}
      onClick={() => {
        if (surfaceIcon.current) animateThemeIcon(surfaceIcon.current, !stageDark);
        onSurfaceChange(stageDark ? "light" : "dark");
      }}>
      <ThemeIcon ref={surfaceIcon} dark={stageDark} />
    </button>
  );

  return (
    <div
      className="wf-inspector-backdrop"
      data-drawer={isMobile ? "true" : undefined}
      data-closing={closing ? "true" : undefined}
      role="presentation"
      onClick={(e) => { if (e.target === e.currentTarget) requestClose(); }}
    >
      {isMobile && <div ref={scrimRef} className="wf-inspector-scrim" aria-hidden="true" />}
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
        <div className="wf-inspector-layout" data-surface={surface}>
          {isMobile && (
            <div className="wf-inspector-drawer-handle-area" aria-hidden="true">
              <span className="wf-inspector-drawer-handle" />
            </div>
          )}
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
            reaction={reaction}
            reactionTick={reactionTick}
            isMobile={isMobile}
            selectedSize={selectedSize}
            onSelectedSizeChange={(size) => { clearCopy(); onSelectedSizeChange(size); }}
            pinned={pinned}
            palette={palette}
            onUnpin={() => {
              panelRef.current?.focus({ preventScroll: true });
              changePin(null);
            }}
            onStep={step}
            AvatarComponent={AvatarComponent}
          >
            {surfaceButton}
            {isMobile && closeButton}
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
              {supportsSeasons && <button type="button" className="wf-inspector-season-trigger" ref={seasonsButtonRef}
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
              </button>}
            </div>
          </InspectorStage>

          <div className="wf-inspector-main">
            {!isMobile && closeButton}

            <InspectorHeader
              target={target}
              shape={effectiveShape}
              accentHex={accentHex}
              usesPaintedPalette={usesPaintedPalette}
              copiedSlot={copiedSlot}
              onCopy={copyValue}
              AvatarComponent={AvatarComponent}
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
              reaction={reaction}
              onSelectReaction={selectReaction}
            />
          </div>
        </div>
        <span aria-hidden="true" className="wf-inspector-size-flight">{selectedSize}</span>
        {downloadPaper}
      </div>
    </div>
  );
}

export default function AvatarInspector({
  session, target, items, shape, palette, onClose, fruitRenderer,
}: {
  session: number;
  target: InspectorTarget | null;
  items: readonly InspectorTarget[];
  shape: AvatarShape;
  palette: PaletteSelection;
  onClose: () => void;
  fruitRenderer?: FruitRenderer | null;
}) {
  const isMobile = useMediaQuery("(max-width: 720px)");
  const [pinned, setPinned] = useState<InspectorTarget | null>(null);
  const [tab, setTab] = useState<ExportTab>("react");
  const [selectedSize, setSelectedSize] = useState<PreviewSize>(48);
  const [season, setSeason] = useState<AvatarSeason>();
  const [surface, setSurface] = useState<SurfaceMode>();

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
      fruitRenderer={fruitRenderer}
    />
  );
}

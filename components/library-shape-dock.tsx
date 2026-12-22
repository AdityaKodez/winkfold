"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEventHandler } from "react";
import type { AvatarPack, AvatarShape } from "@winkfold/avatars/core";
import { findAvatarPack } from "@/lib/avatar-packs";
import { updateLibrarySession, useLibraryDisplaySession } from "@/lib/library-session";
import { LIBRARY_PALETTES, type PaletteSelection } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";
import PackSponsorStrip from "./pack-sponsor-strip";

export const SHAPES: readonly { readonly id: AvatarShape; readonly label: string; readonly title: string; readonly tooltip: string }[] = [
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

export default function LibraryShapeDock({
  activePackId,
  packSponsors,
  paused = false,
}: {
  activePackId?: string;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
  paused?: boolean;
}) {
  const { palette, selectedShape, selectedPalette } = useLibraryDisplaySession();
  const [palettePhase, setPalettePhase] = useState<"closed" | "open" | "closing">("closed");
  const paletteOpen = palettePhase === "open";
  const dockRef = useRef<HTMLDivElement | null>(null);
  const paletteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const paletteCloseTimerRef = useRef<number | undefined>(undefined);
  const [trackedPause, setTrackedPause] = useState(paused);
  if (paused !== trackedPause) {
    setTrackedPause(paused);
    if (paused) setPalettePhase("closed");
  }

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

  useEffect(() => () => window.clearTimeout(paletteCloseTimerRef.current), []);

  useEffect(() => {
    if (!paletteOpen) return;
    const onOutside = (event: PointerEvent | FocusEvent) => {
      if (!(event.target instanceof Node && dockRef.current?.contains(event.target))) closePalette();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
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

  const activeShapeIndex = Math.max(0, SHAPES.findIndex((option) => option.id === selectedShape));
  const activePaletteIndex = PALETTE_OPTIONS.findIndex((option) => option.id === selectedPalette);
  const swatches = palette === "default" ? PALETTE_OPTIONS[0].swatches : LIBRARY_PALETTES[palette];

  return (
    <div ref={dockRef} className="wf-lib-shape-dock-wrap">
      <PackSponsorStrip activePack={activePackId ? findAvatarPack(activePackId) : undefined} packSponsors={packSponsors} paused={paused || paletteOpen} />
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
  );
}

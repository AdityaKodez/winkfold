"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEventHandler } from "react";
import type { AvatarPack, AvatarShape } from "@winkfold/avatars/core";
import { findAvatarPack } from "@/lib/avatar-packs";
import { updateLibrarySession, useLibraryDisplaySession } from "@/lib/library-session";
import { LIBRARY_PALETTES, type PaletteSelection } from "@/lib/library-palettes";
import type { Sponsor } from "@/lib/title-sponsor";
import { REDUCED_MOTION_QUERY } from "@/lib/motion";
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
          : shape === "squircle" ? <path d="M12 3C15.94 3 18.14 3 19.57 4.43C21 5.86 21 8.06 21 12C21 15.94 21 18.14 19.57 19.57C18.14 21 15.94 21 12 21C8.06 21 5.86 21 4.43 19.57C3 18.14 3 15.94 3 12C3 8.06 3 5.86 4.43 4.43C5.86 3 8.06 3 12 3Z" />
          : <rect x="3" y="3" width="18" height="18" rx={1.1} />}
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

// Opposite faces sum to seven. Each pip is a cell in a 3 × 3 grid.
const DIE_FACES = [
  [1, 3, 5, 7, 9], [1, 5, 9], [1, 9], [1, 3, 7, 9], [5], [1, 3, 4, 6, 7, 9],
];

// Quarter turns around X and Y, one resting orientation for each upper face.
const DIE_POSES = [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 0]];

function RollButton({ onRandom }: { onRandom: (button: HTMLButtonElement) => void }) {
  const turn = useRef(0);

  function roll(button: HTMLButtonElement) {
    button.focus({ preventScroll: true });
    const cube = button.querySelector<HTMLElement>(".wf-die");
    if (!cube || window.matchMedia(REDUCED_MOTION_QUERY).matches) return onRandom(button);
    if (cube.getAnimations().length) return;

    const next = (turn.current + 1 + Math.floor(Math.random() * 5)) % DIE_POSES.length;
    const [x, y] = DIE_POSES[turn.current];
    const [pitch, yaw] = DIE_POSES[next];
    const pose = (a: number, b: number) =>
      `rotateX(-26deg) rotateY(-35deg) rotateX(${a * 90}deg) rotateY(${b * 90}deg) scale3d(.5,.5,.5)`;

    // Spin through the apex while the vertical motion slows, then rock once on landing.
    const duration = 560;
    cube.animate([
      { translate: "0 0", easing: "cubic-bezier(.33,.67,.67,1)" },
      { translate: "0 -23px", offset: 0.36, easing: "cubic-bezier(.33,0,.67,.33)" },
      { translate: "0 1px", offset: 0.72, easing: "ease-out" },
      { translate: "0 -4px", offset: 0.85, easing: "ease-in" },
      { translate: "0 0" },
    ], { duration });
    const tumble = cube.animate([
      { transform: pose(x, y) },
      { transform: pose(pitch + 4.09, yaw + 4.06), offset: 0.72, easing: "ease-out" },
      { transform: pose(pitch + 3.95, yaw + 3.97), offset: 0.85, easing: "ease-in" },
      { transform: pose(pitch + 4, yaw + 4) },
    ], { duration });
    tumble.onfinish = () => {
      turn.current = next;
      cube.style.transform = pose(pitch, yaw);
      if (button.isConnected && button.matches(":focus")) onRandom(button);
    };
  }

  return (
    <button type="button" className="wf-lib-roll" title="Roll a random avatar" aria-label="Roll a random avatar"
      onClick={(event) => roll(event.currentTarget)}>
      <span className="wf-die" aria-hidden="true">
        {DIE_FACES.map((pips, face) => (
          <span className="wf-die-face" key={face}>
            {pips.map(cell => (
              <span key={cell} style={{ gridRow: Math.ceil(cell / 3), gridColumn: (cell - 1) % 3 + 1 }} />
            ))}
          </span>
        ))}
      </span>
    </button>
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
  onRandom,
}: {
  activePackId?: string;
  packSponsors: Partial<Record<AvatarPack, Sponsor>>;
  paused?: boolean;
  onRandom?: (button: HTMLButtonElement) => void;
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
    <div ref={dockRef} className="wf-lib-shape-dock-wrap" data-random={onRandom ? "true" : undefined}>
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
      {onRandom && <RollButton onRandom={onRandom} />}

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

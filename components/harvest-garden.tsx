"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ALL_AVATAR_ART as ALL_AVATARS, buildAvatarSvg, type AvatarShape } from "@winkfold/avatars/art";
import { paletteColors, type PaletteSelection } from "@/lib/library-palettes";
import { useReducedMotion } from "@/lib/motion";
import type { InspectorTarget, OpenInspector } from "./avatar-inspector";
import GardenIllustration from "./garden-illustration";

const GARDEN = "/library-kitchen-garden.svg";
const CROPS = [
  { id: "climbing-peas", x: 61, y: 62, rootX: 61 }, { id: "pea-pods", x: 136, y: 91, rootX: 123 },
  { id: "alpine-strawberries", x: 232, y: 104, rootX: 220 }, { id: "strawberry-runner", x: 316, y: 115, rootX: 295 },
];
const CARROTS = ["young", "tall", "little"] as const;

type Pull = { pointer: number; x: number; y: number; distance: number; moved: boolean };
type Harvest = { carrot: string; item: InspectorTarget; opener: HTMLButtonElement };

function randomIndex(previous: number) {
  // Skip the previous avatar without retrying random draws.
  const choices = ALL_AVATARS.length - (previous < 0 ? 0 : 1);
  const index = Math.floor(Math.random() * choices);
  return previous >= 0 && index >= previous ? index + 1 : index;
}

export default function HarvestGarden({ shape, palette, onInspect }: {
  shape: AvatarShape;
  palette: PaletteSelection;
  onInspect: OpenInspector;
}) {
  const reducedMotion = useReducedMotion();
  const pull = useRef<Pull | null>(null);
  const lastPick = useRef(-1);
  const [harvest, setHarvest] = useState<Harvest | null>(null);

  useEffect(() => {
    if (!harvest) return;
    const timer = window.setTimeout(() => {
      onInspect(harvest.item, harvest.opener);
      setHarvest(null);
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [harvest, onInspect]);

  function pick(carrot: string, opener: HTMLButtonElement) {
    if (harvest) return;
    lastPick.current = randomIndex(lastPick.current);
    const item = ALL_AVATARS[lastPick.current];
    if (reducedMotion) onInspect(item, opener);
    else setHarvest({ carrot, item, opener });
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (harvest || pull.current || !event.isPrimary || event.button !== 0) return;
    const button = event.currentTarget;
    button.focus({ preventScroll: true });
    button.setPointerCapture(event.pointerId);
    button.dataset.pulling = "true";
    pull.current = {
      pointer: event.pointerId, x: event.clientX, y: event.clientY,
      distance: Math.max(34, button.offsetWidth * 0.85), moved: false,
    };
  }

  function move(event: PointerEvent<HTMLButtonElement>, carrot: string) {
    const drag = pull.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 6) drag.moved = true;
    const progress = Math.max(0, (drag.y - event.clientY) / drag.distance);
    const button = event.currentTarget;
    const lean = Math.max(-9, Math.min(9, (event.clientX - drag.x) * 0.25));
    button.style.setProperty("--lean", `${lean}deg`);
    button.style.setProperty("--lift", `${-drag.distance * progress / (1 + progress)}px`);
    if (progress >= 1) {
      finish(event);
      pick(carrot, button);
    }
  }

  function finish(event: PointerEvent<HTMLButtonElement>) {
    const drag = pull.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    pull.current = null;
    const button = event.currentTarget;
    delete button.dataset.pulling;
    button.style.removeProperty("--lean");
    button.style.removeProperty("--lift");
  }

  return (
    <div className="wf-harvest" data-picked={harvest ? "true" : undefined}>
      <GardenIllustration source={GARDEN} viewBox="0 0 600 154" plants={CROPS} foreground="runners-and-snail" />
      <svg className="wf-harvest-hint" aria-hidden="true" viewBox="0 0 103 40" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <title>pull me</title>
        <g transform="rotate(-9 32 14) skewX(-9)">
          <path d="M6 10 5 27m1-12c4-8 10-7 8-1-1 3-5 6-8 5m12-9c-2 12 2 12 7 0-2 9-1 11 2 8"/>
          <path d="M30 15c7-7 5-16 3-11-3 6-6 21 2 14m2-3c7-7 6-16 3-11-3 7-5 21 3 13"/>
          <path d="m50 11-1 9c2-7 9-16 6-1 4-10 8-12 7-5q-1 9 3 4m2-2c9-2 7-9 3-6-6 5-4 15 5 7"/>
        </g>
        <path d="M77 10q20 2 20 25m-8-8 8 8 5-11" strokeWidth="1.6"/>
      </svg>
      <div className="wf-harvest-row">
        {CARROTS.map((carrot, i) => {
          const item = harvest?.carrot === carrot ? harvest.item : null;
          return (
            <button
              key={carrot}
              type="button"
              className="wf-harvest-carrot"
              aria-label={`Pull the ${carrot} carrot for a surprise avatar`}
              aria-haspopup="dialog"
              data-picked={item ? "true" : undefined}
              onPointerDown={start}
              onPointerMove={event => move(event, carrot)}
              onPointerUp={event => {
                const drag = pull.current;
                if (!drag || drag.pointer !== event.pointerId) return;
                finish(event);
                if (!drag.moved) pick(carrot, event.currentTarget);
              }}
              onLostPointerCapture={finish}
              onPointerCancel={finish}
              onClick={event => { if (event.detail === 0) pick(carrot, event.currentTarget); }}
              onKeyDown={event => { if (event.key === "Escape") setHarvest(null); }}
              onBlur={() => setHarvest(null)}
            >
              {/* Each hit area displays its own slice of the same 600-unit garden. */}
              <svg className="wf-harvest-root" viewBox={`${372 + i * 76} 0 76 154`} aria-hidden="true" fill="none">
                <use href={`${GARDEN}#${carrot}-carrot`} />
              </svg>
              {item && (() => {
                const built = buildAvatarSvg(
                  ALL_AVATARS,
                  { avatar: item.id, name: item.name, shape, colors: paletteColors(palette), size: 64, motion: "auto" },
                  undefined,
                  false
                );
                return (
                  <span className="wf-harvest-prize" aria-hidden="true">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox={built.viewBox} width={64} height={64} fill="none"
                      {...built.dataAttributes} role="presentation" className={built.rootClass}
                      dangerouslySetInnerHTML={{ __html: built.innerMarkup }} />
                  </span>
                );
              })()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

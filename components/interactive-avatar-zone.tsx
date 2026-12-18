"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  REACTION_CYCLE, REACTION_DURATIONS_MS, applyPointerTracking, resetPointerTracking,
} from "@winkfold/avatars/interact";

const TRACKED_PACKS = new Set(["blocks", "doodles", "bloom", "stamps", "pixels", "blots"]);

interface SvgState {
  popTimer?: number;
  reactionTimer?: number;
  reactionRaf?: number;
  cycleIndex: number;
}

const svgStates = new WeakMap<SVGSVGElement, SvgState>();

function getSvgState(svg: SVGSVGElement): SvgState {
  let state = svgStates.get(svg);
  if (!state) {
    state = { cycleIndex: 0 };
    svgStates.set(svg, state);
  }
  return state;
}

function triggerInteraction(svg: SVGSVGElement) {
  const pack = svg.getAttribute("data-wf-pack");
  if (!pack) return;
  const state = getSvgState(svg);
  if (pack === "profiles") {
    const next = REACTION_CYCLE[state.cycleIndex % REACTION_CYCLE.length];
    state.cycleIndex += 1;
    window.clearTimeout(state.reactionTimer);
    if (state.reactionRaf !== undefined) window.cancelAnimationFrame(state.reactionRaf);
    svg.removeAttribute("data-pa-reaction");
    state.reactionRaf = window.requestAnimationFrame(() => {
      state.reactionRaf = undefined;
      svg.setAttribute("data-pa-reaction", next);
      state.reactionTimer = window.setTimeout(() => {
        svg.removeAttribute("data-pa-reaction");
      }, REACTION_DURATIONS_MS[next]);
    });
    return;
  }
  svg.removeAttribute("data-wf-pop");
  void svg.getBoundingClientRect();
  svg.setAttribute("data-wf-pop", "true");
  window.clearTimeout(state.popTimer);
  state.popTimer = window.setTimeout(() => {
    svg.removeAttribute("data-wf-pop");
  }, 280);
}

function findInteractiveSvg(target: EventTarget | null, root: HTMLElement): SVGSVGElement | null {
  if (!(target instanceof Element)) return null;
  const svg = target.closest('svg[data-wf-interactive="true"]');
  return svg instanceof SVGSVGElement && root.contains(svg) ? svg : null;
}

export default function InteractiveAvatarZone({ children, className }: { children: ReactNode; className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let trackedSvg: SVGSVGElement | null = null;
    let trackedPack = "";

    const resetTracked = () => {
      if (trackedSvg) {
        resetPointerTracking(trackedSvg, trackedPack);
        trackedSvg = null;
        trackedPack = "";
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const svg = findInteractiveSvg(event.target, root);
      if (svg !== trackedSvg) resetTracked();
      if (!svg) return;
      const pack = svg.getAttribute("data-wf-pack") ?? "";
      if (!TRACKED_PACKS.has(pack)) return;
      trackedSvg = svg;
      trackedPack = pack;
      applyPointerTracking(svg, pack, event.clientX, event.clientY);
    };

    const onPointerOut = (event: PointerEvent) => {
      if (!trackedSvg) return;
      const related = event.relatedTarget;
      if (related instanceof Node && trackedSvg.contains(related)) return;
      resetTracked();
    };

    const onClick = (event: MouseEvent) => {
      const svg = findInteractiveSvg(event.target, root);
      if (svg) triggerInteraction(svg);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const svg = findInteractiveSvg(event.target, root);
      if (!svg) return;
      event.preventDefault();
      if (event.key === "Enter") triggerInteraction(svg);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " ") return;
      const svg = findInteractiveSvg(event.target, root);
      if (!svg) return;
      event.preventDefault();
      triggerInteraction(svg);
    };

    root.addEventListener("pointermove", onPointerMove, { passive: true });
    root.addEventListener("pointerout", onPointerOut, { passive: true });
    root.addEventListener("pointerleave", resetTracked, { passive: true });
    root.addEventListener("click", onClick);
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("keyup", onKeyUp);
    return () => {
      resetTracked();
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerout", onPointerOut);
      root.removeEventListener("pointerleave", resetTracked);
      root.removeEventListener("click", onClick);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  return <div ref={rootRef} className={className} style={className ? undefined : { display: "contents" }}>{children}</div>;
}

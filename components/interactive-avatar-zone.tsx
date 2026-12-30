"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  REACTION_CYCLE, REACTION_DURATIONS_MS, applyPointerTracking, resetPointerTracking,
} from "@winkfold/avatars/interact";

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

function triggerInteraction(svg: SVGSVGElement, matchAvatarBehavior: boolean, hover = false) {
  const pack = svg.getAttribute("data-wf-pack");
  if (!pack) return;
  const state = getSvgState(svg);
  if (pack === "profiles") {
    const next = hover ? "delight" : REACTION_CYCLE[state.cycleIndex++ % REACTION_CYCLE.length];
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
  if (matchAvatarBehavior && (svg.dataset.wfMotion === "off" ||
    (svg.dataset.wfMotion !== "always" && window.matchMedia("(prefers-reduced-motion: reduce)").matches))) return;
  svg.removeAttribute("data-wf-pop");
  void svg.getBoundingClientRect();
  svg.setAttribute("data-wf-pop", "true");
  window.clearTimeout(state.popTimer);
  state.popTimer = window.setTimeout(() => {
    svg.removeAttribute("data-wf-pop");
  }, pack === "fruits" ? 650 : matchAvatarBehavior ? 350 : 280);
}

function findInteractiveSvg(target: EventTarget | null, root: HTMLElement, selector: string): SVGSVGElement | null {
  if (!(target instanceof Element)) return null;
  const svg = target.closest(selector);
  return svg instanceof SVGSVGElement && root.contains(svg) ? svg : null;
}

export default function InteractiveAvatarZone({
  children, className, selector = 'svg[data-wf-interactive="true"]', matchAvatarBehavior = false,
}: { children: ReactNode; className?: string; selector?: string; matchAvatarBehavior?: boolean }) {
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
      const svg = findInteractiveSvg(event.target, root, selector);
      if (svg !== trackedSvg) resetTracked();
      if (!svg) return;
      const pack = svg.getAttribute("data-wf-pack") ?? "";
      if (!pack || pack === "profiles") return;
      trackedSvg = svg;
      trackedPack = pack;
      applyPointerTracking(svg, pack, event.clientX, event.clientY);
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const svg = findInteractiveSvg(event.target, root, selector);
      if (!svg || svg.dataset.wfPack !== "profiles" || svg.hasAttribute("data-pa-reaction")) return;
      if (event.relatedTarget instanceof Node && svg.contains(event.relatedTarget)) return;
      triggerInteraction(svg, true, true);
    };

    const onPointerOut = (event: PointerEvent) => {
      if (!trackedSvg) return;
      const related = event.relatedTarget;
      if (related instanceof Node && trackedSvg.contains(related)) return;
      resetTracked();
    };

    const onClick = (event: MouseEvent) => {
      const svg = findInteractiveSvg(event.target, root, selector);
      if (svg) triggerInteraction(svg, matchAvatarBehavior);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const svg = findInteractiveSvg(event.target, root, selector);
      if (!svg) return;
      event.preventDefault();
      if (event.key === "Enter" && (!matchAvatarBehavior || !event.repeat)) triggerInteraction(svg, matchAvatarBehavior);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " ") return;
      const svg = findInteractiveSvg(event.target, root, selector);
      if (!svg) return;
      event.preventDefault();
      triggerInteraction(svg, matchAvatarBehavior);
    };

    root.addEventListener("pointermove", onPointerMove, { passive: true });
    if (matchAvatarBehavior) root.addEventListener("pointerover", onPointerOver, { passive: true });
    root.addEventListener("pointerout", onPointerOut, { passive: true });
    root.addEventListener("pointerleave", resetTracked, { passive: true });
    root.addEventListener("click", onClick);
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("keyup", onKeyUp);
    return () => {
      resetTracked();
      root.removeEventListener("pointermove", onPointerMove);
      if (matchAvatarBehavior) root.removeEventListener("pointerover", onPointerOver);
      root.removeEventListener("pointerout", onPointerOut);
      root.removeEventListener("pointerleave", resetTracked);
      root.removeEventListener("click", onClick);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("keyup", onKeyUp);
    };
  }, [matchAvatarBehavior, selector]);

  return <div ref={rootRef} className={className} style={className ? undefined : { display: "contents" }}>{children}</div>;
}

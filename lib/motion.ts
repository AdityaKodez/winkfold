"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { copyText } from "./clipboard";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    useCallback(
      (cb: () => void) => {
        const media = window.matchMedia(query);
        media.addEventListener("change", cb);
        return () => media.removeEventListener("change", cb);
      },
      [query]
    ),
    () => window.matchMedia(query).matches,
    () => false
  );
}

export const useReducedMotion = () => useMediaQuery(REDUCED_MOTION_QUERY);

export function useFlipIndicator(dep: unknown, reducedMotion: boolean) {
  const pillRef = useRef<HTMLSpanElement>(null);
  const prevRef = useRef<{ left: number; width: number } | null>(null);
  const animRef = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const pill = pillRef.current;
    if (!pill) {
      animRef.current?.cancel();
      animRef.current = null;
      prevRef.current = null;
      return;
    }
    const visualPrev = animRef.current ? pill.getBoundingClientRect() : null;
    animRef.current?.cancel();
    animRef.current = null;

    const rect = pill.getBoundingClientRect();
    const prev = visualPrev && visualPrev.width > 0
      ? { left: visualPrev.left, width: visualPrev.width }
      : prevRef.current;
    prevRef.current = { left: rect.left, width: rect.width };
    if (!prev || reducedMotion || rect.width <= 0) return;
    const dx = prev.left - rect.left;
    const sx = prev.width / rect.width;
    if (Math.abs(dx) < 0.5 && Math.abs(sx - 1) < 0.01) return;
    pill.style.transformOrigin = "left center";
    const anim = pill.animate(
      [{ transform: `translateX(${dx}px) scaleX(${sx})` }, { transform: "translateX(0) scaleX(1)" }],
      { duration: 200, easing: "cubic-bezier(0.77, 0, 0.175, 1)" }
    );
    animRef.current = anim;
    anim.onfinish = () => { if (animRef.current === anim) animRef.current = null; };
    anim.oncancel = () => { if (animRef.current === anim) animRef.current = null; };
  }, [dep, reducedMotion]);

  return pillRef;
}

export function useCopied(durationMs = 1600) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const copy = useCallback(async (text: string) => {
    try {
      await copyText(text);
      setCopied(true);
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), durationMs);
    } catch {
      setCopied(false);
    }
  }, [durationMs]);

  return { copied, copy };
}

export interface SpringSpec {
  stiffness: number;
  damping: number;
  mass: number;
  initial?: number;
  precision?: number;
}

export function createSpringSystem<K extends string>(
  specs: Record<K, SpringSpec>,
  onFrame: (values: Record<K, number>) => void
) {
  const keys = Object.keys(specs) as K[];
  const count = keys.length;
  const keyIndex = new Map<K, number>();
  const values = {} as Record<K, number>;
  const pos = new Float64Array(count);
  const tgt = new Float64Array(count);
  const vel = new Float64Array(count);
  const stiff = new Float64Array(count);
  const damp = new Float64Array(count);
  const invMass = new Float64Array(count);
  const prec = new Float64Array(count);

  for (let i = 0; i < count; i++) {
    const k = keys[i];
    const spec = specs[k];
    const init = spec.initial ?? 0;
    keyIndex.set(k, i);
    pos[i] = init;
    tgt[i] = init;
    stiff[i] = spec.stiffness;
    damp[i] = spec.damping;
    invMass[i] = 1 / spec.mass;
    prec[i] = spec.precision ?? 0.005;
    values[k] = init;
  }

  let frame = 0;
  let lastTime = 0;

  function tick(now: number) {
    frame = 0;
    const totalDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const steps = Math.max(1, Math.ceil(totalDt / 0.004));
    const dt = totalDt / steps;
    let moving = false;

    for (let i = 0; i < count; i++) {
      let x = pos[i];
      let v = vel[i];
      const target = tgt[i];
      const p = prec[i];
      if (x === target && v === 0) continue;
      const kVal = stiff[i];
      const dVal = damp[i];
      const im = invMass[i];
      for (let s = 0; s < steps; s++) {
        v += (-kVal * (x - target) - dVal * v) * im * dt;
        x += v * dt;
      }
      if (Math.abs(x - target) < p && Math.abs(v) < p) { x = target; v = 0; }
      else moving = true;
      pos[i] = x;
      vel[i] = v;
      values[keys[i]] = x;
    }

    onFrame(values);
    if (moving) frame = window.requestAnimationFrame(tick);
  }

  function start() {
    if (!frame) { lastTime = performance.now(); frame = window.requestAnimationFrame(tick); }
  }

  return {
    set(key: K, target: number) {
      const i = keyIndex.get(key);
      if (i === undefined || (tgt[i] === target && pos[i] === target && vel[i] === 0)) return;
      tgt[i] = target;
      start();
    },
    jump(next: Partial<Record<K, number>>) {
      for (const k in next) {
        const v = next[k];
        const i = keyIndex.get(k);
        if (v !== undefined && i !== undefined) { pos[i] = tgt[i] = v; vel[i] = 0; values[k] = v; }
      }
      onFrame(values);
    },
    stop() {
      if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
    },
  };
}

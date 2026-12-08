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

  useLayoutEffect(() => {
    const pill = pillRef.current;
    if (!pill) { prevRef.current = null; return; }
    const rect = pill.getBoundingClientRect();
    const prev = prevRef.current;
    prevRef.current = { left: rect.left, width: rect.width };
    if (!prev || reducedMotion || rect.width <= 0) return;
    const dx = prev.left - rect.left;
    const sx = prev.width / rect.width;
    if (Math.abs(dx) < 0.5 && Math.abs(sx - 1) < 0.01) return;
    pill.style.transformOrigin = "left center";
    pill.animate(
      [{ transform: `translateX(${dx}px) scaleX(${sx})` }, { transform: "translateX(0) scaleX(1)" }],
      { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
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
  const values = {} as Record<K, number>;
  const targets = {} as Record<K, number>;
  const velocities = {} as Record<K, number>;
  for (const k of keys) {
    const init = specs[k].initial ?? 0;
    values[k] = targets[k] = init;
    velocities[k] = 0;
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

    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const { stiffness, damping, mass, precision = 0.005 } = specs[k];
      let x = values[k], v = velocities[k];
      const target = targets[k];
      for (let s = 0; s < steps; s++) {
        v += ((-stiffness * (x - target) - damping * v) / mass) * dt;
        x += v * dt;
      }
      if (Math.abs(x - target) < precision && Math.abs(v) < precision) { x = target; v = 0; }
      else moving = true;
      values[k] = x;
      velocities[k] = v;
    }

    onFrame(values);
    if (moving) frame = window.requestAnimationFrame(tick);
  }

  function start() {
    if (!frame) { lastTime = performance.now(); frame = window.requestAnimationFrame(tick); }
  }

  return {
    set(key: K, target: number) {
      if (targets[key] === target && values[key] === target && velocities[key] === 0) return;
      targets[key] = target;
      start();
    },
    jump(next: Partial<Record<K, number>>) {
      for (const k in next) {
        const v = next[k];
        if (v !== undefined) { values[k] = targets[k] = v; velocities[k] = 0; }
      }
      onFrame(values);
    },
    stop() {
      if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
    },
  };
}

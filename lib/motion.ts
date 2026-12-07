"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void) {
  const media = window.matchMedia(REDUCED_MOTION_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  );
}

export function useCopied(durationMs = 1600) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setCopied(false), durationMs);
      } catch {
        setCopied(false);
      }
    },
    [durationMs]
  );

  return { copied, copy };
}

export interface SpringSpec {
  stiffness: number;
  damping: number;
  mass: number;
  initial?: number;
  precision?: number;
}

/**
 * Lightweight physics spring runner driving arbitrary channels on a single
 * self-sleeping requestAnimationFrame loop (zero React re-renders).
 */
export function createSpringSystem<K extends string>(
  specs: Record<K, SpringSpec>,
  onFrame: (values: Record<K, number>) => void
) {
  const keys = Object.keys(specs) as K[];
  const values = {} as Record<K, number>;
  const targets = {} as Record<K, number>;
  const velocities = {} as Record<K, number>;
  for (const k of keys) {
    const v = specs[k].initial ?? 0;
    values[k] = v;
    targets[k] = v;
    velocities[k] = 0;
  }

  let frame = 0;
  let lastTime = 0;

  function tick(now: number) {
    frame = 0;
    const totalDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    // Substep at <= 4ms for unconditional numerical stability on stiff springs.
    const steps = Math.max(1, Math.ceil(totalDt / 0.004));
    const dt = totalDt / steps;

    let moving = false;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const { stiffness, damping, mass, precision = 0.005 } = specs[k];
      let x = values[k];
      let v = velocities[k];
      const target = targets[k];

      for (let s = 0; s < steps; s++) {
        const accel = (-stiffness * (x - target) - damping * v) / mass;
        v += accel * dt;
        x += v * dt;
      }

      if (Math.abs(x - target) < precision && Math.abs(v) < precision) {
        x = target;
        v = 0;
      } else {
        moving = true;
      }
      values[k] = x;
      velocities[k] = v;
    }

    onFrame(values);
    if (moving) frame = window.requestAnimationFrame(tick);
  }

  function start() {
    if (!frame) {
      lastTime = performance.now();
      frame = window.requestAnimationFrame(tick);
    }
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
        if (v === undefined) continue;
        values[k] = v;
        targets[k] = v;
        velocities[k] = 0;
      }
      onFrame(values);
    },
    stop() {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
    },
  };
}

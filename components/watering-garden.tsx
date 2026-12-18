"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useReducedMotion } from "@/lib/motion";
import GardenIllustration, {
  type GardenIllustrationHandle,
  type GardenPlant,
  type GardenPlantBoost,
} from "./garden-illustration";
import "./watering-garden.css";

const VIEW_X = 0;
const VIEW_Y = -10;
const VIEW_W = 600;
const VIEW_H = 161;
const GROUND_Y = VIEW_Y + VIEW_H; // 151

const REST_X = 548;
const REST_Y = 20;
const CAN_WIDTH_VB = 81; // 13.5% of 600
const CAN_SVG_W = 96;
const SPOUT_LOCAL_DX = (-39 * CAN_WIDTH_VB) / CAN_SVG_W;
const SPOUT_LOCAL_DY = (-14 * CAN_WIDTH_VB) / CAN_SVG_W;

const BLOOM_DURATION_MS = 8500;
const BLOOM_FADE_MS = 360;
const SWEEP_DURATION_MS = 3200;
const DROPLET_POOL = 38;
const SPLASH_POOL = 16;

type FlowerBloomConfig = {
  readonly size: number;
  readonly boost: number;
  readonly lean: number;
  readonly noteHz: number;
};

const FLOWER_BLOOMS: Readonly<Record<string, FlowerBloomConfig>> = {
  "blush-spray": { size: 31, boost: 0.15, lean: -2.2, noteHz: 523.25 },
  "golden-spray": { size: 28, boost: 0.17, lean: 2.5, noteHz: 587.33 },
  "blue-star": { size: 38, boost: 0.18, lean: -1.8, noteHz: 659.25 },
  "coral-poppy": { size: 35, boost: 0.19, lean: 2.4, noteHz: 783.99 },
  "periwinkle-daisy": { size: 38, boost: 0.18, lean: -2.0, noteHz: 880.0 },
  "little-buttercup": { size: 30, boost: 0.16, lean: 2.8, noteHz: 659.25 },
  "tall-buttercup": { size: 40, boost: 0.17, lean: -1.6, noteHz: 783.99 },
  "field-buttercup": { size: 29, boost: 0.17, lean: 2.2, noteHz: 880.0 },
  "lavender-buds": { size: 28, boost: 0.16, lean: -2.4, noteHz: 987.77 },
  "cornflower": { size: 38, boost: 0.18, lean: 1.8, noteHz: 1046.5 },
  "orange-cup": { size: 35, boost: 0.17, lean: -2.0, noteHz: 1174.66 },
};

const FALLBACK_BLOOM: FlowerBloomConfig = {
  size: 34,
  boost: 0.17,
  lean: 0,
  noteHz: 659.25,
};

interface Droplet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  alpha: number;
}

interface Splash {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface BloomEntry {
  key: number;
  fading: boolean;
  wave: boolean;
}

interface DragState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  offsetX: number;
  offsetY: number;
  moved: boolean;
  lastVx: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

function easeInOutQuad(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
}

function toLeftPct(vbX: number) {
  return `${((vbX - VIEW_X) / VIEW_W) * 100}%`;
}

function toTopPct(vbY: number) {
  return `${((vbY - VIEW_Y) / VIEW_H) * 100}%`;
}

export default function WateringGarden({
  source,
  plants,
  viewBox = "0 -10 600 161",
}: {
  source: string;
  plants: readonly GardenPlant[];
  viewBox?: string;
}) {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const gardenRef = useRef<GardenIllustrationHandle>(null);
  const canBtnRef = useRef<HTMLButtonElement>(null);
  const dropletPathsRef = useRef<(SVGPathElement | null)[]>([]);
  const splashCirclesRef = useRef<(SVGCircleElement | null)[]>([]);

  const [hasInteracted, setHasInteracted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isSweeping, setIsSweeping] = useState(false);
  const [isResting, setIsResting] = useState(true);
  const [blooms, setBlooms] = useState<Record<string, BloomEntry>>({});
  const [waveBoosts, setWaveBoosts] = useState<Record<string, number>>({});
  const [announcement, setAnnouncement] = useState("");

  // Physics & animation refs (mutated inside rAF to keep 60fps with zero React churn)
  const canPosRef = useRef({ x: REST_X, y: REST_Y, tilt: 0, targetX: REST_X, targetY: REST_Y, targetTilt: 0 });
  const dragRef = useRef<DragState | null>(null);
  const sweepRef = useRef<{ active: boolean; startTime: number }>({ active: false, startTime: 0 });
  const rafRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);
  const emitCarryRef = useRef<number>(0);
  const bloomKeyRef = useRef<number>(1);
  const bloomExpiryRef = useRef<Map<string, number>>(new Map());
  const expiryIntervalRef = useRef<number | undefined>(undefined);
  const fadeTimersRef = useRef<Map<string, number>>(new Map());
  const waveTimersRef = useRef<number[]>([]);
  const fullGardenArmedRef = useRef<boolean>(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastPlinkRef = useRef<number>(0);

  const dropletsRef = useRef<Droplet[]>(
    Array.from({ length: DROPLET_POOL }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, scale: 1, alpha: 0,
    }))
  );
  const splashesRef = useRef<Splash[]>(
    Array.from({ length: SPLASH_POOL }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.3,
    }))
  );

  const plantsSortedByX = useMemo(
    () => [...plants].sort((a, b) => a.x - b.x),
    [plants]
  );

  const getAudioContext = useCallback(() => {
    if (typeof window === "undefined") return null;
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      if (audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playDropletPlink = useCallback(() => {
    const now = performance.now();
    if (now - lastPlinkRef.current < 150) return;
    lastPlinkRef.current = now;
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== "running") return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const baseFreq = 640 + Math.random() * 240;
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, t + 0.045);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.015, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    } catch {
      // Silently ignore audio errors
    }
  }, [getAudioContext]);

  const playBloomChime = useCallback((freq: number) => {
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== "running") return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.028, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    } catch {
      // Silently ignore audio errors
    }
  }, [getAudioContext]);

  const playCelebrationChord = useCallback(() => {
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== "running") return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const t = ctx.currentTime + idx * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.024, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch {
      // Silently ignore audio errors
    }
  }, [getAudioContext]);

  const clearWaveTimers = useCallback(() => {
    for (const id of waveTimersRef.current) window.clearTimeout(id);
    waveTimersRef.current = [];
  }, []);

  const triggerCelebrationWave = useCallback(() => {
    clearWaveTimers();
    setAnnouncement("All wildflowers are blooming!");
    playCelebrationChord();
    if (reducedMotion) return;

    plantsSortedByX.forEach((plant, idx) => {
      const startTimer = window.setTimeout(() => {
        setBlooms((prev) => {
          const cur = prev[plant.id];
          if (!cur || cur.fading) return prev;
          return { ...prev, [plant.id]: { ...cur, wave: true } };
        });
        setWaveBoosts((prev) => ({ ...prev, [plant.id]: 0.085 }));
      }, idx * 55);

      const endTimer = window.setTimeout(() => {
        setBlooms((prev) => {
          const cur = prev[plant.id];
          if (!cur) return prev;
          return { ...prev, [plant.id]: { ...cur, wave: false } };
        });
        setWaveBoosts((prev) => {
          if (!(plant.id in prev)) return prev;
          const next = { ...prev };
          delete next[plant.id];
          return next;
        });
      }, idx * 55 + 560);

      waveTimersRef.current.push(startTimer, endTimer);
    });
  }, [clearWaveTimers, plantsSortedByX, playCelebrationChord, reducedMotion]);

  const ensureExpiryPolling = useCallback(() => {
    if (expiryIntervalRef.current !== undefined) return;
    expiryIntervalRef.current = window.setInterval(() => {
      const now = performance.now();
      const expiry = bloomExpiryRef.current;
      if (expiry.size === 0) {
        window.clearInterval(expiryIntervalRef.current);
        expiryIntervalRef.current = undefined;
        return;
      }

      const expiredIds: string[] = [];
      expiry.forEach((until, id) => {
        if (now >= until) expiredIds.push(id);
      });
      if (expiredIds.length === 0) return;

      for (const id of expiredIds) {
        expiry.delete(id);
        setBlooms((prev) => {
          const cur = prev[id];
          if (!cur) return prev;
          return { ...prev, [id]: { ...cur, fading: true, wave: false } };
        });
        const fadeTimer = window.setTimeout(() => {
          fadeTimersRef.current.delete(id);
          setBlooms((prev) => {
            if (!prev[id]?.fading) return prev;
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }, BLOOM_FADE_MS);
        fadeTimersRef.current.set(id, fadeTimer);
      }

      if (expiry.size < plants.length) {
        fullGardenArmedRef.current = true;
      }
      if (expiry.size === 0) {
        window.clearInterval(expiryIntervalRef.current);
        expiryIntervalRef.current = undefined;
      }
    }, 300);
  }, [plants.length]);

  const waterFlower = useCallback((plantId: string) => {
    const now = performance.now();
    const expiry = bloomExpiryRef.current;
    const wasActive = expiry.has(plantId);
    expiry.set(plantId, now + BLOOM_DURATION_MS);
    ensureExpiryPolling();

    const existingFade = fadeTimersRef.current.get(plantId);
    if (existingFade !== undefined) {
      window.clearTimeout(existingFade);
      fadeTimersRef.current.delete(plantId);
    }

    if (!wasActive) {
      const cfg = FLOWER_BLOOMS[plantId] ?? FALLBACK_BLOOM;
      playBloomChime(cfg.noteHz);
      const nextKey = bloomKeyRef.current++;
      setBlooms((prev) => ({
        ...prev,
        [plantId]: { key: nextKey, fading: false, wave: false },
      }));

      if (expiry.size >= plants.length && fullGardenArmedRef.current) {
        fullGardenArmedRef.current = false;
        triggerCelebrationWave();
      }
    } else {
      setBlooms((prev) => {
        const cur = prev[plantId];
        if (!cur || !cur.fading) return prev;
        return { ...prev, [plantId]: { ...cur, fading: false } };
      });
    }
  }, [ensureExpiryPolling, plants.length, playBloomChime, triggerCelebrationWave]);

  useEffect(() => {
    const fadeTimers = fadeTimersRef.current;
    return () => {
      window.clearInterval(expiryIntervalRef.current);
      expiryIntervalRef.current = undefined;
      fadeTimers.forEach((timerId) => window.clearTimeout(timerId));
      fadeTimers.clear();
    };
  }, []);

  useEffect(() => () => {
    clearWaveTimers();
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
  }, [clearWaveTimers]);

  const applyCanDomTransform = useCallback((x: number, y: number, tilt: number) => {
    const btn = canBtnRef.current;
    if (!btn) return;
    btn.style.left = toLeftPct(x);
    btn.style.top = toTopPct(y);
    btn.style.transform = `translate(-50%, -50%) rotate(${tilt.toFixed(2)}deg)`;
  }, []);

  const spawnSplash = useCallback((x: number, y: number) => {
    const pool = splashesRef.current;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < 2; i++) {
      if (!pool[i].active) {
        const angle = -Math.PI * (0.2 + Math.random() * 0.6);
        const speed = 22 + Math.random() * 26;
        pool[i] = {
          active: true,
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 12,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.14,
        };
        spawned++;
      }
    }
  }, []);

  const emitDroplets = useCallback((canX: number, canY: number, tiltDeg: number, count: number) => {
    const theta = (tiltDeg * Math.PI) / 180;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const tipX = canX + SPOUT_LOCAL_DX * cos - SPOUT_LOCAL_DY * sin;
    const tipY = canY + SPOUT_LOCAL_DX * sin + SPOUT_LOCAL_DY * cos;

    const pool = dropletsRef.current;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < count; i++) {
      if (!pool[i].active) {
        const lane = (spawned % 3) - 1; // -1, 0, +1 across rose nozzle
        const jitterX = (Math.random() - 0.5) * 4.5 + lane * 2.6;
        const jitterY = (Math.random() - 0.5) * 3.5 + lane * 2.2;
        const speedSpread = 0.85 + Math.random() * 0.35;
        pool[i] = {
          active: true,
          x: tipX + jitterX,
          y: tipY + jitterY,
          vx: (-42 - lane * 8) * speedSpread + (Math.random() - 0.5) * 14,
          vy: (24 + Math.random() * 24) * speedSpread,
          scale: 0.82 + Math.random() * 0.36,
          alpha: 0.92,
        };
        spawned++;
      }
    }
    if (spawned > 0) playDropletPlink();
    return { tipX, tipY };
  }, [playDropletPlink]);

  const stepRef = useRef<(now: number) => void>(() => {});

  const ensureLoop = useCallback(() => {
    if (rafRef.current) return;
    lastFrameRef.current = performance.now();
    const tick = (now: number) => {
      rafRef.current = 0;
      stepRef.current(now);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    stepRef.current = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const can = canPosRef.current;
      const sweep = sweepRef.current;
      const drag = dragRef.current;
      let isPouring = false;

      if (sweep.active) {
        const elapsed = now - sweep.startTime;
        const t = clamp(elapsed / SWEEP_DURATION_MS, 0, 1);

        if (t < 0.1) {
          // Lift gracefully from perch to top-right over orange-cup
          const p = easeOutCubic(t / 0.1);
          can.x = REST_X + (600 - REST_X) * p;
          can.y = REST_Y + (-8 - REST_Y) * p;
          can.tilt = -32 * p;
          if (p > 0.65) isPouring = true;
        } else if (t < 0.84) {
          // Sweep smoothly right-to-left across all 11 wildflowers
          const s = (t - 0.1) / 0.74;
          const easedS = easeInOutQuad(s);
          can.x = 600 - (600 - 78) * easedS;
          // Gentle wave hovering nicely above tall blooms & dipping near low clusters
          const waveY = Math.sin(s * Math.PI * 4) * 4;
          const leftLift = s > 0.7 ? -20 * easeOutCubic((s - 0.7) / 0.3) : 0;
          can.y = -8 + waveY + leftLift;
          can.tilt = -32 - Math.sin(s * Math.PI * 2.5) * 3.5;
          isPouring = true;
        } else {
          // Right the can and glide neatly back to its resting perch
          const r = easeInOutQuad((t - 0.84) / 0.16);
          const startX = 78;
          const startY = -28;
          can.x = startX + (REST_X - startX) * r;
          can.y = startY + (REST_Y - startY) * r - Math.sin(r * Math.PI) * 22;
          can.tilt = -32 * (1 - r);
        }

        can.targetX = can.x;
        can.targetY = can.y;
        can.targetTilt = can.tilt;

        if (t >= 1) {
          sweep.active = false;
          can.x = can.targetX = REST_X;
          can.y = can.targetY = REST_Y;
          can.tilt = can.targetTilt = 0;
          setIsSweeping(false);
          setIsResting(true);
        }
      } else if (drag && drag.moved) {
        // Smooth follow while dragging
        const follow = 1 - Math.exp(-26 * dt);
        can.x += (can.targetX - can.x) * follow;
        can.y += (can.targetY - can.y) * follow;
        const overGarden = can.x < 595 && can.y < 118;
        const velocityTilt = clamp(-drag.lastVx * 0.04, -5, 5);
        can.targetTilt = overGarden ? clamp(-32 + velocityTilt, -38, -28) : -12;
        can.tilt += (can.targetTilt - can.tilt) * (1 - Math.exp(-16 * dt));
        drag.lastVx *= 0.82;
        isPouring = overGarden;
      } else {
        // Spring back smoothly to resting perch
        const ret = 1 - Math.exp(-12 * dt);
        can.x += (REST_X - can.x) * ret;
        can.y += (REST_Y - can.y) * ret;
        can.tilt += (0 - can.tilt) * ret;
        if (Math.hypot(can.x - REST_X, can.y - REST_Y) < 0.35 && Math.abs(can.tilt) < 0.2) {
          can.x = REST_X;
          can.y = REST_Y;
          can.tilt = 0;
        }
      }

      applyCanDomTransform(can.x, can.y, can.tilt);

      // Emit water droplets while pouring
      if (isPouring) {
        emitCarryRef.current += dt * 44; // ~44 droplets/sec for lush continuous stream
        const toEmit = Math.floor(emitCarryRef.current);
        if (toEmit > 0) {
          emitCarryRef.current -= toEmit;
          const tip = emitDroplets(can.x, can.y, can.tilt, Math.min(toEmit, 4));
          gardenRef.current?.setPourPoint({ x: tip.tipX - 14, y: Math.max(20, tip.tipY + 34) });
        }
      } else {
        emitCarryRef.current = 0;
        gardenRef.current?.setPourPoint(null);
      }

      // Advance droplet physics & flower hit detection
      const droplets = dropletsRef.current;
      let anyParticleActive = false;
      for (let i = 0; i < droplets.length; i++) {
        const d = droplets[i];
        const pathEl = dropletPathsRef.current[i];
        if (!d.active) {
          if (pathEl && pathEl.style.opacity !== "0") pathEl.style.opacity = "0";
          continue;
        }

        d.vy += 350 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        // Check collision with wildflowers
        let hit = false;
        for (let pIdx = 0; pIdx < plants.length; pIdx++) {
          const plant = plants[pIdx];
          const dx = d.x - plant.x;
          const dy = d.y - plant.y;
          if (Math.abs(dx) < 30 && dy > -22 && dy < 24) {
            waterFlower(plant.id);
            if (Math.random() < 0.38) {
              spawnSplash(d.x, d.y);
              hit = true;
            }
            break;
          }
        }

        if (hit || d.y > GROUND_Y + 4 || d.x < -30 || d.x > VIEW_W + 30) {
          d.active = false;
          if (pathEl) pathEl.style.opacity = "0";
          continue;
        }

        anyParticleActive = true;
        if (pathEl) {
          const angleDeg = (Math.atan2(d.vy, d.vx) * 180) / Math.PI - 90;
          const fadeNearGround = d.y > GROUND_Y - 18 ? clamp((GROUND_Y + 2 - d.y) / 20, 0, 1) : 1;
          pathEl.setAttribute(
            "transform",
            `translate(${d.x.toFixed(1)} ${d.y.toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(${d.scale.toFixed(2)})`
          );
          pathEl.style.opacity = (d.alpha * fadeNearGround).toFixed(2);
        }
      }

      // Advance splash mist particles
      const splashes = splashesRef.current;
      for (let i = 0; i < splashes.length; i++) {
        const s = splashes[i];
        const circleEl = splashCirclesRef.current[i];
        if (!s.active) {
          if (circleEl && circleEl.style.opacity !== "0") circleEl.style.opacity = "0";
          continue;
        }
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.active = false;
          if (circleEl) circleEl.style.opacity = "0";
          continue;
        }
        s.vy += 180 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        anyParticleActive = true;
        if (circleEl) {
          const progress = s.life / s.maxLife;
          circleEl.setAttribute("cx", s.x.toFixed(1));
          circleEl.setAttribute("cy", s.y.toFixed(1));
          circleEl.setAttribute("r", (1.6 + progress * 1.4).toFixed(2));
          circleEl.style.opacity = ((1 - progress) * 0.72).toFixed(2);
        }
      }

      const canMoving =
        sweep.active ||
        Boolean(drag && drag.moved) ||
        Math.hypot(can.x - REST_X, can.y - REST_Y) >= 0.35 ||
        Math.abs(can.tilt) >= 0.2;

      if (canMoving || anyParticleActive) {
        rafRef.current = window.requestAnimationFrame((nextNow) => {
          rafRef.current = 0;
          stepRef.current(nextNow);
        });
      } else {
        setIsResting(true);
      }
    };
  }, [applyCanDomTransform, emitDroplets, plants, spawnSplash, waterFlower]);

  const startAutoSweep = useCallback(() => {
    setHasInteracted(true);
    getAudioContext();

    if (reducedMotion) {
      // Gentle instant bloom without continuous pouring motion
      plants.forEach((plant) => waterFlower(plant.id));
      setAnnouncement("Wildflowers watered and blooming.");
      return;
    }

    sweepRef.current = { active: true, startTime: performance.now() };
    setIsSweeping(true);
    setIsResting(false);
    setAnnouncement("Watering the wildflowers.");
    ensureLoop();
  }, [ensureLoop, getAudioContext, plants, reducedMotion, waterFlower]);

  const clientToViewBox = useCallback((clientX: number, clientY: number) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: REST_X, y: REST_Y };
    return {
      x: VIEW_X + ((clientX - rect.left) / rect.width) * VIEW_W,
      y: VIEW_Y + ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  }, []);

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    setHasInteracted(true);
    getAudioContext();

    if (reducedMotion) {
      startAutoSweep();
      return;
    }

    // Grab can even if mid-sweep
    if (sweepRef.current.active) {
      sweepRef.current.active = false;
      setIsSweeping(false);
    }

    const btn = event.currentTarget;
    btn.focus({ preventScroll: true });
    btn.setPointerCapture(event.pointerId);

    const pt = clientToViewBox(event.clientX, event.clientY);
    dragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      offsetX: canPosRef.current.x - pt.x,
      offsetY: canPosRef.current.y - pt.y,
      moved: false,
      lastVx: 0,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const dist = Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY);
    if (!drag.moved && dist >= 6) {
      drag.moved = true;
      setIsDragging(true);
      setIsResting(false);
      ensureLoop();
    }

    if (drag.moved) {
      const pt = clientToViewBox(event.clientX, event.clientY);
      const nextX = clamp(pt.x + drag.offsetX, 12, VIEW_W + 24);
      const nextY = clamp(pt.y + drag.offsetY, -54, 134);
      drag.lastVx = nextX - canPosRef.current.targetX;
      canPosRef.current.targetX = nextX;
      canPosRef.current.targetY = nextY;
      ensureLoop();
    }
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>, triggerClickIfStatic: boolean) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);

    if (triggerClickIfStatic && !drag.moved) {
      startAutoSweep();
    } else {
      ensureLoop();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape" && sweepRef.current.active) {
      sweepRef.current.active = false;
      setIsSweeping(false);
      ensureLoop();
    }
  }

  const boosts = useMemo<Readonly<Record<string, GardenPlantBoost>>>(() => {
    const map: Record<string, GardenPlantBoost> = {};
    for (const plant of plants) {
      const entry = blooms[plant.id];
      const waveExtra = waveBoosts[plant.id] ?? 0;
      if (entry && !entry.fading) {
        const cfg = FLOWER_BLOOMS[plant.id] ?? FALLBACK_BLOOM;
        map[plant.id] = {
          scale: cfg.boost + waveExtra,
          lean: cfg.lean + (waveExtra > 0 ? (cfg.lean >= 0 ? 4.5 : -4.5) : 0),
        };
      }
    }
    return map;
  }, [blooms, plants, waveBoosts]);

  return (
    <div
      ref={rootRef}
      className="wf-watering"
      data-interacted={hasInteracted ? "true" : undefined}
      data-dragging={isDragging ? "true" : undefined}
      data-sweeping={isSweeping ? "true" : undefined}
    >
      <GardenIllustration
        source={source}
        viewBox={viewBox}
        plants={plants}
        boosts={boosts}
        handleRef={gardenRef}
      />

      <div className="wf-watering-stage">
        {/* Hand-drawn "water me" curved arrow hint matching HarvestGarden's craft */}
        <svg
          className="wf-watering-hint"
          aria-hidden="true"
          viewBox="0 0 124 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <title>water me</title>
          <g transform="rotate(-6 52 18)">
            {/* w */}
            <path d="M5 13l3 9 4-7 4 7 3-9" />
            {/* a */}
            <path d="M30 15c-3-3-8-2-8 3 0 4 5 4 7 0m1-5v9" />
            {/* t */}
            <path d="M36 8v12c0 2 3 2 4 0m-7-7h7" />
            {/* e */}
            <path d="M44 17h7c0-4-6-5-7-1-1 5 4 6 7 4" />
            {/* r */}
            <path d="M56 13v9m0-5c1-3 4-4 6-2" />
            {/* m */}
            <path d="M70 13v9m0-7c2-3 6-3 6 1v6m0-7c2-3 6-3 6 1v6" />
            {/* e */}
            <path d="M87 17h7c0-4-6-5-7-1-1 5 4 6 7 4" />
          </g>
          {/* Curved arrow pointing down toward the watering can */}
          <path d="M99 13q17 3 14 25m-6-7 6 8 6-9" strokeWidth="1.6" />
        </svg>

        {/* Sparkle bursts on freshly watered wildflowers */}
        <div className="wf-watering-blooms">
          {plants.map((plant) => {
            const entry = blooms[plant.id];
            if (!entry) return null;
            const cfg = FLOWER_BLOOMS[plant.id] ?? FALLBACK_BLOOM;
            const scaleFactor = reducedMotion ? 1 : 1 + cfg.boost;
            const headX = plant.rootX + (plant.x - plant.rootX) * scaleFactor;
            const headY = GROUND_Y + (plant.y - GROUND_Y) * scaleFactor;
            const style: CSSProperties = {
              left: toLeftPct(headX),
              top: toTopPct(headY),
              width: `${(cfg.size / VIEW_W) * 100}%`,
            };

            return (
              <span
                key={`${plant.id}-${entry.key}`}
                className="wf-watering-bloom"
                data-fading={entry.fading ? "true" : undefined}
                data-wave={entry.wave ? "true" : undefined}
                style={style}
              >
                <span className="wf-watering-sparkle wf-watering-sparkle-a" aria-hidden="true" />
                <span className="wf-watering-sparkle wf-watering-sparkle-b" aria-hidden="true" />
              </span>
            );
          })}
        </div>

        {/* Animated shimmering SVG water droplets & splash mist */}
        <svg
          className="wf-watering-drops"
          viewBox={viewBox}
          aria-hidden="true"
          fill="none"
        >
          <g>
            {Array.from({ length: DROPLET_POOL }, (_, idx) => (
              <path
                key={idx}
                ref={(el) => { dropletPathsRef.current[idx] = el; }}
                d="M0-4.2C2-1.1 2.4 1.5 0 3.2C-2.4 1.5-2-1.1 0-4.2Z"
                fill={idx % 3 === 0 ? "var(--wf-drop-hi)" : "var(--wf-drop)"}
                stroke="var(--wf-drop-hi)"
                strokeWidth="0.45"
                style={{ opacity: 0 }}
              />
            ))}
          </g>
          <g>
            {Array.from({ length: SPLASH_POOL }, (_, idx) => (
              <circle
                key={idx}
                ref={(el) => { splashCirclesRef.current[idx] = el; }}
                cx="0"
                cy="0"
                r="1.6"
                fill="var(--wf-drop-hi)"
                style={{ opacity: 0 }}
              />
            ))}
          </g>
        </svg>

        {/* Hand-drawn draggable & clickable watering can */}
        <button
          ref={canBtnRef}
          type="button"
          className="wf-watering-can"
          aria-label="Water the wildflowers — click to pour or drag across the garden"
          aria-pressed={isSweeping}
          data-resting={isResting ? "true" : undefined}
          data-dragging={isDragging ? "true" : undefined}
          data-sweeping={isSweeping ? "true" : undefined}
          style={{
            width: toLeftPct(CAN_WIDTH_VB),
            left: toLeftPct(REST_X),
            top: toTopPct(REST_Y),
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishDrag(e, true)}
          onLostPointerCapture={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, false)}
          onClick={(e) => {
            if (e.detail === 0) startAutoSweep();
          }}
          onKeyDown={handleKeyDown}
        >
          <svg
            className="wf-watering-can-svg"
            viewBox="0 0 96 72"
            fill="none"
            aria-hidden="true"
          >
            <g stroke="var(--wf-can-ink)" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
              {/* Bent enamel handles */}
              <path d="M41 30C37 -1 72 -4 72 29M73 32C99 18 97 57 73 56" strokeWidth="7" />
              <path d="M41 30C37 -1 72 -4 72 29M73 32C99 18 97 57 73 56" stroke="var(--wf-can-body)" strokeWidth="3.2" />
              <path d="M43 15Q47 6 57 8" stroke="var(--wf-can-hi)" strokeWidth="1.8" />

              {/* Flared spout and brass rose */}
              <path d="M41 43Q28 38 17 23L13 27Q25 51 42 59Z" fill="var(--wf-can-body)" />
              <path d="M18 27Q28 40 38 44" stroke="var(--wf-can-hi)" />
              <g transform="rotate(35 9 22)">
                <path d="M9 13Q16 14 21 19V25Q16 30 9 31Z" fill="var(--wf-can-brass)" />
                <ellipse cx="9" cy="22" rx="3.7" ry="9" fill="var(--wf-can-brass-shade)" />
                <path d="M9 18v.2m0 3.8v.2m0 3.8v.2" strokeWidth="1.8" />
              </g>

              {/* Rounded tin with a rolled rim and painted daisy */}
              <path d="M36 27Q31 56 38 62C43 67 70 67 76 62Q82 56 76 27Z" fill="var(--wf-can-body)" />
              <path d="M68 31Q74 58 65 64Q79 64 78 52L75 30Z" fill="var(--wf-can-shade)" stroke="none" />
              <path d="M41 35Q39 44 40 49M42 57Q55 61 73 57" stroke="var(--wf-can-hi)" strokeWidth="3" />
              <ellipse cx="56" cy="27" rx="21" ry="4" fill="var(--wf-can-open)" />
              <path d="M36 28Q55 34 76 28" stroke="var(--wf-can-hi)" strokeWidth="2" />
              <g fill="var(--wf-can-motif)" stroke="none">
                <ellipse cx="56" cy="45" rx="3.2" ry="9.5" />
                <ellipse cx="56" cy="45" rx="3.2" ry="9.5" transform="rotate(60 56 45)" />
                <ellipse cx="56" cy="45" rx="3.2" ry="9.5" transform="rotate(-60 56 45)" />
                <circle cx="56" cy="45" r="3.2" fill="var(--wf-can-brass)" />
              </g>
            </g>
          </svg>
        </button>
      </div>

      <span className="wf-docs-sr" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

"use client";

export const ICE_SHATTER_EVENT = "winkfold:ice-shatter";

export interface IceShatterDetail {
  x: number;
  y: number;
  size: number;
}

export interface IceShardShape {
  readonly points: readonly (readonly [number, number])[];
  readonly specular: readonly (readonly [number, number])[];
  readonly inner: readonly (readonly [number, number])[];
  readonly streak: readonly [number, number, number, number];
}

// Convex clockwise crystal polygons in a 24x24 box matching .wf-nav-ice.
export const ICE_SHARD_SHAPES: readonly IceShardShape[] = [
  {
    points: [[12, 1], [22, 19], [3, 21]],
    specular: [[12, 1], [17, 10], [8, 12]],
    inner: [[17, 10], [22, 19], [11, 20], [8, 12]],
    streak: [11.5, 3.2, 6.4, 15.5],
  },
  {
    points: [[10, 1], [22, 9], [14, 23], [2, 13]],
    specular: [[10, 1], [17, 6], [9, 12], [2, 13]],
    inner: [[17, 6], [22, 9], [14, 23], [9, 12]],
    streak: [10.4, 3.2, 12.6, 17.8],
  },
  {
    points: [[3, 4], [21, 2], [20, 19], [6, 22]],
    specular: [[3, 4], [21, 2], [13, 10], [4.5, 13]],
    inner: [[13, 10], [20, 19], [6, 22], [4.5, 13]],
    streak: [5.5, 6.2, 17.5, 4.8],
  },
  {
    points: [[7, 1], [19, 5], [16, 23], [5, 16]],
    specular: [[7, 1], [19, 5], [11.5, 11], [6, 9]],
    inner: [[11.5, 11], [16, 23], [5, 16], [6, 9]],
    streak: [8.5, 3.4, 12.8, 17.5],
  },
  {
    points: [[11, 1], [22, 7], [19, 21], [7, 23], [2, 11]],
    specular: [[11, 1], [22, 7], [12, 11], [2, 11]],
    inner: [[12, 11], [19, 21], [7, 23], [5, 15]],
    streak: [10.5, 3.2, 5.2, 12.2],
  },
  {
    points: [[4, 2], [22, 8], [13, 23], [3, 15]],
    specular: [[4, 2], [16, 6], [9.5, 12.5], [3, 15]],
    inner: [[16, 6], [22, 8], [13, 23], [9.5, 12.5]],
    streak: [6.2, 4.4, 15.8, 10.6],
  },
];

const SVG_NS = "http://www.w3.org/2000/svg";
let shardGradientUid = 0;

function toPointsAttr(pts: readonly (readonly [number, number])[]): string {
  return pts.map(([x, y]) => `${x},${y}`).join(" ");
}

export function createIceShardSvg(shapeIndex: number): SVGSVGElement {
  const shape = ICE_SHARD_SHAPES[((shapeIndex % ICE_SHARD_SHAPES.length) + ICE_SHARD_SHAPES.length) % ICE_SHARD_SHAPES.length];
  const gradId = `wf-ice-shard-${++shardGradientUid}`;

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.style.display = "block";
  svg.style.width = "100%";
  svg.style.height = "100%";
  svg.style.overflow = "visible";

  const defs = document.createElementNS(SVG_NS, "defs");
  const grad = document.createElementNS(SVG_NS, "linearGradient");
  grad.setAttribute("id", gradId);
  grad.setAttribute("x1", "0.2");
  grad.setAttribute("y1", "0");
  grad.setAttribute("x2", "0.8");
  grad.setAttribute("y2", "1");

  const stops: readonly [string, string, string][] = [
    ["0%", "#f5feff", "0.94"],
    ["48%", "#92e6ff", "0.88"],
    ["100%", "#559bfa", "0.86"],
  ];
  for (const [offset, color, opacity] of stops) {
    const stop = document.createElementNS(SVG_NS, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    stop.setAttribute("stop-opacity", opacity);
    grad.append(stop);
  }
  defs.append(grad);

  const base = document.createElementNS(SVG_NS, "polygon");
  base.setAttribute("points", toPointsAttr(shape.points));
  base.setAttribute("fill", `url(#${gradId})`);
  base.setAttribute("stroke", "#3895dc");
  base.setAttribute("stroke-width", "1.35");
  base.setAttribute("stroke-linejoin", "round");

  const inner = document.createElementNS(SVG_NS, "polygon");
  inner.setAttribute("points", toPointsAttr(shape.inner));
  inner.setAttribute("fill", "#c2f6ff");
  inner.setAttribute("fill-opacity", "0.46");

  const specular = document.createElementNS(SVG_NS, "polygon");
  specular.setAttribute("points", toPointsAttr(shape.specular));
  specular.setAttribute("fill", "#ffffff");
  specular.setAttribute("fill-opacity", "0.74");

  const streak = document.createElementNS(SVG_NS, "line");
  streak.setAttribute("x1", String(shape.streak[0]));
  streak.setAttribute("y1", String(shape.streak[1]));
  streak.setAttribute("x2", String(shape.streak[2]));
  streak.setAttribute("y2", String(shape.streak[3]));
  streak.setAttribute("stroke", "#ffffff");
  streak.setAttribute("stroke-width", "0.95");
  streak.setAttribute("stroke-linecap", "round");
  streak.setAttribute("stroke-opacity", "0.88");

  svg.append(defs, base, inner, specular, streak);
  return svg;
}

export function isIceShatterDetail(value: unknown): value is IceShatterDetail {
  if (typeof value !== "object" || value === null) return false;
  const x = Reflect.get(value, "x");
  const y = Reflect.get(value, "y");
  const size = Reflect.get(value, "size");
  return (
    typeof x === "number" && Number.isFinite(x) &&
    typeof y === "number" && Number.isFinite(y) &&
    typeof size === "number" && Number.isFinite(size) && size > 0
  );
}

/**
 * Dispatches the ice shatter event. Returns true if a listener (e.g., PhysicsField)
 * claimed the event via preventDefault().
 */
export function dispatchIceShatter(detail: IceShatterDetail): boolean {
  if (typeof window === "undefined") return false;
  const event = new CustomEvent<IceShatterDetail>(ICE_SHATTER_EVENT, {
    detail,
    cancelable: true,
  });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

/**
 * Lightweight fixed-position DOM/SVG ice shard burst used when PhysicsField
 * is not mounted (non-homepage routes). Auto-cleans up after ~1.1s.
 */
export function spawnFallbackIceShards(detail: IceShatterDetail): () => void {
  if (typeof document === "undefined") return () => {};

  const container = document.createElement("div");
  container.setAttribute("aria-hidden", "true");
  container.style.cssText =
    "position:fixed;inset:0;z-index:60;pointer-events:none;overflow:hidden;contain:layout style;";

  interface Particle {
    el: HTMLDivElement;
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    spin: number;
    scale: number;
    life: number;
  }

  const count = 9;
  const particles: Particle[] = [];
  const baseSize = Math.max(12, Math.min(20, detail.size * 0.56));

  for (let i = 0; i < count; i++) {
    const spread = -1.2 + (i / (count - 1)) * 2.55 + (Math.random() - 0.5) * 0.28;
    const speed = 155 + Math.random() * 210;
    const size = Math.round(baseSize * (0.68 + Math.random() * 0.52));

    const el = document.createElement("div");
    el.style.cssText =
      `position:absolute;left:0;top:0;width:${size}px;height:${size}px;will-change:transform,opacity;` +
      `filter:drop-shadow(0 2px 3px rgba(38,118,205,0.28));`;
    el.append(createIceShardSvg(i));
    container.append(el);

    particles.push({
      el,
      x: detail.x - size / 2 + (Math.random() - 0.5) * 10,
      y: detail.y - size / 2 + (Math.random() - 0.5) * 8,
      vx: Math.cos(spread) * speed + 35,
      vy: Math.sin(spread) * speed - 120,
      angle: Math.random() * 360,
      spin: (Math.random() < 0.5 ? -1 : 1) * (260 + Math.random() * 380),
      scale: 0.92 + Math.random() * 0.2,
      life: 0.88 + Math.random() * 0.22,
    });
  }

  document.body.append(container);

  let frame = 0;
  let disposed = false;
  const start = performance.now();
  let last = start;

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    if (frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
    container.remove();
  };

  const step = (now: number) => {
    frame = 0;
    if (disposed) return;
    const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
    last = now;
    const elapsed = (now - start) / 1000;

    let anyAlive = false;
    for (const p of particles) {
      const progress = elapsed / p.life;
      if (progress >= 1) {
        p.el.style.opacity = "0";
        continue;
      }
      anyAlive = true;
      p.vy += 980 * dt;
      p.vx *= Math.pow(0.985, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      const opacity = progress < 0.58 ? 1 : Math.max(0, 1 - (progress - 0.58) / 0.42);
      const scale = p.scale * (progress < 0.58 ? 1 : 1 - (progress - 0.58) * 0.4);
      p.el.style.opacity = opacity.toFixed(3);
      p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${p.angle.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
    }

    if (anyAlive && elapsed < 1.25) {
      frame = window.requestAnimationFrame(step);
    } else {
      cleanup();
    }
  };

  frame = window.requestAnimationFrame(step);
  return cleanup;
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  if (typeof window.AudioContext === "function") return window.AudioContext;
  const webkit = Reflect.get(window, "webkitAudioContext");
  return typeof webkit === "function" ? (webkit as AudioContextCtor) : null;
}

/**
 * Self-contained audio controller for hover freeze, rapid ice crack clicks,
 * and crystalline shatter synthesis. Cleans up AudioContext & Audio instances on dispose.
 */
export class IceAudioController {
  private hoverAudio: HTMLAudioElement | null = null;
  private clickPool: HTMLAudioElement[] = [];
  private clickCursor = 0;
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private disposed = false;

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (!this.ctx) {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.14));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // Sharp exponential-ish crisp white noise for ice fracture transients.
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 1.8);
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playPoolClip(volume: number, playbackRate: number) {
    if (this.disposed || typeof Audio === "undefined") return;
    if (this.clickPool.length === 0) {
      this.clickPool = [new Audio("/sounds/ice-crack.mp3"), new Audio("/sounds/ice-crack.mp3")];
    }
    const clip = this.clickPool[this.clickCursor];
    this.clickCursor = (this.clickCursor + 1) % this.clickPool.length;
    try {
      clip.pause();
      clip.currentTime = 0;
      clip.volume = volume;
      clip.playbackRate = playbackRate;
      void clip.play().catch((error: unknown) => {
        if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "AbortError")) return;
      });
    } catch {
      // Ignore blocked playback gracefully.
    }
  }

  playHoverFreeze() {
    if (this.disposed || typeof window === "undefined") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const sound = (this.hoverAudio ??= new Audio("/sounds/ice-crack.mp3"));
    if (!sound.paused) return;
    sound.volume = 0.35;
    void sound.play().catch((error: unknown) => {
      if (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "AbortError")) return;
      this.hoverAudio = null;
    });
  }

  cancelUnstartedHoverFreeze() {
    if (this.hoverAudio?.currentTime === 0) this.hoverAudio.pause();
  }

  playCrack(stage: 1 | 2) {
    if (this.disposed) return;
    this.playPoolClip(stage === 1 ? 0.42 : 0.5, stage === 1 ? 1.08 : 1.2);

    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(stage === 1 ? 3600 : 4700, now);
      filter.Q.setValueAtTime(stage === 1 ? 2.6 : 3.2, now);

      const gain = ctx.createGain();
      const peak = stage === 1 ? 0.14 : 0.2;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (stage === 1 ? 0.065 : 0.095));

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.onended = () => {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      noise.start(now);
      noise.stop(now + 0.11);

      // Subtle high crystalline tick.
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = "triangle";
      const freq = stage === 1 ? 2650 : 3380;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.16, now + 0.045);

      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.exponentialRampToValueAtTime(stage === 1 ? 0.045 : 0.065, now + 0.003);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.onended = () => {
        osc.disconnect();
        oscGain.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.065);
    } catch {
      // Gracefully no-op if Web Audio is unavailable or blocked.
    }
  }

  playShatter() {
    if (this.disposed) return;
    this.playPoolClip(0.52, 1.32);

    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // 1. Crisp primary crystal fracture burst.
      const burst = ctx.createBufferSource();
      burst.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(2400, now);

      const burstGain = ctx.createGain();
      burstGain.gain.setValueAtTime(0.0001, now);
      burstGain.gain.exponentialRampToValueAtTime(0.24, now + 0.005);
      burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

      burst.connect(hp);
      hp.connect(burstGain);
      burstGain.connect(ctx.destination);
      burst.onended = () => {
        burst.disconnect();
        hp.disconnect();
        burstGain.disconnect();
      };
      burst.start(now);
      burst.stop(now + 0.14);

      // 2. Staggered crystalline shard tinkles.
      const shardNotes: readonly [number, number, number, number][] = [
        [0.0, 2960, 0.055, 0.11],
        [0.018, 4186, 0.048, 0.12],
        [0.042, 3520, 0.042, 0.13],
        [0.068, 5274, 0.036, 0.11],
        [0.095, 2637, 0.034, 0.14],
        [0.128, 4698, 0.028, 0.12],
        [0.165, 3951, 0.022, 0.13],
      ];

      for (const [delay, freq, peak, dur] of shardNotes) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = delay < 0.07 ? "triangle" : "sine";
        const t0 = now + delay;
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.94, t0 + dur);

        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(g);
        g.connect(ctx.destination);
        osc.onended = () => {
          osc.disconnect();
          g.disconnect();
        };
        osc.start(t0);
        osc.stop(t0 + dur + 0.01);
      }
    } catch {
      // Gracefully no-op if Web Audio is unavailable or blocked.
    }
  }

  dispose() {
    this.disposed = true;
    this.hoverAudio?.pause();
    this.hoverAudio = null;
    for (const clip of this.clickPool) clip.pause();
    this.clickPool = [];
    this.noiseBuffer = null;
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      if (ctx.state !== "closed") {
        void ctx.close().catch(() => {});
      }
    }
  }
}

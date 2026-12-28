// Crayon drawing tools for the flower beds. Art is drawn once into small canvases, then stamped.

export type Sprite = { readonly levels: readonly HTMLCanvasElement[]; readonly radius: number };
export type Point = readonly [number, number];

export function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Random = ReturnType<typeof createRandom>;

export const pick = <T,>(random: Random, items: readonly T[]) => items[Math.floor(random() * items.length)];

function makeCanvas(width: number, height: number) {
  // In a worker there's no document. Both kinds of canvas draw the same way.
  const canvas = typeof document === "undefined" ? new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement : document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}

export function trace(points: readonly Point[]) {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
}

/** A leaf or petal pointing up from the origin, with a torn wax edge. */
function blade(random: Random, length: number, width: number, rough: number) {
  const left: Point[] = [];
  const right: Point[] = [];
  const steps = 15;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const half = width * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.8) * 0.5;
    left.push([-half + (random() - 0.5) * rough, -length * t + (random() - 0.5) * rough]);
    right.unshift([half + (random() - 0.5) * rough, -length * t + (random() - 0.5) * rough]);
  }
  return trace([...left, ...right]);
}

export function drawBlade(ctx: CanvasRenderingContext2D, random: Random, length: number, width: number, colors: readonly string[], ink: string) {
  const shape = blade(random, length, width, width * 0.13);
  ctx.save();
  ctx.fillStyle = colors[0];
  ctx.fill(shape);
  ctx.clip(shape);
  ctx.lineCap = "round";
  // Broken strokes let the base colour show through like paper grain.
  for (let i = 0; i < 13; i++) {
    const x = (random() - 0.5) * width;
    const from = random() * 0.75;
    const to = from + 0.12 + random() * 0.36;
    ctx.strokeStyle = i > 10 ? ink : pick(random, colors);
    ctx.lineWidth = width * (i > 10 ? 0.045 : 0.06 + random() * 0.09);
    ctx.beginPath();
    ctx.moveTo(x * 0.45, -length * from);
    ctx.lineTo(x + (random() - 0.5) * width * 0.08, -length * Math.min(1, to));
    ctx.stroke();
  }
  ctx.restore();
}

function withLevels(source: HTMLCanvasElement, radius: number): Sprite {
  const levels = [source];
  while (levels[levels.length - 1].width > 48) {
    const previous = levels[levels.length - 1];
    const next = makeCanvas(previous.width / 2, previous.height / 2);
    const ctx = next.getContext("2d");
    if (!ctx) break;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(previous, 0, 0, next.width, next.height);
    levels.push(next);
  }
  return { levels, radius };
}

export function sprite(size: number, radius: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.translate(size / 2, size / 2);
    draw(ctx);
  }
  return withLevels(canvas, radius);
}

export const STEM_LENGTH = 300;

/** Draws a stem growing up from the origin, ready for the bed to stretch and sway. */
export function stemCanvas(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = makeCanvas(200, STEM_LENGTH + 20);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.translate(100, STEM_LENGTH + 10);
    draw(ctx);
  }
  return canvas;
}

export type FlowerArt = {
  /** Heads by variety, then by drawing. */
  readonly heads: readonly (readonly Sprite[])[];
  readonly stems: readonly HTMLCanvasElement[];
  readonly clumps: readonly Sprite[];
  readonly petals: readonly Sprite[];
};
export type Planting = {
  x: number; y: number; radius: number; variety: number; variant: number; stem: number;
  /** Resting angle of the stem, and the extra turn of the head on it. */
  rest: number; tilt: number;
};
export type Clump = { x: number; y: number; size: number; kind: number; tilt: number };
export type FlowerSpecies = {
  readonly varieties: readonly { readonly name: string }[];
  /** Stem width for a head of radius 1. */
  readonly stemScale: number;
  /** Half the width of a head, as a share of its radius. */
  readonly reach: number;
  readonly createArt: () => FlowerArt;
  readonly plant: (width: number, height: number) => { flowers: Planting[]; clumps: Clump[] };
};

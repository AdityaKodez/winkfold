import {
  STEM_LENGTH, createRandom, drawBlade, pick, sprite, stemCanvas, trace,
  type Clump, type FlowerArt, type FlowerSpecies, type Planting, type Point, type Random,
} from "./crayon";

export const VARIETIES = [
  { name: "Russian Mammoth", petals: ["#f9a91a", "#ffc83a", "#f2860f"], back: "#d9650c", ink: "#7a2e0c", disc: "#2b1a14", seeds: ["#1f7a63", "#f2860f", "#6b3a1c"], weight: 5 },
  { name: "Lemon Queen", petals: ["#ffdf6b", "#fff0a6", "#f7c62f"], back: "#e0a11a", ink: "#a35f0c", disc: "#3a2413", seeds: ["#f7c62f", "#8a5a22", "#2f8f6f"], weight: 2 },
  { name: "Autumn Beauty", petals: ["#ee5a1e", "#fba21f", "#d63d17"], back: "#a82a12", ink: "#5c130c", disc: "#23130f", seeds: ["#fbb321", "#1f7a63", "#d63d17"], weight: 2 },
  { name: "Velvet Queen", petals: ["#b5301c", "#dd4a28", "#8a1c14"], back: "#661210", ink: "#33090a", disc: "#1b100e", seeds: ["#f2860f", "#7a2e0c", "#fbb321"], weight: 1 },
] as const;

const WEIGHTED = VARIETIES.flatMap((variety, index) => Array.from({ length: variety.weight }, () => index));
const HEAD = 150;

function drawHead(ctx: CanvasRenderingContext2D, random: Random, varietyIndex: number) {
  const variety = VARIETIES[varietyIndex];
  const layers = [
    { count: 19, length: 1, width: 0.3, colors: [variety.back, variety.petals[2]] },
    { count: 17, length: 0.88, width: 0.29, colors: variety.petals },
  ];
  for (const layer of layers) {
    const spin = random() * Math.PI;
    for (let i = 0; i < layer.count; i++) {
      ctx.save();
      ctx.rotate(spin + ((i + (random() - 0.5) * 0.5) / layer.count) * Math.PI * 2);
      ctx.translate(0, -HEAD * 0.24);
      drawBlade(ctx, random, HEAD * (layer.length - 0.25) * (0.88 + random() * 0.16), HEAD * layer.width, layer.colors, variety.ink);
      ctx.restore();
    }
  }
  const rim: Point[] = Array.from({ length: 64 }, (_, i) => {
    const angle = (i / 64) * Math.PI * 2;
    const r = HEAD * (0.4 + (random() - 0.5) * 0.045);
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });
  ctx.fillStyle = variety.disc;
  ctx.fill(trace(rim));
  for (let i = 3; i < 170; i++) {
    const r = HEAD * 0.385 * Math.sqrt(i / 170);
    const angle = i * 2.39996;
    const outer = i > 95;
    ctx.fillStyle = outer ? pick(random, [variety.seeds[1], variety.seeds[2], variety.disc]) : pick(random, variety.seeds);
    if (random() < 0.24) continue;
    ctx.save();
    ctx.translate(Math.cos(angle) * r, Math.sin(angle) * r);
    ctx.rotate(angle + (random() - 0.5) * 0.7);
    ctx.fillRect(-HEAD * 0.022, -HEAD * 0.011, HEAD * (outer ? 0.05 : 0.034), HEAD * 0.022);
    ctx.restore();
  }
}

const GREENS = [
  ["#1d6b4f", "#2f8f5f", "#124a3b"],
  ["#2b7f55", "#5da35a", "#175641"],
  ["#13574a", "#257a5f", "#0c3d36"],
] as const;

function drawStem(ctx: CanvasRenderingContext2D, random: Random, greens: readonly string[]) {
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i <= 34; i++) {
    const y = -(STEM_LENGTH * i) / 34;
    const half = 7.5 - i * 0.07;
    left.push([-half + (random() - 0.5) * 3, y]);
    right.unshift([half + (random() - 0.5) * 3, y]);
  }
  const shape = trace([...left, ...right]);
  ctx.fillStyle = greens[1];
  ctx.fill(shape);
  ctx.save();
  ctx.clip(shape);
  for (let i = 0; i < 46; i++) {
    const y = -random() * STEM_LENGTH;
    const x = (random() - 0.5) * 14;
    ctx.strokeStyle = pick(random, [greens[0], greens[2], "#86b85c"]);
    ctx.lineWidth = 1.4 + random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random() - 0.5) * 3, y - 12 - random() * 26);
    ctx.stroke();
  }
  ctx.restore();
  for (const [at, side] of [[0.24, 1], [0.4, -1], [0.58, 1], [0.72, -1]] as const) {
    ctx.save();
    ctx.translate(0, -STEM_LENGTH * at);
    ctx.rotate(side * (1.05 + random() * 0.35));
    drawBlade(ctx, random, 92 - at * 40, 48 - at * 18, greens, greens[2]);
    ctx.restore();
  }
}

function createArt(): FlowerArt {
  const random = createRandom(20261226);
  return {
    heads: VARIETIES.map((_, index) =>
      [0, 1].map(() => sprite(HEAD * 2.1, HEAD, (ctx) => drawHead(ctx, random, index)))
    ),
    stems: GREENS.map((greens) => stemCanvas((ctx) => drawStem(ctx, random, greens))),
    clumps: GREENS.map((greens) =>
      sprite(280, 130, (ctx) => {
        for (let i = 0; i < 9; i++) {
          ctx.save();
          ctx.rotate(((i * 5) % 9 - 4) * 0.36);
          drawBlade(ctx, random, 92 + random() * 38, 46 + random() * 12, greens, greens[2]);
          ctx.restore();
        }
      })
    ),
    petals: VARIETIES.map((variety) =>
      sprite(96, 40, (ctx) => {
        ctx.translate(0, 38);
        drawBlade(ctx, random, 76, 34, variety.petals, variety.ink);
      })
    ),
  };
}

function plant(width: number, height: number) {
  const random = createRandom(11);
  const flowers: Planting[] = [];
  for (let x = 4; x < width; x += 11 + random() * 20) {
    // Slow waves gather the flowers into clusters. Heights stay loose within each one.
    const wave = 0.5 + 0.3 * Math.sin(x / 83 + 1) + 0.2 * Math.sin(x / 37);
    const radius = 12 + random() * 9 + wave * 5;
    if (random() > 0.42 + wave * 0.6) continue;
    const y = height - Math.min(height - radius, height * (0.27 + 0.3 * wave + 0.34 * random()));
    flowers.push({
      x, y, radius, variety: pick(random, WEIGHTED), variant: random() < 0.5 ? 0 : 1,
      stem: Math.floor(random() * GREENS.length), rest: 0, tilt: (random() - 0.5) * 0.5,
    });
  }
  const clumps: Clump[] = [];
  for (let x = 0; x < width + 20; x += 15 + random() * 9) {
    clumps.push({ x, y: height + 3, size: 20 + random() * 13, kind: Math.floor(random() * GREENS.length), tilt: (random() - 0.5) * 0.5 });
  }
  return { flowers: flowers.sort((a, b) => a.y - b.y), clumps };
}

export const SUNFLOWERS: FlowerSpecies = { varieties: VARIETIES, stemScale: 1 / 54, reach: 1, createArt, plant };

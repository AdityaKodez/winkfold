import {
  STEM_LENGTH, createRandom, drawBlade, pick, sprite, stemCanvas,
  type Clump, type FlowerArt, type FlowerSpecies, type Planting, type Random,
} from "./crayon";

const VARIETIES = [
  { name: "Munstead", florets: ["#9b86f2", "#c4b5ff", "#7c66de"], calyx: "#5f4cb8", ink: "#4a3a9c", weight: 4 },
  { name: "Hidcote", florets: ["#7650dc", "#9a78f5", "#5b38bd"], calyx: "#47309a", ink: "#35217a", weight: 3 },
  { name: "Grosso", florets: ["#a566e0", "#cf9bf7", "#8445c4"], calyx: "#6a3aa6", ink: "#4f2784", weight: 3 },
  { name: "Rosea", florets: ["#eaa0d6", "#fccbec", "#cf76b8"], calyx: "#a3568f", ink: "#86406f", weight: 1 },
] as const;
const WEIGHTED = VARIETIES.flatMap((variety, index) => Array.from({ length: variety.weight }, () => index));
const SAGES = [
  ["#6f9c84", "#9cc0a4", "#4c7c6b"],
  ["#5d8c79", "#86b097", "#3f6e60"],
  ["#83a98d", "#b3cfae", "#5b8874"],
] as const;

const SPIKE = 120;

/** Rings of small florets, wide near the bottom, with one loose ring below the rest. */
function drawSpike(ctx: CanvasRenderingContext2D, random: Random, varietyIndex: number) {
  const variety = VARIETIES[varietyIndex];
  const rings = 9;
  ctx.fillStyle = SAGES[1][0];
  ctx.fillRect(-3, -SPIKE * 0.7, 6, SPIKE * 1.7);
  for (let ring = 0; ring < rings; ring++) {
    const t = ring / (rings - 1);
    const y = ring === 0 ? SPIKE * 0.86 : SPIKE * (0.62 - t * 1.32);
    const size = ring === 0 ? 0.7 : 1 - t * 0.5;
    for (const side of [-2, 2, -1, 1, 0]) {
      ctx.save();
      ctx.translate(side * 9 * size, y + Math.abs(side) * 3 + (random() - 0.5) * 6);
      ctx.rotate(side * 0.42 + (random() - 0.5) * 0.25);
      drawBlade(ctx, random, 25 * size, 17 * size, [variety.calyx, variety.florets[2]], variety.ink);
      ctx.translate(0, -11 * size);
      drawBlade(ctx, random, (27 + random() * 8) * size, 20 * size, variety.florets, variety.ink);
      ctx.restore();
    }
  }
}

function drawStem(ctx: CanvasRenderingContext2D, random: Random, sages: readonly string[]) {
  ctx.lineCap = "round";
  for (let i = 0; i < 40; i++) {
    const y = -(i / 40) * STEM_LENGTH;
    ctx.strokeStyle = pick(random, sages);
    ctx.lineWidth = 7 - i * 0.06;
    ctx.beginPath();
    ctx.moveTo((random() - 0.5) * 2, y);
    ctx.lineTo((random() - 0.5) * 2, y - 10);
    ctx.stroke();
  }
  for (const [at, side] of [[0.12, 1], [0.2, -1], [0.33, 1], [0.42, -1]] as const) {
    ctx.save();
    ctx.translate(0, -STEM_LENGTH * at);
    ctx.rotate(side * (0.42 + random() * 0.25));
    drawBlade(ctx, random, 88 - at * 60, 15, sages, sages[2]);
    ctx.restore();
  }
}

function createArt(): FlowerArt {
  const random = createRandom(20261227);
  return {
    heads: VARIETIES.map((_, index) =>
      [0, 1, 2].map(() => sprite(SPIKE * 2.2, SPIKE, (ctx) => drawSpike(ctx, random, index)))
    ),
    stems: SAGES.map((sages) => stemCanvas((ctx) => drawStem(ctx, random, sages))),
    clumps: SAGES.map((sages) =>
      sprite(280, 130, (ctx) => {
        for (let i = 0; i < 23; i++) {
          ctx.save();
          ctx.rotate((((i * 7) % 23) - 11) * 0.125 + (random() - 0.5) * 0.1);
          drawBlade(ctx, random, 84 + random() * 46, 13 + random() * 5, sages, sages[2]);
          ctx.restore();
        }
      })
    ),
    petals: VARIETIES.map((variety) =>
      sprite(96, 40, (ctx) => {
        ctx.translate(0, 34);
        drawBlade(ctx, random, 62, 38, variety.florets, variety.ink);
      })
    ),
  };
}

/** Lavender grows in rounded tufts, so each plant fans its spikes out from one base. */
function plant(width: number, height: number) {
  const random = createRandom(5);
  const flowers: Planting[] = [];
  const clumps: Clump[] = [];
  for (let x = -6; x < width + 30; x += 46 + random() * 34) {
    const wave = 0.5 + 0.32 * Math.sin(x / 118 + 2.2) + 0.18 * Math.sin(x / 47);
    const variety = pick(random, WEIGHTED);
    const spikes = 7 + Math.round(wave * 5);
    const tall = height * (0.44 + 0.3 * wave);
    for (let i = 0; i < spikes; i++) {
      const fan = (i / (spikes - 1)) * 2 - 1;
      const radius = 14 + random() * 5 + wave * 3;
      const stem = Math.min(height - radius, tall * (1 - 0.22 * fan * fan) * (0.82 + random() * 0.3));
      flowers.push({
        x: x + fan * 13, y: height - stem, radius, variety, variant: Math.floor(random() * 3),
        stem: Math.floor(random() * SAGES.length), rest: fan * 0.3 + (random() - 0.5) * 0.08, tilt: fan * 0.1,
      });
    }
    for (const side of [-1, 0, 1]) {
      clumps.push({ x: x + side * 17, y: height + 4, size: 27 + random() * 12, kind: Math.floor(random() * SAGES.length), tilt: side * 0.16 });
    }
  }
  return { flowers: flowers.sort((a, b) => a.y - b.y), clumps };
}

export const LAVENDER: FlowerSpecies = { varieties: VARIETIES, stemScale: 1 / 64, reach: 0.4, createArt, plant };

// Draws a flower bed. It runs in a web worker where the browser can hand one a canvas, so it never touches the page.

import {
  STEM_LENGTH, createRandom, type Clump, type FlowerArt, type FlowerSpecies, type Planting, type Sprite,
} from "./crayon";
import { LAVENDER } from "./lavender-art";
import { SUNFLOWERS } from "./sunflower-art";
import { TULIPS } from "./tulip-art";

const SPECIES = { lavender: LAVENDER, sunflowers: SUNFLOWERS, tulips: TULIPS };
export type SpeciesId = keyof typeof SPECIES;
type Point = { x: number; y: number };
export type BedInput =
  | { type: "size"; width: number; height: number; ratio: number }
  | { type: "visible"; value: boolean }
  | { type: "point"; at: Point | null }
  | { type: "poke"; at: Point };
export type BedLabel = { name: string; count: number; x: number; y: number } | null;

// Petals drift above the bed, over the end of the page. Matches the canvas height in flower-bed.css.
const HEADROOM = 120;

type Flower = Planting & { phase: number; delay: number; lean: number; speed: number; headX: number; headY: number };
type Petal = { x: number; y: number; vx: number; vy: number; spin: number; angle: number; size: number; variety: number; age: number; life: number };
type Bed = { width: number; height: number; flowers: Flower[]; clumps: Clump[]; counts: number[] };

function plantBed(species: FlowerSpecies, width: number, height: number): Bed {
  const random = createRandom(23);
  const { flowers, clumps } = species.plant(width, height);
  return {
    width, height, clumps,
    flowers: flowers.map((flower) => ({
      ...flower, phase: random() * 6.28, delay: (Math.abs(flower.x - width / 2) / width) * 500 + random() * 220,
      lean: 0, speed: 0, headX: flower.x, headY: flower.y,
    })),
    counts: species.varieties.map((_, index) => flowers.filter((flower) => flower.variety === index).length),
  };
}

function stamp(ctx: CanvasRenderingContext2D, art: Sprite, radius: number, ratio: number) {
  const scale = radius / art.radius;
  const size = art.levels[0].width * scale;
  let level = 0;
  while (level < art.levels.length - 1 && art.levels[level + 1].width >= size * ratio) level++;
  ctx.drawImage(art.levels[level], -size / 2, -size / 2, size, size);
}

/** Eases from 0 to 1 with a small overshoot, like a stem springing up. */
function settle(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = t - 1;
  return 1 + 2.2 * u ** 3 + 1.2 * u ** 2;
}

export function createBed(
  surface: HTMLCanvasElement | OffscreenCanvas, speciesId: SpeciesId, reducedMotion: boolean, onLabel: (label: BedLabel) => void,
) {
  const species: FlowerSpecies = SPECIES[speciesId];
  const ctx = surface.getContext("2d") as CanvasRenderingContext2D | null;
  const random = createRandom(99);
  let art: FlowerArt | null = null;
  let bed: Bed | null = null;
  let ratio = 1;
  let frame = 0;
  let visible = false;
  let bornAt = 0;
  let last = 0;
  let pointer: { x: number; y: number } | null = null;
  let named: Flower | null = null;
  let petals: Petal[] = [];

  function layout(width: number, height: number, pixelRatio: number) {
    art ??= species.createArt();
    ratio = pixelRatio;
    surface.width = Math.round(width * ratio);
    surface.height = Math.round((height + HEADROOM) * ratio);
    bed = plantBed(species, width, height);
    name(null);
    if (reducedMotion) draw(0, 0);
  }

  function drift(source?: Flower) {
    const flower = source ?? bed!.flowers[Math.floor(random() * bed!.flowers.length)];
    if (!flower) return;
    const angle = random() * Math.PI * 2;
    petals.push({
      x: flower.headX, y: flower.headY,
      vx: source ? Math.cos(angle) * (30 + random() * 60) : 12 + random() * 22,
      vy: source ? Math.sin(angle) * 55 - 45 : -12 - random() * 16,
      angle: random() * 6.28, spin: (random() - 0.5) * 3, size: 4 + random() * 3,
      variety: flower.variety, age: 0, life: source ? 1.4 + random() * 1.2 : 6 + random() * 5,
    });
  }

  function drawFlower(flower: Flower, time: number, age: number, dt: number) {
    const grown = reducedMotion ? 1 : settle((age - flower.delay) / 760);
    if (grown <= 0) return;
    let angle = flower.rest;
    if (!reducedMotion) {
      // One slow gust crosses the bed, with a smaller flutter on each stem.
      angle += Math.sin(time * 0.9 - flower.x / 210) * 0.055 + Math.sin(time * 1.9 + flower.phase) * 0.02;
      let target = 0;
      if (pointer) {
        const dx = flower.x - pointer.x;
        const near = Math.max(0, 1 - Math.hypot(dx, flower.y - pointer.y) / 90);
        target = near * Math.max(-1, Math.min(1, dx / 26)) * 0.28;
      }
      flower.speed += ((target - flower.lean) * 90 - flower.speed * 9) * dt;
      flower.lean += flower.speed * dt;
      angle += flower.lean;
    }
    const stem = (bed!.height - flower.y) * grown;
    const sway = angle - flower.rest;
    flower.headX = flower.x + Math.sin(angle) * stem;
    flower.headY = bed!.height - Math.cos(angle) * stem;

    ctx!.save();
    ctx!.translate(flower.x, bed!.height);
    ctx!.rotate(angle);
    ctx!.scale(flower.radius * species.stemScale, stem / STEM_LENGTH);
    ctx!.drawImage(art!.stems[flower.stem], -100, -STEM_LENGTH - 10);
    ctx!.restore();

    ctx!.save();
    ctx!.translate(flower.headX, flower.headY);
    ctx!.rotate(flower.rest + flower.tilt + sway * 1.6);
    stamp(ctx!, art!.heads[flower.variety][flower.variant], flower.radius * grown, ratio);
    ctx!.restore();
  }

  function draw(now: number, dt: number) {
    if (!bed || !art || !ctx) return;
    const time = now / 1000;
    const age = now - bornAt;
    ctx.setTransform(ratio, 0, 0, ratio, 0, HEADROOM * ratio);
    ctx.clearRect(0, -HEADROOM, bed.width, bed.height + HEADROOM);

    for (const flower of bed.flowers) drawFlower(flower, time, age, dt);
    const rise = reducedMotion ? 1 : Math.min(1, age / 420);
    for (const leaf of bed.clumps) {
      ctx.save();
      ctx.translate(leaf.x, leaf.y + (1 - rise) ** 3 * 40);
      ctx.rotate(leaf.tilt);
      stamp(ctx, art.clumps[leaf.kind], leaf.size, ratio);
      ctx.restore();
    }

    for (const petal of petals) {
      petal.age += dt;
      petal.vx += (22 - petal.vx) * dt * 0.9;
      petal.vy += (-17 - petal.vy) * dt * 0.7;
      petal.x += (petal.vx + Math.sin(time * 1.6 + petal.spin * 9) * 14) * dt;
      petal.y += petal.vy * dt;
      petal.angle += petal.spin * dt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, petal.age * 3, (petal.life - petal.age) * 0.8, (petal.y + HEADROOM) / 45));
      ctx.translate(petal.x, petal.y);
      ctx.rotate(petal.angle);
      ctx.scale(1, 0.55 + 0.45 * Math.cos(time * 2 + petal.spin * 5));
      stamp(ctx, art.petals[petal.variety], petal.size, ratio);
      ctx.restore();
    }
    const edge = bed.width + 20;
    petals = petals.filter((petal) => petal.age < petal.life && petal.x < edge);
    if (named) placeLabel(named);
  }

  function tick(now: number) {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    if (bed && now - bornAt > 1400 && petals.length < 10 && random() < dt * 1.3) drift();
    draw(now, dt);
    frame = visible ? requestAnimationFrame(tick) : 0;
  }

  function placeLabel(flower: Flower) {
    onLabel({
      name: species.varieties[flower.variety].name, count: bed!.counts[flower.variety],
      x: Math.max(90, Math.min(bed!.width - 90, flower.headX)), y: flower.headY - flower.radius,
    });
  }

  function find(x: number, y: number) {
    return bed!.flowers.findLast((flower) => {
      // Measure along and across the head, since a spike is much taller than it is wide.
      const dx = x - flower.headX, dy = y - flower.headY;
      const turn = flower.rest + flower.tilt;
      const along = dy * Math.cos(turn) - dx * Math.sin(turn);
      const across = dx * Math.cos(turn) + dy * Math.sin(turn);
      return Math.hypot(along, across / species.reach) < flower.radius;
    }) ?? null;
  }

  function name(flower: Flower | null) {
    if (flower === named) return;
    named = flower;
    if (flower) placeLabel(flower);
    else onLabel(null);
  }

  return (input: BedInput) => {
    if (input.type === "size") layout(input.width, input.height, input.ratio);
    else if (input.type === "visible") {
      visible = input.value;
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (!reducedMotion && !frame) {
        last = performance.now();
        if (!bornAt) bornAt = last;
        frame = requestAnimationFrame(tick);
      }
    } else if (input.type === "point") {
      if (!bed) return;
      pointer = input.at;
      name(pointer && find(pointer.x, pointer.y));
    } else {
      if (reducedMotion || !bed) return;
      const flower = find(input.at.x, input.at.y);
      if (!flower) return;
      flower.speed += (random() < 0.5 ? -1 : 1) * 3.4;
      if (petals.length < 40) for (let i = 0; i < 7; i++) drift(flower);
    }
  };
}

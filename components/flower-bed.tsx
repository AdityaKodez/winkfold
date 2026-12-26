"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/motion";
import {
  STEM_LENGTH, createRandom, type Clump, type FlowerArt, type FlowerSpecies, type Planting, type Sprite,
} from "@/lib/crayon";
import "./flower-bed.css";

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

/** A full-width strip of flowers that ends a page. */
export default function FlowerBed({ species }: { species: FlowerSpecies }) {
  const reducedMotion = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = root.current;
    const surface = canvas.current;
    const tag = label.current;
    const ctx = surface?.getContext("2d");
    if (!host || !surface || !tag || !ctx) return;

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

    function layout() {
      const area = host!.getBoundingClientRect();
      if (!area.width || !area.height) return;
      ratio = Math.min(2, window.devicePixelRatio || 1);
      surface!.width = Math.round(area.width * ratio);
      surface!.height = Math.round((area.height + HEADROOM) * ratio);
      bed = plantBed(species, area.width, area.height);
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
      const x = Math.max(90, Math.min(bed!.width - 90, flower.headX));
      tag!.style.transform = `translate(${x.toFixed(1)}px, ${(flower.headY - flower.radius).toFixed(1)}px) translate(-50%, -100%)`;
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
      tag!.hidden = !flower;
      if (!flower) return;
      tag!.children[0].textContent = species.varieties[flower.variety].name;
      tag!.children[1].textContent = `${bed!.counts[flower.variety]} planted`;
      placeLabel(flower);
    }

    const local = (event: PointerEvent) => {
      const rect = host!.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    function onMove(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !bed) return;
      pointer = local(event);
      name(find(pointer.x, pointer.y));
    }
    function onLeave() {
      pointer = null;
      name(null);
    }
    function onDown(event: PointerEvent) {
      if (reducedMotion || !bed || event.button !== 0) return;
      const at = local(event);
      const flower = find(at.x, at.y);
      if (!flower) return;
      flower.speed += (random() < 0.5 ? -1 : 1) * 3.4;
      if (petals.length < 40) for (let i = 0; i < 7; i++) drift(flower);
    }

    // Paint the sprites shortly before the bed scrolls into view.
    const nearby = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearby.disconnect();
      art = species.createArt();
      layout();
    }, { rootMargin: "900px 0px" });
    const watching = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible || reducedMotion || frame) return;
      last = performance.now();
      if (!bornAt) bornAt = last;
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.12 });
    const resized = new ResizeObserver(() => { if (art) layout(); });
    nearby.observe(host);
    watching.observe(host);
    resized.observe(host);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onDown);
    return () => {
      cancelAnimationFrame(frame);
      nearby.disconnect();
      watching.disconnect();
      resized.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerdown", onDown);
    };
  }, [species, reducedMotion]);

  return (
    <div ref={root} className="wf-flower-bed" aria-hidden="true">
      <canvas ref={canvas} />
      <div ref={label} className="wf-flower-label" hidden><strong /><span /></div>
    </div>
  );
}

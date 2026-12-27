// Turns the petal maps from render.py into drawn lines, and packs loose petals into the avatar shapes.
import { readFile } from "node:fs/promises";

export async function loadMap(file) {
  const bytes = await readFile(file);
  const start = 10 + bytes.readUInt16LE(8);
  const size = +/\((\d+),/.exec(bytes.toString("latin1", 10, start))[1];
  return { size, data: new Float32Array(bytes.buffer.slice(bytes.byteOffset + start, bytes.byteOffset + bytes.length)) };
}

/** A repeatable stand-in for the wobble of a hand. */
export function hand(seed) {
  let a = seed * 0x9e3779b9 | 0;
  return (low = 0, high = 1) => {
    a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return low + (high - low) * ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Closed outlines of each petal's visible part, as point loops in pixels. */
function rims({ size, data }, petal) {
  const inside = (x, y) => x >= 0 && y >= 0 && x < size && y < size && Math.round(data[(y * size + x) * 3]) === petal;
  const next = new Map();
  const link = (x0, y0, x1, y1) => {
    const key = y0 * (size + 1) + x0, value = y1 * (size + 1) + x1;
    if (next.has(key)) next.get(key).push(value);
    else next.set(key, [value]);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!inside(x, y)) continue;
    if (!inside(x, y - 1)) link(x, y, x + 1, y);
    if (!inside(x + 1, y)) link(x + 1, y, x + 1, y + 1);
    if (!inside(x, y + 1)) link(x + 1, y + 1, x, y + 1);
    if (!inside(x - 1, y)) link(x, y + 1, x, y);
  }
  const loops = [];
  while (next.size) {
    const loop = [];
    let key = next.keys().next().value;
    while (next.has(key)) {
      const ways = next.get(key);
      loop.push([key % (size + 1), Math.floor(key / (size + 1))]);
      key = ways.pop();
      if (!ways.length) next.delete(loop.at(-1)[1] * (size + 1) + loop.at(-1)[0]);
    }
    // Slivers between two petals would read as stray marks.
    const area = Math.abs(loop.reduce((sum, [x, y], i) => sum + x * loop[(i + 1) % loop.length][1] - y * loop[(i + 1) % loop.length][0], 0)) / 2;
    if (area > size * size * 0.0012) loops.push(loop);
  }
  return loops;
}

/** Cut a rim where it runs into the root, so no line covers the modeled center. */
function clearOfRoot({ size, data }, petal, loop, root, bare) {
  const clear = loop.map(([x, y]) => {
    if (Math.hypot(x / size - 0.5, y / size - 0.5) < bare) return false;
    let along = 0;
    for (const [i, j] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) {
      const at = (j * size + i) * 3;
      if (i >= 0 && j >= 0 && i < size && j < size && Math.round(data[at]) === petal) along = Math.max(along, data[at + 2]);
    }
    return along > root;
  });
  if (clear.every(Boolean)) return [{ points: loop, closed: true }];
  const from = clear.indexOf(false), runs = [];
  let points = [];
  for (let i = 0; i <= loop.length; i++) {
    const at = (from + i) % loop.length;
    if (clear[at]) points.push(loop[at]);
    else {
      if (points.length > size * 0.05) runs.push({ points, closed: false });
      points = [];
    }
  }
  return runs;
}

/** Average out the pixel steps and keep one point every few pixels. */
function relax(line, reach, step, closed) {
  const n = line.length, out = [];
  const mean = (i, wide) => {
    let x = 0, y = 0;
    for (let j = -wide; j <= wide; j++) {
      const p = line[(i + j + n) % n];
      x += p[0]; y += p[1];
    }
    return [x / (2 * wide + 1), y / (2 * wide + 1)];
  };
  for (let i = 0; i < n - step / 2; i += step) out.push(mean(i, closed ? reach : Math.min(reach, i, n - 1 - i)));
  if (!closed) out.push(line.at(-1));
  return out;
}

/** Highlights that wrap over a fold read as stray hairs. */
function isStraight(points) {
  const span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const length = points.slice(1).reduce((sum, p, i) => sum + span(p, points[i]), 0);
  return length > 14 && span(points[0], points.at(-1)) > length * 0.95;
}

const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Quadratic curves through the midpoints, in units of 1/10. */
function curve(points, k, closed) {
  let [px, py] = [0, 0];
  const at = p => [Math.round(p[0] * k), Math.round(p[1] * k)];
  const to = (...list) => {
    const flat = list.flatMap(p => { const [x, y] = at(p); return [x - px, y - py]; });
    [px, py] = at(list.at(-1));
    return flat.join(" ");
  };
  const first = closed ? middle(points.at(-1), points[0]) : points[0];
  let d = `M${at(first).join(" ")}`;
  [px, py] = at(first);
  if (closed) {
    d += "q" + points.map((p, i) => to(p, middle(p, points[(i + 1) % points.length]))).join(" ") + "z";
  } else {
    d += "q" + points.slice(1, -1).map((p, i, all) => to(p, i === all.length - 1 ? points.at(-1) : middle(p, points[i + 2]))).join(" ");
  }
  return d.replaceAll(" -", "-");
}

/** Path data for the rims, the finer rims around the center, the pressed strokes, the veins and the highlights. */
export function ink(map, { seed = 1, veins = 4, from = 0.34, sparkle = 0.75, glint, scale = 1, root = 0.42, bare = 0, pen = 1 } = {}) {
  const { size, data } = map, k = 1000 / size, random = hand(seed);
  const byPetal = new Map();
  for (let i = 0; i < size * size; i++) {
    const petal = Math.round(data[i * 3]);
    if (petal < 1) continue;
    if (!byPetal.has(petal)) byPetal.set(petal, []);
    byPetal.get(petal).push([data[i * 3 + 1], data[i * 3 + 2], i % size + 0.5, Math.floor(i / size) + 0.5]);
  }
  let rim = "", fine = "", press = "", vein = "", light = "";
  for (const [petal, pixels] of byPetal) {
    const [x, y] = [2, 3].map(j => pixels.reduce((sum, p) => sum + p[j], 0) / pixels.length / size - 0.5);
    const close = byPetal.size > 1 && Math.hypot(x, y) < 0.17;
    for (const loop of rims(map, petal)) for (const run of clearOfRoot(map, petal, loop, root, bare)) {
      // What a cleared center leaves of a barely visible petal would be a loose hook.
      if (bare && !run.closed && Math.max(...run.points.map(([x, y]) => Math.hypot(x / size - 0.5, y / size - 0.5))) < bare + 0.09) continue;
      const path = relax(run.points, 5, 20, run.closed);
      // Loose ends thin out before they stop.
      const ease = run.closed ? 0 : Math.max(1, Math.round(path.length * 0.18));
      if (close || path.length < 6) fine += curve(path, k, run.closed);
      else {
        rim += curve(ease ? path.slice(ease, -ease) : path, k, run.closed);
        if (ease) fine += curve(path.slice(0, ease + 1), k, false) + curve(path.slice(-ease - 1), k, false);
        press += accents(path, random, k, run.closed, scale * pen);
      }
    }
    if (pixels.length < size * size * 0.004) continue;
    // Follow one fiber of the petal and stop where another petal covers it.
    const follow = (across, start, end, steps) => {
      const points = [];
      for (let s = 0; s <= steps; s++) {
        const along = start + (end - start) * s / steps;
        let best = 0.0006, hit;
        for (const p of pixels) {
          const gap = (p[0] - across) ** 2 + (p[1] - along) ** 2;
          if (gap < best) [best, hit] = [gap, p];
        }
        if (!hit) break;
        points.push([hit[2], hit[3]]);
      }
      return points;
    };
    for (let i = 0; i < veins; i++) {
      const across = 0.5 + ((i + 0.5) / veins - 0.5) * 0.74 + random(-0.03, 0.03);
      const line = follow(across, from + random(-0.08, 0.1), random(0.6, 0.84), 5);
      if (line.length > 3) vein += ribbon(line, 8 * scale, k);
    }
    if (random() < sparkle) {
      const across = glint ?? (random() < 0.5 ? random(0.26, 0.36) : random(0.64, 0.74)), start = random(0.56, 0.68), wide = random(7, 11) * scale;
      const long = follow(across, start, start + random(0.13, 0.26), 6), dot = follow(across + 0.075, start + random(0.02, 0.08), start + random(0.09, 0.13), 3);
      if (long.length > 3 && isStraight(long)) {
        light += ribbon(long, wide, k);
        if (dot.length > 2 && isStraight(dot)) light += ribbon(dot, wide * 0.8, k);
      }
    }
  }
  return { rim, fine, press, vein, light };
}

/** A stroke that swells in the middle and tapers to both ends. */
function ribbon(points, width, k) {
  const edge = side => points.map(([x, y], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]], length = Math.hypot(dx, dy) || 1;
    const half = side * width / k / 2 * Math.sin(Math.PI * (0.06 + 0.88 * i / (points.length - 1)));
    return [x - dy / length * half, y + dx / length * half];
  });
  return curve([...edge(1), ...edge(-1).reverse()], k, true);
}

/** Heavier strokes where the pen presses: into notches, and now and then along an edge. */
function accents(path, random, k, closed, scale) {
  const n = path.length, at = i => path[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  const bend = i => {
    const [a, b, c] = [at(i - 2), at(i), at(i + 2)];
    return Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])));
  };
  let d = "";
  for (let i = Math.round(random(1, 6)); i < n - 3;) {
    const reach = Math.round(random(2, 6));
    if (bend(i) > 0.7 || random() < 0.3) {
      d += ribbon(Array.from({ length: reach * 2 + 1 }, (_, j) => at(i - reach + j)), random(13, 20) * Math.sqrt(scale) * 0.95, k);
      i += reach * 2 + Math.round(random(3, 9));
    } else i += 2;
  }
  return d;
}

/** Points covering a loose petal, with its root at the origin. */
export function outline({ size, data }) {
  const points = [];
  for (let y = 0; y < size; y += 6) for (let x = 0; x < size; x += 3) {
    if (data[(y * size + x) * 3] > 0.5) points.push([x / size * 100, y / size * 100 - 50]);
  }
  return points;
}

// Rows of petals from back to front: [turn, length, width on the canvas, how far short of the edge it stops].
const ring = (count, from, length, width, inset = 0) =>
  Array.from({ length: count }, (_, i) => ({ turn: from + i * 360 / count, length, width, inset, over: inset > 0 }));
// Petals grow longer toward a corner, and the corner petals lie on top.
const ROWS = {
  circle: [...ring(11, 0, 0.46, 37), ...ring(9, 14, 0.42, 36, 10)],
  squircle: [...ring(4, 0, 0.44, 34), ...ring(4, 24, 0.47, 33), ...ring(4, 66, 0.47, 33), ...ring(4, 45, 0.52, 34), ...ring(5, 20, 0.42, 35, 11), ...ring(4, 48, 0.45, 35, 12)],
  square: [...ring(4, 0, 0.44, 34), ...ring(4, 25, 0.49, 31), ...ring(4, 65, 0.49, 31), ...ring(4, 45, 0.58, 30), ...ring(4, 4, 0.42, 34, 10), ...ring(4, 45, 0.5, 33, 14)],
};
// Slim petals need company to close the gaps between their tips.
const side = (length, width, corner, narrow) =>
  [60, 45, 30, 15, 0, -15].flatMap(turn => {
    const reach = 1 - Math.abs(((turn + 90) % 90) - 45) / 45;
    return ring(4, turn, length + (corner - length) * reach, width + (narrow - width) * reach);
  });
const SLIM = {
  circle: [...ring(14, 0, 0.44, 25), ...ring(14, 13, 0.46, 26, 2.5), ...ring(11, 5, 0.44, 27, 10)],
  squircle: [...side(0.44, 25, 0.52, 26), ...ring(12, 7, 0.44, 26, 9)],
  square: [...side(0.44, 24, 0.57, 24), ...ring(4, 45, 0.5, 25, 13), ...ring(8, 15, 0.44, 25, 9), ...ring(4, 0, 0.42, 25, 8)],
};
const POWER = { circle: 2, squircle: 4.4, square: 24 };

/** Slide every petal outward until it touches the edge of the shape. */
export function collar(shape, points, seed, stretch) {
  const random = hand(seed), n = POWER[shape];
  const broad = 2 * Math.max(...points.map(([, y]) => Math.abs(y)));
  const rows = broad < 46 && !stretch ? SLIM[shape] : ROWS[shape];
  // Broad pointed petals leave gaps that a row behind them fills.
  return [...(stretch && shape === "circle" ? ring(11, 360 / 22, 0.42, 30) : []), ...rows].map(({ turn, length, width, inset, over }) => {
    turn += random(-4, 4);
    length *= random(0.95, 1.06);
    // Slim petals widen only a little, or they stop looking like their flower.
    const across = Math.min(length * (stretch ?? 1.45), width * random(0.88, 1.14) / broad) * (random() < 0.5 ? -1 : 1);
    const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180);
    let low = -20, high = 80;
    for (let i = 0; i < 18; i++) {
      const out = (low + high) / 2;
      const inside = points.every(([x, y]) => {
        const u = x * length + out, v = y * across;
        return Math.abs(u * c - v * s) ** n + Math.abs(u * s + v * c) ** n < 48.8 ** n;
      });
      if (inside) low = out; else high = out;
    }
    return { turn, length, across, over, out: low - inset * random(0.85, 1.15) };
  });
}

/** Petals whose highlight no other petal and no part of the swaying flower would cut. */
export function lit(petals, frill, flower, scale, light) {
  const hits = (map, x, y) => {
    const [i, j] = [x, y].map(n => Math.round(n / 100 * map.size));
    return i >= 0 && j >= 0 && i < map.size && j < map.size && map.data[(j * map.size + i) * 3] > 0.5;
  };
  const spots = [...light.matchAll(/M(-?\d+) (-?\d+)/g)].map(([, x, y]) => [x / 10, y / 10]);
  const spread = spots.flatMap(([x, y]) => [[-7, 0], [0, 0], [7, 0], [14, 0], [0, 4], [0, -4], [12, 4], [12, -4]].map(([u, v]) => [x + u, y + v]));
  return petals.filter((petal, index) => spread.length && spread.every(([x, y]) => {
    const spin = (u, v, turn) => { const a = turn * Math.PI / 180; return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]; };
    const [px, py] = spin(x * petal.length + petal.out, (y - 50) * petal.across, petal.turn);
    if ([-4, 0, 4].some(turn => { const [u, v] = spin(px / scale, py / scale, turn); return hits(flower, 50 + u, 50 + v); })) return false;
    return !petals.slice(index + 1).some(other => {
      const [u, v] = spin(px, py, -other.turn);
      return hits(frill, (u - other.out) / other.length, v / other.across + 50);
    });
  }));
}

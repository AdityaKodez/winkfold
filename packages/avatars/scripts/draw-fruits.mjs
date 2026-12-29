// Run explicitly to repaint the Fruits SVG pairs: node scripts/draw-fruits.mjs [slug...]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import sharp from "sharp";
import { makers } from "./fruits/catalog.mjs";
import { LOOSE, placeMarks, renderLayers } from "./fruits/layers.mjs";
import { choreography } from "./fruits/motion.mjs";
import { SHAPES, fromDisc } from "./fruits/shape.mjs";

const root = new URL("../assets/fruits/", import.meta.url);
const catalog = new URL("../catalog.json", import.meta.url);
// Paint at twice the texture size, then shrink, so the paper grain stays fine.
const TEXTURE = 224, SIZE = TEXTURE * 2, QUALITY = 76;
const MARGIN = 0.93;
// A moving part drawn for the circle also serves shapes that would bend it by less than this, out of 100.
const SHARED_BEND = 1;
const round = (n, digits = 2) => +n.toFixed(digits);

const accents = {
  grapefruit: "#F2766B", kiwi: "#9CBF3B", orange: "#F59A2C", mangosteen: "#8A3B5E", blueberry: "#5B78B8",
  "red-onion": "#B0487E", watermelon: "#EE5A5F", papaya: "#F58A45", coconut: "#8C6146", pineapple: "#F2C33D",
  "passion-fruit": "#E9A92B", peach: "#F7A277", strawberry: "#E5404A", fig: "#B8475F", tomato: "#E24B33",
  cucumber: "#8DBB5A", "lotus-root": "#D9B89A", "red-cabbage": "#8E4A93", avocado: "#A9BF55", starfruit: "#EBC83F",
};

async function texture(data) {
  let [x0, y0, x1, y1] = [SIZE, SIZE, -1, -1];
  for (let y = 0, at = 3; y < SIZE; y++) for (let x = 0; x < SIZE; x++, at += 4) {
    if (data[at] <= 2) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < 0) throw new Error("A fruit layer has no paint");
  // Whole texture pixels only, or the crop would shift against its neighbors.
  const low = n => Math.max(0, (n >> 1) - 1), high = n => Math.min(TEXTURE, (n >> 1) + 2);
  const [left, top] = [low(x0), low(y0)], [width, height] = [high(x1) - left, high(y1) - top], k = 100 / TEXTURE;
  const bytes = await sharp(data, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .extract({ left: left * 2, top: top * 2, width: width * 2, height: height * 2 })
    .resize(width, height, { kernel: "lanczos3" })
    .webp({ quality: QUALITY, alphaQuality: 32, effort: 6, smartSubsample: true }).toBuffer();
  return `<image x="${round(left * k, 3)}" y="${round(top * k, 3)}" width="${round(width * k, 3)}" height="${round(height * k, 3)}" preserveAspectRatio="none" href="data:image/webp;base64,${bytes.toString("base64")}"/>`;
}

/** The furthest a painted pixel moves between the circle and another shape. */
function bend(fruit, data, shape) {
  const place = fromDisc(fruit, shape);
  let most = 0;
  for (let y = 0; y < SIZE; y += 8) for (let x = 0; x < SIZE; x += 8) {
    if (data[(y * SIZE + x) * 4 + 3] < 20) continue;
    const u = (x + 0.5) / SIZE * 2 - 1, v = (y + 0.5) / SIZE * 2 - 1, [a, b] = place(u, v);
    most = Math.max(most, Math.hypot(a - u, b - v) * 50);
  }
  return most;
}

/** Even out bright and dark fruits before a palette color is laid over them. */
function toneMatrix(buffers) {
  const tones = [];
  for (const data of Object.values(buffers)) for (let i = 0; i < data.length; i += 16) {
    if (data[i + 3] > 250) tones.push((0.45 * data[i] + 0.48 * data[i + 1] + 0.07 * data[i + 2]) / 255);
  }
  tones.sort((a, b) => a - b);
  const low = tones[Math.floor(tones.length * 0.03)], high = tones[Math.floor(tones.length * 0.97)];
  const scale = Math.min(1.35, 0.72 / (high - low)), offset = 0.56 - scale * (high + low) / 2;
  const row = [0.45 * scale, 0.48 * scale, 0.07 * scale, 0, offset].map(n => round(n, 3)).join(" ");
  return `${row} ${row} ${row} 0 0 0 0 1`;
}

async function draw(slug) {
  const fruit = makers[slug](), id = `wf-fruits-${slug}`, accent = accents[slug];
  if (!accent) throw new Error(`Missing accent color for ${slug}`);
  const [base, ...moving] = fruit.layerNames, known = new Set(fruit.layerNames);
  const disc = renderLayers(fruit, SIZE, "circle");
  const shared = Object.fromEntries(await Promise.all(moving.map(async name => [name, await texture(disc[name])])));
  const drawings = {};
  let tone;

  for (const shape of SHAPES) {
    const buffers = shape === "circle" ? disc : renderLayers(fruit, SIZE, shape);
    if (shape === "auto") tone = toneMatrix(buffers);
    const marks = placeMarks(fruit, shape), place = fromDisc(fruit, shape), half = shape === "auto" ? LOOSE : 1;
    const glints = name => [0, 1, 2, 3].map(group => {
      const own = marks.filter(mark => (known.has(mark.part) ? mark.part : base) === name && (mark.group & 3) === group);
      return own.length ? `<g data-part="glint-${group}">${own.map(mark => `<path d="${mark.d}" fill="${mark.ink.toUpperCase()}" opacity="${mark.opacity}"/>`).join("")}</g>` : "";
    }).join("");
    const paint = async name => {
      if (shape === "circle") return shared[name];
      if (bend(fruit, disc[name], shape) > SHARED_BEND) return texture(buffers[name]);
      return half === 1 ? shared[name] : `<g transform="translate(50 50) scale(${round(1 / half, 4)}) translate(-50 -50)">${shared[name]}</g>`;
    };
    const part = async name => {
      const [x, y] = place(...(fruit.pivots[name] ?? [0, 0])).map(v => round(50 + 50 * v / half));
      return `<g transform="translate(${x} ${y})"><g data-part="${name}"><g transform="translate(${-x} ${-y})">${await paint(name)}${glints(name)}</g></g></g>`;
    };
    const ground = await texture(buffers[base]) + glints(base), parts = (await Promise.all(moving.map(part))).join("");
    // In a shape the skin is the frame and stays put. Loose, the whole fruit performs.
    drawings[shape] = shape === "auto"
      ? `<g data-part="face"><g transform="translate(50 50) scale(${MARGIN})"><g data-part="fruit"><g transform="translate(-50 -50)">${ground}<g data-part="lean">${parts}</g></g></g></g></g>`
      : `${ground}<g data-part="face">${parts}</g>`;
  }

  const { animRules, keyframes } = choreography(fruit);
  const style = `<style>
@media (prefers-reduced-motion: no-preference) {
${animRules.replaceAll("{S}", `[data-avatar="fruits-${slug}"]`)}
${keyframes}
}
</style>`;
  const { auto, ...framed } = drawings;
  // Only the package reads the framed drawings, and only from the animated file.
  const shapes = `<defs data-layer="shapes">
${Object.entries(framed).map(([shape, art]) => `<g data-shape="${shape}">\n${art}\n</g>`).join("\n")}
</defs>
`;
  const file = (css, extra) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-labelledby="${id}-title" data-avatar="fruits-${slug}">
<title id="${id}-title">${fruit.name}</title>
${css}
${extra}<defs><filter id="${id}-color" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="-5" y="-5" width="110" height="110">
<feColorMatrix values="${tone}" result="tone"/><feFlood flood-color="${accent}"/><feComposite in2="tone" operator="arithmetic" k1="1.05" k2=".18" k3=".42" k4="-.1"/><feComposite in2="SourceAlpha" operator="in"/>
</filter></defs>
<g filter="none">${auto}</g>
</svg>
`;
  const animated = file(style, shapes);
  await writeFile(new URL(`animated/${slug}.svg`, root), animated);
  await writeFile(new URL(`still/${slug}.svg`, root), file("", ""));
  return { slug, name: fruit.name, accent, kib: [animated, auto, ...Object.values(framed)].map(text => Math.round(text.length / 1024)) };
}

if (!isMainThread) {
  parentPort.on("message", async slug => parentPort.postMessage(await draw(slug)));
} else {
  const wanted = process.argv.slice(2), queue = wanted.length ? [...wanted] : Object.keys(makers), drawn = new Map();
  for (const slug of queue) if (!makers[slug]) throw new Error(`Unknown fruit: ${slug}`);
  for (const dir of ["animated", "still"]) await mkdir(new URL(`${dir}/`, root), { recursive: true });
  await Promise.all(Array.from({ length: Math.min(queue.length, 8, Math.max(1, availableParallelism() - 2)) }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => queue.length ? worker.postMessage(queue.shift()) : worker.terminate().then(resolve);
    worker.on("error", reject);
    worker.on("message", row => {
      drawn.set(row.slug, row);
      console.log(`${row.slug}: ${row.kib[0]} KiB file, ${SHAPES.map((shape, i) => `${shape} ${row.kib[i + 1]}`).join(", ")}`);
      next();
    });
    next();
  })));

  const entries = JSON.parse(await readFile(catalog, "utf8")), saved = new Map(entries.map(row => [row.id, row]));
  const rows = Object.keys(makers).flatMap(slug => {
    const fruit = drawn.get(slug);
    if (!fruit) return saved.get(`fruits/${slug}`) ?? [];
    return { id: `fruits/${slug}`, pack: "fruits", name: fruit.name, src: `/art/fruits/animated/${slug}.svg`, still: `/art/fruits/still/${slug}.svg`, slug, defaultBg: fruit.accent };
  });
  await writeFile(catalog, JSON.stringify([...entries.filter(row => row.pack !== "fruits"), ...rows], null, 2) + "\n");
}

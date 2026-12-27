// Run explicitly to rebuild the Petals SVG pairs from the path-traced renders:
//   blender -b -P scripts/petals/render.py -- <renders>
//   node scripts/draw-petals.mjs <renders>
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { collar, ink, lit, loadMap, outline } from "./petals/ink.mjs";
import { flowers } from "./petals/scenes.mjs";

const renders = process.argv[2];
if (!renders) throw new Error("Usage: node scripts/draw-petals.mjs <directory with the render.py output>");
const root = new URL("../assets/petals/", import.meta.url);
const catalog = new URL("../catalog.json", import.meta.url);
const TEXTURE = 460, FRILL = 220;
const round = (n, digits = 2) => +n.toFixed(digits);

function motionFrames(kind, direction) {
  const sign = value => round(value * direction, 1);
  const motions = {
    breeze: {
      sway: `0%,100% { transform: rotate(0deg) scale(.985); } 28% { transform: rotate(${sign(3.8)}deg) scale(1.005); } 55% { transform: rotate(${sign(-2.8)}deg) scale(.975); } 78% { transform: rotate(${sign(.6)}deg) scale(.985); }`,
      heart: `0%,100% { transform: translate(0,0) rotate(0deg) scale(1); } 36% { transform: translate(${sign(.5)}px,-.7px) rotate(${sign(1.8)}deg) scale(1.02,.99); } 72% { transform: translate(${sign(-.4)}px,.3px) rotate(${sign(-1.4)}deg) scale(.99,1.01); }`,
      glint: `0%,100% { opacity: .55; } 40% { opacity: .95; } 54% { opacity: .35; }`,
    },
    weighted: {
      sway: `0%,100% { transform: rotate(0deg) scale(.99); } 22% { transform: rotate(${sign(-1.4)}deg) scale(.995); } 48% { transform: rotate(${sign(3.2)}deg) scale(.965); } 72% { transform: rotate(${sign(.8)}deg) scale(.98); }`,
      heart: `0%,100% { transform: translate(0,0) rotate(0deg) scale(1); } 42% { transform: translate(${sign(.2)}px,-.9px) rotate(${sign(.8)}deg) scale(1.05,.96); } 76% { transform: translate(${sign(-.2)}px,.25px) rotate(${sign(-.6)}deg) scale(.99,1.02); }`,
      glint: `0%,100% { opacity: .45; } 34% { opacity: .8; } 48% { opacity: .3; } 76% { opacity: .9; }`,
    },
    nod: {
      sway: `0%,100% { transform: rotate(0deg) scale(.99); } 26% { transform: rotate(${sign(1.3)}deg) scale(1); } 45% { transform: rotate(${sign(-2.8)}deg) scale(.985); } 65% { transform: rotate(${sign(.8)}deg) scale(.98); } 82% { transform: rotate(${sign(-.2)}deg) scale(.99); }`,
      heart: `0%,100% { transform: translate(0,0) rotate(0deg) scale(1); } 34% { transform: translate(${sign(.3)}px,-1px) rotate(${sign(1.2)}deg) scale(1.03,.98); } 68% { transform: translate(${sign(-.2)}px,.35px) rotate(${sign(-.8)}deg) scale(.99,1.02); }`,
      glint: `0%,100% { opacity: .5; } 32% { opacity: .95; } 46% { opacity: .4; }`,
    },
    delicate: {
      sway: `0%,100% { transform: rotate(0deg) scale(.99); } 36% { transform: rotate(${sign(2)}deg) scale(1); } 68% { transform: rotate(${sign(-1.6)}deg) scale(.985); }`,
      heart: `0%,100% { transform: translate(0,0) rotate(0deg) scale(1); } 38% { transform: translate(${sign(.3)}px,-.5px) rotate(${sign(1.2)}deg) scale(1.015,.995); } 74% { transform: translate(${sign(-.25)}px,.2px) rotate(${sign(-1)}deg) scale(.995,1.005); }`,
      glint: `0%,100% { opacity: .35; } 34% { opacity: .75; } 50% { opacity: .28; } 72% { opacity: .95; } 86% { opacity: .4; }`,
    },
  };
  return motions[kind] ?? motions.breeze;
}

async function load(file) {
  const { data, info } = await sharp(path.join(renders, file)).ensureAlpha().raw({ depth: "uchar" }).toBuffer({ resolveWithObject: true });
  return { data, size: info.width };
}

/** Outline the opaque pixels with marching squares, in units of 1/20 on the 100 unit canvas. */
function trace({ data, size }, tolerance = 0.8) {
  const at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? 0 : data[(y * size + x) * 4 + 3] / 255) - 0.5;
  const next = new Map();
  const lerp = (a, b) => a / (a - b);
  for (let y = -1; y < size; y++) for (let x = -1; x < size; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1);
    const code = (a > 0) | (b > 0) << 1 | (c > 0) << 2 | (d > 0) << 3;
    if (!code || code === 15) continue;
    // Name each crossed cell side so neighboring cells share its key.
    const top = `${x},${y}h`, bottom = `${x},${y + 1}h`, left = `${x},${y}v`, right = `${x + 1},${y}v`;
    const point = {
      [top]: [x + lerp(a, b), y], [bottom]: [x + lerp(d, c), y + 1],
      [left]: [x, y + lerp(a, d)], [right]: [x + 1, y + lerp(b, c)],
    };
    const link = (from, to) => next.set(from, { to, at: point[from] });
    const cases = {
      1: [[left, top]], 2: [[top, right]], 3: [[left, right]], 4: [[right, bottom]], 6: [[top, bottom]], 7: [[left, bottom]],
      8: [[bottom, left]], 9: [[bottom, top]], 11: [[bottom, right]], 12: [[right, left]], 13: [[right, top]], 14: [[top, left]],
      5: [[left, top], [right, bottom]], 10: [[top, right], [bottom, left]],
    };
    for (const [from, to] of cases[code]) link(from, to);
  }
  const k = 2000 / size;
  let d = "";
  while (next.size) {
    const loop = [];
    let key = next.keys().next().value;
    while (next.has(key)) {
      const step = next.get(key);
      next.delete(key);
      loop.push([(step.at[0] + 0.5) * k, (step.at[1] + 0.5) * k]);
      key = step.to;
    }
    const area = Math.abs(loop.reduce((sum, [x, y], i) => {
      const [u, v] = loop[(i + 1) % loop.length];
      return sum + x * v - u * y;
    }, 0)) / 2;
    if (area < 160) continue;
    const half = loop.length >> 1;
    const points = [...simplify(loop.slice(0, half + 1), tolerance).slice(0, -1), ...simplify([...loop.slice(half), loop[0]], tolerance).slice(0, -1)]
      .map(point => point.map(Math.round));
    d += `M${points[0].join(" ")}l`;
    for (let i = 1; i < points.length; i++) {
      const [dx, dy] = [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]];
      if (dx || dy) d += `${dx} ${dy} `;
    }
    d = d.trimEnd() + "z";
  }
  return d.replaceAll(" -", "-");
}

function simplify(points, tolerance) {
  const [a, b] = [points[0], points.at(-1)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0, index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const distance = length
      ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length
      : Math.hypot(x - a[0], y - a[1]);
    if (distance > far) [far, index] = [distance, i];
  }
  if (far <= tolerance) return [a, b];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

/** Lift contrast and color a little, the way a print is finished. */
function grade(value, mean, { contrast = 1.1, vivid = 1.12, lift = 1.04 }) {
  const x = Math.min(1, Math.max(0, (mean + (value - mean) * vivid) / 255 * lift));
  const curve = x * x * (3 - 2 * x);
  return 255 * (x + (curve - x) * (contrast - 1) * 2.4);
}

/** Crop, grade and pad the pixels past the outline so the clip never picks up a fringe. */
async function texture({ data, size }, box, finish, quality, detail = TEXTURE) {
  const pixels = Buffer.from(data);
  for (let i = 0; i < pixels.length; i += 4) {
    // Half covered pixels carry denoiser noise, so only solid ones may color the rim.
    if (pixels[i + 3] < 250) pixels.fill(0, i, i + 4);
    const mean = 0.3 * pixels[i] + 0.59 * pixels[i + 1] + 0.11 * pixels[i + 2];
    for (let j = 0; j < 3; j++) pixels[i + j] = Math.min(255, Math.max(0, grade(pixels[i + j], mean, finish)));
  }
  const [x, y, w, h] = box.map(n => Math.round(n / 100 * size));
  const [tw, th] = [box[2], box[3]].map(n => Math.max(8, Math.round(n / 100 * detail)));
  const cropped = await sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
    .extract({ left: x, top: y, width: w, height: h }).png().toBuffer();
  // Stack ever wider blurs under the sharp pixels to extend the rim colors outward.
  // Resize and sharpen only after that, or the cutout edge itself gets a halo.
  const layers = [];
  for (const sigma of [44, 18, 7, 2.6]) {
    const { data: soft } = await sharp(cropped).blur(sigma).raw().toBuffer({ resolveWithObject: true });
    for (let i = 3; i < soft.length; i += 4) soft[i] = Math.min(255, soft[i] * 40);
    layers.push({ input: soft, raw: { width: w, height: h, channels: 4 } });
  }
  const { dominant } = await sharp(cropped).flatten({ background: "#888" }).stats();
  const padded = await sharp({ create: { width: w, height: h, channels: 3, background: dominant } })
    .composite([...layers, { input: cropped }]).png().toBuffer();
  const bytes = await sharp(padded).resize(tw, th, { kernel: "lanczos3", fit: "fill" }).sharpen({ sigma: 0.55, m1: 0.5, m2: 0.7 }).jpeg({ quality, mozjpeg: true, chromaSubsampling: finish.chroma ?? "4:2:0" }).toBuffer();
  return { href: `data:image/jpeg;base64,${bytes.toString("base64")}`, bytes: bytes.length };
}

function bounds({ data, size }) {
  let [x0, y0, x1, y1] = [size, size, 0, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 8) continue;
    const x = (i >> 2) % size, y = Math.floor((i >> 2) / size);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < x0) return null;
  const low = n => Math.max(0, Math.floor(n / size * 100) - 1), high = n => Math.min(100, Math.ceil(n / size * 100) + 1);
  return [low(x0), low(y0), high(x1) - low(x0), high(y1) - low(y0)];
}

/** Even out bright and dark flowers before a palette color is laid over them. */
function toneMatrix({ data }) {
  const tones = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 250) tones.push((0.45 * data[i] + 0.48 * data[i + 1] + 0.07 * data[i + 2]) / 255);
  }
  tones.sort((a, b) => a - b);
  const low = tones[Math.floor(tones.length * 0.03)], high = tones[Math.floor(tones.length * 0.97)];
  const scale = Math.min(1.35, 0.62 / (high - low));
  const offset = 0.54 - scale * (high + low) / 2;
  const row = [0.45 * scale, 0.48 * scale, 0.07 * scale, 0, offset].map(n => round(n, 3)).join(" ");
  // Shadows lean warm, which keeps yellow from turning olive.
  const warm = [0.45 * scale, 0.48 * scale, 0.07 * scale, 0, offset + 0.12].map(n => round(n * 0.88, 3)).join(" ");
  return `${warm} ${row} ${row} 0 0 0 0 1`;
}

/** Color the root of a loose petal like the flower's own throat, and tone it all down so the flower in front stands out. */
function shade({ data }, map, base, tint, amount) {
  const [deep, tone] = [base, tint].map(color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)));
  for (let i = 0; i < map.size ** 2; i++) {
    const t = Math.min(1, Math.max(0, (map.data[i * 3 + 2] - 0.4) / 0.58)), depth = 0.75 * (1 - t * t * (3 - 2 * t));
    for (let j = 0; j < 3; j++) {
      data[i * 4 + j] += (deep[j] - data[i * 4 + j]) * depth;
      data[i * 4 + j] += (tone[j] - data[i * 4 + j]) * amount;
    }
  }
}

/** Rims are drawn twice: a thin line all around, then strokes that swell and taper like a pressed brush. */
const drawn = (id, lines, color, width) => `<g transform="scale(.1)" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${lines.vein}" fill="${color}" stroke="none" opacity=".5"/>
    <path id="${id}" d="${lines.rim}" stroke-width="${round(8 * width)}" opacity=".75"/>
    <path d="${lines.press}" fill="${color}" stroke="none"/>
${lines.fine && `    <path d="${lines.fine}" stroke-width="${round(5 * width)}" opacity=".55"/>\n`}  </g>`;
const sparkles = lines => `<path transform="scale(.1)" d="${lines.light}" fill="#FFF" opacity=".95"/>`;

const entries = JSON.parse(await readFile(catalog, "utf8")).filter(row => row.pack !== "petals");
for (const dir of ["animated", "still"]) await mkdir(new URL(`${dir}/`, root), { recursive: true });

for (const [i, flower] of flowers.entries()) {
  const { slug, name, motion = "breeze", accent, line, shadow = line, base = shadow, tone = line, tint = 0.12, stretch, finish = {}, quality = 72, throat, strokes = {} } = flower;
  const id = `wf-petals-${slug}`;
  const bloom = await load(`${slug}-bloom.png`), heart = existsSync(path.join(renders, `${slug}-heart.png`)) && await load(`${slug}-heart.png`);
  const petals = await texture(bloom, [0, 0, 100, 100], finish, quality);
  const box = heart && bounds(heart);
  // Some throats, like the frangipani's, hide everything inside.
  const stamens = box ? await texture(heart, box, finish, quality + 6) : { bytes: 0 };
  // A throat without stamens keeps its own gold when recolored, picked out by how much red outweighs blue.
  const gold = throat ? `
    <feComposite in2="SourceAlpha" operator="in" result="petals"/>
    <feColorMatrix in="SourceGraphic" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 1.9 0 -1.9 0 -.72"/>
    <feGaussianBlur stdDeviation=".4"/>
    <feComposite in2="SourceAlpha" operator="in" result="gold"/>
    <feMerge><feMergeNode in="petals"/><feMergeNode in="gold"/></feMerge>` : `
    <feComposite in2="SourceAlpha" operator="in"/>`;
  const time = round(7.2 + i * 5 % 12 / 4), frames = motionFrames(motion, i % 2 ? -1 : 1);
  const style = `<style>
@media (prefers-reduced-motion: no-preference) {
  [data-avatar="petals-${slug}"] [data-part] { transform-origin: 50px 50px; }
  [data-avatar="petals-${slug}"] [data-part="sway"] { animation: wf-petals-${slug}-sway ${time}s ease-in-out infinite; }
  [data-avatar="petals-${slug}"] [data-part="heart"] { animation: wf-petals-${slug}-heart ${round(time * 0.62)}s ease-in-out infinite; }
  [data-avatar="petals-${slug}"] [data-part="glint"] { animation: wf-petals-${slug}-glint ${round(time * 0.8)}s ease-in-out infinite; }
  @keyframes wf-petals-${slug}-sway { ${frames.sway} }
  @keyframes wf-petals-${slug}-heart { ${frames.heart} }
  @keyframes wf-petals-${slug}-glint { ${frames.glint} }
}
</style>`;
  const map = await loadMap(path.join(renders, `${slug}-map.npy`)), petal = await loadMap(path.join(renders, `${slug}-frill-map.npy`));
  const lines = ink(map, { seed: i + 3, ...strokes }), frillLines = ink(petal, { seed: i + 5, veins: 6, sparkle: 1, glint: 0.46, root: 0, scale: 1.9 });
  const loose = await load(`${slug}-frill.png`);
  shade(loose, petal, base, tone, tint);
  const reach = bounds(loose), frill = await texture(loose, reach, finish, 66, FRILL);
  // Extra petals grow out from behind the flower until they fill the shape, so it needs no backdrop.
  const collars = `<g data-layer="collars"><defs>
  <clipPath id="${id}-edge"><use href="#${id}-hem" transform="scale(.1)"/></clipPath>
  <g id="${id}-under"><g clip-path="url(#${id}-edge)"><image x="${reach[0]}" y="${reach[1]}" width="${reach[2]}" height="${reach[3]}" preserveAspectRatio="none" href="${frill.href}"/></g>${drawn(`${id}-hem`, frillLines, line, 1.9)}</g>
  <g id="${id}-glint">${sparkles(frillLines)}</g>
  <g id="${id}-over"><g transform="scale(.1)" fill="none" stroke="${line}" stroke-linejoin="round"><use href="#${id}-hem" stroke-width="110" opacity=".2"/><use href="#${id}-hem" stroke-width="60" opacity=".25"/></g><use href="#${id}-under"/></g>
  <radialGradient id="${id}-shade"><stop offset=".76" stop-color="${shadow}" stop-opacity=".6"/><stop offset="1" stop-color="${shadow}" stop-opacity="0"/></radialGradient>
</defs>
${["circle", "squircle", "square"].map(shape => {
    const petals = collar(shape, outline(petal), i + 9, stretch), scale = shape === "circle" ? 0.78 : 0.8;
    const place = ({ turn, out, length, across }, part) => `<use href="#${id}-${part}" transform="translate(50 50)rotate(${round(turn, 1)})translate(${round(out, 1)})scale(${round(length)} ${round(across)})translate(0-50)"/>`;
    return `<g data-collar="${shape}"><g filter="none"><circle cx="50" cy="50" r="32" fill="${line}"/>${petals.map(p => place(p, p.over ? "over" : "under")).join("")}<circle cx="51" cy="52" r="${shape === "circle" ? 36 : 37}" fill="url(#${id}-shade)"/>${lit(petals, petal, map, scale, frillLines.light).map(p => place(p, "glint")).join("")}</g></g>`;
  }).join("\n")}
</g>`;
  for (const kind of ["animated", "still"]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-labelledby="${id}-title" data-avatar="petals-${slug}">
<title id="${id}-title">${name}</title>
${kind === "animated" ? style : ""}
<defs>
  <clipPath id="${id}-rim"><path transform="scale(.05)" clip-rule="evenodd" d="${trace(bloom)}"/></clipPath>
${box ? `  <clipPath id="${id}-core"><path transform="scale(.05)" clip-rule="evenodd" d="${trace(heart, 0.9)}"/></clipPath>
` : ""}  <filter id="${id}-color" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
    <feColorMatrix values="${toneMatrix(bloom)}" result="tone"/>
    <feFlood flood-color="${accent}"/>
    <feComposite in2="tone" operator="arithmetic" k1="1.05" k2=".32" k3=".38" k4="-.12"/>${gold}
  </filter>
  ${collars}
</defs>
<g data-part="face"><g data-part="sway">
  <g filter="none"><g clip-path="url(#${id}-rim)"><image width="100" height="100" href="${petals.href}"/></g>${drawn(`${id}-line`, lines, line, 1)}</g>
  <g data-part="glint">${sparkles(lines)}</g>
${box ? `  <g data-part="lean"><g data-part="heart"><g clip-path="url(#${id}-core)"><image x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" preserveAspectRatio="none" href="${stamens.href}"/></g></g></g>
` : ""}</g></g>
</svg>
`;
    await writeFile(new URL(`${kind}/${slug}.svg`, root), svg);
    if (kind === "still") console.log(`${slug}: ${(petals.bytes / 1024).toFixed(1)} + ${(stamens.bytes / 1024).toFixed(1)} + ${(frill.bytes / 1024).toFixed(1)} KiB textures, ${(svg.length / 1024).toFixed(1)} KiB SVG`);
  }
  entries.push({ id: `petals/${slug}`, pack: "petals", name, src: `/art/petals/animated/${slug}.svg`, still: `/art/petals/still/${slug}.svg`, slug, defaultBg: accent });
}
await writeFile(catalog, JSON.stringify(entries, null, 2) + "\n");

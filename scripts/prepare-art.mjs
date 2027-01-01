import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { desktopFillLimit, heroLineup, mobileFillLimit } from "../lib/hero-lineup.js";
import { audiencePages } from "../lib/audience-pages.js";
import { splitPetalLayers } from "../packages/avatars/scripts/petals/ink.mjs";

const rootDirectory = fileURLToPath(new URL("..", import.meta.url));
const packageDirectory = path.join(rootDirectory, "packages", "avatars");
const assets = path.join(packageDirectory, "assets");
const output = path.join(rootDirectory, "public", "art");
const downloads = path.join(rootDirectory, "public", "downloads");
const manifestPath = path.join(rootDirectory, "node_modules", ".cache", "winkfold-prepare-art.json");
const generated = path.join(packageDirectory, "src", "generated");
const catalogPath = path.join(packageDirectory, "catalog.json");
const dist = path.join(packageDirectory, "dist");
const modules = path.join(rootDirectory, "node_modules");

async function listFiles(directory, skip = () => false) {
  const files = [];
  const subdirectories = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (skip(file, entry.name)) continue;
    if (entry.isDirectory()) subdirectories.push(listFiles(file, skip));
    else files.push(file);
  }
  return files.concat(...await Promise.all(subdirectories));
}

async function fingerprint() {
  const files = [
    fileURLToPath(import.meta.url),
    path.join(rootDirectory, "lib", "hero-lineup.js"),
    path.join(rootDirectory, "lib", "audience-pages.js"),
    path.join(rootDirectory, "package-lock.json"),
    ...["typescript", "rolldown"].map(name => path.join(modules, name, "package.json")),
    ...await listFiles(packageDirectory, (file, name) =>
      file === dist || name === "node_modules" || name === ".git" || name.endsWith(".tgz")),
  ].sort();
  const bytes = await Promise.all(files.map(file => readFile(file)));
  const hash = createHash("sha256").update(process.version);
  files.forEach((file, i) => {
    hash.update(JSON.stringify(path.relative(rootDirectory, file)));
    hash.update(createHash("sha256").update(bytes[i]).digest());
  });
  return hash.digest("hex");
}

async function outputMetadata(filename) {
  const files = [
    catalogPath,
    path.join(downloads, filename),
    ...(await Promise.all([generated, dist, output].map(directory => listFiles(directory)))).flat(),
  ].sort();
  return Promise.all(files.map(async file => {
    const { size, mtimeMs } = await stat(file);
    return [path.relative(rootDirectory, file), size, mtimeMs];
  }));
}

async function cachedSummary(inputHash) {
  try {
    const { input, outputs, summary } = JSON.parse(await readFile(manifestPath, "utf8"));
    const filename = /^Prepared ([\w.-]+\.tgz) \([1-9]\d* files\)$/.exec(summary)?.[1];
    if (filename && input === inputHash && isDeepStrictEqual(outputs, await outputMetadata(filename))) {
      return summary;
    }
  } catch {
    return undefined;
  }
}

const inputHash = await fingerprint().catch(() => undefined);
const cached = inputHash && await cachedSummary(inputHash);
if (cached) {
  console.log(cached);
  process.exit(0);
}

const { default: sharp } = await import("sharp");

function runPackageStage(entry, ...args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [entry, ...args], { cwd: packageDirectory, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${entry} failed (${signal ?? code})`));
    });
  });
}

async function buildPackage() {
  const tscEntry = path.join(modules, "typescript", "bin", "tsc");
  await runPackageStage(tscEntry, "-p", path.join(packageDirectory, "tsconfig.json"));
  await runPackageStage(path.join(packageDirectory, "scripts", "build-styles.mjs"));
  await runPackageStage(path.join(packageDirectory, "scripts", "minify-dist.mjs"));
}

const fruitShapes = ["auto", "circle", "squircle", "square"];
const texturePattern = /data:image\/webp;base64,[^"]+/g;
const fruitDrawing = ({ body, shapes }, shape) => shape === "auto" ? body : shapes[shape];

async function encodeFruitTextures(fruits) {
  const previewScale = 144 / 200;
  const sources = [...new Set(fruitShapes.flatMap(shape =>
    fruits.flatMap(avatar => fruitDrawing(avatar, shape).match(texturePattern) ?? [])
  ))];
  const queue = sources.entries();
  const encoded = [];
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism(), sources.length) }, async () => {
    for (const [index, source] of queue) {
      const image = sharp(Buffer.from(source.split(",")[1], "base64"));
      const { width, height, hasAlpha } = await image.metadata();
      let pipe = image.resize(Math.ceil(width * previewScale), Math.ceil(height * previewScale), { fit: "fill", kernel: "mitchell" })
        .sharpen({ sigma: 0.65, m1: 1, m2: 1.6 });
      if (!hasAlpha) pipe = pipe.removeAlpha();
      encoded[index] = await pipe.webp({ quality: 72, alphaQuality: 32, effort: 6, smartSubsample: true }).toBuffer();
    }
  }));
  return sources.map((source, index) => [source, encoded[index]]);
}

// Encode previews from the compiled SVG data while TypeScript emits the package.
const { compileArt } = await import("../packages/avatars/scripts/compile-art.mjs");
const fruits = await compileArt();
const [packageBuild, fruitTextures] = await Promise.allSettled([buildPackage(), encodeFruitTextures(fruits)]);
if (packageBuild.status === "rejected") throw packageBuild.reason;
if (fruitTextures.status === "rejected") throw fruitTextures.reason;

// 5. Mirror raw assets into public/art for static playground demos
await mkdir(output, { recursive: true });
await cp(assets, output, { recursive: true });

// A single content key lets returning visitors reuse both editions of each face.
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const artHash = createHash("sha256");
const filesToHash = catalog.flatMap(({ pack, slug, src, still, id }) => {
  if (id !== `${pack}/${slug}` || src !== `/art/${pack}/animated/${slug}.svg` || still !== `/art/${pack}/still/${slug}.svg`) {
    throw new Error(`Unexpected hero asset paths for ${id}`);
  }
  return [src, still];
});
const contents = await Promise.all(filesToHash.map(async file => {
  const target = path.join(rootDirectory, "public", file);
  const bytes = await readFile(target);
  const fruit = file.startsWith("/art/fruits/");
  if (!fruit && !file.startsWith("/art/petals/")) return bytes;

  // Standalone SVGs always show the unframed drawing. Hash and bundle only what we serve.
  const body = fruit
    ? bytes.toString("utf8").replace(/<defs data-layer="shapes">[\s\S]*?<\/defs>\n?/, "")
    : splitPetalLayers(bytes.toString("utf8"), file).body;
  await writeFile(target, body);
  return Buffer.from(body);
}));
contents.forEach((bytes, i) => artHash.update(filesToHash[i]).update(bytes));

// Leave room for high-density displays and hover zoom on the 56px cards.
// Keep the same moving layers, pivots, color filters and vector highlights.
const { FRUITS_AVATARS } = await import("../packages/avatars/dist/fruits-server.js");
const thumbnails = new Map();
const textureOutput = path.join(output, "fruit-textures");
await rm(textureOutput, { recursive: true, force: true });
await mkdir(textureOutput, { recursive: true });
for (const [source, bytes] of fruitTextures.value) {
  const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 24);
  const filename = `${digest}.webp`;
  await writeFile(path.join(textureOutput, filename), bytes);
  thumbnails.set(source, `/art/fruit-textures/${filename}`);
}
for (const shape of fruitShapes) {
  const previews = [], originals = {};
  for (const { body, shapes, ...item } of FRUITS_AVATARS) {
    const drawing = fruitDrawing({ body, shapes }, shape);
    const layout = art => shape === "auto" ? { body: art, shapes: {} } : { body: "", shapes: { [shape]: art } };
    previews.push({ ...item, ...layout(drawing.replace(texturePattern, source => thumbnails.get(source))) });
    originals[item.slug] = [...drawing.matchAll(/data:image\/webp;base64,([^"]+)/g)].map(match => match[1]);
  }
  for (const [kind, entries] of [["grid", previews], ["inspector", originals]]) {
    const bundle = JSON.stringify(entries);
    artHash.update(bundle);
    await writeFile(path.join(output, `field-fruits-${kind}-${shape}.json`), bundle);
  }
}

const { lineup, pieces } = heroLineup(catalog);
const extras = lineup.filter(item => !pieces.includes(item));
const art = new Map(filesToHash.map((file, i) => [file, contents[i].toString("utf8")]));
for (const [edition, limit] of [["still", mobileFillLimit], ["animated", desktopFillLimit]]) {
  const field = [...pieces, ...extras.slice(0, limit)];
  const bundle = JSON.stringify(Object.fromEntries(field.map(item => [item.id, art.get(edition === "still" ? item.still : item.src)])));
  artHash.update(bundle);
  await writeFile(path.join(output, `field-${edition}.json`), bundle);
}
await writeFile(path.join(output, "version.txt"), artHash.digest("hex").slice(0, 16));

// Each chart image keeps its own animation and selects one still by URL fragment.
const faces = audiencePages.flatMap(({ pack, faces }) => faces.map(slug => {
  const svg = art.get(`/art/${pack}/still/${slug}.svg`);
  if (!svg?.startsWith("<svg ")) throw new Error(`Missing audience face: ${pack}/${slug}`);
  // Blocks specify a 200px viewport. Nested faces must fill the parent viewport instead.
  return svg.replace(/^<svg [^>]+>/, tag =>
    tag.replace(/ (width|height)="[^"]*"/g, "").replace("<svg ", `<svg id="${pack}-${slug}" `)
  );
}));
const audience = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<style>svg[id]:not(:target){display:none}</style>
${faces.join("")}</svg>`;
await writeFile(path.join(output, "audience.svg"), audience);

// 6. Pack the full library (dist + types + styles + catalog) into public/downloads
await mkdir(downloads, { recursive: true });
const npmExecPath = process.env.npm_execpath;
const packArgs = ["pack", "--ignore-scripts", "--json", "--pack-destination", downloads];
const result = npmExecPath
  ? execFileSync(process.execPath, [npmExecPath, ...packArgs], {
      cwd: packageDirectory,
      encoding: "utf8",
    })
  : execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", packArgs, {
      cwd: packageDirectory,
      encoding: "utf8",
      shell: process.platform === "win32",
    });

const packed = JSON.parse(result);
const { filename, files } = Array.isArray(packed) ? packed[0] : Object.values(packed)[0];
const requiredPaths = [
  "dist/index.js",
  "dist/index.d.ts",
  "dist/server.js",
  "dist/server.d.ts",
  "dist/core.js",
  "dist/assign.js",
  "dist/assign.d.ts",
  "dist/generated/ids.js",
  "dist/web.js",
  "dist/web/register.js",
  "dist/blocks.js",
  "dist/doodles.js",
  "dist/profiles.js",
  "dist/bloom.js",
  "dist/bloom.d.ts",
  "dist/stamps.js",
  "dist/stamps.d.ts",
  ...["blots", "bauhaus", "planets", "petals", "fruits", "orcs"].flatMap(pack => [
    `dist/${pack}.js`, `dist/${pack}.d.ts`, `dist/styles/${pack}.css`,
  ]),
  "dist/fruits-server.js",
  "dist/fruits-server.d.ts",
  ...catalog.filter(item => item.pack === "fruits").flatMap(({ slug }) =>
    ["fruit", "single-fruit"].flatMap(prefix => [`dist/generated/${prefix}-${slug}.js`, `dist/generated/${prefix}-${slug}.d.ts`])),
  "dist/pixels.js",
  "dist/pixels.d.ts",
  "dist/styles.css",
  "catalog.json",
  "LICENSE",
  "NOTICE",
];
for (const required of requiredPaths) {
  if (!files.some((file) => file.path === required)) {
    throw new Error(`The packed avatar library is missing ${required}.`);
  }
}
const summary = `Prepared ${filename} (${files.length} files)`;
const pendingManifest = `${manifestPath}.${process.pid}`;
try {
  if (inputHash && await fingerprint() === inputHash) {
    const outputs = await outputMetadata(filename);
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(pendingManifest, JSON.stringify({ input: inputHash, outputs, summary }));
    await rename(pendingManifest, manifestPath);
  } else {
    await rm(manifestPath, { force: true });
  }
} catch {
  await rm(pendingManifest, { force: true }).catch(() => {});
  await rm(manifestPath, { force: true }).catch(() => {});
}
console.log(summary);

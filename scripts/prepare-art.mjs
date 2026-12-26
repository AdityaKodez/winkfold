import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { desktopFillLimit, heroLineup, mobileFillLimit } from "../lib/hero-lineup.js";
import { audiencePages } from "../lib/audience-pages.js";

const rootDirectory = fileURLToPath(new URL("..", import.meta.url));
const packageDirectory = path.join(rootDirectory, "packages", "avatars");
const assets = path.join(packageDirectory, "assets");
const output = path.join(rootDirectory, "public", "art");
const downloads = path.join(rootDirectory, "public", "downloads");

// 1. Compile source SVGs into compact TypeScript data modules
execFileSync(
  process.execPath,
  [path.join(packageDirectory, "scripts", "compile-art.mjs")],
  { cwd: packageDirectory, stdio: "inherit" }
);

// 2. Build ESM + TypeScript declarations into packages/avatars/dist
const tscEntry = path.join(rootDirectory, "node_modules", "typescript", "bin", "tsc");
execFileSync(
  process.execPath,
  [tscEntry, "-p", path.join(packageDirectory, "tsconfig.json")],
  { cwd: packageDirectory, stdio: "inherit" }
);

// 3. Emit static deduplicated CSS stylesheets into packages/avatars/dist
execFileSync(
  process.execPath,
  [path.join(packageDirectory, "scripts", "build-styles.mjs")],
  { cwd: packageDirectory, stdio: "inherit" }
);

// 4. Minify the compiled modules in place
execFileSync(
  process.execPath,
  [path.join(packageDirectory, "scripts", "minify-dist.mjs")],
  { cwd: packageDirectory, stdio: "inherit" }
);

// 5. Mirror raw assets into public/art for static playground demos
await mkdir(output, { recursive: true });
await cp(assets, output, { recursive: true });

// A single content key lets returning visitors reuse both editions of each face.
const catalog = JSON.parse(await readFile(path.join(packageDirectory, "catalog.json"), "utf8"));
const artHash = createHash("sha256");
const filesToHash = catalog.flatMap(({ pack, slug, src, still, id }) => {
  if (id !== `${pack}/${slug}` || src !== `/art/${pack}/animated/${slug}.svg` || still !== `/art/${pack}/still/${slug}.svg`) {
    throw new Error(`Unexpected hero asset paths for ${id}`);
  }
  return [src, still];
});
const contents = await Promise.all(filesToHash.map(file => readFile(path.join(rootDirectory, "public", file))));
contents.forEach((bytes, i) => artHash.update(filesToHash[i]).update(bytes));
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
  ...["blots", "bauhaus", "planets", "petals"].flatMap(pack => [
    `dist/${pack}.js`, `dist/${pack}.d.ts`, `dist/styles/${pack}.css`,
  ]),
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
console.log(`Prepared ${filename} (${files.length} files)`);

import { execFileSync } from "node:child_process";
import { cp, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

// 3. Mirror raw assets into public/art for static playground demos
await mkdir(output, { recursive: true });
await cp(assets, output, { recursive: true });

// 4. Pack the full library (dist + types + assets + catalog) into public/downloads
await mkdir(downloads, { recursive: true });
const npmPath = process.env.npm_execpath;
if (!npmPath) {
  throw new Error("Run npm run predev or npm run prebuild to prepare the avatar library.");
}

const result = execFileSync(
  process.execPath,
  [npmPath, "pack", "--ignore-scripts", "--json", "--pack-destination", downloads],
  { cwd: packageDirectory, encoding: "utf8" }
);

const packed = JSON.parse(result);
const { filename, files } = Array.isArray(packed) ? packed[0] : Object.values(packed)[0];
const requiredPaths = [
  "dist/index.js",
  "dist/index.d.ts",
  "dist/core.js",
  "dist/blocks.js",
  "dist/doodles.js",
  "dist/profiles.js",
  "dist/bloom.js",
  "dist/bloom.d.ts",
  "catalog.json",
];
for (const required of requiredPaths) {
  if (!files.some((file) => file.path === required)) {
    throw new Error(`The packed avatar library is missing ${required}.`);
  }
}
console.log(`Prepared ${filename} (${files.length} files)`);

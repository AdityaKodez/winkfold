import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { minifySync } from "rolldown/utils";

// Minify each module in place. Every subpath, export and "use client" boundary stays as published.
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const files = (await readdir(dist, { recursive: true })).filter(file => file.endsWith(".js"));
let before = 0, after = 0;

await Promise.all(files.map(async (file) => {
  const target = path.join(dist, file);
  const source = await readFile(target, "utf8");
  // Match the tsconfig target so the output never needs a newer browser.
  const { code, errors } = minifySync(target, source, { module: true, compress: { target: "es2020" }, mangle: true });
  if (errors.length) throw new Error(`Could not minify ${file}: ${errors[0].message}`);
  before += Buffer.byteLength(source);
  after += Buffer.byteLength(code);
  await writeFile(target, code, "utf8");
}));

console.log(`Minified ${files.length} modules (${(before / 1024).toFixed(1)} KB to ${(after / 1024).toFixed(1)} KB)`);

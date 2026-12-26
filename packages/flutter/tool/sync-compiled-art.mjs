// Regenerates assets/compiled-art.json and lib/src/compiled_art.g.dart from the
// TypeScript compiled art (`packages/avatars/src/generated`).
//
// Usage (from packages/flutter, with bun installed):
//   bun tool/sync-compiled-art.mjs
//   (or: node --experimental-strip-types tool/sync-compiled-art.mjs)
//
// Run `npm --workspace=@winkfold/avatars run build` first when the TypeScript
// package changed, so the generated modules are current. The port is pinned to
// @winkfold/avatars 2.7.0; bump the version here when the upstream version and
// catalog change.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const generatedDir = path.resolve(root, "../avatars/src/generated");
const generated = await import(path.join(generatedDir, "index.ts"));

const avatars = generated.ALL_AVATARS;
const payload = {
  source: "@winkfold/avatars 2.7.0 packages/avatars/src/generated (ALL_AVATARS after attachPackCss)",
  order: avatars.map((a) => a.id),
  profilesBaseRules: generated.PROFILES_BASE_RULES,
  profilesReactionCss: generated.PROFILES_REACTION_CSS,
  avatars,
};

const json = JSON.stringify(payload);
const jsonPath = path.join(root, "assets/compiled-art.json");
const dartPath = path.join(root, "lib/src/compiled_art.g.dart");
const dart =
  "// Auto-generated from assets/compiled-art.json by tool/sync-compiled-art.mjs - do not edit manually.\n\n" +
  "const String compiledArtJson = r'''" +
  json +
  "''';\n";

const previousJson = await readFile(jsonPath, "utf8").catch(() => null);
const previousDart = await readFile(dartPath, "utf8").catch(() => null);
if (previousJson !== json) await writeFile(jsonPath, json, "utf8");
if (previousDart !== dart) await writeFile(dartPath, dart, "utf8");
console.log(
  `${previousJson === json ? "unchanged" : "updated"} assets/compiled-art.json (${json.length} bytes, ${avatars.length} avatars); ` +
  `${previousDart === dart ? "unchanged" : "updated"} lib/src/compiled_art.g.dart`,
);

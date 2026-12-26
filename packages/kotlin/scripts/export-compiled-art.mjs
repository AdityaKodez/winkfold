// Regenerate the Kotlin package's bundled compiled-art.json from the TypeScript
// sources (`@winkfold/avatars`). Run from packages/kotlin with Bun:
//   bun scripts/export-compiled-art.mjs
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ALL_AVATARS,
  PROFILES_BASE_RULES,
  PROFILES_REACTION_CSS,
} from "../../avatars/src/generated/index.ts";

const pkgDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const avatarsPkg = JSON.parse(
  await readFile(path.join(pkgDir, "..", "avatars", "package.json"), "utf8"),
);
const out = path.join(pkgDir, "src", "main", "resources", "dev", "winkfold", "avatar", "compiled-art.json");

const payload = {
  source: `@winkfold/avatars ${avatarsPkg.version} packages/avatars/src/generated (ALL_AVATARS after attachPackCss)`,
  order: ALL_AVATARS.map((avatar) => avatar.id),
  profilesBaseRules: PROFILES_BASE_RULES,
  profilesReactionCss: PROFILES_REACTION_CSS,
  avatars: ALL_AVATARS,
};

await writeFile(out, JSON.stringify(payload, null, 2), "utf8");
console.log(`Wrote ${ALL_AVATARS.length} compiled avatars to ${path.relative(process.cwd(), out)}`);

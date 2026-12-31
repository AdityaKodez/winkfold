// Run against an existing dist with: node packages/avatars/scripts/verify-bundles.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const react = /^react(?:-dom)?(?:$|\/)/;
const packBudgetsKiB = {
  doodles: 42,
  blocks: 23,
  profiles: 37,
  bloom: 19.75,
  stamps: 19.75,
  pixels: 22.5,
  blots: 21.25,
  bauhaus: 26,
  planets: 75,
  petals: 300,
  // Four painted shapes for each of the 20 fruits.
  fruits: 880,
  orcs: 27,
};
const catalog = JSON.parse(readFileSync(new URL("../catalog.json", import.meta.url), "utf8"));
assert.deepEqual(new Set(Object.keys(packBudgetsKiB)), new Set(catalog.map(item => item.pack)),
  "Every catalog pack must have a consumer bundle budget");

// Build each consumer separately so shared code counts toward every standalone import.
async function checkBundle(subpath, names, maxKiB, consumer) {
  const specifier = `@winkfold/avatars${subpath}`;
  const label = `${specifier} (${names.join(", ")})`;
  const bindings = names[0] === "default" ? "Avatar" : `{ ${names.join(", ")} }`;
  const source = consumer
    ? `import ${bindings} from "${specifier}";\n${consumer}`
    : `export ${bindings} from "${specifier}";`;
  const bundle = await rolldown({
    cwd,
    input: "virtual:consumer",
    platform: "browser",
    external: react,
    plugins: [{
      name: "consumer",
      resolveId(id) { if (id === "virtual:consumer") return "\0virtual:consumer"; },
      load(id) { if (id === "\0virtual:consumer") return source; },
    }],
    onLog(level, log, handler) {
      if (log.code === "MODULE_LEVEL_DIRECTIVE") return;
      handler(log.code === "UNRESOLVED_IMPORT" ? "error" : level, log);
    },
  });
  try {
    const { output } = await bundle.generate({ format: "esm", minify: true });
    assert.equal(output.length, 1, `${label} must produce a single bundle`);
    const [chunk] = output;
    assert.ok(chunk.type === "chunk" && chunk.isEntry, `${label} missing entry chunk`);
    assert.deepEqual(chunk.exports.sort(), consumer ? ["default"] : [...names].sort(), label);
    assert.deepEqual(chunk.dynamicImports, [], `${label} has unmeasured dynamic imports`);
    for (const id of chunk.imports) assert.match(id, react, `${label} externalized ${id}`);

    // An unused import can be tree-shaken out, leaving a tiny, misleading passing fixture.
    const rendered = Object.entries(chunk.modules)
      .filter(([id, mod]) => id.startsWith(dist) && mod.renderedLength > 0)
      .flatMap(([, mod]) => mod.renderedExports);
    for (const name of names) {
      assert.ok(rendered.includes(name), `${label} did not bundle ${name} from dist`);
    }

    const gz = gzipSync(chunk.code).byteLength;
    console.log(`${label}: ${Buffer.byteLength(chunk.code)} B minified, ${gz} B gzip (${(gz / 1024).toFixed(1)} KiB)`);
    assert.ok(gz <= maxKiB * 1024, `Bundle budget exceeded for ${label}: ${gz} B > ${maxKiB} KiB gzip`);
  } finally {
    await bundle.close();
  }
}

const renderAvatar = (component, variant = "") => `
  import { createElement } from "react";
  export default function render(name) {
    return createElement(${component}, { name, size: 32, interactive: true, ${variant} });
  }`;

// The root and core renderers include both embedded texture phases of all 20 planets.
const planetTexturesKiB = 60;
// Petal, stamen and loose petal textures, drawn lines and shape layouts for each of the 12 flowers.
const flowerTexturesKiB = 280;
// Room added for the 24 orcs. The limits below already had slack for the rest of their art and motion.
const orcArtKiB = 5;
await checkBundle("", ["default"], 112 + planetTexturesKiB + flowerTexturesKiB + orcArtKiB, renderAvatar("Avatar", 'variant: "blocks"'));
for (const [pack, maxKiB] of Object.entries(packBudgetsKiB)) {
  const component = `${pack[0].toUpperCase()}${pack.slice(1)}Avatar`;
  await checkBundle(`/${pack}`, [component], maxKiB, renderAvatar(component));
}

for (const item of catalog.filter(item => item.pack === "fruits")) {
  await checkBundle(`/${item.id}`, ["FruitsAvatar"], 108, renderAvatar("FruitsAvatar"));
}
await checkBundle("/interact", ["applyPointerTracking", "resetPointerTracking"], 1.35);
await checkBundle("/assign", ["assignAvatars"], 4);
await checkBundle("/core", ["hashSeed"], 0.875);
await checkBundle("/core", ["PALETTES"], 1);
await checkBundle("/core", ["renderSvgFromPool", "BLOCKS_AVATARS"], 18, `
  export default function render(name) {
    return renderSvgFromPool(BLOCKS_AVATARS, { name, variant: "blocks", size: 32 });
  }`);
await checkBundle("/core", ["renderAvatarSvg"], 107 + planetTexturesKiB + flowerTexturesKiB + orcArtKiB, `
  export default function render(name) {
    return renderAvatarSvg({ name, variant: "blocks", size: 32 });
  }`);

// Run after compiling the package. Optional arguments are directories containing
// core.js, e.g. node scripts/bench-engine.mjs dist/before dist/after
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const dirs = process.argv.slice(2);
const builds = dirs.length
  ? await Promise.all(dirs.map(dir => import(pathToFileURL(resolve(dir, "core.js")))))
  : [await import("../dist/core.js")];
const catalog = builds[0].ALL_AVATARS.map(({ id }) => ({ avatar: id }));
const names = Array.from({ length: 512 }, (_, i) => ({ name: `Member ${i}` }));
const prefixed = catalog.map((input, i) => ({ ...input, idPrefix: `member-${i}`, embedStyles: false }));
const mixed = catalog.map(({ avatar }, i) => ({
  avatar, name: `Member & ${i}`, title: true, interactive: true,
  shape: ["auto", "circle", "squircle", "square"][i % 4],
  motion: ["hover", "always", "off", "auto"][i % 4],
  colors: "vivid", season: "winter", reaction: "curious",
}));

function measure(render, inputs, repeats) {
  const start = performance.now();
  let length = 0;
  for (let n = 0; n < repeats; n++) {
    for (const input of inputs) length += render(input).length;
  }
  assert.ok(length > 0);
  return performance.now() - start;
}

function median(values) {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

console.log(process.version, dirs.length ? dirs : ["dist"]);
for (const [label, inputs, repeats, select, strict = true] of [
  ["seeded", names, 50, b => b.renderAvatarSvg],
  ["catalog", catalog, 150, b => b.renderAvatarSvg],
  ["markup", names, 50, b => input => b.buildAvatarSvg(b.ALL_AVATARS, input, b.PROFILES_REACTION_CSS).innerMarkup],
  ["interactive", mixed, 100, b => b.renderAvatarSvg],
  ["prefixed", prefixed, 150, b => b.renderAvatarSvg],
  // Stylesheet builder intentionally changed format (flat selectors, ~24% smaller).
  ["stylesheet", [undefined], 30, b => b.buildAvatarStylesheet, false],
]) {
  const renders = builds.map(select);
  const samples = renders.map(() => []);
  const hash = createHash("sha256");
  for (const input of inputs) {
    const expected = renders[0](input);
    hash.update(expected);
    for (const render of renders.slice(1)) {
      const actual = render(input);
      if (strict) assert.equal(actual, expected);
    }
  }
  // Reverse order on adjacent rounds. Discard three warmups, keep 31 pairs.
  for (let round = 0; round < 34; round++) {
    for (let i = 0; i < renders.length; i++) {
      const index = round % 2 ? renders.length - 1 - i : i;
      const ms = measure(renders[index], inputs, repeats);
      if (round >= 3) samples[index].push(ms);
    }
  }
  const medians = samples.map(times => median(times).toFixed(2));
  console.log(label, repeats * inputs.length, "calls, median ms", medians, hash.digest("hex"));
  for (const times of samples.slice(1)) {
    const ratios = times.map((ms, i) => samples[0][i] / ms);
    console.log("median paired speedup", median(ratios).toFixed(3), "wins", ratios.filter(r => r > 1).length, "/", ratios.length);
  }
}

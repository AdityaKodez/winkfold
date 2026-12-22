// Node 22.15+ with the workspace avatar package prepared.
// node --experimental-strip-types scripts/bench-avatar-api.mjs [--wasm]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { registerHooks } from "node:module";

const wasm = process.argv.includes("--wasm");
registerHooks({
  resolve(id, context, next) {
    if (wasm && id === "@/lib/render-png") id += ".worker";
    if (id.startsWith("@/lib/")) return next(new URL(`..${id.slice(1)}.ts`, import.meta.url).href, context);
    if (id === "./library-palettes" || id === "./avatar-engine") return next(id + ".ts", context);
    if (id.endsWith(".wasm?module")) {
      const { url } = next(id.split("?")[0], context);
      const code = `import {readFileSync} from 'node:fs'; export default new WebAssembly.Module(readFileSync(new URL(${JSON.stringify(url)})));`;
      return { url: "data:text/javascript," + encodeURIComponent(code), shortCircuit: true };
    }
    return next(id, context);
  },
});

const request = (query, etag) => ({
  nextUrl: new URL("https://example.org/?" + query),
  headers: new Headers(etag ? { "if-none-match": etag } : {}),
});
const digest = createHash("sha256");
async function check(get, query) {
  const res = await get(request(query));
  assert.equal(res.status, 200);
  const bytes = Buffer.from(await res.arrayBuffer());
  const etag = res.headers.get("etag");
  assert.equal(etag, `"${createHash("sha256").update(bytes).digest("base64url").slice(0, 20)}"`);
  const conditional = await get(request(query, `"other", W/${etag}`));
  assert.equal(conditional.status, 304);
  assert.equal(conditional.body, null);
  assert.deepEqual([...conditional.headers], [...res.headers]);
  digest.update(JSON.stringify([...res.headers])).update(bytes);
  return bytes;
}

const samples = new Map();
async function time(label, fn, count = 1) {
  const start = performance.now();
  for (let i = 0; i < count; i++) await fn(i);
  const ms = (performance.now() - start) / count;
  if (!samples.has(label)) samples.set(label, []);
  samples.get(label).push(ms);
}

const svg = request("avatar=doodles/side-eye&name=Alex");
const png = request("avatar=doodles/side-eye&name=Alex&format=png&size=256");
// Isolate route and renderer startup from the shared engine and Node's one-time TS loader cost.
const { ALL_AVATARS, resolveSeason } = await import("@winkfold/avatars/core");
await import("../lib/avatar-api.ts");
await import("../lib/lru-cache.ts");
await new Response("ok").arrayBuffer();
let avatar;
await time("import + first SVG", async () => {
  ({ GET: avatar } = await import("../app/api/avatar/route.ts"));
  await (await avatar(svg)).arrayBuffer();
});
await time("first PNG after SVG", async () => (await avatar(png)).arrayBuffer());
const packs = [...new Set(ALL_AVATARS.map(item => item.pack))];
const zip = "../app/api/avatars/zip/route.ts";
const all = request("pack=all");
const each = packs.map(pack => request("pack=" + pack));
async function getPacks(get) {
  for (const req of each) await get(req);
}
// Measure handler return. Each import gets a fresh route-level LRU with a warm engine.
for (let round = 0; round < 7; round++) {
  await time("SVG hit", () => avatar(svg), 1000);
  await time("PNG hit", () => avatar(png), 1000);
  const { GET: allFirst } = await import(`${zip}?all=${round}`);
  const { GET: packsFirst } = await import(`${zip}?packs=${round}`);
  await time("full ZIP miss", () => allFirst(all));
  await time("full ZIP hit", () => allFirst(all), 20);
  await time("packs after full ZIP", () => getPacks(allFirst));
  await time("independent packs", () => getPacks(packsFirst));
  await time("full ZIP after packs", () => packsFirst(all));
}
console.log(process.version, wasm ? "WASM in Node" : "native", "median ms per operation (first calls sampled once)");
for (const [label, values] of samples) {
  console.log(label, values.sort((a, b) => a - b)[Math.floor(values.length / 2)].toFixed(4));
}

for (const query of ["name=Alex", "name=Sam", "name=Alex&title=%26%3C%22&download=1", "variant=profiles&reaction=sleepy",
  "variant=stamps&season=winter&size=16", "variant=stamps&season=winter&size=16&format=png", "format=png&size=999"]) {
  await check(avatar, query);
}
const { GET: a } = await import(zip + "?check=all");
const { GET: b } = await import(zip + "?check=packs");
for (const get of [a, avatar]) {
  const bad = await get(request("season=other"));
  assert.equal(bad.status, 400);
  assert.equal(await bad.text(), "Invalid season");
  const auto = await get(request("pack=stamps&season=auto"));
  const pinned = await get(request("pack=stamps&season=" + resolveSeason("auto")));
  assert.equal(auto.headers.get("cache-control"), "public, no-cache");
  assert.equal(pinned.headers.get("cache-control"), "public, max-age=31536000, immutable");
  assert.deepEqual(await auto.arrayBuffer(), await pinned.arrayBuffer());
}
for (const options of ["", "&palette=vivid&shape=circle&season=winter", "&palette=fig&shape=square"]) {
  const full = await check(a, "pack=all" + options);
  for (const pack of packs) {
    const query = "pack=" + pack + options;
    assert.deepEqual(await check(a, query), await check(b, query));
  }
  assert.deepEqual(await check(b, "pack=all" + options), full);
}
const standard = await check(a, "pack=doodles");
for (const options of ["size=16", "size=513", "colors=red,blue", "background=red"]) {
  assert.notDeepEqual(await check(a, "pack=doodles&" + options), standard);
}
assert.deepEqual(await check(a, "pack=doodles"), standard);
console.log("Response digest", digest.digest("hex"));

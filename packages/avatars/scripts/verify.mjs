import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { assignAvatars } from "@winkfold/avatars/assign";
import { escapeXml, resolveSvgA11yProps } from "@winkfold/avatars/art";

import Avatar, { AvatarGroup, PALETTES, WinkfoldProvider, resolveAvatar } from "../dist/index.js";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import {
  ALL_AVATARS,
  SEASONS,
  resolveSeason,
  buildAvatarStylesheet,
  hashSeed,
  pickContrastInk,
  pickStampInk,
  relativeLuminance,
  renderAvatarDataUri,
  renderAvatarSvg,
} from "../dist/core.js";
import { currentSeason } from "../dist/seasons/calendar.js";
import ServerAvatar, {
  AvatarGroup as ServerAvatarGroup,
  BlocksAvatar as ServerBlocksAvatar,
  BlocksAvatarGroup as ServerBlocksAvatarGroup,
  StampsAvatar as ServerStampsAvatar,
  StampsAvatarGroup as ServerStampsAvatarGroup,
  BlotsAvatar as ServerBlotsAvatar,
  BlotsAvatarGroup as ServerBlotsAvatarGroup,
  PixelsAvatar as ServerPixelsAvatar,
  PixelsAvatarGroup as ServerPixelsAvatarGroup,
} from "../dist/server.js";
import {
  WinkfoldAvatarElement,
  defineWinkfoldAvatar,
  mountAvatar,
} from "../dist/web.js";
import { BloomAvatar, BloomAvatarGroup, BLOOM_AVATARS, renderBloomSvg } from "../dist/bloom.js";
import { BlocksAvatar, BlocksAvatarGroup, BLOCKS_AVATARS, renderBlocksSvg } from "../dist/blocks.js";
import { DoodlesAvatar, DoodlesAvatarGroup, DOODLES_AVATARS, renderDoodlesSvg } from "../dist/doodles.js";
import { ProfilesAvatar, ProfilesAvatarGroup, PROFILES_AVATARS, renderProfilesSvg } from "../dist/profiles.js";
import { StampsAvatar, StampsAvatarGroup, STAMPS_AVATARS, renderStampsSvg } from "../dist/stamps.js";
import { PixelsAvatar, PixelsAvatarGroup, PIXELS_AVATARS, renderPixelsSvg } from "../dist/pixels.js";
import { BlotsAvatar, BlotsAvatarGroup, BLOTS_AVATARS, renderBlotsSvg } from "../dist/blots.js";
import { PLANETS_AVATARS, renderPlanetsSvg } from "@winkfold/avatars/planets";
import { PETALS_AVATARS, renderPetalsSvg } from "@winkfold/avatars/petals";
import { ORCS_AVATARS, renderOrcsSvg } from "@winkfold/avatars/orcs";
import { FRUITS_AVATARS, FruitsAvatar, FruitsAvatarGroup, renderFruitsSvg, resolveFruitsAvatar } from "@winkfold/avatars/fruits";
import * as fruitsServer from "@winkfold/avatars/fruits/server";

// 1. Catalog counts
const bauhaus = await import("@winkfold/avatars/bauhaus");
assert.equal(ALL_AVATARS.length, 219);
assert.equal(ORCS_AVATARS.length, 24);
assert.equal(PLANETS_AVATARS.length, 20);
assert.equal(PETALS_AVATARS.length, 12);
assert.equal(BLOOM_AVATARS.length, 8);
assert.equal(STAMPS_AVATARS.length, 16);
assert.equal(PIXELS_AVATARS.length, 16);
assert.equal(BLOTS_AVATARS.length, 20);
assert.equal(DOODLES_AVATARS.length, 20);
assert.equal(BLOCKS_AVATARS.length, 26);
assert.equal(PROFILES_AVATARS.length, 32);
for (const friendlyId of [
  "blocks/sunny-grin",
  "blocks/curious-tilt",
  "blocks/cozy-doze",
  "blocks/gentle-calm",
  "blocks/starry-beam",
  "blocks/thoughtful-hm",
]) {
  assert.ok(BLOCKS_AVATARS.some((item) => item.id === friendlyId), `Missing friendly block ${friendlyId}`);
}

// 2. Every avatar x every shape x every motion renders cleanly with zero unresolved tokens
const unresolvedTokenRe = /__[A-Z_]+__|\{[SR]\}/;
for (const item of ALL_AVATARS) {
  for (const shape of ["auto", "circle", "squircle", "square"]) {
    for (const motion of ["auto", "hover", "always", "off"]) {
      const svg = renderAvatarSvg({
        avatar: item.id,
        shape,
        motion,
        colors: PALETTES.vivid,
        size: 64,
        title: true,
      });
      assert.ok(svg.startsWith("<svg "), `Missing <svg> root for ${item.id}`);
      assert.ok(svg.endsWith("</svg>"), `Missing </svg> close for ${item.id}`);
      const leaked = svg.match(unresolvedTokenRe);
      assert.ok(!leaked, `Unresolved token ${leaked?.[0]} in ${item.id} (${shape}/${motion})`);
      if (motion === "off") {
        assert.ok(
          !svg.includes("<style>"),
          `Expected zero <style> when motion="off" for ${item.id}`
        );
      }
    }
  }
}

assert.equal(resolveSvgA11yProps({}, undefined, "Ada", true)["aria-label"], "Ada");
assert.equal(resolveSvgA11yProps({}, undefined, "Ada\u0000Lovelace", true)["aria-label"], "AdaLovelace");

// Frozen from the published 2.5.0 /core entry. Keep this independent of local catalog generation.
const baseline = JSON.parse(readFileSync(new URL("./compat-2.5.0.json", import.meta.url), "utf8"));
for (const [variant, expected] of Object.entries(baseline.nameHashes)) {
  const ids = Array.from({ length: 10000 }, (_, i) => resolveAvatar({ name: "user-" + i, variant }).id);
  assert.equal(createHash("sha256").update(JSON.stringify(ids)).digest("hex"), expected,
    `Name assignments changed from 2.5.0 for ${variant}`);
}
for (const { pack, slug, id } of ALL_AVATARS) {
  const expected = baseline.sharedSlugs[id] ?? id;
  assert.equal(resolveAvatar({ avatar: slug, variant: pack }).id, expected);
  assert.equal(resolveAvatar({ avatar: ` ${slug.toUpperCase()} `, variant: pack }).id, expected);
  assert.equal(resolveAvatar({ avatar: id, variant: "doodles" }).id, id);
}
assert.equal(resolveAvatar({ avatar: "wink" }).id, "bloom/wink");
assert.equal(resolveAvatar({ avatar: "wink", variant: "all" }).id, "bloom/wink");
assert.equal(resolveAvatar({ avatar: "wink", variant: "blocks" }).id, "bloom/wink");
assert.equal(resolveAvatar({ avatar: " BLOOM/WINK ", variant: "stamps" }).id, "bloom/wink");
assert.match(renderAvatarSvg({ variant: "stamps", avatar: "wink" }), /data-wf-id="bloom\/wink"/);
assert.match(renderAvatarSvg({ avatar: "stamps/wink" }), /data-wf-id="stamps\/wink"/);

// Seasonal artwork is an opt-in layer over the same name and ID selection.
for (const [month, season] of [[2, "spring"], [5, "summer"], [8, "autumn"], [11, "winter"]]) {
  const boundary = Date.UTC(2028, month, 1);
  assert.equal(currentSeason(new Date(boundary)), season);
  assert.equal(currentSeason(new Date(boundary - 1)), SEASONS[(SEASONS.indexOf(season) + 3) % 4]);
}
assert.equal(resolveSeason("auto"), currentSeason());
assert.equal(resolveSeason(), undefined);
assert.throws(() => renderAvatarSvg({ season: "invalid" }), RangeError);

for (const item of ALL_AVATARS) {
  for (const shape of ["auto", "circle", "squircle", "square"]) {
    const opts = { avatar: item.id, shape, idPrefix: "test", motion: "off", size: 32 };
    const original = renderAvatarSvg(opts);
    if (item.pack === "petals") {
      assert.equal(renderPetalsSvg(opts), original);
      const petalCount = original.match(/href="#test-(?:under|over)"/g)?.length ?? 0;
      // Small frames repeat two painted petals. Larger ones, and SVGs without a set size, keep the drawn lines.
      for (const [size, painted] of [[32, true], [64, true], [65, false], ["64px", false], [undefined, false]]) {
        const framed = renderPetalsSvg({ ...opts, size });
        const tiles = framed.match(/<image id="test-(?:under|over)"[^>]*href="data:image\/png;base64,/g) ?? [];
        assert.equal(tiles.length, shape !== "auto" && painted ? 2 : 0, `${item.id} / ${shape} / ${size} painted petals`);
        assert.equal(framed.includes('id="test-hem"'), shape !== "auto" && !painted, `${item.id} / ${shape} / ${size} drawn petals`);
        for (const [, ref] of framed.matchAll(/(?:url\(|href=")#([^)"]+)/g)) {
          assert.ok(framed.includes(`id="${ref}"`), `${item.id} / ${shape} / ${size} points to a missing ${ref}`);
        }
      }
      const backed = renderPetalsSvg({ ...opts, background: "#FFE08A" });
      // Shapes are filled by petals alone. A backdrop appears only when one is asked for.
      assert.ok(shape === "auto" ? petalCount === 0 : petalCount >= 20, `${item.id} / ${shape}`);
      assert.ok(!original.includes("test-frame") && !original.includes("<rect"), `${item.id} / ${shape} must not bring a backdrop`);
      assert.ok(backed.includes('fill="#FFE08A"') && !original.includes("#FFE08A"));
      if (shape !== "auto") {
        const ids = size => new Set(Array.from(renderPetalsSvg({ avatar: item.id, shape, size }).matchAll(/ id="([^"]+)"/g), m => m[1]));
        assert.ok(ids(32).isDisjointFrom(ids(128)), `${item.id} / ${shape} reuses IDs across sizes`);
      }
      for (const colors of ["mono", "ocean", [item.defaultBg], ["#FF0088"]]) {
        const colored = renderPetalsSvg({ ...opts, colors });
        const { color } = resolveAvatar({ ...opts, colors });
        assert.ok(colored.includes(`<feFlood flood-color="${color}"`));
        assert.equal(colored.split('filter="url(#test-color)"').length - 1, shape === "auto" ? 1 : 2);
        assert.ok(!unresolvedTokenRe.test(colored));
        for (const season of ["auto", ...SEASONS]) assert.equal(renderAvatarSvg({ ...opts, season, colors }), colored);
      }
      for (const season of ["auto", ...SEASONS]) assert.equal(renderAvatarSvg({ ...opts, season }), original);
      continue;
    }
    if (item.pack === "orcs") {
      assert.equal(renderOrcsSvg(opts), original);
      const colored = renderOrcsSvg({ ...opts, colors: ["#FF0088"] });
      const backed = renderOrcsSvg({ ...opts, background: "#123456" });
      assert.ok(original.includes(item.defaultBg) && (shape !== "auto" || original.includes(item.defaultInk)), `${item.id} / ${shape}`);
      assert.ok(colored.includes("#FF0088") && !colored.includes(item.defaultBg) && !colored.includes(item.defaultInk), `${item.id} / ${shape} recolor`);
      // The skin fills a shape on its own, with nothing behind it. A background sits behind the loose head, or recolors the lines in a shape.
      const fill = color => `<rect width="100" height="100" fill="${color}"/>`;
      assert.equal(original.includes(fill(item.defaultBg)), shape !== "auto", `${item.id} / ${shape} must fill the shape with skin`);
      assert.equal(colored.includes(fill("#FF0088")), shape !== "auto", `${item.id} / ${shape} must recolor the fill`);
      if (shape === "auto") assert.ok(backed.includes('fill="#123456"'), `${item.id} background`);
      else assert.equal(backed, original.replaceAll(item.defaultInk, "#123456"), `${item.id} / ${shape} background`);
      for (const svg of [original, colored, backed]) {
        assert.ok(!unresolvedTokenRe.test(svg) && !svg.includes("<style"));
        const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
        assert.equal(new Set(ids).size, ids.length, `${item.id} / ${shape} repeats an ID`);
        for (const [, ref] of svg.matchAll(/(?:url\(|href=")#([^)"]+)/g)) assert.ok(ids.includes(ref), `${item.id} / ${shape} points to a missing ${ref}`);
      }
      for (const season of ["auto", ...SEASONS]) assert.equal(renderAvatarSvg({ ...opts, season }), original);
      continue;
    }
    if (item.pack === "planets") {
      assert.equal(renderPlanetsSvg(opts), original);
      const frame = original.match(/<clipPath[^>]*>(.*?)<\/clipPath>/)?.[1];
      assert.ok(frame, `Missing planet frame for ${item.id}`);
      if (shape === "square") assert.equal(frame, '<rect width="100" height="100"/>');
      else if (shape === "squircle") assert.match(frame, /^<path d="M50 0C.*Z"\/>$/);
      else assert.equal(frame, '<circle cx="50" cy="50" r="50"/>');
      // All four light layers must follow the same silhouette as the clip.
      assert.equal(original.split(frame).length - 1, 5, `${item.id} / ${shape}`);
      assert.ok(original.includes('<g clip-path="url(#test-clip)"><g filter="none"><image data-part="wind"'));
      // Even a custom swatch matching the catalog accent is an explicit recolor.
      for (const colors of ["mono", "ocean", [item.defaultBg], ["#FF0088"]]) {
        const colored = renderPlanetsSvg({ ...opts, colors });
        const { color } = resolveAvatar({ ...opts, colors });
        assert.ok(colored.includes(`<feFlood flood-color="${color}"`));
        assert.ok(colored.includes('<g clip-path="url(#test-clip)"><g filter="url(#test-color)">'));
        assert.ok(!unresolvedTokenRe.test(colored));
        assert.equal(colored.split(frame).length - 1, 5);
        for (const season of ["auto", ...SEASONS]) {
          assert.equal(renderAvatarSvg({ ...opts, season, colors }), colored);
        }
      }
      for (const season of ["auto", ...SEASONS]) {
        assert.equal(renderAvatarSvg({ ...opts, season }), original);
      }
      continue;
    }
    const bodies = new Set();
    for (const season of SEASONS) {
      const svg = renderAvatarSvg({ ...opts, season });
      assert.ok(svg.includes(`data-wf-id="${item.id}"`) && svg.includes(`data-wf-season="${season}"`));
      assert.ok(!unresolvedTokenRe.test(svg) && !svg.includes("<style"));
      // Ignore generated IDs and metadata when comparing actual drawings.
      bodies.add(svg.slice(svg.indexOf(">") + 1).replaceAll("test-" + season, "test"));
      const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
      assert.equal(new Set(ids).size, ids.length);
      for (const [, ref] of svg.matchAll(/(?:href="#|url\(#)([\w-]+)/g)) {
        assert.ok(ids.includes(ref), `Unknown SVG reference ${ref} in ${item.id}`);
      }
    }
    assert.equal(bodies.size, 4, `Indistinct seasonal drawing for ${item.id} / ${shape}`);
    assert.ok(!bodies.has(original.slice(original.indexOf(">") + 1)));
    assert.equal(renderAvatarSvg(opts), original, "An edition must never modify the original");
  }
}
// Fruits ships from its own entry, so nothing else may carry its paintings.
assert.equal(FRUITS_AVATARS.length, 20);
assert.ok(ALL_AVATARS.every(item => item.pack !== "fruits"));
for (const item of FRUITS_AVATARS) {
  const single = await import(`@winkfold/avatars/${item.id}`);
  assert.equal(single.default, single.FruitsAvatar);
  assert.ok(renderToStaticMarkup(React.createElement(single.default, { interactive: true })).includes(`data-wf-id="${item.id}"`));
  for (const shape of ["auto", "circle", "squircle", "square"]) {
    const opts = { avatar: item.id, shape, idPrefix: "test", size: 64 };
    const label = `${item.id} / ${shape}`;
    const still = renderFruitsSvg({ ...opts, motion: "off" });
    assert.equal(single.renderFruitsSvg({ shape, size: 64, idPrefix: "test", motion: "off" }), still, label);
    assert.ok(!still.includes("<style"), label);
    for (const motion of ["auto", "hover", "always"]) {
      const svg = renderFruitsSvg({ ...opts, motion, interactive: true });
      assert.equal(single.renderFruitsSvg({ shape, size: 64, idPrefix: "test", motion, interactive: true }), svg, label);
      assert.ok(svg.includes("@keyframes") && !unresolvedTokenRe.test(svg), `${label} / ${motion}`);
    }
    const colored = renderFruitsSvg({ ...opts, motion: "off", colors: ["#FF0088"] });
    assert.ok(colored.includes('<feFlood flood-color="#FF0088"') && colored.includes('filter="url(#test-color)"'), label);
    assert.ok(!still.includes('filter="url(#test-color)"'), `${label} must keep its painted colors`);
    const backed = renderFruitsSvg({ ...opts, motion: "off", background: "#123456" });
    assert.ok(backed.includes('fill="#123456"') && !still.includes('fill="#123456"'), label);
    // The only plain shape in a frame is the clip. The painting reaches the edge without a backdrop.
    const outsideDefs = still.replace(/<(clipPath|defs)\b[\s\S]*?<\/\1>/g, "");
    assert.doesNotMatch(outsideDefs, /<rect|<circle/, `${label} must not bring a backdrop`);
    for (const svg of [still, colored, backed]) {
      assert.ok(!unresolvedTokenRe.test(svg), label);
      const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
      assert.equal(new Set(ids).size, ids.length, `${label} repeats an ID`);
      for (const [, ref] of svg.matchAll(/(?:url\(|href=")#([^)"]+)/g)) assert.ok(ids.includes(ref), `${label} points to a missing ${ref}`);
    }
    assert.equal(renderFruitsSvg({ ...opts, motion: "off", season: "winter" }), still, label);
    assert.equal(fruitsServer.renderFruitsSvg({ ...opts, motion: "off" }), still, label);
  }
}
assert.equal(resolveFruitsAvatar({ name: "Ada" }).id, resolveFruitsAvatar({ name: "Ada" }).id);
assert.equal(resolveFruitsAvatar({ avatar: "kiwi" }).id, "fruits/kiwi");
for (const [Single, Group] of [[FruitsAvatar, FruitsAvatarGroup], [fruitsServer.FruitsAvatar, fruitsServer.FruitsAvatarGroup]]) {
  assert.match(renderToStaticMarkup(React.createElement(Single, { avatar: "fruits/fig" })), /data-wf-id="fruits\/fig"/);
  assert.equal(renderToStaticMarkup(React.createElement(Group, { names: ["Ada", "Grace"] })).match(/data-wf-pack="fruits"/g)?.length, 2);
}
assert.ok(!readFileSync(new URL("../dist/fruits-server.js", import.meta.url), "utf8").includes('"use client"'));
assert.match(Object.values(assignAvatars(["u1"], { variant: "fruits" }).assignments)[0], /^fruits\//);

for (const variant of ["all", "doodles", "blocks", "profiles", "bloom", "stamps", "pixels", "blots", "bauhaus", "planets", "petals", "orcs"]) {
  const opts = { name: "Aditya", variant, colors: "ocean" };
  const base = resolveAvatar(opts);
  for (const season of ["auto", ...SEASONS]) {
    const themed = resolveAvatar({ ...opts, season });
    assert.equal(themed.id, base.id);
    assert.equal(themed.color, base.color);
  }
}
const winterSprout = { avatar: "pixels/sprout", season: "winter" };
assert.equal(renderPixelsSvg(winterSprout), renderAvatarSvg(winterSprout));
for (const component of [Avatar, PixelsAvatar, ServerAvatar, ServerPixelsAvatar]) {
  const html = renderToStaticMarkup(React.createElement(component, winterSprout));
  assert.match(html, /data-wf-season="winter"/);
  assert.doesNotMatch(html, / season=/);
}
for (const component of [AvatarGroup, ServerAvatarGroup]) {
  const group = renderToStaticMarkup(React.createElement(component, {
    names: ["Ada", { name: "Grace", season: "summer" }], season: "spring", avoidDuplicates: true,
  }));
  assert.deepEqual([...group.matchAll(/data-wf-season="(\w+)"/g)].map(match => match[1]), ["spring", "summer"]);
}
assert.ok(renderToStaticMarkup(React.createElement(ServerAvatar, { season: "auto" }))
  .includes(`data-wf-season="${currentSeason()}"`));

// Framed Tabby renders full-bleed with redrawn square/squircle stripes and tucked inner ear.
const tabbyOptions = { avatar: "profiles/tabby-cat", motion: "off" };
const squareTabby = renderProfilesSvg({ ...tabbyOptions, shape: "square" });
const squircleTabby = renderProfilesSvg({ ...tabbyOptions, shape: "squircle" });
const autoTabby = renderProfilesSvg({ ...tabbyOptions, shape: "auto" });
assert.match(autoTabby, /data-layer="headwear"/);
assert.match(squareTabby, /viewBox="8 8 104 104"/);
assert.match(squareTabby, /<rect x="8" y="8" width="104" height="104"\/>/);
assert.doesNotMatch(squareTabby, /data-layer="headwear"/);
assert.doesNotMatch(squircleTabby, /data-layer="headwear"/);
assert.match(squareTabby, /fill="#edabb0"/);
assert.match(squircleTabby, /fill="#edabb0"/);
assert.equal(renderAvatarSvg({ ...tabbyOptions, square: true }), squareTabby);
assert.match(renderProfilesSvg({ ...tabbyOptions, shape: "square", background: "#ffffff" }), /<rect x="8" y="8" width="104" height="104" fill="#FFFFFF"\/>/);

// Profiles with circular hairlines receive framed fills for squircle/square without affecting auto/circle.
const chestnutSquare = renderProfilesSvg({ avatar: "profiles/chestnut-fringe", shape: "square", motion: "off" });
const chestnutAuto = renderProfilesSvg({ avatar: "profiles/chestnut-fringe", shape: "auto", motion: "off" });
assert.match(chestnutSquare, /<rect x="6" y="6" width="108" height="32\.5" fill="#a06a3d"\/>/);
assert.doesNotMatch(chestnutAuto, /<rect x="6" y="6" width="108" height="32\.5" fill="#a06a3d"\/>/);

// 3. Determinism & independent color hashing
const r1 = resolveAvatar({ name: "Maria Mitchell", variant: "doodles", colors: PALETTES.vivid });
const r2 = resolveAvatar({ name: "Maria Mitchell", variant: "doodles", colors: PALETTES.vivid });
assert.equal(r1.id, r2.id);
assert.equal(r1.color, r2.color);
assert.equal(hashSeed("Maria Mitchell"), hashSeed("Maria Mitchell"));

// Bloom and Stamps keep the original seed pool stable.
const legacyPool = ALL_AVATARS.filter((avatar) => ["doodles", "blocks", "profiles"].includes(avatar.pack));
for (const name of ["Maria Mitchell", "Ada Lovelace", "Grace Hopper", "Mina"]) {
  const originalId = legacyPool[hashSeed(name) % legacyPool.length].id;
  assert.equal(resolveAvatar({ name }).id, originalId);
  assert.equal(resolveAvatar({ name, variant: "all" }).id, originalId);
  assert.equal(resolveAvatar({ name, variant: "bloom" }).pack, "bloom");
  assert.equal(resolveAvatar({ name, variant: "stamps" }).pack, "stamps");
  assert.equal(resolveAvatar({ name, variant: "pixels" }).pack, "pixels");
  assert.equal(resolveAvatar({ name, variant: "blots" }).pack, "blots");
}

for (const { id: avatar } of BLOTS_AVATARS) {
  const svg = renderBlotsSvg({ avatar });
  assert.equal(svg, renderAvatarSvg({ avatar }));
  assert.match(svg, /@keyframes blots-/);
  assert.match(svg, /<circle cx="50" cy="50" r="50"/);
  assert.match(renderBlotsSvg({ avatar, shape: "square" }), /<rect width="100" height="100" fill=/);
  assert.match(
    renderBlotsSvg({ avatar, shape: "squircle" }),
    /<path d="M50 0C71\.9 0 84\.1 0 92 8C100 15\.9 100 28\.1 100 50C100 71\.9 100 84\.1 92 92C84\.1 100 71\.9 100 50 100C28\.1 100 15\.9 100 8 92C0 84\.1 0 71\.9 0 50C0 28\.1 0 15\.9 8 8C15\.9 0 28\.1 0 50 0Z" fill=/
  );
  assert.match(renderBlotsSvg({ avatar, colors: ["#18181B"] }), /data-part="face" fill="#FFFFFF"/);
  assert.doesNotMatch(renderBlotsSvg({ avatar, motion: "off", interactive: true }), /@keyframes/);
}
for (const component of [ServerBlotsAvatar, BlotsAvatar]) {
  assert.match(renderToStaticMarkup(React.createElement(component, { name: "Ada" })), /data-wf-pack="blots"/);
}
for (const component of [ServerBlotsAvatarGroup, BlotsAvatarGroup]) {
  assert.match(renderToStaticMarkup(React.createElement(component, { names: ["Ada", "Grace"] })), /data-wf-pack="blots"/);
}

const server = await import("../dist/server.js");

assert.equal(bauhaus.BAUHAUS_AVATARS.length, 25);
assert.equal(new Set(bauhaus.BAUHAUS_AVATARS.map(item => item.id)).size, 25);
assert.equal(resolveAvatar({ name: "Ada", variant: "bauhaus" }).pack, "bauhaus");
for (const mod of [server, bauhaus]) {
  for (const suffix of ["Avatar", "AvatarGroup"]) {
    const props = suffix === "Avatar" ? { name: "Ada" } : { names: ["Ada", "Grace"] };
    const markup = renderToStaticMarkup(React.createElement(mod["Bauhaus" + suffix], props));
    assert.ok(markup.includes(`data-wf-pack="bauhaus"`));
  }
}
for (const { id: avatar, slug, defaultBg } of bauhaus.BAUHAUS_AVATARS) {
  const render = bauhaus.renderBauhausSvg;
  const auto = render({ avatar, interactive: true });
  assert.ok(auto.includes(`@keyframes bauhaus-${slug}-`));
  assert.ok(auto.includes("--wf-tilt"));
  assert.equal(auto.match(/data-part="face">/g)?.length, 1);
  assert.doesNotMatch(auto, /<rect width="100"|<circle cx="50" cy="50" r="50"/);
  const opts = { avatar, colors: ["#AEDC34"], background: "#184562", motion: "off" };
  const round = render({ ...opts, shape: "circle" });
  assert.match(round, /<circle cx="50" cy="50" r="50"\/>/);
  assert.match(round, /<rect width="100" height="100" fill="#AEDC34"\/><g fill="#184562">/);
  assert.match(round, /<rect width="100" height="100" fill="#184562"\/><g fill="#0F2C3F">/);
  assert.doesNotMatch(round, /@keyframes/);
  assert.match(
    render({ ...opts, shape: "squircle" }),
    /<path d="M50 0C71\.9 0 84\.1 0 92 8C100 15\.9 100 28\.1 100 50C100 71\.9 100 84\.1 92 92C84\.1 100 71\.9 100 50 100C28\.1 100 15\.9 100 8 92C0 84\.1 0 71\.9 0 50C0 28\.1 0 15\.9 8 8C15\.9 0 28\.1 0 50 0Z"\/>/
  );
  assert.match(render({ ...opts, square: true }), /<rect width="100" height="100"\/>/);
  assert.match(render(opts), /<circle cx="50" cy="50" r="50" fill="#184562"/);
  for (const colors of [undefined, ["#F6B978"], ["#121214"]]) {
    const { color, inkColor } = resolveAvatar({ avatar, colors });
    const cutout = render({ avatar, colors, idPrefix: "edge", motion: "off" });
    assert.notEqual(inkColor, color);
    assert.ok(cutout.includes(`stroke="${inkColor}"`) && cutout.includes(`fill="${color}"`));
    assert.match(cutout, /<use href="#edge-1"/);
    assert.match(cutout, /<g id="edge-1">/);
    assert.doesNotMatch(cutout, /-surface|-cut-/);
  }
  for (const shape of ["circle", "squircle", "square"]) {
    const framed = render({ avatar, shape, idPrefix: "portrait" });
    const { inkColor } = resolveAvatar({ avatar, shape });
    assert.match(inkColor, /^#[A-F0-9]{6}$/);
    assert.notEqual(inkColor, defaultBg);
    assert.ok(framed.includes(`fill="${inkColor}"`) && framed.includes(`fill="${defaultBg}"`));
    const inset = shape === "circle" ? '<circle cx="49.4" cy="47.9" r="47.6"/>'
      : shape === "squircle"
        ? '<path d="M49.4 0.3C70.2 0.3 81.9 0.3 89.4 7.9C97 15.4 97 27.1 97 47.9C97 68.7 97 80.4 89.4 87.9C81.9 95.5 70.2 95.5 49.4 95.5C28.6 95.5 16.9 95.5 9.4 87.9C1.8 80.4 1.8 68.7 1.8 47.9C1.8 27.1 1.8 15.4 9.4 7.9C16.9 0.3 28.6 0.3 49.4 0.3Z"/>'
      : '<rect x="1.8" y="0.3" width="95.2" height="95.2"/>';
    assert.ok(framed.includes(`<clipPath id="portrait-surface">${inset}</clipPath>`));
    assert.ok(framed.includes('clip-path="url(#portrait-surface)"') && framed.includes('data-part="gaze"'));
    const rim = framed.match(/<rect width="100" height="100" fill="#[A-F0-9]{6}"\/><g fill="(#[A-F0-9]{6})">/)?.[1];
    assert.ok(rim && relativeLuminance(rim) < relativeLuminance(inkColor), `Missing lower shade on ${avatar}`);
    assert.match(framed, /<use href="#portrait-cut-1"/);
    for (const [, ref] of framed.matchAll(/<use href="#([^"]+)"/g)) {
      assert.ok(framed.includes(`id="${ref}"`), `Missing rim geometry ${ref} on ${avatar}`);
    }
    assert.equal(framed.match(/data-part="face">/g)?.length, 1);
    for (const [, part] of auto.matchAll(/\[data-part="([a-z]+)"\]/g)) {
      assert.ok(framed.includes(`data-part="${part}"`), `Missing ${avatar} motion layer: ${part}`);
    }
  }
  assert.equal(render({ avatar, interactive: true }), auto, "Changing shape must preserve native art");
}

const dizzyFrame = { avatar: "bauhaus/dizzy", shape: "circle", motion: "off", idPrefix: "rim" };
assert.match(renderAvatarSvg(dizzyFrame), /fill="#D45113"/);
assert.match(renderAvatarSvg({ ...dizzyFrame, background: "navy" }), /fill="#000000" opacity="0.36"/);
assert.match(renderAvatarSvg({ ...dizzyFrame, background: "#000000" }), /fill="#333333"/);
const winterFrame = renderAvatarSvg({ ...dizzyFrame, season: "winter" });
assert.match(winterFrame, /href="#rim-winter-cut-1"/);
assert.doesNotMatch(winterFrame, /#D45113|#FA8815|#FFD531/);

// Pixels reshapes cleanly across auto/circle/squircle/square, keeps crispEdges, and flips contrast ink on dark palettes.
const pixelAuto = renderPixelsSvg({ avatar: "pixels/beret", shape: "auto", motion: "off" });
const pixelCircle = renderPixelsSvg({ avatar: "pixels/beret", shape: "circle", motion: "off" });
const pixelSquircle = renderPixelsSvg({ avatar: "pixels/beret", shape: "squircle", motion: "off" });
const pixelSquare = renderPixelsSvg({ avatar: "pixels/beret", shape: "square", motion: "off" });
assert.match(pixelAuto, /viewBox="0 0 160 160"/);
assert.match(pixelAuto, /shape-rendering="crispEdges"/);
assert.match(pixelCircle, /viewBox="0 0 160 160"/);
assert.match(pixelCircle, /<clipPath id="[^"]+-edge"><circle cx="\d+" cy="\d+" r="\d+"\/><\/clipPath>/);
assert.match(
  pixelSquircle,
  /<clipPath id="[^"]+-edge"><path d="M80 40C104\.5 40 118\.2 40 127\.1 48\.3C136 56\.5 136 69\.2 136 92C136 114\.8 136 127\.5 127\.1 135\.7C118\.2 144 104\.5 144 80 144C55\.5 144 41\.8 144 32\.9 135\.7C24 127\.5 24 114\.8 24 92C24 69\.2 24 56\.5 32\.9 48\.3C41\.8 40 55\.5 40 80 40Z"\/><\/clipPath>/
);
assert.match(pixelSquare, /<clipPath id="[^"]+-edge"><rect x="\d+" y="\d+" width="\d+" height="\d+"\/><\/clipPath>/);
assert.match(pixelSquare, /<rect x="\d+" y="\d+" width="\d+" height="8" fill="#000000" fill-opacity="0\.14"\/>/);
assert.match(renderPixelsSvg({ avatar: "pixels/sprout", shape: "auto", background: "#ffffff", motion: "off" }), /<circle cx="80" cy="80" r="80" fill="#FFFFFF"\/>/);
const darkPixel = resolveAvatar({ avatar: "pixels/sprout", colors: ["#18181B"] });
assert.equal(darkPixel.color, "#18181B");
assert.equal(darkPixel.inkColor, "#FAF9F5");
const pixelOffInteractive = renderPixelsSvg({ avatar: "pixels/sprout", motion: "off", interactive: true });
assert.ok(pixelOffInteractive.includes('data-wf-interactive="true"'));
assert.ok(!pixelOffInteractive.includes("@keyframes wf-avatar-pop"));
const pixelAutoInteractive = renderPixelsSvg({ avatar: "pixels/headphones", motion: "auto", interactive: true });
assert.ok(pixelAutoInteractive.includes("@media (prefers-reduced-motion:no-preference)"));
assert.ok(pixelAutoInteractive.includes("@keyframes wf-avatar-pop"));
assert.ok(!pixelAutoInteractive.includes("animation:none"), "Pixels interactive tracking must not kill expression animations");
const bloomOptions = { avatar: "bloom/chuckle", motion: "off" };
const bloomSvg = renderAvatarSvg(bloomOptions);
assert.match(bloomSvg, /<radialGradient /);
assert.equal(renderAvatarSvg({ ...bloomOptions, colors: ['"invalid"'] }), bloomSvg);
const customBloom = renderBloomSvg({ ...bloomOptions, colors: ["rebeccapurple"] });
assert.match(customBloom, /<rect width="128" height="128" fill="rebeccapurple"\/>/);
assert.match(customBloom, /stop-color="#(?:000000|FFFFFF)" stop-opacity="0\.\d+"/);
assert.match(renderBloomSvg({ ...bloomOptions, shape: "circle", background: "#ffffff" }), /fill="#FFFFFF"/);
assert.match(renderBloomSvg({ ...bloomOptions, shape: "auto", background: "#ffffff" }), /<circle cx="64" cy="64" r="64" fill="#FFFFFF"\/>/);

// Bloom reshapes full-bleed for circle, squircle, and square, and supports animations & interactivity.
const bloomPoutAuto = renderBloomSvg({ avatar: "bloom/pout", shape: "auto", motion: "off" });
const bloomPoutCircle = renderBloomSvg({ avatar: "bloom/pout", shape: "circle", motion: "off" });
const bloomPoutSquircle = renderBloomSvg({ avatar: "bloom/pout", shape: "squircle", motion: "off" });
const bloomPoutSquare = renderBloomSvg({ avatar: "bloom/pout", shape: "square", motion: "off" });
assert.match(bloomPoutAuto, /viewBox="0 0 128 128"/);
assert.match(bloomPoutAuto, /<rect x="22" y="8" width="84" height="112" rx="31"\/>/);
assert.match(bloomPoutCircle, /viewBox="10 10 108 108"/);
assert.match(bloomPoutCircle, /<clipPath id="[^"]+-edge"><circle cx="64" cy="64" r="54"\/><\/clipPath>/);
assert.match(bloomPoutSquircle, /viewBox="10 10 108 108"/);
assert.match(
  bloomPoutSquircle,
  /<clipPath id="[^"]+-edge"><path d="M64 10C87\.7 10 100\.8 10 109\.4 18\.6C118 27\.2 118 40\.3 118 64C118 87\.7 118 100\.8 109\.4 109\.4C100\.8 118 87\.7 118 64 118C40\.3 118 27\.2 118 18\.6 109\.4C10 100\.8 10 87\.7 10 64C10 40\.3 10 27\.2 18\.6 18\.6C27\.2 10 40\.3 10 64 10Z"\/><\/clipPath>/
);
assert.match(bloomPoutSquare, /viewBox="10 10 108 108"/);
assert.match(bloomPoutSquare, /<clipPath id="[^"]+-edge"><rect x="10" y="10" width="108" height="108"\/><\/clipPath>/);

for (const item of BLOOM_AVATARS) {
  const options = { avatar: item.id, name: item.name, motion: "off", colors: "vivid" };
  const { color } = resolveAvatar(options);
  assert.ok(PALETTES.vivid.includes(color));
  const themed = renderBloomSvg(options);
  assert.ok(themed.includes(`<rect width="128" height="128" fill="${color}"/>`));
  assert.match(themed, /<radialGradient /);
  assert.match(themed, /stop-color="#(?:000000|FFFFFF)" stop-opacity="0\.\d+"/);
  assert.doesNotMatch(themed, /stop-color="#(?!(?:000000|FFFFFF)")/);
  assert.equal(themed, renderAvatarSvg({ ...options, colors: PALETTES.vivid }));
  for (const motion of ["auto", "hover", "always"]) {
    const animated = renderBloomSvg({ avatar: item.id, motion });
    assert.ok(animated.includes("<style>"), `Expected <style> for ${item.id} (${motion})`);
    assert.ok(animated.includes("@keyframes "), `Expected @keyframes for ${item.id} (${motion})`);
  }
  const interactiveBloom = renderBloomSvg({ avatar: item.id, motion: "off", interactive: true });
  assert.ok(interactiveBloom.includes('data-wf-interactive="true"'), `Expected interactive attr for ${item.id}`);
  assert.ok(interactiveBloom.includes('[data-part="face"]'), `Expected interactive face CSS for ${item.id}`);
}

const bloomPair = renderToStaticMarkup(
  React.createElement(React.Fragment, null,
    React.createElement(BloomAvatar, bloomOptions),
    React.createElement(Avatar, bloomOptions))
);
const bloomIds = [...bloomPair.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
assert.ok(bloomIds.length > 2);
const uniqueBloomIds = new Set(bloomIds);
assert.equal(uniqueBloomIds.size, bloomIds.length);
for (const match of bloomPair.matchAll(/url\(#([^)]+)\)/g)) {
  assert.ok(uniqueBloomIds.has(match[1]), `Missing Bloom definition ${match[1]}`);
}

// Stamps: WCAG >= 4.5:1 across all shipped palettes + signature fills, 24px die & halftone omission, carved framed bites, and zero-desync press CSS
const contrast = (a, b) => {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};
const stampColorsToCheck = new Set([
  ...Object.values(PALETTES).flat(),
  ...STAMPS_AVATARS.map((s) => s.defaultBg),
]);
for (const bg of stampColorsToCheck) {
  const ink = pickStampInk(bg);
  assert.ok(contrast(bg, ink) >= 4.5, `Stamp contrast below 4.5:1 for ${bg} with ${ink}`);
}

const stampWink64 = renderStampsSvg({ avatar: "stamps/wink", size: 64, motion: "off" });
const stampWink24 = renderStampsSvg({ avatar: "stamps/wink", size: 24, motion: "off" });
assert.ok(stampWink64.includes('data-part="halftone"'), "Standard stamp should include cheek halftone");
assert.ok(!stampWink24.includes('data-part="halftone"'), "24px stamp must omit cheek halftone");
assert.ok(stampWink64.includes("A6 6 0 0 0"), "Standard auto stamp should use r=6 4x3 perforations");
assert.ok(stampWink24.includes("A7.2 7.2 0 0 0"), "24px auto stamp should use r=7.2 3x2 die");
assert.ok(renderStampsSvg({ avatar: "stamps/wink", shape: "circle", size: 64, motion: "off" }).includes("A6.4 6.8 0 0 0"), "Framed circle stamp should have carved lower bites");
assert.ok(renderStampsSvg({ avatar: "stamps/wink", shape: "circle", size: 24, motion: "off" }).includes("A7.8 10.2 0 0 0"), "24px framed circle stamp should have deepened lower bites");
const stampSquirclePath = "M64 0C92 0 107.6 0 117.8 10.2C128 20.4 128 36 128 64C128 92 128 107.6 117.8 117.8C112.1 123.5 104.7 126 94.4 127.2A6.4 6.8 0 0 0 81.6 127.9L70.4 128A6.4 6.8 0 0 0 57.6 128L46.4 127.9A6.4 6.8 0 0 0 33.6 127.2C23.3 126 15.9 123.5 10.2 117.8C0 107.6 0 92 0 64C0 36 0 20.4 10.2 10.2C20.4 0 36 0 64 0Z";
const stampSquircle24Path = "M64 0C92 0 107.6 0 117.8 10.2C128 20.4 128 36 128 64C128 92 128 107.6 117.8 117.8C112.4 123.3 105.4 125.8 95.8 127A7.8 10.2 0 0 0 80.2 127.9L71.8 128A7.8 10.2 0 0 0 56.2 128L47.8 127.9A7.8 10.2 0 0 0 32.2 127C22.6 125.8 15.6 123.3 10.2 117.8C0 107.6 0 92 0 64C0 36 0 20.4 10.2 10.2C20.4 0 36 0 64 0Z";
assert.ok(
  renderStampsSvg({ avatar: "stamps/wink", shape: "squircle", size: 64, motion: "off" }).includes(`d="${stampSquirclePath}"`),
  "Framed squircle stamp must match the exact perforated superellipse"
);
assert.ok(
  renderStampsSvg({ avatar: "stamps/wink", shape: "squircle", size: 24, motion: "off" }).includes(`d="${stampSquircle24Path}"`),
  "24px framed squircle stamp must match the exact perforated superellipse"
);
assert.ok(renderStampsSvg({ avatar: "stamps/wink", shape: "auto", background: "#ffffff", motion: "off" }).includes('<rect width="128" height="128" fill="#FFFFFF"/>'));
const stampInteractive = renderStampsSvg({ avatar: "stamps/wink", motion: "off", interactive: true });
assert.ok(stampInteractive.includes('[data-part="gaze"]'), "Interactive stamp must include eyes-only gaze CSS");
assert.ok(stampInteractive.includes('@keyframes wf-st-press-ink'), "Interactive stamp must include ink-press keyframes");
const stampPair = renderToStaticMarkup(
  React.createElement(React.Fragment, null,
    React.createElement(StampsAvatar, { avatar: "stamps/wink", motion: "off" }),
    React.createElement(Avatar, { avatar: "stamps/wink", motion: "off" }))
);
const stampIds = [...stampPair.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
assert.equal(new Set(stampIds).size, stampIds.length, "Stamp definition IDs must be unique per instance");

// 4. WCAG contrast ink on doodles
assert.equal(pickContrastInk("#111827"), "#FAF9F5");
assert.equal(pickContrastInk("#F2B562"), "#22204F");
const darkDoodle = resolveAvatar({
  avatar: "doodles/winking",
  colors: ["#111827"],
});
assert.equal(darkDoodle.color, "#111827");
assert.equal(darkDoodle.inkColor, "#FAF9F5");
// Alpha hex (#RGBA / #RRGGBBAA) is documented as supported: contrast must use
// its RGB part, the alpha itself must survive, and 5/7-digit hex is not a
// CSS color, so it must not pass sanitization.
assert.equal(pickContrastInk("#000F"), "#FAF9F5");
assert.equal(pickContrastInk("#000000FF"), "#FAF9F5");
assert.equal(relativeLuminance("#FFFFFFFF"), 1);
const alphaDoodle = resolveAvatar({ avatar: "doodles/winking", colors: ["#000000FF"] });
assert.equal(alphaDoodle.color, "#000000FF");
assert.equal(alphaDoodle.inkColor, "#FAF9F5");
assert.equal(resolveAvatar({ avatar: "doodles/winking", colors: ["#000F"] }).color, "#000F");
assert.equal(resolveAvatar({ avatar: "doodles/winking", colors: ["#12345"] }).color, "#F2B562");
assert.equal(resolveAvatar({ avatar: "doodles/winking", colors: ["#1234567"] }).color, "#F2B562");
// Tinting a dark translucent profile color must keep its alpha channel.
assert.equal(resolveAvatar({ avatar: "profiles/bald-moustache", colors: ["#00000080"] }).color, "#6B6B6B80");
assert.equal(resolveAvatar({ avatar: "profiles/bald-moustache", colors: ["#000F"] }).color, "#6B6B6BFF");

// 5. boring-avatars `square` alias
assert.equal(resolveAvatar({ name: "Ada", square: true }).shape, "square");
assert.equal(resolveAvatar({ name: "Ada", square: false }).shape, "circle");
assert.equal(resolveAvatar({ name: "Ada" }).shape, "auto");

// 6. Security: XML escaping & CSS color sanitization
const hostileSvg = renderAvatarSvg({
  name: '"><script>alert(1)</script>',
  title: '"><script>alert(1)</script>',
  colors: ['red" onload="alert(1)', "javascript:alert(1)"],
});
assert.ok(!hostileSvg.includes("<script>"), "Unescaped <script> tag leaked");
assert.ok(!hostileSvg.includes("onload="), "Hostile color attribute leaked");

// XML 1.0-invalid controls & noncharacters must be stripped from markup/labels without changing seed hashing.
assert.equal(escapeXml('a\u0000b\u000Bc\u000Cd\u000Ee\u001Ff\uFFFEg\uFFFF\t\n\r&<"'), "abcdefg\t\n\r&amp;&lt;&quot;");
for (const bad of ["\u0000", "\u0008", "\u000B", "\u000C", "\u000E", "\u001F", "\uFFFE", "\uFFFF"]) {
  const seeded = `Ada${bad}Lovelace`;
  const resolved = resolveAvatar({ name: seeded, variant: "blocks" });
  assert.equal(resolved.seed, seeded);
  assert.equal(resolved.id, BLOCKS_AVATARS[hashSeed(seeded) % BLOCKS_AVATARS.length].id);
  const svg = renderAvatarSvg({ name: seeded, variant: "blocks", title: true, motion: "off" });
  assert.ok(!svg.includes(bad) && svg.includes("<title>AdaLovelace</title>") && svg.includes('aria-label="AdaLovelace"'));
  for (const Comp of [BlocksAvatar, ServerBlocksAvatar]) {
    const html = renderToStaticMarkup(React.createElement(Comp, { name: seeded, title: true, motion: "off" }));
    assert.ok(!html.includes(bad) && html.includes('aria-label="AdaLovelace"'));
  }
}
assert.match(renderAvatarSvg({ name: "Ada", variant: "blocks", title: "a\u0000b", motion: "off" }), /<title>ab<\/title>/);
assert.doesNotMatch(renderAvatarSvg({ name: "Ada", variant: "blocks", title: " \u0000 ", motion: "off" }), /<title>/);
const emptyNameSvg = renderAvatarSvg({ name: "\u0000", variant: "blocks", title: true, motion: "off" });
assert.ok(!emptyNameSvg.includes("\u0000") && emptyNameSvg.includes(`<title>${resolveAvatar({ name: "\u0000", variant: "blocks" }).name}</title>`));
assert.match(renderToStaticMarkup(React.createElement(ServerAvatar, { name: "Ada", "aria-label": "Ada\u0000" })), /aria-label="Ada"/);

// 7. Data URI helper
const dataUri = renderAvatarDataUri({ name: "Ada", variant: "blocks" });
assert.ok(dataUri.startsWith("data:image/svg+xml;utf8,"));

// 8. Subpath SVG string helpers
assert.ok(renderBlocksSvg({ name: "Ada" }).includes('data-wf-pack="blocks"'));
assert.ok(renderDoodlesSvg({ name: "Ada" }).includes('data-wf-pack="doodles"'));
assert.ok(renderProfilesSvg({ name: "Ada", reaction: "delight" }).includes('data-pa-reaction="delight"'));
assert.ok(renderStampsSvg({ name: "Ada" }).includes('data-wf-pack="stamps"'));

// 9. React SSR rendering of Avatar, AvatarGroup & subpath components
const avatarHtml = renderToStaticMarkup(
  React.createElement(Avatar, {
    name: "Maria Mitchell",
    variant: "blocks",
    size: 48,
    shape: "circle",
    colors: PALETTES.vivid,
    interactive: true,
    title: true,
  })
);
assert.ok(avatarHtml.includes("<svg"));
assert.ok(avatarHtml.includes('data-wf-pack="blocks"'));
assert.ok(avatarHtml.includes('data-wf-interactive="true"'));
assert.ok(avatarHtml.includes('data-wf-shape="circle"'));

const groupHtml = renderToStaticMarkup(
  React.createElement(AvatarGroup, {
    names: ["Ada", "Grace", "Alan", "Linus", "Margaret"],
    max: 3,
    size: 36,
  })
);
assert.ok(groupHtml.includes('data-wf-group="true"'));
assert.ok(groupHtml.includes("+2"));

const blocksHtml = renderToStaticMarkup(
  React.createElement(BlocksAvatar, { name: "Ada", interactive: true })
);
const doodlesHtml = renderToStaticMarkup(
  React.createElement(DoodlesAvatar, { name: "Ada", colors: ["#18181B"] })
);
const profilesHtml = renderToStaticMarkup(
  React.createElement(ProfilesAvatar, { name: "Ada", reaction: "curious" })
);
assert.ok(blocksHtml.includes('data-wf-pack="blocks"'));
assert.ok(doodlesHtml.includes("#FAF9F5"));
assert.ok(profilesHtml.includes('data-pa-reaction="curious"'));

// 10. Standalone interactive keyboard accessibility & src image-with-fallback
assert.ok(avatarHtml.includes('role="button"'), "Interactive standalone Avatar must have role=button");
assert.ok(avatarHtml.includes('tabindex="0"'), "Interactive standalone Avatar must be keyboard focusable");
assert.ok(avatarHtml.includes(":focus{outline:none}"), "Focused avatar artwork must not draw a box");

const srcAvatarHtml = renderToStaticMarkup(
  React.createElement(Avatar, {
    name: "Maria Mitchell",
    src: "https://example.com/maria.jpg",
    alt: "Maria photo",
    size: 48,
    shape: "squircle",
  })
);
assert.ok(srcAvatarHtml.includes('<img '), "Expected <img> when src is provided");
assert.ok(srcAvatarHtml.includes('data-wf-image="true"'));
assert.ok(srcAvatarHtml.includes('alt="Maria photo"'));
assert.ok(
  srcAvatarHtml.includes("corner-shape:squircle"),
  "Standalone photo Avatar with embedStyles must include CSS squircle corner rule"
);
assert.ok(
  srcAvatarHtml.indexOf("<img ") < srcAvatarHtml.indexOf("<style"),
  "Photo Avatar must render <img> before <style> so AvatarGroup tooltip measurement sees the image"
);
const srcAvatarNoStyle = renderToStaticMarkup(
  React.createElement(Avatar, {
    name: "Maria Mitchell",
    src: "https://example.com/maria.jpg",
    alt: "Maria photo",
    size: 48,
    shape: "squircle",
    embedStyles: false,
  })
);
assert.ok(!srcAvatarNoStyle.includes("<style"), "Photo Avatar embedStyles=false must emit zero <style>");
const serverPhotoHtml = renderToStaticMarkup(
  React.createElement(ServerAvatar, {
    name: "Maria Mitchell",
    src: "https://example.com/maria.jpg",
    alt: "Maria photo",
    size: 48,
    shape: "squircle",
  })
);
assert.ok(
  serverPhotoHtml.includes("corner-shape:squircle"),
  "Server photo Avatar with embedStyles must include CSS squircle corner rule"
);
assert.ok(
  serverPhotoHtml.indexOf("<img ") < serverPhotoHtml.indexOf("<style"),
  "Server photo Avatar must render <img> before <style> so AvatarGroup tooltip measurement sees the image"
);

// 11. Tree-shakeable subpath AvatarGroup components
for (const [label, Comp] of [
  ["blocks", BlocksAvatarGroup],
  ["doodles", DoodlesAvatarGroup],
  ["profiles", ProfilesAvatarGroup],
  ["bloom", BloomAvatarGroup],
  ["stamps", StampsAvatarGroup],
]) {
  const html = renderToStaticMarkup(
    React.createElement(Comp, { names: ["Ada", "Grace", "Alan"], max: 2, size: 32 })
  );
  assert.ok(html.includes('data-wf-group="true"'), `Missing group root for ${label}`);
  assert.ok(html.includes(`data-wf-pack="${label}"`), `Wrong pack for ${label} group`);
  assert.ok(html.includes("+1"), `Missing overflow badge for ${label} group`);
}

// Duplicate avoidance is local to visible members and identical across renderers.
function groupIds(Component, names, options = {}) {
  const html = renderToStaticMarkup(React.createElement(Component, {
    names, embedStyles: false, ...options,
  }));
  assert.ok(!/avoidduplicates/i.test(html));
  return [...html.matchAll(/data-wf-id="([^"]+)"/g)].map((match) => match[1]);
}
const pair = ["Ananya", "Tara"];
const original = resolveAvatar({ name: pair[0], variant: "blocks" }).id;
const distinctOptions = { colors: "ocean", avoidDuplicates: true };
const distinct = groupIds(BlocksAvatarGroup, pair, distinctOptions);
assert.equal(distinct[0], original);
assert.notEqual(distinct[1], original);
for (const Group of [BlocksAvatarGroup, ServerBlocksAvatarGroup, AvatarGroup, ServerAvatarGroup]) {
  const options = { ...distinctOptions, variant: "blocks" };
  assert.deepEqual(groupIds(Group, pair, { variant: "blocks" }), [original, original]);
  assert.deepEqual(groupIds(Group, pair, options), distinct);
  assert.deepEqual(groupIds(Group, [...pair, { name: "Hidden", avatar: original }], { ...options, max: 2 }), distinct);
  assert.deepEqual(groupIds(Group, [pair[0], { name: pair[1], avatar: original }], options), distinct.slice().reverse());
  assert.deepEqual(groupIds(Group, [{ name: "A", avatar: original }, { name: "B", avatar: original }], options), [original, original]);
  assert.deepEqual(groupIds(Group, [{ name: pair[0], src: "/photo.png" }, pair[1]], options), [original]);
  assert.deepEqual(groupIds(Group, [pair[0], { name: pair[1], colors: ["#ABCDEF"] }], options), [original, original]);
}
const exhausted = groupIds(BloomAvatarGroup, Array(9).fill("Ada"), { avoidDuplicates: true, max: 9 });
assert.equal(new Set(exhausted).size, 8);
assert.equal(exhausted[8], exhausted[0]);

// A complete roster is assigned once. Save full IDs and reuse them across renderers.
assert.equal((await import("@winkfold/avatars/core")).assignAvatars, assignAvatars);
const blocks = { variant: "blocks" };
const roster = ["Alex Kim", "Amir Khan", "Aarav Kumar"];
const first = assignAvatars(roster, blocks);
assert.deepEqual(first.unassigned, []);
assert.equal(new Set(Object.values(first.assignments)).size, roster.length);
assert.deepEqual(assignAvatars([...roster].reverse(), blocks), first);
assert.deepEqual(assignAvatars([...roster, roster[0]], blocks), first);
const saved = Object.freeze(JSON.parse(JSON.stringify(first.assignments)));
const expanded = assignAvatars(["00-new", ...roster], { ...blocks, existing: saved });
assert.equal(new Set(Object.values(expanded.assignments)).size, 4);
for (const user of roster) assert.equal(expanded.assignments[user], saved[user]);
const shrunk = assignAvatars(roster, { existing: expanded.assignments });
assert.deepEqual(shrunk, first);
for (const Group of [AvatarGroup, ServerAvatarGroup, BlocksAvatarGroup, ServerBlocksAvatarGroup]) {
  const renamed = roster.map((id, i) => ({ name: "Member " + i, avatar: saved[id] })).reverse();
  assert.deepEqual(groupIds(Group, renamed, { max: 2, avoidDuplicates: true }), renamed.slice(0, 2).map(x => x.avatar));
}
for (const variant of ["all", ...new Set(ALL_AVATARS.map(x => x.pack))]) {
  const choices = ALL_AVATARS.filter(x => variant === "all"
    ? ["doodles", "blocks", "profiles"].includes(x.pack) : x.pack === variant);
  const users = Array.from({ length: choices.length + 1 }, (_, i) => "user-" + i);
  for (const name of users) {
    assert.equal(assignAvatars([name], { variant }).assignments[name], resolveAvatar({ name, variant }).id);
  }
  const full = assignAvatars(users, { variant });
  assert.equal(full.unassigned.length, 1);
  assert.equal(full.assignments[full.unassigned[0]], null);
  assert.deepEqual(new Set(Object.values(full.assignments)), new Set([...choices.map(x => x.id), null]));
  assert.deepEqual(assignAvatars(users.reverse(), { variant, existing: full.assignments }), full);
  const departed = users.find(id => full.assignments[id]);
  const next = assignAvatars(users.filter(id => id !== departed), { variant, existing: full.assignments });
  assert.deepEqual(next.unassigned, []);
  assert.equal(next.assignments[full.unassigned[0]], full.assignments[departed]);
}
const userKeys = ["__proto__", "toString", "constructor"];
const keyed = assignAvatars(userKeys, { ...blocks, existing: { constructor: "stamps/wink" } });
assert.equal(keyed.assignments.constructor, "stamps/wink");
assert.deepEqual(assignAvatars(userKeys, { existing: JSON.parse(JSON.stringify(keyed.assignments)) }), keyed);
assert.deepEqual(assignAvatars([]), { assignments: {}, unassigned: [] });
assert.throws(() => assignAvatars([" "]), TypeError);
assert.throws(() => assignAvatars(["id"], { variant: "invalid" }), RangeError);
assert.throws(() => assignAvatars(["a"], { existing: { a: "wink" } }), /Unknown saved/);
assert.throws(() => assignAvatars(["a", "b"], { existing: { a: "stamps/wink", b: "stamps/wink" } }), /Duplicate saved/);

// 11b. Strict CSP: interactive *AvatarGroup respects embedStyles=false and forwards nonce
for (const [label, Comp] of [
  ["all", AvatarGroup],
  ["blocks", BlocksAvatarGroup],
  ["doodles", DoodlesAvatarGroup],
  ["profiles", ProfilesAvatarGroup],
  ["bloom", BloomAvatarGroup],
  ["stamps", StampsAvatarGroup],
]) {
  const noStyleHtml = renderToStaticMarkup(
    React.createElement(Comp, {
      names: ["Ada", "Grace", "Alan"],
      max: 2,
      size: 32,
      interactive: true,
      embedStyles: false,
      nonce: "csp-test-nonce",
    })
  );
  assert.ok(!noStyleHtml.includes("<style"), `${label} interactive group with embedStyles=false must emit zero <style> tags`);
  assert.equal(noStyleHtml.match(/data-wf-member=/g)?.length, 2);
  assert.ok(noStyleHtml.includes('aria-expanded="false"') && !noStyleHtml.includes("<ul"));

  const inlineStyleHtml = renderToStaticMarkup(
    React.createElement(Comp, {
      names: ["Ada", "Grace"],
      size: 32,
      interactive: true,
      embedStyles: "inline",
      nonce: 'csp-"nonce"',
    })
  );
  assert.ok(inlineStyleHtml.includes('<style nonce="csp-&quot;nonce&quot;">'), `${label} interactive group must escape and attach nonce to <style>`);
  assert.ok(inlineStyleHtml.includes("[data-wf-member]"), `${label} interactive group inline style must include group member rules`);
  assert.doesNotMatch(inlineStyleHtml, /\[data-wf-member\]>svg:focus-visible\{outline:/, `${label} group must not add a focus box`);
}

const nonceAvatarHtml = renderToStaticMarkup(
  React.createElement(Avatar, {
    name: "Maria Mitchell",
    variant: "blocks",
    nonce: "avatar-nonce-123",
  })
);
assert.ok(nonceAvatarHtml.includes('<style nonce="avatar-nonce-123">'), "Avatar must attach nonce to SSR <style>");

// 11c. WinkfoldProvider global strict-CSP defaults + per-instance override
const providerNoStyleHtml = renderToStaticMarkup(
  React.createElement(
    WinkfoldProvider,
    { embedStyles: false },
    React.createElement(Avatar, { name: "Ada Lovelace", variant: "blocks", interactive: true }),
    React.createElement(BlocksAvatarGroup, { names: ["Ada", "Grace", "Alan"], max: 2, interactive: true })
  )
);
assert.ok(!providerNoStyleHtml.includes("<style"), "WinkfoldProvider embedStyles=false must suppress all <style> tags");

const providerNonceHtml = renderToStaticMarkup(
  React.createElement(
    WinkfoldProvider,
    { nonce: "ctx-csp-nonce" },
    React.createElement(Avatar, { name: "Ada Lovelace", variant: "blocks" }),
    React.createElement(BlocksAvatarGroup, { names: ["Ada", "Grace"], interactive: true }),
    React.createElement(BlocksAvatar, { name: "Grace", nonce: "local-override" })
  )
);
assert.ok(providerNonceHtml.includes('<style nonce="ctx-csp-nonce">'), "WinkfoldProvider must propagate nonce to Avatar and interactive groups");
assert.ok(providerNonceHtml.includes('<style nonce="local-override">'), "Per-component nonce prop must override WinkfoldProvider");

// 11d. Core SVG string CSP helpers (embedStyles=false & nonce escaping)
const coreNoStyleSvg = renderAvatarSvg({ name: "Ada", variant: "blocks", embedStyles: false });
assert.ok(!coreNoStyleSvg.includes("<style"), "renderAvatarSvg embedStyles=false must emit zero <style>");
const coreNonceSvg = renderBlocksSvg({ name: "Ada", nonce: 'core-"nonce"' });
assert.ok(coreNonceSvg.includes('<style nonce="core-&quot;nonce&quot;">'), "renderBlocksSvg must escape and attach nonce");

// 11e. License & provenance notice files present in package root
assert.ok(readFileSync(new URL("../LICENSE", import.meta.url), "utf8").includes("MIT License"));
assert.ok(readFileSync(new URL("../NOTICE", import.meta.url), "utf8").includes("MIT License"));

// 12. True RSC / Server Component entrypoint (no "use client" directive)
const serverSource = readFileSync(new URL("../dist/server.js", import.meta.url), "utf8");
assert.ok(!serverSource.includes('"use client"'), "server.js must not contain 'use client'");
const staticAvatarSource = readFileSync(new URL("../dist/react/static-avatar.js", import.meta.url), "utf8");
assert.ok(!staticAvatarSource.includes('"use client"'), "static-avatar.js must not contain 'use client'");

const serverHtml = renderToStaticMarkup(
  React.createElement(ServerAvatar, {
    name: "Maria Mitchell",
    variant: "blocks",
    shape: "circle",
    embedStyles: false,
  })
);
assert.ok(serverHtml.includes("<svg"));
assert.ok(!serverHtml.includes("<style>"), "ServerAvatar embedStyles=false must emit zero inline <style>");

const serverGroupHtml = renderToStaticMarkup(
  React.createElement(ServerAvatarGroup, {
    names: ["Ada", "Grace", "Alan", "Linus"],
    max: 3,
    embedStyles: false,
  })
);
assert.ok(serverGroupHtml.includes('data-wf-group="true"'));
assert.ok(serverGroupHtml.includes("+1"));
assert.ok(renderToStaticMarkup(React.createElement(ServerBlocksAvatar, { name: "Ada" })).includes('data-wf-pack="blocks"'));
assert.ok(renderToStaticMarkup(React.createElement(ServerBlocksAvatarGroup, { names: ["Ada", "Grace"] })).includes('data-wf-pack="blocks"'));
assert.ok(renderToStaticMarkup(React.createElement(ServerStampsAvatar, { name: "Ada" })).includes('data-wf-pack="stamps"'));
assert.ok(renderToStaticMarkup(React.createElement(ServerStampsAvatarGroup, { names: ["Ada", "Grace"] })).includes('data-wf-pack="stamps"'));
assert.ok(renderToStaticMarkup(React.createElement(ServerPixelsAvatar, { name: "Ada" })).includes('data-wf-pack="pixels"'));
assert.ok(renderToStaticMarkup(React.createElement(ServerPixelsAvatarGroup, { names: ["Ada", "Grace"] })).includes('data-wf-pack="pixels"'));
assert.ok(renderToStaticMarkup(React.createElement(PixelsAvatar, { name: "Ada" })).includes('data-wf-pack="pixels"'));
assert.ok(renderToStaticMarkup(React.createElement(PixelsAvatarGroup, { names: ["Ada", "Grace"] })).includes('data-wf-pack="pixels"'));
const serverNonceHtml = renderToStaticMarkup(
  React.createElement(ServerAvatarGroup, {
    names: ["Ada", "Grace"],
    nonce: "rsc-nonce-42",
  })
);
assert.ok(serverNonceHtml.includes('<style nonce="rsc-nonce-42">'), "ServerAvatarGroup must forward nonce to child <style>");

// 13. Exported CSS stylesheets & buildAvatarStylesheet()
const distStyles = readFileSync(new URL("../dist/styles.css", import.meta.url), "utf8");
assert.ok(distStyles.includes('[data-wf-id="blocks/bright-eyed"]'));
assert.ok(distStyles.includes('[data-wf-id="profiles/blue-boater"]'));
assert.ok(distStyles.includes('[data-wf-id="bloom/chuckle"]'));
assert.ok(distStyles.includes('[data-wf-id="stamps/wink"]'));
assert.ok(distStyles.includes('[data-wf-id="pixels/beret"]'));
assert.ok(distStyles.includes('@keyframes wf-avatar-pop'));
assert.ok(distStyles.includes('@keyframes wf-st-press-ink'));
assert.ok(distStyles.includes(':focus-visible'));
assert.ok(distStyles.includes(':where(svg[data-wf-id]):focus{outline:none}'));
assert.ok(distStyles.includes('[data-wf-member]'), "dist/styles.css must include interactive group member styles");
assert.ok(distStyles.includes('winkfold-avatar{display:inline-block;line-height:0;vertical-align:middle}'), "dist/styles.css must include light-DOM custom element layout rules");
assert.ok(distStyles.includes('[data-wf-interactive="true"]{cursor:pointer}'), "dist/styles.css must include interactive pointer cursor rule");
assert.ok(distStyles.includes('img[data-wf-image]') && distStyles.includes('svg[data-wf-photo] img'), "Static CSS must size and crop web photos");
assert.ok(distStyles.includes("corner-shape:squircle"), "Static CSS must include CSS squircle corner rule for photos");
for (const pack of ["blocks", "doodles", "profiles", "bloom", "stamps", "pixels", "blots", "bauhaus", "planets", "petals", "fruits", "orcs"]) {
  const packCss = readFileSync(new URL(`../dist/styles/${pack}.css`, import.meta.url), "utf8");
  assert.ok(packCss.includes('img[data-wf-image]'), `Missing photo styles for ${pack}`);
  assert.ok(packCss.includes('[data-wf-member]'), `dist/styles/${pack}.css must include interactive group member styles`);
  assert.ok(packCss.includes("[data-wf-extra]") && packCss.includes("[data-wf-tooltip]"), `Missing group interactions for ${pack}`);
}
assert.ok(buildAvatarStylesheet(BLOCKS_AVATARS).includes('[data-wf-pack="blocks"]'));
assert.ok(buildAvatarStylesheet(STAMPS_AVATARS).includes('[data-wf-pack="stamps"]'));

// 14. Web Component SSR-safe exports & CSP modes
assert.equal(typeof WinkfoldAvatarElement, "function");
assert.equal(typeof defineWinkfoldAvatar, "function");
assert.equal(typeof mountAvatar, "function");
defineWinkfoldAvatar(); // must be a safe no-op in Node SSR

// 14b. Web Component strict CSP: embed-styles="false" renders to light DOM (no shadow root),
// and nonce reads browser-preserved IDL property even when getAttribute("nonce") is scrubbed to "".
{
  const makeElement = (attrs, idlNonce = "") => {
    const el = new WinkfoldAvatarElement();
    let shadow = null;
    Object.assign(el, {
      isConnected: true,
      innerHTML: "",
      nonce: idlNonce,
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      querySelector: () => null,
      attachShadow: () => {
        shadow = { innerHTML: "", querySelector: () => null };
        return shadow;
      },
    });
    return { el, getShadow: () => shadow };
  };

  // Static-CSS strict CSP mode: renders into light DOM so document @winkfold/avatars/styles.css applies
  const light = makeElement({ name: "Ada", variant: "blocks", "embed-styles": "false" });
  light.el.connectedCallback();
  assert.equal(light.getShadow(), null, "embed-styles=false must not attach a ShadowRoot");
  assert.ok(light.el.innerHTML.includes("<svg "), "embed-styles=false must render SVG in light DOM");
  assert.ok(!light.el.innerHTML.includes("<style"), "embed-styles=false must emit zero <style> tags");

  const seasonal = makeElement({ avatar: "pixels/sprout", season: "spring" });
  seasonal.el.connectedCallback();
  assert.match(seasonal.getShadow().innerHTML, /data-wf-season="spring"/);
  seasonal.el.disconnectedCallback();

  // Interactive profiles need the reaction CSS without triggering a reaction on mount.
  const profile = makeElement({ variant: "profiles", interactive: "" });
  profile.el.connectedCallback();
  const markup = profile.getShadow().innerHTML;
  const svgTag = markup.match(/<svg [^>]*>/)[0];
  assert.match(svgTag, /data-wf-interactive="true"/);
  assert.doesNotMatch(svgTag, /data-pa-reaction=/);
  assert.ok(markup.includes('[data-pa-reaction="delight"]'), "Missing profile reaction CSS");
  profile.el.disconnectedCallback();

  // Nonce CSP mode: browser hides content attribute (""), preserved on IDL el.nonce
  const nonced = makeElement({ name: "Ada", variant: "blocks", nonce: "" }, "csp-web-nonce");
  nonced.el.connectedCallback();
  assert.ok(nonced.getShadow(), "default embedStyles must render into ShadowRoot");
  assert.ok(nonced.getShadow().innerHTML.includes('<style nonce="csp-web-nonce">'), "ShadowRoot <style> must use IDL this.nonce");

  // Dynamic toggle from embedded (shadow) -> light DOM projects via <slot>
  nonced.el.getAttribute = (k) => ({ name: "Ada", variant: "blocks", "embed-styles": "false" }[k] ?? null);
  nonced.el.attributeChangedCallback();
  assert.equal(nonced.getShadow().innerHTML, "<slot></slot>", "Toggling to embed-styles=false must project light DOM via <slot>");
  assert.ok(nonced.el.innerHTML.includes("<svg ") && !nonced.el.innerHTML.includes("<style"), "Toggled light DOM must render SVG with zero <style>");

  // mountAvatar strict CSP options
  const host = { innerHTML: "", querySelector: () => null };
  const handle = mountAvatar(host, { name: "Ada", variant: "blocks", embedStyles: false });
  assert.ok(host.innerHTML.includes("<svg ") && !host.innerHTML.includes("<style"), "mountAvatar embedStyles=false must emit zero <style>");
  handle.update({ embedStyles: true, nonce: "mount-nonce" });
  assert.ok(host.innerHTML.includes('<style nonce="mount-nonce">'), "mountAvatar nonce must attach to <style>");
  handle.destroy();
}

// Clearing an explicit reaction returns the profile to its idle state.
{
  const host = { innerHTML: "", querySelector: () => null };
  const handle = mountAvatar(host, { variant: "profiles", interactive: true, embedStyles: false, reaction: "sleepy" });
  assert.match(host.innerHTML, /data-pa-reaction="sleepy"/);
  handle.update({ reaction: null });
  assert.doesNotMatch(host.innerHTML, /data-pa-reaction=/);
  handle.destroy();
}

// A strict-CSP photo must work without a style attribute, including CSS-length sizes.
{
  let photo;
  let fail;
  const host = {
    innerHTML: "",
    appendChild(img) { photo = img; },
    querySelector(selector) { return selector === "foreignObject" ? this : null; },
  };
  const previousDocument = globalThis.document;
  try {
    globalThis.document = {
      createElement(tag) {
        assert.equal(tag, "img");
        return {
          setAttribute(key, value) { this[key] = value; },
          addEventListener(type, handler) { if (type === "error") fail = handler; },
          removeEventListener() {},
        };
      },
    };
    const handle = mountAvatar(host, {
      embedStyles: false, name: "Ada", src: "/photo.png", alt: "Ada", size: 48, shape: "square",
    });
    assert.deepEqual([photo.width, photo.height, photo.alt, photo["data-wf-shape"]], [48, 48, "Ada", "square"]);
    handle.update({ size: "3rem", interactive: true });
    assert.match(host.innerHTML, /width="3rem" height="3rem"/);
    assert.equal(photo["data-wf-interactive"], "true");
    assert.equal(photo.style, undefined);
    fail();
    assert.match(host.innerHTML, /data-wf-id=/);
    assert.doesNotMatch(host.innerHTML, /<style| style=|data-wf-photo/);
    handle.destroy();
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}

// Embedded photo squircles receive the CSS corner-shape rule without styles.css.
{
  const styles = [];
  let photo;
  const host = {
    innerHTML: "",
    appendChild(node) {
      if (node.tagName === "STYLE" || node.textContent !== undefined && node.tagName !== "IMG") styles.push(node);
      else photo = node;
    },
  };
  const previousDocument = globalThis.document;
  try {
    globalThis.document = {
      createElement(tag) {
        if (tag === "style") return { tagName: "STYLE", textContent: "", nonce: "" };
        assert.equal(tag, "img");
        return {
          tagName: "IMG",
          style: {},
          setAttribute(key, value) { this[key] = value; },
          addEventListener() {},
          removeEventListener() {},
        };
      },
    };
    const handle = mountAvatar(host, {
      name: "Ada", src: "/photo.png", alt: "Ada", size: 48, shape: "squircle",
    });
    assert.equal(photo["data-wf-shape"], "squircle");
    assert.ok(styles.some((node) => String(node.textContent).includes("corner-shape:squircle")),
      "mountAvatar photo embedStyles must include CSS squircle corner rule");
    handle.destroy();
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}

// 15. Gzipped bundle-size budgets
await import("./verify-bundles.mjs");
const cssBudgets = [
  // Preserve the original 26 KiB allowance plus 4 KiB each for the 25 silhouette and 24 orc animations.
  ["../dist/styles.css", 34 * 1024],
  ["../dist/styles/planets.css", 2 * 1024],
  ["../dist/styles/petals.css", 5 * 1024],
  ["../dist/styles/fruits.css", 8 * 1024],
  ["../dist/styles/bauhaus.css", 5 * 1024],
  ["../dist/styles/orcs.css", 5 * 1024],
];
for (const [rel, maxGz] of cssBudgets) {
  const gz = gzipSync(readFileSync(new URL(rel, import.meta.url))).byteLength;
  assert.ok(gz <= maxGz, `Bundle budget exceeded for ${rel}: ${gz}B > ${maxGz}B gz`);
}

console.log("All @winkfold/avatars verification assertions passed!");

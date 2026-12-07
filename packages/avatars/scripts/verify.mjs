import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import Avatar, { AvatarGroup, PALETTES, resolveAvatar } from "../dist/index.js";
import {
  ALL_AVATARS,
  hashSeed,
  pickContrastInk,
  renderAvatarDataUri,
  renderAvatarSvg,
} from "../dist/core.js";
import { BloomAvatar, BLOOM_AVATARS, renderBloomSvg } from "../dist/bloom.js";
import { BlocksAvatar, BLOCKS_AVATARS, renderBlocksSvg } from "../dist/blocks.js";
import { DoodlesAvatar, DOODLES_AVATARS, renderDoodlesSvg } from "../dist/doodles.js";
import { ProfilesAvatar, PROFILES_AVATARS, renderProfilesSvg } from "../dist/profiles.js";

// 1. Catalog counts
assert.equal(ALL_AVATARS.length, 80);
assert.equal(BLOOM_AVATARS.length, 8);
assert.equal(DOODLES_AVATARS.length, 20);
assert.equal(BLOCKS_AVATARS.length, 20);
assert.equal(PROFILES_AVATARS.length, 32);

// 2. Every avatar x every shape x every motion renders cleanly with zero unresolved tokens
const unresolvedTokens = ["__BLOB__", "__BG__", "__SKIN__", "__INK__", "__RX__", "__CLIP__", "__CLIP_SHAPE__", "__ART_ID__", "__FRAMED_FILL__", "{S}", "{R}"];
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
      for (const token of unresolvedTokens) {
        assert.ok(
          !svg.includes(token),
          `Unresolved token ${token} in ${item.id} (${shape}/${motion})`
        );
      }
      if (motion === "off") {
        assert.ok(
          !svg.includes("<style>"),
          `Expected zero <style> when motion="off" for ${item.id}`
        );
      }
    }
  }
}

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

// Bloom retains the painted gradients and keeps the original seed pool stable.
const legacyPool = ALL_AVATARS.filter((avatar) => avatar.pack !== "bloom");
for (const name of ["Maria Mitchell", "Ada Lovelace", "Grace Hopper", "Mina"]) {
  const originalId = legacyPool[hashSeed(name) % legacyPool.length].id;
  assert.equal(resolveAvatar({ name }).id, originalId);
  assert.equal(resolveAvatar({ name, variant: "all" }).id, originalId);
  assert.equal(resolveAvatar({ name, variant: "bloom" }).pack, "bloom");
}
const bloomOptions = { avatar: "bloom/chuckle", motion: "off" };
const bloomSvg = renderAvatarSvg(bloomOptions);
assert.equal(renderAvatarSvg({ ...bloomOptions, colors: PALETTES.mono }), bloomSvg);
assert.match(bloomSvg, /<radialGradient /);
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
assert.match(bloomPoutSquircle, /<clipPath id="[^"]+-edge"><rect x="10" y="10" width="108" height="108" rx="26"\/><\/clipPath>/);
assert.match(bloomPoutSquare, /viewBox="10 10 108 108"/);
assert.match(bloomPoutSquare, /<clipPath id="[^"]+-edge"><rect x="10" y="10" width="108" height="108"\/><\/clipPath>/);

for (const item of BLOOM_AVATARS) {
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

// 4. WCAG contrast ink on doodles
assert.equal(pickContrastInk("#111827"), "#FAF9F5");
assert.equal(pickContrastInk("#F2B562"), "#22204F");
const darkDoodle = resolveAvatar({
  avatar: "doodles/winking",
  colors: ["#111827"],
});
assert.equal(darkDoodle.color, "#111827");
assert.equal(darkDoodle.inkColor, "#FAF9F5");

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

// 7. Data URI helper
const dataUri = renderAvatarDataUri({ name: "Ada", variant: "blocks" });
assert.ok(dataUri.startsWith("data:image/svg+xml;utf8,"));

// 8. Subpath SVG string helpers
assert.ok(renderBlocksSvg({ name: "Ada" }).includes('data-wf-pack="blocks"'));
assert.ok(renderDoodlesSvg({ name: "Ada" }).includes('data-wf-pack="doodles"'));
assert.ok(renderProfilesSvg({ name: "Ada", reaction: "delight" }).includes('data-pa-reaction="delight"'));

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

console.log("All @winkfold/avatars verification assertions passed!");

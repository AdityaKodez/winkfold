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
import { BlocksAvatar, BLOCKS_AVATARS, renderBlocksSvg } from "../dist/blocks.js";
import { DoodlesAvatar, DOODLES_AVATARS, renderDoodlesSvg } from "../dist/doodles.js";
import { ProfilesAvatar, PROFILES_AVATARS, renderProfilesSvg } from "../dist/profiles.js";

// 1. Catalog counts
assert.equal(ALL_AVATARS.length, 72);
assert.equal(DOODLES_AVATARS.length, 20);
assert.equal(BLOCKS_AVATARS.length, 20);
assert.equal(PROFILES_AVATARS.length, 32);

// 2. Every avatar x every shape x every motion renders cleanly with zero unresolved tokens
const unresolvedTokens = ["__BLOB__", "__BG__", "__SKIN__", "__INK__", "__RX__", "__CLIP__", "__CLIP_SHAPE__", "{S}", "{R}"];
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

// 3. Determinism & independent color hashing
const r1 = resolveAvatar({ name: "Maria Mitchell", variant: "doodles", colors: PALETTES.vivid });
const r2 = resolveAvatar({ name: "Maria Mitchell", variant: "doodles", colors: PALETTES.vivid });
assert.equal(r1.id, r2.id);
assert.equal(r1.color, r2.color);
assert.equal(hashSeed("Maria Mitchell"), hashSeed("Maria Mitchell"));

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

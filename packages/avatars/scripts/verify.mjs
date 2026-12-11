import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import Avatar, { AvatarGroup, PALETTES, WinkfoldProvider, resolveAvatar } from "../dist/index.js";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import {
  ALL_AVATARS,
  buildAvatarStylesheet,
  hashSeed,
  pickContrastInk,
  renderAvatarDataUri,
  renderAvatarSvg,
} from "../dist/core.js";
import ServerAvatar, {
  AvatarGroup as ServerAvatarGroup,
  BlocksAvatar as ServerBlocksAvatar,
  BlocksAvatarGroup as ServerBlocksAvatarGroup,
} from "../dist/server.js";
import {
  WinkfoldAvatarElement,
  defineWinkfoldAvatar,
  mountAvatar,
} from "../dist/web.js";
import { BloomAvatar, BloomAvatarGroup, BLOOM_AVATARS, renderBloomSvg } from "../dist/bloom.js";
import { PixelsAvatar, PixelsAvatarGroup, PIXELS_AVATARS, renderPixelsSvg } from "../dist/pixels.js";
import { BlocksAvatar, BlocksAvatarGroup, BLOCKS_AVATARS, renderBlocksSvg } from "../dist/blocks.js";
import { DoodlesAvatar, DoodlesAvatarGroup, DOODLES_AVATARS, renderDoodlesSvg } from "../dist/doodles.js";
import { ProfilesAvatar, ProfilesAvatarGroup, PROFILES_AVATARS, renderProfilesSvg } from "../dist/profiles.js";

// 1. Catalog counts & friendly Blocks additions
assert.equal(ALL_AVATARS.length, 100);
assert.equal(BLOOM_AVATARS.length, 8);
assert.equal(PIXELS_AVATARS.length, 14);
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
const unresolvedTokenRe = /__(?:BLOB|BG|SKIN|INK|RX|CLIP|CLIP_SHAPE|ART_ID|FRAMED_FILL)__|\{[SR]\}/;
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

// Bloom and Pixels keep the original seed pool stable and recolor on request.
const legacyPool = ALL_AVATARS.filter((avatar) => avatar.pack !== "bloom" && avatar.pack !== "pixels");
for (const name of ["Maria Mitchell", "Ada Lovelace", "Grace Hopper", "Mina"]) {
  const originalId = legacyPool[hashSeed(name) % legacyPool.length].id;
  assert.equal(resolveAvatar({ name }).id, originalId);
  assert.equal(resolveAvatar({ name, variant: "all" }).id, originalId);
  assert.equal(resolveAvatar({ name, variant: "bloom" }).pack, "bloom");
  assert.equal(resolveAvatar({ name, variant: "pixels" }).pack, "pixels");
}

// Pixels reshapes cleanly across auto/circle/squircle/square, keeps crispEdges, and flips contrast ink on dark palettes.
const pixelAuto = renderPixelsSvg({ avatar: "pixels/beret", shape: "auto", motion: "off" });
const pixelCircle = renderPixelsSvg({ avatar: "pixels/beret", shape: "circle", motion: "off" });
const pixelSquircle = renderPixelsSvg({ avatar: "pixels/beret", shape: "squircle", motion: "off" });
const pixelSquare = renderPixelsSvg({ avatar: "pixels/beret", shape: "square", motion: "off" });
assert.match(pixelAuto, /viewBox="0 0 128 128"/);
assert.match(pixelAuto, /shape-rendering="crispEdges"/);
assert.match(pixelCircle, /viewBox="8 8 112 112"/);
assert.match(pixelCircle, /<clipPath id="[^"]+-edge"><circle cx="64" cy="64" r="56"\/><\/clipPath>/);
assert.match(pixelSquircle, /<clipPath id="[^"]+-edge"><rect x="8" y="8" width="112" height="112" rx="27"\/><\/clipPath>/);
assert.match(pixelSquare, /<clipPath id="[^"]+-edge"><rect x="8" y="8" width="112" height="112"\/><\/clipPath>/);
assert.match(renderPixelsSvg({ avatar: "pixels/sprout", shape: "auto", background: "#ffffff", motion: "off" }), /<circle cx="64" cy="64" r="64" fill="#FFFFFF"\/>/);
const darkPixel = resolveAvatar({ avatar: "pixels/sprout", colors: ["#18181B"] });
assert.equal(darkPixel.color, "#18181B");
assert.equal(darkPixel.inkColor, "#FAF9F5");
const stillInteractivePixel = renderPixelsSvg({ avatar: "pixels/sprout", motion: "off", interactive: true });
assert.match(stillInteractivePixel, /data-wf-interactive="true"/);
assert.doesNotMatch(stillInteractivePixel, /data-wf-pop|--wf-shift-x/);
const animatedInteractivePixel = renderPixelsSvg({ avatar: "pixels/sprout", motion: "auto", interactive: true });
assert.match(animatedInteractivePixel, /@media \(prefers-reduced-motion:no-preference\)\{[^{}]+\[data-wf-tracking="true"\]/);
assert.doesNotMatch(animatedInteractivePixel, /--wf-tilt/);
for (const item of PIXELS_AVATARS) {
  const stillSource = readFileSync(new URL('../assets/pixels/still/' + item.slug + '.svg', import.meta.url), "utf8");
  const animatedSource = readFileSync(new URL('../assets/pixels/animated/' + item.slug + '.svg', import.meta.url), "utf8");
  assert.equal(animatedSource.replace(/<style>[\s\S]+?<\/style>\r?\n/, ""), stillSource, 'Pixels source art differs for ' + item.id);
  for (const motion of ["auto", "hover", "always"]) {
    const animated = renderPixelsSvg({ avatar: item.id, motion });
    assert.ok(animated.includes("<style>"), `Expected <style> for ${item.id} (${motion})`);
    assert.ok(animated.includes("@keyframes "), `Expected @keyframes for ${item.id} (${motion})`);
  }
}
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
assert.match(bloomPoutSquircle, /<clipPath id="[^"]+-edge"><rect x="10" y="10" width="108" height="108" rx="26"\/><\/clipPath>/);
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
assert.ok(renderPixelsSvg({ name: "Ada" }).includes('data-wf-pack="pixels"'));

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
const pixelsHtml = renderToStaticMarkup(
  React.createElement(PixelsAvatar, { name: "Ada", colors: ["#18181B"] })
);
assert.ok(blocksHtml.includes('data-wf-pack="blocks"'));
assert.ok(doodlesHtml.includes("#FAF9F5"));
assert.ok(profilesHtml.includes('data-pa-reaction="curious"'));
assert.ok(pixelsHtml.includes('data-wf-pack="pixels"'));
assert.ok(pixelsHtml.includes("#FAF9F5"));

// 10. Standalone interactive keyboard accessibility & src image-with-fallback
assert.ok(avatarHtml.includes('role="button"'), "Interactive standalone Avatar must have role=button");
assert.ok(avatarHtml.includes('tabindex="0"'), "Interactive standalone Avatar must be keyboard focusable");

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

// 11. Tree-shakeable subpath AvatarGroup components
for (const [label, Comp] of [
  ["blocks", BlocksAvatarGroup],
  ["doodles", DoodlesAvatarGroup],
  ["profiles", ProfilesAvatarGroup],
  ["bloom", BloomAvatarGroup],
  ["pixels", PixelsAvatarGroup],
]) {
  const html = renderToStaticMarkup(
    React.createElement(Comp, { names: ["Ada", "Grace", "Alan"], max: 2, size: 32 })
  );
  assert.ok(html.includes('data-wf-group="true"'), `Missing group root for ${label}`);
  assert.ok(html.includes(`data-wf-pack="${label}"`), `Wrong pack for ${label} group`);
  assert.ok(html.includes("+1"), `Missing overflow badge for ${label} group`);
}

// 11b. Strict CSP: interactive *AvatarGroup respects embedStyles=false and forwards nonce
for (const [label, Comp] of [
  ["all", AvatarGroup],
  ["blocks", BlocksAvatarGroup],
  ["doodles", DoodlesAvatarGroup],
  ["profiles", ProfilesAvatarGroup],
  ["bloom", BloomAvatarGroup],
  ["pixels", PixelsAvatarGroup],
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
assert.ok(distStyles.includes('[data-wf-id="pixels/sprout"]'));
assert.ok(distStyles.includes('@keyframes wf-avatar-pop'));
assert.ok(distStyles.includes(':focus-visible'));
assert.ok(distStyles.includes('[data-wf-member]'), "dist/styles.css must include interactive group member styles");
assert.ok(distStyles.includes('winkfold-avatar{display:inline-block;line-height:0;vertical-align:middle}'), "dist/styles.css must include light-DOM custom element layout rules");
assert.ok(distStyles.includes('[data-wf-interactive="true"]{cursor:pointer}'), "dist/styles.css must include interactive pointer cursor rule");
for (const pack of ["blocks", "doodles", "profiles", "bloom", "pixels"]) {
  const packCss = readFileSync(new URL(`../dist/styles/${pack}.css`, import.meta.url), "utf8");
  assert.ok(packCss.includes('[data-wf-member]'), `dist/styles/${pack}.css must include interactive group member styles`);
}
assert.ok(buildAvatarStylesheet(BLOCKS_AVATARS).includes('[data-wf-pack="blocks"]'));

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

  // Interactive Pixels web mount: verify pointermove/pointerleave tracking and click/keyboard pop handlers fire
  const listeners = new Map();
  const attrs = new Map();
  const cssVars = new Map();
  const prevWindow = globalThis.window;
  globalThis.window = {
    setTimeout: () => 1,
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => { fn(); return 1; },
    cancelAnimationFrame: () => {},
  };
  try {
    const fakeSvg = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
      hasAttribute: (k) => attrs.has(k),
      setAttribute: (k, v) => attrs.set(k, v),
      removeAttribute: (k) => attrs.delete(k),
      style: { setProperty: (k, v) => cssVars.set(k, v) },
      addEventListener: (type, fn) => listeners.set(type, fn),
      removeEventListener: (type) => listeners.delete(type),
    };
    const pixelHost = { innerHTML: "", querySelector: (sel) => (sel === "svg" ? fakeSvg : null) };
    const pixelHandle = mountAvatar(pixelHost, { avatar: "pixels/sprout", interactive: true });
    assert.ok(listeners.has("pointermove") && listeners.has("click") && listeners.has("keydown"));
    listeners.get("pointermove")({ clientX: 90, clientY: 25 });
    assert.equal(attrs.get("data-wf-tracking"), "true", "Interactive Pixels pointermove must enable tracking");
    assert.equal(cssVars.get("--wf-shift-x"), "4px", "Pixels pointer tracking should move by one grid cell");
    assert.equal(cssVars.get("--wf-shift-y"), "-4px");
    assert.equal(cssVars.has("--wf-tilt"), false);
    listeners.get("pointerleave")();
    assert.equal(attrs.has("data-wf-tracking"), false, "Interactive Pixels pointerleave must clear tracking");
    assert.equal(cssVars.get("--wf-shift-x"), "0px");
    assert.equal(cssVars.get("--wf-shift-y"), "0px");
    listeners.get("click")();
    assert.equal(attrs.get("data-wf-pop"), "true", "Interactive Pixels click must trigger pop");
    attrs.delete("data-wf-pop");
    let prevented = false;
    listeners.get("keydown")({ key: "Enter", repeat: false, preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(attrs.get("data-wf-pop"), "true", "Interactive Pixels Enter key must trigger pop");
    attrs.delete("data-wf-pop");
    listeners.get("keyup")({ key: " ", preventDefault: () => {} });
    assert.equal(attrs.get("data-wf-pop"), "true", "Interactive Pixels Space keyup must trigger pop");
    pixelHandle.destroy();
    assert.equal(listeners.size, 0, "destroy() must clean up Pixels event listeners");
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
}

// 15. Gzipped bundle-size budgets
const budgets = [
  ["../dist/generated/blocks.js", 9 * 1024],
  ["../dist/generated/bloom.js", 7 * 1024],
  ["../dist/generated/pixels.js", 7 * 1024],
  ["../dist/generated/doodles.js", 30 * 1024],
  ["../dist/generated/profiles.js", 25 * 1024],
  ["../dist/styles.css", 25 * 1024],
];
for (const [rel, maxGz] of budgets) {
  const gz = gzipSync(readFileSync(new URL(rel, import.meta.url))).byteLength;
  assert.ok(gz <= maxGz, `Bundle budget exceeded for ${rel}: ${gz}B > ${maxGz}B gz`);
}

console.log("All @winkfold/avatars verification assertions passed!");

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pkgDir = fileURLToPath(new URL("..", import.meta.url));
const assetsDir = path.join(pkgDir, "assets");
const outDir = path.join(pkgDir, "src", "generated");
const catalogPath = path.join(pkgDir, "catalog.json");

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

function minifySvgBody(markup) {
  return markup
    .replace(/>\s+</g, "><")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function extractBalancedMediaBlocks(css) {
  const blocks = [];
  let idx = 0;
  while (idx < css.length) {
    const start = css.indexOf("@media", idx);
    if (start === -1) break;
    const openBrace = css.indexOf("{", start);
    if (openBrace === -1) break;
    let depth = 0;
    let end = openBrace;
    for (; end < css.length; end++) {
      if (css[end] === "{") depth++;
      else if (css[end] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    blocks.push({
      header: css.slice(start, openBrace).trim(),
      inner: css.slice(openBrace + 1, end).trim(),
      full: css.slice(start, end + 1),
    });
    idx = end + 1;
  }
  return blocks;
}

function splitRulesAndKeyframes(css) {
  const keyframes = [];
  let remaining = "";
  let i = 0;
  while (i < css.length) {
    const kfStart = css.indexOf("@keyframes", i);
    if (kfStart === -1) {
      remaining += css.slice(i);
      break;
    }
    remaining += css.slice(i, kfStart);
    const openBrace = css.indexOf("{", kfStart);
    let depth = 0;
    let end = openBrace;
    for (; end < css.length; end++) {
      if (css[end] === "{") depth++;
      else if (css[end] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    keyframes.push(minifyCss(css.slice(kfStart, end + 1)));
    i = end + 1;
  }
  return {
    rules: minifyCss(remaining),
    keyframes: keyframes.join(""),
  };
}

function compileDoodle(slug, name, id, svg) {
  const vbMatch = svg.match(/viewBox="([^"]+)"/);
  const styleMatch = svg.match(/<style>([\s\S]*?)<\/style>/);
  const bodyMatch = svg.match(/<\/style>([\s\S]*?)<\/svg>/);
  if (!vbMatch || !styleMatch || !bodyMatch) {
    throw new Error(`Unexpected doodle SVG structure: ${id}`);
  }

  const mediaBlocks = extractBalancedMediaBlocks(styleMatch[1]);
  if (mediaBlocks.length !== 1) {
    throw new Error(`Expected 1 @media block in doodle ${id}, got ${mediaBlocks.length}`);
  }

  const { rules: rawRules, keyframes } = splitRulesAndKeyframes(mediaBlocks[0].inner);
  // Drop resting-art / head display toggle rules since resting-art is stripped and head is always visible.
  const cleanedRules = rawRules
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-resting-art\\]\\{[^}]*\\}`, "g"), "")
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-part="head"\\]\\{display:inline\\}`, "g"), "")
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-part\\]\\{transform-box:fill-box\\}`, "g"), "")
    .replaceAll(`[data-avatar="${slug}"]`, "{S}");

  // Keep only the animated head layer (which matches resting art when static) and remove display="none".
  const rawBody = bodyMatch[1];
  const headIdx = rawBody.indexOf('<g data-part="head"');
  if (headIdx === -1) {
    throw new Error(`Missing head group in doodle ${id}`);
  }

  let headBody = rawBody.slice(headIdx).replace('<g data-part="head" display="none">', '<g data-part="head">');
  const blobMatch = headBody.match(/<path fill="(#[0-9a-fA-F]{6})" d="([^"]+)"\s*\/>/);
  if (!blobMatch) {
    throw new Error(`Missing base body blob path in doodle ${id}`);
  }
  const defaultBg = blobMatch[1];
  const blobPath = blobMatch[2];
  const defaultInk = "#22204F";

  headBody = headBody
    .replace(blobMatch[0], "__BLOB__")
    .replaceAll(`fill="${defaultBg}"`, 'fill="__BG__"')
    .replaceAll(`fill="${defaultInk}"`, 'fill="__INK__"')
    .replaceAll(`stroke="${defaultInk}"`, 'stroke="__INK__"');

  return {
    id,
    slug,
    pack: "doodles",
    name,
    viewBox: vbMatch[1],
    defaultBg,
    defaultInk,
    blobPath,
    baseRules: "{R} [data-part]{transform-box:fill-box}",
    animRules: cleanedRules,
    keyframes,
    body: minifySvgBody(headBody),
  };
}

function compileBlock(slug, name, id, svg) {
  const vbMatch = svg.match(/viewBox="([^"]+)"/);
  const classMatch = svg.match(/class="emonji-svg (e\d+)"/);
  const styleMatch = svg.match(/<style>([\s\S]*?)<\/style>/);
  const bodyMatch = svg.match(/<\/style>([\s\S]*?)<\/svg>/);
  if (!vbMatch || !classMatch || !styleMatch || !bodyMatch) {
    throw new Error(`Unexpected block SVG structure: ${id}`);
  }

  const cls = classMatch[1];
  let styleText = styleMatch[1];
  // Remove the @media (prefers-reduced-motion: reduce) block (handled uniformly by motion prop)
  const mediaBlocks = extractBalancedMediaBlocks(styleText);
  for (const block of mediaBlocks) {
    styleText = styleText.replace(block.full, "");
  }

  const { rules: rawRules, keyframes: rawKeyframes } = splitRulesAndKeyframes(styleText);
  // Drop unused eXX-calm reduced-motion keyframe
  const keyframes = rawKeyframes.replace(new RegExp(`@keyframes ${cls}-calm\\{[^}]*\\{[^}]*\\}[^}]*\\{[^}]*\\}\\}`, "g"), "");

  // Prefix every rule selector cleanly with {S}
  const splitRuleList = rawRules
    .split("}")
    .map((r) => r.trim())
    .filter(Boolean);

  const staticRules = [];
  const animRules = [];

  for (const rule of splitRuleList) {
    const colonIdx = rule.indexOf("{");
    if (colonIdx === -1) continue;
    const selector = rule.slice(0, colonIdx).trim();
    const decls = rule.slice(colonIdx + 1).trim();

    if (selector === `.${cls} .m-el`) {
      staticRules.push(`{R} .m-el{${decls}}`);
      continue;
    }

    const scopedSelectors = selector
      .split(",")
      .map((s) => s.trim())
      .map((s) => (s.startsWith(`.${cls} `) ? `{S}${s.slice(cls.length + 1)}` : `{S} ${s}`))
      .join(",");

    animRules.push(`${scopedSelectors}{${decls}}`);
  }

  let body = bodyMatch[1];
  const rectMatch = body.match(/<rect width="200" height="200" rx="26" fill="(#[0-9a-fA-F]{6})"\s*\/>/);
  if (!rectMatch) {
    throw new Error(`Missing base rect in block ${id}`);
  }
  const defaultBg = rectMatch[1];

  // Parameterize outer corner radius and every instance of the block base fill (including matching eyelids!)
  body = body
    .replace(rectMatch[0], '<rect width="200" height="200" rx="__RX__" fill="__BG__"/>')
    .replaceAll(`fill="${defaultBg}"`, 'fill="__BG__"');

  return {
    id,
    slug,
    pack: "blocks",
    name,
    viewBox: vbMatch[1],
    defaultBg,
    rootClass: `emonji-svg ${cls}`,
    baseRules: staticRules.join(""),
    animRules: animRules.join(""),
    keyframes,
    body: minifySvgBody(body),
  };
}

const DOME_PROFILE_TOP_FILLS = {
  "brush-pompadour": { topY: 33.5, fill: "#160203" },
  "grey-ball-cap": { topY: 39.65, fill: "#dad6d2" },
  "yellow-hard-hat": { topY: 43.25, fill: "#ffdb55" },
  "blue-visor": { topY: 34, fill: "#160203" },
  "felt-fedora": { topY: 29, fill: "#d4b8a1" },
  "golden-quiff": { topY: 31.5, fill: "#b77f26" },
  "green-helmet": { topY: 39, fill: "#22885e" },
  "swept-bun": { topY: 32, fill: "#231a18" },
  "victory-roll": { topY: 32, fill: "#160203" },
};

// Extra corner/edge fills rendered inside the profile (above skin, below face/hair/detail)
// when framed as squircle or square so circular hairlines never expose bare skin corners.
const FRAMED_PROFILE_FILLS = {
  "bald-moustache": '<rect x="94" y="109" width="20" height="5" fill="#91816e"/>',
  "chestnut-fringe": '<rect x="6" y="6" width="108" height="32.5" fill="#a06a3d"/>',
  "combed-side-part": '<rect x="100" y="109" width="16" height="5" fill="#160203"/>',
  "golden-quiff": '<rect x="94" y="102" width="20" height="12" fill="#b77f26"/>',
  "green-helmet": '<path fill="#22885e" d="M88 92H114V114H88Z"/>',
  "round-frames": '<path fill="#794740" d="M6 6H24V34C17 34 11 31 6 26Z M90 95L114 70V114H90Z"/>',
  "scalloped-bob": '<path fill="#70413c" d="M6 6H20V37C14 36 10 34 6 31Z"/>',
  "swept-bun": '<path fill="#231a18" d="M96 95L114 62V114H94Z"/>',
  "victory-roll": '<rect x="104" y="64" width="10" height="34" fill="#160203"/>',
  "yellow-bow": '<path fill="#160203" d="M6 6H14V34H6Z M94 100L114 74V114H94Z"/>',
};

// Full-bleed hat overlays rendered above headwear when framed as squircle or square
// so tilted crowns and hat bands extend cleanly edge-to-edge.
const FRAMED_PROFILE_OVERLAYS = {
  "blue-boater":
    '<path fill="#dbd7d1" d="M4 4H116V39L4 23Z"/>' +
    '<path fill="#317bb9" d="M4 11.6L116 27.5V38L4 21.2Z"/>' +
    '<path fill="none" stroke="#2b72ad" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round" d="M12 13.4L10.3 21.4 M21 14.7L19.3 22.7 M30 16L28.3 24 M39 17.2L37.5 25.4 M48 18.5L46.7 26.6 M58 20L57 28 M68 21.4L67.3 29.5 M78 22.8L77.4 30.9 M88 24.4L87.7 32.4 M98 25.8L97.9 34 M108 27.2L108.1 35.4"/>' +
    '<path fill="#ece8e1" d="M2.8 23.15C28.6 23.5 94.5 33.75 122.7 40.05L121.4 41.85L2.8 24.65Z"/>',
  "felt-fedora":
    '<path fill="#70433e" d="M6 22.8H114V31.2H6Z"/>' +
    '<path fill="#d4b8a1" d="M-1 32.1Q59 26.6 121 31.75V33.55H-1Z"/>',
};

// Profiles whose headwear layer belongs exclusively to a protruding silhouette outside the
// circular frame (e.g. tabby-cat's outer ear inner triangle) and should be hidden when cropped.
const HIDE_HEADWEAR_ON_FRAMED = new Set(["tabby-cat"]);

// Custom redrawn hair/marking layers for square and squircle frames so organic circular
// markings adapt natively to straight box edges.
const FRAMED_PROFILE_HAIR = {
  "tabby-cat":
    '<path fill="#c39f63" d="M21 6H31.5C30.5 14.5 28.6 20.5 25.8 25.4C23.3 20.5 21.7 14.5 21 6ZM38 6H50C48.8 15.8 46.8 22.5 43.8 27C41 22.4 39.1 15.8 38 6ZM56.5 6H67.5C66.4 14.2 64.5 19.8 61.9 24.4C59.5 19.8 57.6 14.2 56.5 6ZM72.5 51.5L116 30.5V44.8ZM77.5 60.8L116 54.5V70.5ZM74 68.8L116 82.5V97Z"/>' +
    '<path fill="#edabb0" d="M82.8 18.2Q81.2 16.4 83.4 15.6L97.4 12.2Q99.8 11.6 99.4 14.2L97.2 27.2Q96.8 29.6 94.6 28Z"/>',
};

function compileProfile(slug, name, id, svg) {
  const vbMatch = svg.match(/viewBox="([^"]+)"/);
  const styleMatch = svg.match(/<style>([\s\S]*?)<\/style>/);
  const bodyMatch = svg.match(/<\/style>([\s\S]*?)<\/svg>/);
  if (!vbMatch || !styleMatch || !bodyMatch) {
    throw new Error(`Unexpected profile SVG structure: ${id}`);
  }

  const mediaBlocks = extractBalancedMediaBlocks(styleMatch[1]);
  if (mediaBlocks.length !== 3) {
    throw new Error(`Expected 3 @media blocks in profile ${id}, got ${mediaBlocks.length}`);
  }

  // Block 0: transform-origin setup (apply to base profile rules so reactions & idle both have proper origins)
  let baseRules = minifyCss(mediaBlocks[0].inner).replaceAll(`[data-pa-avatar="${slug}"]`, "{R}");

  // Block 1: idle eye/lid/brow/smile/cheek animations (move per-character --pa-* vars to baseRules)
  const { rules: idleRulesRaw, keyframes } = splitRulesAndKeyframes(mediaBlocks[1].inner);
  const idleRuleList = idleRulesRaw
    .split("}")
    .map((r) => r.trim())
    .filter(Boolean);
  const animRuleList = [];
  for (const rule of idleRuleList) {
    if (rule.includes("--pa-")) {
      baseRules += `${rule.replaceAll(`[data-pa-avatar="${slug}"]`, "{R}")}}`;
    } else {
      animRuleList.push(`${rule.replaceAll(`[data-pa-avatar="${slug}"]`, "{S}")}}`);
    }
  }
  const animRules = animRuleList.join("");

  // Block 2: shared reaction CSS (deduplicated across all 32 profiles!)
  // High specificity ensures active reactions cleanly override auto/hover/always idle loops.
  const sharedReactionCss = minifyCss(mediaBlocks[2].inner).replaceAll(
    "[data-pa-avatar]",
    '[data-wf-pack="profiles"][data-wf-id][data-wf-motion]'
  );

  let body = bodyMatch[1];
  const clipBlockMatch = body.match(/<clipPath id="([^"]+)">\s*([\s\S]*?)\s*<\/clipPath>/);
  if (!clipBlockMatch) {
    throw new Error(`Missing clipPath in profile ${id}`);
  }
  const clipId = clipBlockMatch[1];
  const defaultClip = minifySvgBody(clipBlockMatch[2]);
  const domeOverride = DOME_PROFILE_TOP_FILLS[slug];
  const topCutoffMatch = defaultClip.match(/<path d="M[\d.]+\s+([\d.]+)A52 52/);
  const clipTopY = domeOverride?.topY ?? (topCutoffMatch ? Number(topCutoffMatch[1]) : undefined);

  const skinMatch = body.match(/<rect data-layer="skin"[^>]*fill="(#[0-9a-fA-F]{6})"/);
  const defaultBg = skinMatch ? skinMatch[1] : "#f7c5ad";

  const topFill = domeOverride?.fill;
  const framedFill = FRAMED_PROFILE_FILLS[slug];
  const framedOverlay = FRAMED_PROFILE_OVERLAYS[slug];
  const framedHair = FRAMED_PROFILE_HAIR[slug];
  const hideHeadwearOnFramed = HIDE_HEADWEAR_ON_FRAMED.has(slug);

  body = body
    .replace(clipBlockMatch[0], '<clipPath id="__CLIP__">__CLIP_SHAPE__</clipPath>')
    .replaceAll(`id="${clipId}"`, 'id="__CLIP__"')
    .replaceAll(`url(#${clipId})`, "url(#__CLIP__)")
    .replaceAll(`fill="${defaultBg}"`, 'fill="__SKIN__"');

  if (framedFill) {
    body = body.replace(
      /(<rect data-layer="skin"[^>]*\/>)/,
      "$1__FRAMED_FILL__"
    );
  }

  return {
    record: {
      id,
      slug,
      pack: "profiles",
      name,
      viewBox: vbMatch[1],
      defaultBg,
      defaultClip,
      ...(clipTopY !== undefined ? { clipTopY } : {}),
      ...(topFill ? { topFill } : {}),
      ...(framedFill ? { framedFill } : {}),
      ...(framedOverlay ? { framedOverlay } : {}),
      ...(framedHair ? { framedHair } : {}),
      ...(hideHeadwearOnFramed ? { hideHeadwearOnFramed: true } : {}),
      baseRules,
      animRules,
      keyframes,
      body: minifySvgBody(body),
    },
    sharedReactionCss,
  };
}

function compileBloom(slug, name, id, svg) {
  const vbMatch = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/);
  const styleMatch = svg.match(/<style>([\s\S]*?)<\/style>/);
  const bodyMatch = svg.match(/<\/style>([\s\S]*?)<\/svg>/);
  if (!vbMatch || !styleMatch || !bodyMatch) {
    throw new Error(`Unexpected Bloom SVG structure: ${id}`);
  }

  const mediaBlocks = extractBalancedMediaBlocks(styleMatch[1]);
  if (mediaBlocks.length !== 1) {
    throw new Error(`Expected 1 @media block in Bloom ${id}, got ${mediaBlocks.length}`);
  }

  const { rules: rawRules, keyframes } = splitRulesAndKeyframes(mediaBlocks[0].inner);
  const cleanedRules = rawRules
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-part\\]\\{transform-box:fill-box\\}`, "g"), "")
    .replaceAll(`[data-avatar="${slug}"]`, "{S}");

  const prefix = `wf-bloom-${slug}-`;
  const rawBody = bodyMatch[1];
  const baseFill = rawBody.match(/<rect width="128" height="128" fill="(#[\da-fA-F]{6})"\/>/);
  const clipMatch = rawBody.match(
    new RegExp(`<clipPath id="${prefix}edge">([\\s\\S]*?)<\\/clipPath>`)
  );
  if (!baseFill || !clipMatch) {
    throw new Error(`Unexpected Bloom SVG body/clipPath: ${id}`);
  }

  const defaultClip = minifySvgBody(clipMatch[1]);

  // Parameterize the silhouette clipPath and namespace every SVG definition
  // so repeated inline instances can coexist without ID collisions.
  const body = rawBody
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/, "")
    .replace(clipMatch[0], '<clipPath id="__ART_ID__-edge">__CLIP_SHAPE__</clipPath>')
    .replaceAll(`id="${prefix}`, 'id="__ART_ID__-')
    .replaceAll(`url(#${prefix}`, "url(#__ART_ID__-");
  if (!body.includes('<clipPath id="__ART_ID__-edge">__CLIP_SHAPE__</clipPath>') || body.includes(prefix)) {
    throw new Error(`Unexpected Bloom SVG definition IDs: ${id}`);
  }

  return {
    id,
    slug,
    pack: "bloom",
    name,
    viewBox: vbMatch[1],
    defaultBg: baseFill[1],
    defaultClip,
    baseRules: "{R} [data-part]{transform-box:fill-box}",
    animRules: cleanedRules,
    keyframes,
    body: minifySvgBody(body),
  };
}

function serializeModule(exportName, typeName, items) {
  return `// Auto-generated by scripts/compile-art.mjs — do not edit manually.
import type { ${typeName} } from "./types.js";

export const ${exportName}: readonly ${typeName}[] = ${JSON.stringify(items, null, 2)};
`;
}

async function main() {
  const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
  await mkdir(outDir, { recursive: true });

  const doodles = [];
  const blocks = [];
  const profiles = [];
  const bloom = [];
  let profileReactionCss = "";

  for (const item of catalog) {
    const [, slug] = item.id.split("/");
    const svgPath = path.join(assetsDir, item.pack, "animated", `${slug}.svg`);
    const svg = await readFile(svgPath, "utf8");

    if (item.pack === "doodles") {
      doodles.push(compileDoodle(slug, item.name, item.id, svg));
    } else if (item.pack === "blocks") {
      blocks.push(compileBlock(slug, item.name, item.id, svg));
    } else if (item.pack === "profiles") {
      const { record, sharedReactionCss } = compileProfile(slug, item.name, item.id, svg);
      profiles.push(record);
      if (!profileReactionCss) {
        profileReactionCss = sharedReactionCss;
      } else if (profileReactionCss !== sharedReactionCss) {
        throw new Error(`Profile reaction CSS mismatch in ${item.id}`);
      }
    } else if (item.pack === "bloom") {
      bloom.push(compileBloom(slug, item.name, item.id, svg));
    } else {
      throw new Error(`Unknown pack: ${item.pack}`);
    }
  }

  const typesTs = `// Auto-generated by scripts/compile-art.mjs — do not edit manually.

export type AvatarPack = "doodles" | "blocks" | "profiles" | "bloom";
export type AvatarVariant = AvatarPack | "all";
export type AvatarMotion = "auto" | "hover" | "always" | "off";
export type AvatarShape = "auto" | "circle" | "squircle" | "square";
export type ProfileReaction = "delight" | "curious" | "sleepy";

export interface CompiledAvatar {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
  readonly viewBox: string;
  readonly defaultBg: string;
  readonly defaultInk?: string;
  readonly blobPath?: string;
  readonly defaultClip?: string;
  readonly clipTopY?: number;
  readonly topFill?: string;
  readonly framedFill?: string;
  readonly framedOverlay?: string;
  readonly framedHair?: string;
  readonly hideHeadwearOnFramed?: boolean;
  readonly rootClass?: string;
  readonly baseRules?: string;
  readonly animRules: string;
  readonly keyframes: string;
  readonly body: string;
}

export type DoodleAvatarId = ${doodles.map((a) => JSON.stringify(a.id)).join(" | ")};
export type BlockAvatarId = ${blocks.map((a) => JSON.stringify(a.id)).join(" | ")};
export type ProfileAvatarId = ${profiles.map((a) => JSON.stringify(a.id)).join(" | ")};
export type BloomAvatarId = ${bloom.map((a) => JSON.stringify(a.id)).join(" | ")};
export type AvatarId = DoodleAvatarId | BlockAvatarId | ProfileAvatarId | BloomAvatarId;
`;

  const reactionsTs = `// Auto-generated by scripts/compile-art.mjs — do not edit manually.
export const PROFILES_REACTION_CSS = ${JSON.stringify(profileReactionCss)};
`;

  const indexTs = `// Auto-generated by scripts/compile-art.mjs — do not edit manually.
import { DOODLES_AVATARS } from "./doodles.js";
import { BLOCKS_AVATARS } from "./blocks.js";
import { PROFILES_AVATARS } from "./profiles.js";
import { BLOOM_AVATARS } from "./bloom.js";
import type { CompiledAvatar } from "./types.js";

export { DOODLES_AVATARS, BLOCKS_AVATARS, PROFILES_AVATARS, BLOOM_AVATARS };
export { PROFILES_REACTION_CSS } from "./profile-reactions.js";
export type * from "./types.js";

export const ALL_AVATARS: readonly CompiledAvatar[] = [
  ...DOODLES_AVATARS,
  ...BLOCKS_AVATARS,
  ...PROFILES_AVATARS,
  ...BLOOM_AVATARS,
];
`;

  const outputs = [
    ["types.ts", typesTs],
    ["doodles.ts", serializeModule("DOODLES_AVATARS", "CompiledAvatar", doodles)],
    ["blocks.ts", serializeModule("BLOCKS_AVATARS", "CompiledAvatar", blocks)],
    ["profiles.ts", serializeModule("PROFILES_AVATARS", "CompiledAvatar", profiles)],
    ["bloom.ts", serializeModule("BLOOM_AVATARS", "CompiledAvatar", bloom)],
    ["profile-reactions.ts", reactionsTs],
    ["index.ts", indexTs],
  ];

  for (const [filename, content] of outputs) {
    const targetPath = path.join(outDir, filename);
    let existing = null;
    try {
      existing = await readFile(targetPath, "utf8");
    } catch {
      existing = null;
    }
    if (existing !== content) {
      await writeFile(targetPath, content, "utf8");
    }
  }

  console.log(
    `Compiled ${doodles.length} doodles, ${blocks.length} blocks, ${profiles.length} profiles, ${bloom.length} Bloom avatars (${
      doodles.length + blocks.length + profiles.length + bloom.length
    } total)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

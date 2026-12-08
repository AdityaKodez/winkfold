import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pkgDir = fileURLToPath(new URL("..", import.meta.url));
const assetsDir = path.join(pkgDir, "assets");
const outDir = path.join(pkgDir, "src", "generated");
const catalogPath = path.join(pkgDir, "catalog.json");

const minifyCss = (css) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();

const minifySvgBody = (markup) =>
  markup
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "><")
    .replace(/\s{2,}/g, " ")
    .replace(/\s*\/>/g, "/>")
    .replace(/\b(\d+)\.0+(?=[\s,"')\/])/g, "$1")
    .replace(/\b(\d+\.\d*?[1-9])0+(?=[\s,"')\/])/g, "$1")
    .trim();

function findBalancedEnd(str, openBrace) {
  let depth = 0;
  for (let i = openBrace; i < str.length; i++) {
    if (str[i] === "{") depth++;
    else if (str[i] === "}" && --depth === 0) return i;
  }
  return str.length - 1;
}

function extractBlocks(css, token) {
  const blocks = [];
  let rest = "";
  let i = 0;
  while (i < css.length) {
    const start = css.indexOf(token, i);
    if (start === -1) {
      rest += css.slice(i);
      break;
    }
    const open = css.indexOf("{", start);
    if (open === -1) {
      rest += css.slice(i);
      break;
    }
    const end = findBalancedEnd(css, open);
    rest += css.slice(i, start);
    blocks.push({
      inner: css.slice(open + 1, end).trim(),
      full: css.slice(start, end + 1),
    });
    i = end + 1;
  }
  return { blocks, rest };
}

function splitRulesAndKeyframes(css) {
  const { blocks, rest } = extractBlocks(css, "@keyframes");
  return {
    rules: minifyCss(rest),
    keyframes: blocks.map((b) => minifyCss(b.full)).join(""),
  };
}

function parseSvgParts(svg, id, pack) {
  const vb = svg.match(/<svg\b[^>]*\bviewBox="([^"]+)"/)?.[1];
  const style = svg.match(/<style>([\s\S]*?)<\/style>/)?.[1];
  const body = svg.match(/<\/style>([\s\S]*?)<\/svg>/)?.[1];
  if (!vb || !style || !body) throw new Error(`Unexpected ${pack} SVG structure: ${id}`);
  return { vb, style, body };
}

function compileDoodle(slug, name, id, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "doodle");
  const { blocks: mediaBlocks } = extractBlocks(style, "@media");
  if (mediaBlocks.length !== 1) throw new Error(`Expected 1 @media block in doodle ${id}`);

  const { rules, keyframes } = splitRulesAndKeyframes(mediaBlocks[0].inner);
  const animRules = rules
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-resting-art\\]\\{[^}]*\\}`, "g"), "")
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-part="head"\\]\\{display:inline\\}`, "g"), "")
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-part\\]\\{transform-box:fill-box\\}`, "g"), "")
    .replaceAll(`[data-avatar="${slug}"]`, "{S}");

  const headIdx = rawBody.indexOf('<g data-part="head"');
  if (headIdx === -1) throw new Error(`Missing head group in doodle ${id}`);

  let headBody = rawBody.slice(headIdx).replace('<g data-part="head" display="none">', '<g data-part="head">');
  const blobMatch = headBody.match(/<path fill="(#[0-9a-fA-F]{6})" d="([^"]+)"\s*\/>/);
  if (!blobMatch) throw new Error(`Missing base body blob path in doodle ${id}`);
  const [, defaultBg, blobPath] = blobMatch;
  const defaultInk = "#22204F";

  headBody = headBody
    .replace(blobMatch[0], "__BLOB__")
    .replaceAll(`fill="${defaultBg}"`, 'fill="__BG__"')
    .replaceAll(`fill="${defaultInk}"`, 'fill="__INK__"')
    .replaceAll(`stroke="${defaultInk}"`, 'stroke="__INK__"');

  return {
    id, slug, pack: "doodles", name, viewBox: vb, defaultBg, defaultInk, blobPath,
    animRules, keyframes, body: minifySvgBody(headBody),
  };
}

function compileBlock(slug, name, id, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "block");
  const cls = svg.match(/class="emonji-svg (e\d+)"/)?.[1];
  if (!cls) throw new Error(`Unexpected block SVG class: ${id}`);

  const { rest: styleText } = extractBlocks(style, "@media");
  const { rules: rawRules, keyframes: rawKeyframes } = splitRulesAndKeyframes(styleText);
  const keyframes = rawKeyframes.replace(new RegExp(`@keyframes ${cls}-calm\\{[^}]*\\{[^}]*\\}[^}]*\\{[^}]*\\}\\}`, "g"), "");

  const animRules = [];
  for (const rule of rawRules.split("}")) {
    const colon = rule.indexOf("{");
    if (colon === -1) continue;
    const selector = rule.slice(0, colon).trim();
    const decls = rule.slice(colon + 1).trim();
    if (selector === `.${cls} .m-el`) continue;
    const scoped = selector
      .split(",")
      .map((s) => s.trim())
      .map((s) => (s.startsWith(`.${cls} `) ? `{S}${s.slice(cls.length + 1)}` : `{S} ${s}`))
      .join(",");
    animRules.push(`${scoped}{${decls}}`);
  }

  const rectMatch = rawBody.match(/<rect width="200" height="200" rx="26" fill="(#[0-9a-fA-F]{6})"\s*\/>/);
  if (!rectMatch) throw new Error(`Missing base rect in block ${id}`);
  const defaultBg = rectMatch[1];

  const body = rawBody
    .replace(rectMatch[0], '<rect width="200" height="200" rx="__RX__" fill="__BG__"/>')
    .replaceAll(`fill="${defaultBg}"`, 'fill="__BG__"');

  return {
    id, slug, pack: "blocks", name, viewBox: vb, defaultBg,
    rootClass: `emonji-svg ${cls}`,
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

const HIDE_HEADWEAR_ON_FRAMED = new Set(["tabby-cat"]);

const FRAMED_PROFILE_HAIR = {
  "tabby-cat":
    '<path fill="#c39f63" d="M21 6H31.5C30.5 14.5 28.6 20.5 25.8 25.4C23.3 20.5 21.7 14.5 21 6ZM38 6H50C48.8 15.8 46.8 22.5 43.8 27C41 22.4 39.1 15.8 38 6ZM56.5 6H67.5C66.4 14.2 64.5 19.8 61.9 24.4C59.5 19.8 57.6 14.2 56.5 6ZM72.5 51.5L116 30.5V44.8ZM77.5 60.8L116 54.5V70.5ZM74 68.8L116 82.5V97Z"/>' +
    '<path fill="#edabb0" d="M82.8 18.2Q81.2 16.4 83.4 15.6L97.4 12.2Q99.8 11.6 99.4 14.2L97.2 27.2Q96.8 29.6 94.6 28Z"/>',
};

function compileProfile(slug, name, id, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "profile");
  const { blocks: mediaBlocks } = extractBlocks(style, "@media");
  if (mediaBlocks.length !== 3) throw new Error(`Expected 3 @media blocks in profile ${id}`);

  const sharedBaseRules = minifyCss(mediaBlocks[0].inner).replaceAll(`[data-pa-avatar="${slug}"]`, "{R}");
  const { rules: idleRulesRaw, keyframes } = splitRulesAndKeyframes(mediaBlocks[1].inner);
  let extraBaseRules = "";
  const animRuleList = [];
  for (const rawRule of idleRulesRaw.split("}")) {
    const rule = rawRule.trim();
    if (!rule) continue;
    if (rule.includes("--pa-")) {
      extraBaseRules += `${rule.replaceAll(`[data-pa-avatar="${slug}"]`, "{R}")}}`;
    } else {
      animRuleList.push(`${rule.replaceAll(`[data-pa-avatar="${slug}"]`, "{S}")}}`);
    }
  }

  const sharedReactionCss = minifyCss(mediaBlocks[2].inner).replaceAll(
    "[data-pa-avatar]",
    '[data-wf-pack="profiles"][data-wf-id][data-wf-motion]'
  );

  const clipBlockMatch = rawBody.match(/<clipPath id="([^"]+)">\s*([\s\S]*?)\s*<\/clipPath>/);
  if (!clipBlockMatch) throw new Error(`Missing clipPath in profile ${id}`);
  const [, clipId, rawClip] = clipBlockMatch;
  const defaultClip = minifySvgBody(rawClip);
  const domeOverride = DOME_PROFILE_TOP_FILLS[slug];
  const topCutoffMatch = defaultClip.match(/<path d="M[\d.]+\s+([\d.]+)A52 52/);
  const clipTopY = domeOverride?.topY ?? (topCutoffMatch ? Number(topCutoffMatch[1]) : undefined);
  const defaultBg = rawBody.match(/<rect data-layer="skin"[^>]*fill="(#[0-9a-fA-F]{6})"/)?.[1] ?? "#f7c5ad";

  const topFill = domeOverride?.fill;
  const framedFill = FRAMED_PROFILE_FILLS[slug];
  const framedOverlay = FRAMED_PROFILE_OVERLAYS[slug];
  const framedHair = FRAMED_PROFILE_HAIR[slug];
  const hideHeadwearOnFramed = HIDE_HEADWEAR_ON_FRAMED.has(slug);

  let body = rawBody
    .replace(clipBlockMatch[0], '<clipPath id="__CLIP__">__CLIP_SHAPE__</clipPath>')
    .replaceAll(`id="${clipId}"`, 'id="__CLIP__"')
    .replaceAll(`url(#${clipId})`, "url(#__CLIP__)")
    .replaceAll(`fill="${defaultBg}"`, 'fill="__SKIN__"');

  if (framedFill) {
    body = body.replace(/(<rect data-layer="skin"[^>]*\/>)/, "$1__FRAMED_FILL__");
  }

  return {
    record: {
      id, slug, pack: "profiles", name, viewBox: vb, defaultBg, defaultClip,
      ...(clipTopY !== undefined ? { clipTopY } : {}),
      ...(topFill ? { topFill } : {}),
      ...(framedFill ? { framedFill } : {}),
      ...(framedOverlay ? { framedOverlay } : {}),
      ...(framedHair ? { framedHair } : {}),
      ...(hideHeadwearOnFramed ? { hideHeadwearOnFramed: true } : {}),
      ...(extraBaseRules ? { baseRules: extraBaseRules } : {}),
      animRules: animRuleList.join(""),
      keyframes,
      body: minifySvgBody(body),
    },
    sharedBaseRules,
    sharedReactionCss,
  };
}

function compileBloom(slug, name, id, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "Bloom");
  const { blocks: mediaBlocks } = extractBlocks(style, "@media");
  if (mediaBlocks.length !== 1) throw new Error(`Expected 1 @media block in Bloom ${id}`);

  const { rules, keyframes } = splitRulesAndKeyframes(mediaBlocks[0].inner);
  const animRules = rules
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-part\\]\\{transform-box:fill-box\\}`, "g"), "")
    .replaceAll(`[data-avatar="${slug}"]`, "{S}");

  const prefix = `wf-bloom-${slug}-`;
  const baseFill = rawBody.match(/<rect width="128" height="128" fill="(#[\da-fA-F]{6})"\/>/);
  const faceInk = rawBody.match(/<g fill="(#[\da-fA-F]{6})" color="\1"/);
  const clipMatch = rawBody.match(
    new RegExp(`<clipPath id="${prefix}edge">([\\s\\S]*?)<\\/clipPath>`)
  );
  if (!baseFill || !faceInk || !clipMatch) {
    throw new Error(`Unexpected Bloom SVG body colors or clipPath: ${id}`);
  }

  const body = rawBody
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/, "")
    .replace(baseFill[0], '<rect width="128" height="128" fill="__BG__"/>')
    .replace(faceInk[0], '<g fill="__INK__" color="__INK__"')
    .replace(clipMatch[0], '<clipPath id="__ART_ID__-edge">__CLIP_SHAPE__</clipPath>')
    .replaceAll(`id="${prefix}`, 'id="__ART_ID__-')
    .replaceAll(`url(#${prefix}`, "url(#__ART_ID__-");
  if (!body.includes('<clipPath id="__ART_ID__-edge">__CLIP_SHAPE__</clipPath>') || body.includes(prefix)) {
    throw new Error(`Unexpected Bloom SVG definition IDs: ${id}`);
  }

  return {
    id, slug, pack: "bloom", name, viewBox: vb,
    defaultBg: baseFill[1],
    defaultInk: faceInk[1],
    defaultClip: minifySvgBody(clipMatch[1]),
    animRules, keyframes, body: minifySvgBody(body),
  };
}

const serializeModule = (exportName, items) =>
  `// Auto-generated by scripts/compile-art.mjs — do not edit manually.\nimport type { CompiledAvatar } from "./types.js";\n\nexport const ${exportName}: readonly CompiledAvatar[] = ${JSON.stringify(items)};\n`;

async function main() {
  const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
  await mkdir(outDir, { recursive: true });

  const doodles = [];
  const blocks = [];
  const profiles = [];
  const bloom = [];
  let profileBaseRules = "";
  let profileReactionCss = "";

  for (const item of catalog) {
    const [, slug] = item.id.split("/");
    const svg = await readFile(path.join(assetsDir, item.pack, "animated", `${slug}.svg`), "utf8");

    if (item.pack === "doodles") doodles.push(compileDoodle(slug, item.name, item.id, svg));
    else if (item.pack === "blocks") blocks.push(compileBlock(slug, item.name, item.id, svg));
    else if (item.pack === "profiles") {
      const { record, sharedBaseRules, sharedReactionCss } = compileProfile(slug, item.name, item.id, svg);
      profiles.push(record);
      if (!profileBaseRules) profileBaseRules = sharedBaseRules;
      else if (profileBaseRules !== sharedBaseRules) throw new Error(`Profile base CSS mismatch in ${item.id}`);
      if (!profileReactionCss) profileReactionCss = sharedReactionCss;
      else if (profileReactionCss !== sharedReactionCss) throw new Error(`Profile reaction CSS mismatch in ${item.id}`);
    } else if (item.pack === "bloom") bloom.push(compileBloom(slug, item.name, item.id, svg));
    else throw new Error(`Unknown pack: ${item.pack}`);
  }

  const unionOf = (list) => list.map((a) => JSON.stringify(a.id)).join(" | ");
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

export type DoodleAvatarId = ${unionOf(doodles)};
export type BlockAvatarId = ${unionOf(blocks)};
export type ProfileAvatarId = ${unionOf(profiles)};
export type BloomAvatarId = ${unionOf(bloom)};
export type AvatarId = DoodleAvatarId | BlockAvatarId | ProfileAvatarId | BloomAvatarId;
`;

  const reactionsTs = `// Auto-generated by scripts/compile-art.mjs — do not edit manually.
export const PROFILES_BASE_RULES = ${JSON.stringify(profileBaseRules)};
export const PROFILES_REACTION_CSS = ${JSON.stringify(profileReactionCss)};
`;

  const indexTs = `// Auto-generated by scripts/compile-art.mjs — do not edit manually.
import { DOODLES_AVATARS } from "./doodles.js";
import { BLOCKS_AVATARS } from "./blocks.js";
import { PROFILES_AVATARS } from "./profiles.js";
import { BLOOM_AVATARS } from "./bloom.js";
import type { CompiledAvatar } from "./types.js";

export { DOODLES_AVATARS, BLOCKS_AVATARS, PROFILES_AVATARS, BLOOM_AVATARS };
export { PROFILES_BASE_RULES, PROFILES_REACTION_CSS } from "./profile-reactions.js";
export type * from "./types.js";

export const ALL_AVATARS: readonly CompiledAvatar[] = [
  ...DOODLES_AVATARS,
  ...BLOCKS_AVATARS,
  ...PROFILES_AVATARS,
  ...BLOOM_AVATARS,
];
`;

  const compiledById = new Map(
    [...doodles, ...blocks, ...profiles, ...bloom].map((entry) => [entry.id, entry])
  );
  const enrichedCatalog = catalog.map((entry) => {
    const compiled = compiledById.get(entry.id);
    return {
      ...entry,
      slug: compiled?.slug ?? entry.id.split("/")[1] ?? entry.id,
      defaultBg: compiled?.defaultBg ?? "#F2B562",
    };
  });
  const nextCatalogJson = JSON.stringify(enrichedCatalog, null, 2) + "\n";
  const prevCatalogJson = await readFile(catalogPath, "utf8");
  if (prevCatalogJson.replace(/\r\n/g, "\n") !== nextCatalogJson) {
    await writeFile(catalogPath, nextCatalogJson, "utf8");
  }

  const outputs = [
    ["types.ts", typesTs],
    ["doodles.ts", serializeModule("DOODLES_AVATARS", doodles)],
    ["blocks.ts", serializeModule("BLOCKS_AVATARS", blocks)],
    ["profiles.ts", serializeModule("PROFILES_AVATARS", profiles)],
    ["bloom.ts", serializeModule("BLOOM_AVATARS", bloom)],
    ["profile-reactions.ts", reactionsTs],
    ["index.ts", indexTs],
  ];

  for (const [filename, content] of outputs) {
    const targetPath = path.join(outDir, filename);
    const existing = await readFile(targetPath, "utf8").catch(() => null);
    if (existing !== content) await writeFile(targetPath, content, "utf8");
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

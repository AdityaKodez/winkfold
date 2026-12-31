import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { splitPetalLayers } from "./petals/ink.mjs";
import { drawSilhouetteFrame, silhouetteFrameRules } from "./silhouette-frames.mjs";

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
    .replace(/\b(\d+)\.0+(?=[%a-z,\s)])/gi, "$1")
    .replace(/\b(\d+\.\d*?[1-9])0+(?=[%a-z,\s)])/gi, "$1")
    .replace(/(?<![\d.])0\.(\d+)/g, ".$1")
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

function extractBlocks(css, token) {
  const blocks = [];
  let rest = "", i = 0;
  while (i < css.length) {
    const start = css.indexOf(token, i);
    const open = start === -1 ? -1 : css.indexOf("{", start);
    if (open === -1) { rest += css.slice(i); break; }
    let depth = 0, end = css.length - 1;
    for (let j = open; j < css.length; j++) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}" && --depth === 0) { end = j; break; }
    }
    rest += css.slice(i, start);
    blocks.push({ inner: css.slice(open + 1, end).trim(), full: css.slice(start, end + 1) });
    i = end + 1;
  }
  return { blocks, rest };
}

function splitRulesAndKeyframes(css) {
  const { blocks, rest } = extractBlocks(css, "@keyframes");
  return { rules: minifyCss(rest), keyframes: blocks.map((b) => minifyCss(b.full)).join("") };
}

// Group stops that share a pose. A block that repeats a stop is left alone,
// because the later frame would override the earlier one.
function mergeKeyframeStops(css) {
  return extractBlocks(css, "@keyframes").blocks.reduce((out, { full, inner }) => {
    const frames = [...inner.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, stops, pose]) => [
      stops.split(","),
      pose.replace(/([(,])0px(?=[,)])/g, "$10").replace(/scale\(([\d.]+),\1\)/g, "scale($1)"),
    ]);
    const stops = frames.flatMap(([stops]) => stops);
    if (new Set(stops).size !== stops.length) return out.replace(full, () => full);
    const poses = new Map();
    for (const [stops, pose] of frames) poses.set(pose, [...(poses.get(pose) ?? []), ...stops]);
    const body = Array.from(poses, ([pose, stops]) => `${stops.join(",")}{${pose}}`).join("");
    return out.replace(full, () => `${full.slice(0, full.indexOf("{"))}{${body}}`);
  }, css);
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
  headBody = headBody.replace(blobMatch[0], "__BLOB__").replaceAll(`fill="${defaultBg}"`, 'fill="__BG__"').replaceAll(`fill="${defaultInk}"`, 'fill="__INK__"').replaceAll(`stroke="${defaultInk}"`, 'stroke="__INK__"');
  return { id, slug, pack: "doodles", name, viewBox: vb, defaultBg, defaultInk, blobPath, animRules, keyframes, body: minifySvgBody(headBody) };
}

function compileBlock(slug, name, id, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "block");
  const cls = svg.match(/class="emonji-svg (e\d+)"/)?.[1];
  if (!cls) throw new Error(`Unexpected block SVG class: ${id}`);
  const { rules: rawRules, keyframes: rawKeyframes } = splitRulesAndKeyframes(extractBlocks(style, "@media").rest);
  const keyframes = rawKeyframes.replace(new RegExp(`@keyframes ${cls}-calm\\{[^}]*\\{[^}]*\\}[^}]*\\{[^}]*\\}\\}`, "g"), "");
  const animRules = rawRules.split("}").map((rule) => {
    const idx = rule.indexOf("{");
    if (idx === -1) return "";
    const sel = rule.slice(0, idx).trim();
    if (sel === `.${cls} .m-el`) return "";
    const scoped = sel.split(",").map((s) => s.trim()).map((s) => (s.startsWith(`.${cls} `) ? `{S}${s.slice(cls.length + 1)}` : `{S} ${s}`)).join(",");
    return `${scoped}{${rule.slice(idx + 1).trim()}}`;
  }).join("");

  const rectMatch = rawBody.match(/<rect width="200" height="200" rx="26" fill="(#[0-9a-fA-F]{6})"\s*\/>/);
  if (!rectMatch) throw new Error(`Missing base rect in block ${id}`);
  const defaultBg = rectMatch[1];
  const body = rawBody.replace(rectMatch[0], '<rect width="200" height="200" rx="__RX__" fill="__BG__"/>').replaceAll(`fill="${defaultBg}"`, 'fill="__BG__"');
  return { id, slug, pack: "blocks", name, viewBox: vb, defaultBg, rootClass: `emonji-svg ${cls}`, animRules, keyframes, body: minifySvgBody(body) };
}

const DOME_TOP = {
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

const FRAMED_FILLS = {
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

const FRAMED_OVERLAYS = {
  "blue-boater":
    '<path fill="#dbd7d1" d="M4 4H116V39L4 23Z"/><path fill="#317bb9" d="M4 11.6L116 27.5V38L4 21.2Z"/>' +
    '<path fill="none" stroke="#2b72ad" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round" d="M12 13.4L10.3 21.4 M21 14.7L19.3 22.7 M30 16L28.3 24 M39 17.2L37.5 25.4 M48 18.5L46.7 26.6 M58 20L57 28 M68 21.4L67.3 29.5 M78 22.8L77.4 30.9 M88 24.4L87.7 32.4 M98 25.8L97.9 34 M108 27.2L108.1 35.4"/>' +
    '<path fill="#ece8e1" d="M2.8 23.15C28.6 23.5 94.5 33.75 122.7 40.05L121.4 41.85L2.8 24.65Z"/>',
  "felt-fedora":
    '<path fill="#70433e" d="M6 22.8H114V31.2H6Z"/><path fill="#d4b8a1" d="M-1 32.1Q59 26.6 121 31.75V33.55H-1Z"/>',
};

const FRAMED_HAIR = {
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
  let extraBaseRules = "", animRules = "";
  for (const raw of idleRulesRaw.split("}")) {
    const rule = raw.trim();
    if (!rule) continue;
    if (rule.includes("--pa-")) extraBaseRules += `${rule.replaceAll(`[data-pa-avatar="${slug}"]`, "{R}")}}`;
    else animRules += `${rule.replaceAll(`[data-pa-avatar="${slug}"]`, "{S}")}}`;
  }
  const sharedReactionCss = minifyCss(mediaBlocks[2].inner).replaceAll("[data-pa-avatar]", '[data-wf-pack="profiles"][data-wf-id][data-wf-motion]');
  const clipMatch = rawBody.match(/<clipPath id="([^"]+)">\s*([\s\S]*?)\s*<\/clipPath>/);
  if (!clipMatch) throw new Error(`Missing clipPath in profile ${id}`);
  const [, clipId, rawClip] = clipMatch;
  const defaultClip = minifySvgBody(rawClip);
  const dome = DOME_TOP[slug];
  const topMatch = defaultClip.match(/<path d="M[\d.]+\s+([\d.]+)A52 52/);
  const clipTopY = dome?.topY ?? (topMatch ? Number(topMatch[1]) : undefined);
  const defaultBg = rawBody.match(/<rect data-layer="skin"[^>]*fill="(#[0-9a-fA-F]{6})"/)?.[1] ?? "#f7c5ad";

  const framedFill = FRAMED_FILLS[slug];
  let body = rawBody
    .replace(clipMatch[0], '<clipPath id="__CLIP__">__CLIP_SHAPE__</clipPath>')
    .replaceAll(`id="${clipId}"`, 'id="__CLIP__"')
    .replaceAll(`url(#${clipId})`, "url(#__CLIP__)")
    .replaceAll(`fill="${defaultBg}"`, 'fill="__SKIN__"');
  if (framedFill) body = body.replace(/(<rect data-layer="skin"[^>]*\/>)/, "$1__FRAMED_FILL__");

  return {
    record: {
      id, slug, pack: "profiles", name, viewBox: vb, defaultBg, defaultClip,
      ...(clipTopY !== undefined ? { clipTopY } : {}),
      ...(dome?.fill ? { topFill: dome.fill } : {}),
      ...(framedFill ? { framedFill } : {}),
      ...(FRAMED_OVERLAYS[slug] ? { framedOverlay: FRAMED_OVERLAYS[slug] } : {}),
      ...(FRAMED_HAIR[slug] ? { framedHair: FRAMED_HAIR[slug] } : {}),
      ...(slug === "tabby-cat" ? { hideHeadwearOnFramed: true } : {}),
      ...(extraBaseRules ? { baseRules: extraBaseRules } : {}),
      animRules, keyframes, body: minifySvgBody(body),
    },
    sharedBaseRules, sharedReactionCss,
  };
}

function compilePlanet({ id, name, slug, defaultBg }, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "planet");
  const { rules, keyframes } = splitRulesAndKeyframes(extractBlocks(style, "@media").blocks[0].inner);
  const animRules = rules.replaceAll(`[data-avatar="planets-${slug}"]`, "{S}");
  const prefix = `wf-planets-${slug}-`;
  const body = rawBody
    .replaceAll(`id="${prefix}`, 'id="__ART_ID__-')
    .replaceAll(`url(#${prefix}`, "url(#__ART_ID__-")
    .replaceAll('<circle cx="50" cy="50" r="50"/>', "__CLIP_SHAPE__")
    .replace(`flood-color="${defaultBg}"`, 'flood-color="__BG__"')
    .replace('filter="none"', 'filter="__TINT__"');
  if (body.split("__CLIP_SHAPE__").length !== 6 || !body.includes("__BG__") || !body.includes("__TINT__") || body.includes(prefix)) {
    throw new Error(`Unexpected planet silhouette or tint: ${id}`);
  }
  return { id, slug, pack: "planets", name, viewBox: vb, defaultBg, animRules, keyframes, body: minifySvgBody(body) };
}

function compilePetal({ id, name, slug, defaultBg }, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "flower");
  const { rules, keyframes } = splitRulesAndKeyframes(extractBlocks(style, "@media").blocks[0].inner);
  const animRules = rules.replaceAll(`[data-avatar="petals-${slug}"]`, "{S}");
  const prefix = `wf-petals-${slug}-`;
  const markup = rawBody
    .replaceAll(`id="${prefix}`, 'id="__ART_ID__-')
    .replaceAll(`href="#${prefix}`, 'href="#__ART_ID__-')
    .replaceAll(`url(#${prefix}`, "url(#__ART_ID__-")
    .replace(`flood-color="${defaultBg}"`, 'flood-color="__BG__"')
    .replaceAll('filter="none"', 'filter="__TINT__"');
  const { collars, body } = splitPetalLayers(markup, id);
  const defs = collars.match(/<defs>[\s\S]*?<\/defs>/)?.[0];
  const petals = [...collars.matchAll(/<defs data-petals="(\w+)">([\s\S]*?)<\/defs>/g)].map(([, kind, art]) => [kind, `<defs>${minifySvgBody(art)}</defs>`]);
  const frames = [...collars.matchAll(/<g data-collar="(\w+)">([\s\S]*?<\/g>)<\/g>/g)].map(([, shape, art]) => [shape, minifySvgBody(art)]);
  if (!defs || petals.length !== 2 || frames.length !== 3 || !markup.includes("__BG__") || markup.split("__TINT__").length !== 5 || markup.includes(prefix)) {
    throw new Error(`Unexpected flower artwork: ${id}`);
  }
  return {
    id, slug, pack: "petals", name, viewBox: vb, defaultBg, animRules, keyframes,
    framedFill: minifySvgBody(defs), framePetals: Object.fromEntries(petals), collars: Object.fromEntries(frames), body: minifySvgBody(body),
  };
}

function compileFruit({ id, name, slug, defaultBg }, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "fruit");
  const { rules, keyframes } = splitRulesAndKeyframes(extractBlocks(style, "@media").blocks[0].inner);
  const animRules = rules.replaceAll(`[data-avatar="fruits-${slug}"]`, "{S}");
  const prefix = `wf-fruits-${slug}-`;
  const [, filter, auto] = rawBody.match(/<defs>(<filter[\s\S]*?<\/filter>)<\/defs>\s*(<g filter="none">[\s\S]*<\/g>)\s*$/) ?? [];
  const drawings = [...rawBody.matchAll(/<g data-shape="(\w+)">\r?\n(.*)\r?\n<\/g>/g)].map(([, shape, art]) => [shape, art]);
  if (!filter?.includes(`flood-color="${defaultBg}"`) || !filter.includes(`id="${prefix}color"`) || drawings.length !== 3) {
    throw new Error(`Unexpected fruit artwork: ${id}`);
  }
  const defs = `<defs>${filter.replace(`id="${prefix}color"`, 'id="__ART_ID__-color"').replace(`flood-color="${defaultBg}"`, 'flood-color="__BG__"')}</defs>`;
  return {
    id, slug, pack: "fruits", name, viewBox: vb, defaultBg, animRules, keyframes,
    framedFill: minifySvgBody(defs), shapes: Object.fromEntries(drawings.map(([shape, art]) => [shape, minifySvgBody(art)])),
    body: minifySvgBody(auto.replace('filter="none"', 'filter="__TINT__"')),
  };
}

function compileOrc({ id, name, slug }, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "orc");
  const { rules, keyframes } = splitRulesAndKeyframes(extractBlocks(style, "@media").blocks[0].inner);
  const animRules = rules.replaceAll(`[data-avatar="orcs-${slug}"]`, "{S}")
    .replaceAll("transform-box:fill-box;transform-origin:center;", "")
    .replaceAll("transform-box:fill-box;", "");
  const [skin, edge] = ["skin", "edge"].map(key => svg.match(new RegExp(` data-${key}="(#[0-9A-F]{6})"`, "i"))?.[1]);
  const prefix = `wf-orcs-${slug}`;
  const frame = svg.match(/ data-frame="([^"]+)"/)?.[1];
  if (!skin || !edge || !frame || !rawBody.includes('data-edge="head"') || !animRules.includes("{S}") || animRules.includes("[data-avatar")) {
    throw new Error(`Unexpected orc artwork: ${id}`);
  }
  const art = rawBody.replaceAll(skin, "__BG__").replaceAll(edge, "__INK__").replaceAll(prefix, "__ART_ID__");
  // In a shape the skin itself reaches the edge: the head loses its outline, the jaw keeps only
  // its lip, straps run on, and the face grows. Nothing sits behind the orc.
  const framed = art.replace(/<g data-edge="head"[^>]*>.*?<\/g>(?=<g fill="__BG__">)/s, "")
    .replace(/<g data-edge="jaw"[^>]*>/, '<g transform="translate(0 -2.6)" fill="__INK__">')
    .replace(/<clipPath id="__ART_ID__-head">.*?<\/clipPath>/s, "").replace(' clip-path="url(#__ART_ID__-head)"', "")
    .replace(/<g transform="translate\(6 6\.5\) scale\(0\.88\)">/, `<rect width="100" height="100" fill="__BG__"/><g transform="${frame}">`);
  return {
    id, slug, pack: "orcs", name, viewBox: vb, defaultBg: skin, defaultInk: edge, animRules, keyframes,
    body: minifySvgBody(art.replace(/ data-edge="\w+"/g, "")), framedBody: minifySvgBody(framed),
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
  const clipMatch = rawBody.match(new RegExp(`<clipPath id="${prefix}edge">([\\s\\S]*?)<\\/clipPath>`));
  if (!baseFill || !faceInk || !clipMatch) throw new Error(`Unexpected Bloom SVG body colors or clipPath: ${id}`);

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
  return { id, slug, pack: "bloom", name, viewBox: vb, defaultBg: baseFill[1], defaultInk: faceInk[1], defaultClip: minifySvgBody(clipMatch[1]), animRules, keyframes, body: minifySvgBody(body) };
}

function compileStamp(slug, name, id, svg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "stamp");
  const { blocks: mediaBlocks } = extractBlocks(style, "@media");
  if (mediaBlocks.length !== 1) throw new Error(`Expected 1 @media block in stamp ${id}`);
  const { rules, keyframes } = splitRulesAndKeyframes(mediaBlocks[0].inner);
  const animRules = rules
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-part\\]\\{transform-box:fill-box\\}`, "g"), "")
    .replaceAll(`[data-avatar="${slug}"]`, "{S}");

  const prefix = `wf-stamp-${slug}-`;
  const baseFill = rawBody.match(/<rect width="128" height="128" fill="(#[0-9a-fA-F]{6})"\/>/);
  const faceInk = rawBody.match(/<g data-part="face" fill="(#[0-9a-fA-F]{6})"/);
  const silMatch = rawBody.match(new RegExp(`<path id="${prefix}s" d="([^"]+)"\\/>`));
  const halftoneMatch = rawBody.match(/<g data-part="halftone"[\s\S]*?<\/g>/);
  if (!baseFill || !faceInk || !silMatch) throw new Error(`Unexpected stamp SVG structure: ${id}`);

  let body = rawBody
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/, "")
    .replace(silMatch[0], "__CLIP_SHAPE__")
    .replace(baseFill[0], '<rect width="128" height="128" fill="__BG__"/>')
    .replace(faceInk[0], '<g data-part="face" fill="__INK__"')
    .replaceAll(`id="${prefix}`, 'id="__ART_ID__-')
    .replaceAll(`href="#${prefix}`, 'href="#__ART_ID__-')
    .replaceAll(`url(#${prefix}`, "url(#__ART_ID__-");

  body = halftoneMatch
    ? body.replace(halftoneMatch[0], "__HALFTONE__")
    : body.replace('<rect width="128" height="128" fill="__BG__"/>', '<rect width="128" height="128" fill="__BG__"/>__HALFTONE__');
  body = `${body.trimEnd()}\n__CONTOUR__`;

  if (!body.includes("__CLIP_SHAPE__") || body.includes(prefix)) {
    throw new Error(`Unexpected stamp SVG definition IDs: ${id}`);
  }
  return { id, slug, pack: "stamps", name, viewBox: vb, defaultBg: baseFill[1], defaultInk: faceInk[1], defaultClip: silMatch[1], animRules, keyframes, body: minifySvgBody(body) };
}

function compileBlot(slug, name, id, svg) {
  const { vb, style, body } = parseSvgParts(svg, id, "Blots");
  const { blocks } = extractBlocks(style, "@media");
  const base = body.match(/<circle cx="50" cy="50" r="50" fill="(#[0-9a-fA-F]{6})"\s*\/>/);
  if (!base || blocks.length !== 1) throw new Error(`Unexpected Blots SVG in ${id}`);
  const { rules, keyframes } = splitRulesAndKeyframes(blocks[0].inner);
  const animRules = rules.replaceAll(`[data-avatar="blots-${slug}"]`, "{S}")
    .replaceAll("transform-box:fill-box;transform-origin:center;", "");
  return {
    id, slug, pack: "blots", name, viewBox: vb, defaultBg: base[1], defaultInk: "#000000",
    animRules, keyframes, body: minifySvgBody(body.replace(base[0], "").replaceAll("#000000", "__INK__")),
  };
}

function compileSilhouette({ id, pack, name, slug }, svg) {
  const { vb, style, body } = parseSvgParts(svg, id, pack);
  const { blocks } = extractBlocks(style, "@media");
  const defaultInk = body.match(/<use [^>]*stroke="(#[0-9a-f]{6})"/i)?.[1];
  const paints = new Set(body.match(/#[0-9a-f]{6}/gi));
  paints.delete(defaultInk);
  paints.delete("#FFFFFF");
  paints.delete("#18161B");
  if (!defaultInk || vb !== "0 0 100 100" || !body.includes('data-part="face"') || paints.size !== 1 || blocks.length !== 1) {
    throw new Error(`Unexpected silhouette artwork in ${id}`);
  }
  const [defaultBg] = paints;
  const { rules, keyframes } = splitRulesAndKeyframes(blocks[0].inner);
  const animRules = rules.replaceAll(`[data-avatar="${pack}-${slug}"]`, "{S}")
    .replaceAll("transform-box:fill-box;transform-origin:center;", "");
  if (!animRules.includes("{S}") || !keyframes || animRules.includes("[data-avatar")) {
    throw new Error(`Unscoped silhouette animation in ${id}`);
  }
  const eyes = body.match(/<g data-part="eyes"[^>]*>[\s\S]*?<g data-part="gaze"[^>]*>[\s\S]*?<\/g>\s*<\/g>/)?.[0];
  if (!eyes) throw new Error(`Missing eye artwork in ${id}`);
  const prefix = `wf-${pack}-${slug}-`;
  const cutout = body.replaceAll(defaultBg, "__BG__").replaceAll(defaultInk, "__INK__")
    .replaceAll(`id="${prefix}`, 'id="__ART_ID__-')
    .replaceAll(`href="#${prefix}`, 'href="#__ART_ID__-');
  if (!cutout.includes('href="#__ART_ID__-') || cutout.includes(prefix)) throw new Error(`Invalid edge references in ${id}`);
  return {
    id, slug, pack, name, viewBox: vb, defaultBg, defaultInk, animRules, keyframes,
    baseRules: silhouetteFrameRules(id),
    body: minifySvgBody(cutout),
    framedBody: minifySvgBody(drawSilhouetteFrame(id, eyes)),
  };
}

function compilePixel(slug, name, id, svg, fallbackBg) {
  const { vb, style, body: rawBody } = parseSvgParts(svg, id, "Pixels");
  const { blocks: mediaBlocks } = extractBlocks(style, "@media");
  if (mediaBlocks.length !== 1) throw new Error(`Expected 1 @media block in Pixels ${id}`);
  const { rules, keyframes } = splitRulesAndKeyframes(mediaBlocks[0].inner);
  const animRules = rules
    .replace(new RegExp(`\\[data-avatar="${slug}"\\]\\s*\\[data-part\\]\\{transform-box:fill-box(?:;transform-origin:center)?\\}`, "g"), "")
    .replaceAll(`[data-avatar="${slug}"]`, "{S}");

  const prefix = `wf-pixels-${slug}-`;
  const clipMatch = rawBody.match(new RegExp(`<clipPath id="${prefix}edge">([\\s\\S]*?)<\\/clipPath>`));
  const faceInkMatch = rawBody.match(/<g data-part="expression" fill="(#[0-9a-fA-F]{6})"/);
  if (!clipMatch || !faceInkMatch) throw new Error(`Unexpected Pixels SVG structure: ${id}`);

  const defaultInk = faceInkMatch[1];
  const baseRectMatch = rawBody.match(/<rect width="\d+" height="\d+" fill="(#[0-9a-fA-F]{6})"\/>/);
  const colorMatches = [...rawBody.matchAll(/fill="(#[0-9a-fA-F]{6})"/g)].map((m) => m[1]);
  const defaultBg = baseRectMatch?.[1] ?? colorMatches.find((c) => {
    const u = c.toUpperCase();
    return u !== defaultInk.toUpperCase() && u !== "#FFFFFF" && u !== "#000000";
  }) ?? fallbackBg;
  if (!defaultBg) throw new Error(`Missing base color in Pixels SVG: ${id}`);

  const headBoxMatch = rawBody.match(/ data-head-box="([^"]+)"/);
  const pixelHead = headBoxMatch ? headBoxMatch[1].split(" ").map(Number) : undefined;
  const roundShadeMatch = rawBody.match(/<path data-layer="round-shade"[^>]*\/>/);
  const framedFill = roundShadeMatch ? roundShadeMatch[0].replace(' data-layer="round-shade"', "") : undefined;

  let body = rawBody
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/, "")
    .replace(/ data-head-box="[^"]+"/, "")
    .replace(clipMatch[0], '<clipPath id="__ART_ID__-edge">__CLIP_SHAPE__</clipPath>')
    .replaceAll(`id="${prefix}`, 'id="__ART_ID__-')
    .replaceAll(`url(#${prefix}`, "url(#__ART_ID__-")
    .replaceAll(`fill="${defaultBg}"`, 'fill="__BG__"')
    .replaceAll(`fill="${defaultInk}"`, 'fill="__INK__"');
  if (roundShadeMatch) body = body.replace(roundShadeMatch[0], "__FRAMED_FILL__");
  if (!body.includes('<clipPath id="__ART_ID__-edge">__CLIP_SHAPE__</clipPath>') || body.includes(prefix)) {
    throw new Error(`Unexpected Pixels SVG definition IDs: ${id}`);
  }
  return {
    id, slug, pack: "pixels", name, viewBox: vb, defaultBg, defaultInk,
    defaultClip: minifySvgBody(clipMatch[1]),
    ...(pixelHead ? { pixelHead } : {}),
    ...(framedFill ? { framedFill } : {}),
    animRules, keyframes, body: minifySvgBody(body),
  };
}

const serializeArtModule = (name, items) => {
  const art = items.map((item) => {
    const copy = { ...item, animRules: "", keyframes: "" };
    delete copy.baseRules;
    return copy;
  });
  const shared = new Map();
  for (const { body } of art) {
    for (const [tag] of body.matchAll(/<[^<>]{40,}>/g)) {
      shared.set(tag, (shared.get(tag) ?? 0) + 1);
    }
  }
  const fragments = [...shared].filter(([, count]) => count >= 5).map(([tag]) => tag);
  const names = new Map(fragments.map((tag, i) => [tag, `fragment${i}`]));
  const declarations = fragments.map(tag => `const ${names.get(tag)} = ${JSON.stringify(tag)};\n`).join("");
  const entries = art.map(({ body, ...props }) => {
    const chunks = [];
    let start = 0;
    for (const match of body.matchAll(/<[^<>]{40,}>/g)) {
      const fragment = names.get(match[0]);
      if (!fragment) continue;
      if (match.index > start) chunks.push(JSON.stringify(body.slice(start, match.index)));
      chunks.push(fragment);
      start = match.index + match[0].length;
    }
    const tail = body.slice(start);
    if (tail || !chunks.length) chunks.push(JSON.stringify(tail));
    return `${JSON.stringify(props).slice(0, -1)},"body":${chunks.join("+")}}`;
  });
  return `// Auto-generated by scripts/compile-art.mjs - do not edit manually.\nimport type { CompiledAvatar } from "./types.js";\n\n${declarations}export const ${name}: readonly CompiledAvatar[] = [${entries.join(",")}];\n`;
};

// Shapes that share a painted layer or merged glint hold the same tag, so each one is written once.
const serializeFruit = ({ body, shapes, ...item }) => {
  let declarations = "", count = 0;
  const uses = new Map();
  const tokenRe = /(<(?:image [^<>]*|path [^<>]{40,})>)/g;
  for (const art of [body, ...Object.values(shapes)]) {
    for (const [tag] of art.matchAll(tokenRe)) uses.set(tag, (uses.get(tag) ?? 0) + 1);
  }
  const names = new Map();
  for (const [tag, times] of uses) if (times > 1) {
    const name = `paint${count++}`;
    names.set(tag, name);
    declarations += `const ${name} = ${JSON.stringify(tag)};\n`;
  }
  const write = art => art.split(tokenRe).filter(Boolean).map(part => names.get(part) ?? JSON.stringify(part)).join("+");
  const props = JSON.stringify({ ...item, animRules: "", keyframes: "" }).slice(0, -1);
  const variants = Object.entries(shapes).map(([shape, art]) => `"${shape}":${write(art)}`).join(",");
  return `// Auto-generated by scripts/compile-art.mjs - do not edit manually.
import type { CompiledAvatar } from "./types.js";
import type { AvatarCssTuple } from "../seasons/art.js";

${declarations}export const art: CompiledAvatar = ${props},"shapes":{${variants}},"body":${write(body)}};
export const css: AvatarCssTuple = ${JSON.stringify([item.animRules, mergeKeyframeStops(item.keyframes)])};
`;
};

function fruitModules(items) {
  const aggregate = (field, type) => {
    const imports = items.map(({ slug }, index) => `import { ${field} as item${index} } from "./fruit-${slug}.js";`);
    return `// Auto-generated by scripts/compile-art.mjs - do not edit manually.
${type}
${imports.join("\n")}

export const FRUITS_${field.toUpperCase()}: readonly ${field === "art" ? "CompiledAvatar" : "AvatarCssTuple"}[] = [${items.map((_, index) => `item${index}`).join(", ")}];
`;
  };
  return [
    ["fruits-art.ts", aggregate("art", 'import type { CompiledAvatar } from "./types.js";')],
    ["fruits-css.ts", aggregate("css", 'import type { AvatarCssTuple } from "../seasons/art.js";')],
    ["fruits.ts", serializeFullModule("fruits", "FRUITS")],
    ...items.flatMap(item => [
      [`fruit-${item.slug}.ts`, serializeFruit(item)],
      [`single-fruit-${item.slug}.ts`, `// Auto-generated by scripts/compile-art.mjs - do not edit manually.
"use client";

import { art, css } from "./fruit-${item.slug}.js";
import { attachPackCss } from "../seasons/art.js";
import { createAvatarComponent } from "../react/avatar-renderer.js";
import { renderSvgFromPool } from "../engine.js";
import type { FruitsAvatarProps, RenderAvatarSvgOptions } from "../fruits.js";

const pool = attachPackCss([art], [css]);
export const FruitsAvatar = createAvatarComponent<Omit<FruitsAvatarProps, "avatar">>(pool, "FruitsAvatar");
export default FruitsAvatar;
export const renderFruitsSvg = (options: Omit<RenderAvatarSvgOptions, "avatar" | "variant" | "reaction" | "season"> = {}): string =>
  renderSvgFromPool(pool, options);
`],
    ]),
  ];
}

const serializeBlotsArt = (items) => {
  const viewBox = items[0]?.viewBox;
  if (!viewBox || items.some(item => item.viewBox !== viewBox)) return serializeArtModule("BLOTS_ART", items);
  const rows = items.map(({ slug, name, defaultBg, body }) => {
    const row = [slug, defaultBg, body];
    if (name !== slug.charAt(0).toUpperCase() + slug.slice(1)) row.push(name);
    return row;
  });
  return `// Auto-generated by scripts/compile-art.mjs - do not edit manually.
import type { CompiledAvatar } from "./types.js";

const rows: readonly (readonly [string, string, string, string?])[] = ${JSON.stringify(rows)};
export const BLOTS_ART: readonly CompiledAvatar[] = rows.map(([slug, defaultBg, body, name]) => ({
  id: "blots/" + slug,
  slug,
  pack: "blots",
  name: name ?? slug.charAt(0).toUpperCase() + slug.slice(1),
  viewBox: ${JSON.stringify(viewBox)},
  defaultBg,
  defaultInk: "#000000",
  animRules: "",
  keyframes: "",
  body,
}));
`;
};

const serializeCssModule = (name, items) => {
  const css = items.map((item) => {
    const keyframes = mergeKeyframeStops(item.keyframes);
    return item.baseRules ? [item.animRules, keyframes, item.baseRules] : [item.animRules, keyframes];
  });
  return `// Auto-generated by scripts/compile-art.mjs - do not edit manually.\nimport type { AvatarCssTuple } from "../seasons/art.js";\n\nexport const ${name}: readonly AvatarCssTuple[] = ${JSON.stringify(css)};\n`;
};

const artModule = pack => pack === "planets" || pack === "petals" || pack === "fruits" || pack === "orcs" ? `./${pack}-art.js` : `../seasons/${pack}.js`;

const serializeFullModule = (pack, upper) =>
  `// Auto-generated by scripts/compile-art.mjs - do not edit manually.\nimport { ${upper}_ART } from "${artModule(pack)}";\nimport { attachPackCss } from "../seasons/art.js";\nimport { ${upper}_CSS } from "./${pack}-css.js";\nimport type { CompiledAvatar } from "./types.js";\n\nexport const ${upper}_AVATARS: readonly CompiledAvatar[] = attachPackCss(${upper}_ART, ${upper}_CSS);\n`;

export async function compileArt() {
  const prevCatalogJson = await readFile(catalogPath, "utf8");
  const catalog = JSON.parse(prevCatalogJson);
  await mkdir(outDir, { recursive: true });

  const svgs = await Promise.all(
    catalog.map((item) => readFile(path.join(assetsDir, item.pack, "animated", `${item.id.split("/")[1]}.svg`), "utf8"))
  );

  const packs = ["doodles", "blocks", "profiles", "bloom", "stamps", "pixels", "blots", "bauhaus", "planets", "petals", "fruits", "orcs"];
  const buckets = Object.fromEntries(packs.map(pack => [pack, []]));
  let profileBaseRules = "", profileReactionCss = "";

  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i];
    const slug = item.id.split("/")[1];
    if (item.pack === "doodles") buckets.doodles.push(compileDoodle(slug, item.name, item.id, svgs[i]));
    else if (item.pack === "blocks") buckets.blocks.push(compileBlock(slug, item.name, item.id, svgs[i]));
    else if (item.pack === "bloom") buckets.bloom.push(compileBloom(slug, item.name, item.id, svgs[i]));
    else if (item.pack === "planets") buckets.planets.push(compilePlanet(item, svgs[i]));
    else if (item.pack === "petals") buckets.petals.push(compilePetal(item, svgs[i]));
    else if (item.pack === "fruits") buckets.fruits.push(compileFruit(item, svgs[i]));
    else if (item.pack === "orcs") buckets.orcs.push(compileOrc({ ...item, slug }, svgs[i]));
    else if (item.pack === "stamps") buckets.stamps.push(compileStamp(slug, item.name, item.id, svgs[i]));
    else if (item.pack === "blots") buckets.blots.push(compileBlot(slug, item.name, item.id, svgs[i]));
    else if (item.pack === "bauhaus") buckets.bauhaus.push(compileSilhouette({ ...item, slug }, svgs[i]));
    else if (item.pack === "pixels") buckets.pixels.push(compilePixel(slug, item.name, item.id, svgs[i], item.defaultBg));
    else if (item.pack === "profiles") {
      const { record, sharedBaseRules, sharedReactionCss } = compileProfile(slug, item.name, item.id, svgs[i]);
      buckets.profiles.push(record);
      if (!profileBaseRules) profileBaseRules = sharedBaseRules;
      else if (profileBaseRules !== sharedBaseRules) throw new Error(`Profile base CSS mismatch in ${item.id}`);
      if (!profileReactionCss) profileReactionCss = sharedReactionCss;
      else if (profileReactionCss !== sharedReactionCss) throw new Error(`Profile reaction CSS mismatch in ${item.id}`);
    } else throw new Error(`Unknown pack: ${item.pack}`);
  }

  const unionOf = (list) => list.map((a) => JSON.stringify(a.id)).join(" | ");
  const idType = pack => pack === "bauhaus" ? "BauhausAvatarId" : pack[0].toUpperCase() + pack.slice(1).replace(/s$/, "") + "AvatarId";
  const typesTs = `// Auto-generated by scripts/compile-art.mjs - do not edit manually.

export type AvatarPack = ${packs.map(pack => JSON.stringify(pack)).join(" | ")};
/** Fruits has its own entry point. Its paintings are too large to load with every other pack. */
export type AvatarVariant = Exclude<AvatarPack, "fruits"> | "all";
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
  readonly pixelHead?: readonly [number, number, number, number, number, number, number];
  readonly clipTopY?: number;
  readonly topFill?: string;
  readonly framedBody?: string;
  readonly framedFill?: string;
  readonly framePetals?: Readonly<Record<"drawn" | "painted", string>>;
  readonly collars?: Readonly<Record<string, string>>;
  readonly shapes?: Readonly<Record<string, string>>;
  readonly framedOverlay?: string;
  readonly framedHair?: string;
  readonly hideHeadwearOnFramed?: boolean;
  readonly rootClass?: string;
  readonly baseRules?: string;
  readonly animRules: string;
  readonly keyframes: string;
  readonly body: string;
}

${packs.map(pack => `export type ${idType(pack)} = ${unionOf(buckets[pack])};`).join("\n")}
export type AvatarId = ${packs.map(idType).join(" | ")};
`;

  const reactionsTs = `// Auto-generated by scripts/compile-art.mjs - do not edit manually.
export const PROFILES_BASE_RULES: string = ${JSON.stringify(profileBaseRules)};
export const PROFILES_REACTION_CSS: string = ${JSON.stringify(mergeKeyframeStops(profileReactionCss))};
`;

  function packIndex(artOnly) {
    const shared = packs.filter(pack => pack !== "fruits");
    const names = shared.map(pack => pack.toUpperCase() + (artOnly ? "_ART" : "_AVATARS"));
    const imports = shared.map((pack, i) =>
      `import { ${names[i]} } from "${artOnly ? artModule(pack) : `./${pack}.js`}";`
    );
    return `// Auto-generated by scripts/compile-art.mjs - do not edit manually.
${imports.join("\n")}
import type { CompiledAvatar } from "./types.js";

export { ${names.join(", ")} };
${artOnly ? "" : 'export { PROFILES_BASE_RULES, PROFILES_REACTION_CSS } from "./profile-reactions.js";\nexport type * from "./types.js";\n\n'}export const ${artOnly ? "ALL_AVATAR_ART" : "ALL_AVATARS"}: readonly CompiledAvatar[] = [...${names.join(", ...")}];
`;
  }

  const compiledById = new Map(Object.values(buckets).flat().map(e => [e.id, e]));
  const nextCatalogJson = JSON.stringify(
    catalog.map((e) => {
      const c = compiledById.get(e.id);
      return { ...e, slug: c?.slug ?? e.id.split("/")[1] ?? e.id, defaultBg: c?.defaultBg ?? "#F2B562" };
    }),
    null,
    2
  ) + "\n";
  if (prevCatalogJson.replace(/\r\n/g, "\n") !== nextCatalogJson) await writeFile(catalogPath, nextCatalogJson, "utf8");

  const outputs = [
    ["types.ts", typesTs],
    ["ids.ts", `// Auto-generated by scripts/compile-art.mjs - do not edit manually.
import type { AvatarId } from "./types.js";

export const AVATAR_IDS: readonly AvatarId[] = ${JSON.stringify([...compiledById.keys()], null, 2)};
`],
    ...packs.flatMap((pack) => {
      if (pack === "fruits") return fruitModules(buckets.fruits);
      const upper = pack.toUpperCase();
      return [
        [`${pack}-art.ts`, pack === "blots" ? serializeBlotsArt(buckets[pack]) : serializeArtModule(`${upper}_ART`, buckets[pack])],
        [`${pack}-css.ts`, serializeCssModule(`${upper}_CSS`, buckets[pack])],
        [`${pack}.ts`, serializeFullModule(pack, upper)],
      ];
    }),
    ["profile-reactions.ts", reactionsTs],
    ["index.ts", packIndex(false)],
    ["art-index.ts", packIndex(true)],
  ];

  await Promise.all(
    outputs.map(async ([filename, content]) => {
      const targetPath = path.join(outDir, filename);
      if ((await readFile(targetPath, "utf8").catch(() => null)) !== content) await writeFile(targetPath, content, "utf8");
    })
  );

  console.log(`Compiled ${packs.map(pack => `${buckets[pack].length} ${pack}`).join(", ")} avatars (${compiledById.size} total)`);
  return buckets.fruits;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  compileArt().catch((err) => { console.error(err); process.exit(1); });
}

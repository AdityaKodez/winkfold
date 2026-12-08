import { PROFILES_BASE_RULES } from "./generated/profile-reactions.js";
import type {
  AvatarId,
  AvatarMotion,
  AvatarPack,
  AvatarShape,
  AvatarVariant,
  CompiledAvatar,
  ProfileReaction,
} from "./generated/types.js";
import {
  normalizeColor,
  pickContrastInk,
  relativeLuminance,
  resolvePalette,
  tintColor,
  type PaletteName,
} from "./palettes.js";

export interface AvatarBaseOptions {
  /** Deterministic seed string (username, email, user ID, etc.). */
  name?: string;
  /** Choose a pack, or "all" for the original Doodles, Blocks, and Profiles pool. */
  variant?: AvatarVariant;
  /** Pick a specific character by full ID ("doodles/winking") or slug ("winking"). */
  avatar?: AvatarId | (string & {});
  /** Pixel size or CSS length (defaults to 40). */
  size?: number | string;
  /** Custom or built-in palette. Bloom shades its gradients around the selected color. */
  colors?: readonly string[] | PaletteName;
  /** Container framing shape across all packs. */
  shape?: AvatarShape;
  /** boring-avatars drop-in alias: true -> "square", false -> "circle". */
  square?: boolean;
  /** Controls built-in SVG animation playback. Defaults to "auto" (honors prefers-reduced-motion). */
  motion?: AvatarMotion;
  /** Enables cursor eye-tracking (blocks), click/hover reactions (profiles), and playful tilt/pop (doodles & bloom). */
  interactive?: boolean;
  /** Controlled profile reaction animation ("delight" | "curious" | "sleepy"). */
  reaction?: ProfileReaction | null;
  /** Optional explicit backdrop color behind the avatar. */
  background?: string;
  /** Accessible <title>. Pass true to use name/character name, a string for custom text, or false to omit. */
  title?: boolean | string;
  /** Optional prefix for SVG definition IDs (auto-generated when omitted). */
  idPrefix?: string;
}

export interface ResolvedAvatar {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
  readonly seed: string;
  readonly shape: AvatarShape;
  readonly color: string;
  readonly inkColor?: string;
  readonly backdropColor?: string;
  readonly viewBox: string;
  readonly item: CompiledAvatar;
}

export interface BuiltAvatarSvg {
  readonly resolved: ResolvedAvatar;
  readonly viewBox: string;
  readonly rootClass?: string;
  readonly dataAttributes: Record<string, string>;
  readonly css: string;
  readonly innerMarkup: string;
  readonly titleText?: string;
}

/** Deterministic FNV-1a 32-bit hash. */
export function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const SAFE_COLOR_RE =
  /^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\([^<>;"']+\)|[a-zA-Z]{3,24})$/;
const XML_SPECIAL_RE = /[&<>"']/;
const ID_UNSAFE_RE = /[^a-zA-Z0-9_-]/g;

export function sanitizeCssColor(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const normalized = normalizeColor(color);
  // Fast-path common normalized #RRGGBB strings without invoking the full regex.
  if (normalized.length === 7 && normalized.charCodeAt(0) === 35) {
    let valid = true;
    for (let i = 1; i < 7; i++) {
      const c = normalized.charCodeAt(i);
      if (!((c >= 48 && c <= 57) || (c >= 65 && c <= 70))) {
        valid = false;
        break;
      }
    }
    if (valid) return normalized;
  }
  return SAFE_COLOR_RE.test(normalized) ? normalized : undefined;
}

export function escapeXml(value: string): string {
  if (!XML_SPECIAL_RE.test(value)) return value;
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function resolveShape(shape?: AvatarShape, square?: boolean): AvatarShape {
  if (shape) return shape;
  if (square === true) return "square";
  if (square === false) return "circle";
  return "auto";
}

function resolveProfileSkinColor(paletteColor: string): string {
  const lum = relativeLuminance(paletteColor);
  return lum !== null && lum < 0.16 ? tintColor(paletteColor, 0.42) : paletteColor;
}

// ── O(1) Pool Indexing ──────────────────────────────────────────────────────

interface PoolIndex {
  byId: Map<string, CompiledAvatar>;
  bySlug: Map<string, CompiledAvatar>;
  byVariant: Record<AvatarVariant, readonly CompiledAvatar[]>;
}

const poolIndexCache = new WeakMap<readonly CompiledAvatar[], PoolIndex>();

function getPoolIndex(pool: readonly CompiledAvatar[]): PoolIndex {
  let index = poolIndexCache.get(pool);
  if (index) return index;

  const byId = new Map<string, CompiledAvatar>();
  const bySlug = new Map<string, CompiledAvatar>();
  const all: CompiledAvatar[] = [];
  const doodles: CompiledAvatar[] = [];
  const blocks: CompiledAvatar[] = [];
  const profiles: CompiledAvatar[] = [];
  const bloom: CompiledAvatar[] = [];

  for (let i = 0; i < pool.length; i++) {
    const entry = pool[i];
    const idLower = entry.id.toLowerCase();
    const slugLower = entry.slug.toLowerCase();
    byId.set(idLower, entry);
    if (!bySlug.has(slugLower)) bySlug.set(slugLower, entry);
    if (entry.pack === "doodles") {
      doodles.push(entry);
      all.push(entry);
    } else if (entry.pack === "blocks") {
      blocks.push(entry);
      all.push(entry);
    } else if (entry.pack === "profiles") {
      profiles.push(entry);
      all.push(entry);
    } else if (entry.pack === "bloom") {
      bloom.push(entry);
    }
  }

  index = {
    byId,
    bySlug,
    byVariant: {
      all: all.length > 0 ? all : pool,
      doodles: doodles.length > 0 ? doodles : pool,
      blocks: blocks.length > 0 ? blocks : pool,
      profiles: profiles.length > 0 ? profiles : pool,
      bloom: bloom.length > 0 ? bloom : pool,
    },
  };
  poolIndexCache.set(pool, index);
  return index;
}

export function resolveFromPool(
  pool: readonly CompiledAvatar[],
  options: Pick<
    AvatarBaseOptions,
    "name" | "variant" | "avatar" | "colors" | "shape" | "square" | "background"
  > = {}
): ResolvedAvatar {
  if (pool.length === 0) {
    throw new Error("Winkfold avatar pool is empty.");
  }

  const index = getPoolIndex(pool);
  const seed = options.name?.trim() || "Winkfold";
  const shape = resolveShape(options.shape, options.square);

  let item: CompiledAvatar | undefined;
  if (options.avatar) {
    item = index.byId.get(options.avatar) ?? index.bySlug.get(options.avatar);
    if (!item) {
      const query = options.avatar.trim().toLowerCase();
      item = index.byId.get(query) ?? index.bySlug.get(query);
    }
  }

  if (!item) {
    const candidates = index.byVariant[options.variant ?? "all"] ?? index.byVariant.all;
    item = candidates[hashSeed(seed) % candidates.length] ?? candidates[0];
  }

  const palette = resolvePalette(options.colors);
  const rawPaletteColor = palette
    ? palette[hashSeed(`${seed}::wf-color`) % palette.length]
    : undefined;
  const paletteColor = sanitizeCssColor(rawPaletteColor);
  const backdropColor = sanitizeCssColor(options.background);

  let color = item.defaultBg;
  let inkColor = item.defaultInk;

  if (item.pack === "doodles") {
    color = paletteColor ?? item.defaultBg;
    inkColor = paletteColor
      ? pickContrastInk(paletteColor, item.defaultInk ?? "#22204F")
      : (item.defaultInk ?? "#22204F");
  } else if (item.pack === "blocks") {
    color = paletteColor ?? item.defaultBg;
  } else if (item.pack === "profiles") {
    color = paletteColor ? resolveProfileSkinColor(paletteColor) : item.defaultBg;
  } else if (item.pack === "bloom") {
    color = paletteColor ?? item.defaultBg;
    inkColor = paletteColor ? pickContrastInk(paletteColor, item.defaultInk) : undefined;
  }

  const viewBox =
    item.pack === "profiles" && shape !== "auto"
      ? "8 8 104 104"
      : item.pack === "bloom" && shape !== "auto"
        ? "10 10 108 108"
        : item.viewBox;

  return {
    id: item.id,
    slug: item.slug,
    pack: item.pack,
    name: item.name,
    seed,
    shape,
    color,
    inkColor,
    backdropColor,
    viewBox,
    item,
  };
}

// ── Cached CSS Builder ──────────────────────────────────────────────────────

const PACK_BASE_RULES: Record<AvatarPack, string> = {
  doodles: "{R} [data-part]{transform-box:fill-box}",
  bloom: "{R} [data-part]{transform-box:fill-box}",
  blocks: "{R} .m-el{transform-box:fill-box;transform-origin:center}",
  profiles: PROFILES_BASE_RULES,
};

interface CssCacheEntry {
  slots: (string | undefined)[];
  profileCss?: string;
}

const cssCache = new WeakMap<CompiledAvatar, CssCacheEntry>();

export function buildAvatarCss(
  item: CompiledAvatar,
  motion: AvatarMotion,
  interactive: boolean,
  reaction: ProfileReaction | null | undefined,
  profileReactionCss?: string
): string {
  const hasReaction = Boolean(reaction);
  const hasProfileCss = Boolean(profileReactionCss);
  const motionCode = motion === "auto" ? 0 : motion === "hover" ? 1 : motion === "always" ? 2 : 3;
  const slot = (motionCode << 3) | (interactive ? 4 : 0) | (hasReaction ? 2 : 0) | (hasProfileCss ? 1 : 0);

  let entry = cssCache.get(item);
  if (entry) {
    const cached = entry.slots[slot];
    if (cached !== undefined && (!hasProfileCss || entry.profileCss === profileReactionCss)) {
      return cached;
    }
  }

  const rootSel = `[data-wf-id="${item.id}"]`;
  const parts: string[] = [];

  if (motion !== "off" || interactive || hasReaction) {
    const base = PACK_BASE_RULES[item.pack] + (item.baseRules ?? "");
    if (base) parts.push(base.replaceAll("{R}", rootSel));
  }

  if (motion === "always") {
    parts.push(item.animRules.replaceAll("{S}", `${rootSel}[data-wf-motion="always"]`));
    parts.push(item.keyframes);
  } else if (motion === "auto") {
    parts.push(
      `@media (prefers-reduced-motion:no-preference){${item.animRules.replaceAll("{S}", `${rootSel}[data-wf-motion="auto"]`)}${item.keyframes}}`
    );
  } else if (motion === "hover") {
    const sel = `${rootSel}[data-wf-motion="hover"]:is(:hover,:focus-visible,[data-wf-active="true"])`;
    parts.push(
      `@media (prefers-reduced-motion:no-preference){${item.animRules.replaceAll("{S}", sel)}${item.keyframes}}`
    );
  }

  if (interactive) {
    parts.push(
      `${rootSel}[data-wf-interactive="true"]:focus-visible{outline:2px solid currentColor;outline-offset:3px}`
    );
  }

  if (interactive && item.pack === "blocks") {
    parts.push(
      `${rootSel}[data-wf-interactive="true"] .pupil-track{transform:translate(var(--wf-eye-x,0px),var(--wf-eye-y,0px));transition:transform 160ms cubic-bezier(.23,1,.32,1)}` +
        `${rootSel}[data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track{transition:transform 45ms linear}` +
        `${rootSel}[data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track>*{animation-play-state:paused!important}` +
        `${rootSel}[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 320ms cubic-bezier(.22,1,.36,1)}` +
        `@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.06,.94)}70%{transform:scale(.98,1.03)}100%{transform:scale(1)}}`
    );
  } else if (interactive && (item.pack === "doodles" || item.pack === "bloom")) {
    parts.push(
      `${rootSel}[data-wf-interactive="true"] [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}` +
        `${rootSel}[data-wf-interactive="true"][data-wf-tracking="true"] [data-part="face"]{transition:transform 55ms linear}` +
        `${rootSel}[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 340ms cubic-bezier(.22,1,.36,1)}` +
        `@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.07,.93)}70%{transform:scale(.97,1.03)}100%{transform:scale(1)}}`
    );
  }

  if (item.pack === "profiles" && (interactive || hasReaction) && profileReactionCss) {
    parts.push(
      motion === "always"
        ? profileReactionCss
        : `@media (prefers-reduced-motion:no-preference){${profileReactionCss}}`
    );
  }

  const css = parts.join("");
  if (!entry) {
    entry = { slots: new Array(32) };
    cssCache.set(item, entry);
  }
  if (hasProfileCss) entry.profileCss = profileReactionCss;
  entry.slots[slot] = css;
  return css;
}

// ── Single-Pass Pre-Compiled Body Templates ─────────────────────────────────

const TOKEN_RE = /__(BLOB|BG|SKIN|INK|RX|CLIP|CLIP_SHAPE|ART_ID|FRAMED_FILL)__/g;
const TOKEN_IDS: Record<string, number> = {
  BLOB: 0,
  BG: 1,
  SKIN: 2,
  INK: 3,
  RX: 4,
  CLIP: 5,
  CLIP_SHAPE: 6,
  ART_ID: 7,
  FRAMED_FILL: 8,
};

interface CompiledTemplate {
  parts: string[];
  tokens: number[];
}

interface BodyVariants {
  base: CompiledTemplate;
  framedCircle?: CompiledTemplate;
  framedBox?: CompiledTemplate;
}

const bodyTemplateCache = new WeakMap<CompiledAvatar, BodyVariants>();

function compileTemplate(markup: string): CompiledTemplate {
  const parts: string[] = [];
  const tokens: number[] = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(markup)) !== null) {
    parts.push(markup.slice(lastIndex, match.index));
    tokens.push(TOKEN_IDS[match[1]]);
    lastIndex = match.index + match[0].length;
  }
  parts.push(markup.slice(lastIndex));
  return { parts, tokens };
}

function getBodyVariants(item: CompiledAvatar): BodyVariants {
  let variants = bodyTemplateCache.get(item);
  if (variants) return variants;

  const base = compileTemplate(item.body);
  let framedCircle: CompiledTemplate | undefined;
  let framedBox: CompiledTemplate | undefined;

  if (item.pack === "profiles" && (item.hideHeadwearOnFramed || item.framedHair)) {
    const circleSrc = item.hideHeadwearOnFramed
      ? item.body.replace(/<g data-layer="headwear">[\s\S]*?<\/g>/, "")
      : item.body;
    if (item.hideHeadwearOnFramed) framedCircle = compileTemplate(circleSrc);

    const boxSrc = item.framedHair
      ? circleSrc.replace(/<g data-layer="hair">[\s\S]*?<\/g>/, `<g data-layer="hair">${item.framedHair}</g>`)
      : circleSrc;
    framedBox = boxSrc === circleSrc ? framedCircle : compileTemplate(boxSrc);
  }

  variants = { base, framedCircle, framedBox };
  bodyTemplateCache.set(item, variants);
  return variants;
}

function renderTemplate(tpl: CompiledTemplate, values: readonly string[]): string {
  const { parts, tokens } = tpl;
  let out = parts[0];
  for (let i = 0; i < tokens.length; i++) {
    out += values[tokens[i]] + parts[i + 1];
  }
  return out;
}

export interface AvatarStylesheetOptions {
  /** Which motion modes to include. Defaults to ["auto", "hover", "always"]. */
  motions?: readonly AvatarMotion[];
  /** Include interactive pointer tracking, pop, focus-visible, and profile reaction rules. Defaults to true. */
  interactive?: boolean;
  /** Optional shared profile reaction CSS block. */
  profileReactionCss?: string;
}

/** Build a single deduplicated stylesheet for a pool of avatars (for external CSS / CSP / SSR lists). */
export function buildAvatarStylesheet(
  pool: readonly CompiledAvatar[],
  options: AvatarStylesheetOptions = {}
): string {
  const motions = new Set<AvatarMotion>(options.motions ?? ["auto", "hover", "always"]);
  const interactive = options.interactive ?? true;
  const parts: string[] = [];
  const reducedMotionRules: string[] = [];
  const alwaysRules: string[] = [];
  const keyframes: string[] = [];
  const packs = new Set<AvatarPack>();

  for (const item of pool) {
    if (!packs.has(item.pack)) {
      const packSelector = '[data-wf-pack="' + item.pack + '"]';
      const packRules = PACK_BASE_RULES[item.pack].replaceAll("{R}", packSelector);
      if (packRules) parts.push(packRules);
      packs.add(item.pack);
    }
    const rootSel = `[data-wf-id="${item.id}"]`;

    if (item.baseRules) {
      parts.push(item.baseRules.replaceAll("{R}", rootSel));
    }

    const wantsAnyAnim =
      motions.has("always") || motions.has("auto") || motions.has("hover");

    if (wantsAnyAnim && item.keyframes) {
      keyframes.push(item.keyframes);
    }
    if (motions.has("always") && item.animRules) {
      alwaysRules.push(item.animRules.replaceAll("{S}", `${rootSel}[data-wf-motion="always"]`));
    }
    if (item.animRules && (motions.has("auto") || motions.has("hover"))) {
      const reducedSel =
        motions.has("auto") && motions.has("hover")
          ? `${rootSel}:is([data-wf-motion="auto"],[data-wf-motion="hover"]:hover,[data-wf-motion="hover"]:focus-visible,[data-wf-motion="hover"][data-wf-active="true"])`
          : motions.has("auto")
            ? `${rootSel}[data-wf-motion="auto"]`
            : `${rootSel}[data-wf-motion="hover"]:is(:hover,:focus-visible,[data-wf-active="true"])`;
      reducedMotionRules.push(item.animRules.replaceAll("{S}", reducedSel));
    }
  }

  if (keyframes.length > 0) {
    parts.push(keyframes.join(""));
  }
  if (alwaysRules.length > 0) {
    parts.push(alwaysRules.join(""));
  }
  if (reducedMotionRules.length > 0) {
    parts.push(`@media (prefers-reduced-motion:no-preference){${reducedMotionRules.join("")}}`);
  }

  if (interactive) {
    parts.push(`[data-wf-interactive="true"]:focus-visible{outline:2px solid currentColor;outline-offset:3px}`);

    if (packs.has("blocks")) {
      parts.push(
        `[data-wf-pack="blocks"][data-wf-interactive="true"] .pupil-track{transform:translate(var(--wf-eye-x,0px),var(--wf-eye-y,0px));transition:transform 160ms cubic-bezier(.23,1,.32,1)}` +
          `[data-wf-pack="blocks"][data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track{transition:transform 45ms linear}` +
          `[data-wf-pack="blocks"][data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track>*{animation-play-state:paused!important}` +
          `[data-wf-pack="blocks"][data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 320ms cubic-bezier(.22,1,.36,1)}`
      );
    }
    if (packs.has("doodles") || packs.has("bloom")) {
      const facePackSel =
        packs.has("doodles") && packs.has("bloom")
          ? `:is([data-wf-pack="doodles"],[data-wf-pack="bloom"])`
          : packs.has("doodles")
            ? `[data-wf-pack="doodles"]`
            : `[data-wf-pack="bloom"]`;
      parts.push(
        `${facePackSel}[data-wf-interactive="true"] [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}` +
          `${facePackSel}[data-wf-interactive="true"][data-wf-tracking="true"] [data-part="face"]{transition:transform 55ms linear}` +
          `${facePackSel}[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 340ms cubic-bezier(.22,1,.36,1)}`
      );
    }
    if (packs.has("blocks") || packs.has("doodles") || packs.has("bloom")) {
      parts.push(
        `@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.06,.94)}70%{transform:scale(.98,1.03)}100%{transform:scale(1)}}`
      );
    }
    if (packs.has("profiles") && options.profileReactionCss) {
      if (motions.has("always")) {
        parts.push(
          options.profileReactionCss.replaceAll(
            '[data-wf-pack="profiles"][data-wf-id][data-wf-motion]',
            '[data-wf-pack="profiles"][data-wf-id][data-wf-motion="always"]'
          )
        );
      }
      parts.push(`@media (prefers-reduced-motion:no-preference){${options.profileReactionCss}}`);
    }
  }

  return parts.join("");
}

export function buildAvatarSvg(
  pool: readonly CompiledAvatar[],
  options: AvatarBaseOptions = {},
  profileReactionCss?: string,
  embedStyles = true
): BuiltAvatarSvg {
  const resolved = resolveFromPool(pool, options);
  const { item, shape, color, inkColor, backdropColor } = resolved;
  const motion: AvatarMotion = options.motion ?? "auto";
  const interactive = Boolean(options.interactive);
  const reaction = item.pack === "profiles" ? (options.reaction ?? null) : null;
  const isBoxFramed = shape === "squircle" || shape === "square";

  const uniqueToken = options.idPrefix
    ? options.idPrefix.replace(ID_UNSAFE_RE, "")
    : `wf-${hashSeed(`${item.id}:${resolved.seed}:${shape}:${color}`).toString(36)}`;
  const clipId = `${uniqueToken}-head`;
  const frameClipId = `${uniqueToken}-frame`;

  const blobMarkup =
    item.pack === "doodles" && shape === "auto" && item.blobPath
      ? `<path fill="${color}" d="${item.blobPath}"/>`
      : "";

  let clipShape = item.defaultClip ?? '<circle cx="60" cy="60" r="52"/>';
  if (item.pack === "profiles" && shape !== "auto") {
    if (item.clipTopY !== undefined) {
      if (isBoxFramed) {
        const y = item.clipTopY;
        clipShape = `<rect x="8" y="${y}" width="104" height="${+(112 - y).toFixed(2)}"/>`;
      }
    } else if (shape === "squircle") {
      clipShape = '<rect x="8" y="8" width="104" height="104" rx="25"/>';
    } else if (shape === "square") {
      clipShape = '<rect x="8" y="8" width="104" height="104"/>';
    }
  } else if (item.pack === "bloom") {
    clipShape =
      shape === "circle"
        ? '<circle cx="64" cy="64" r="54"/>'
        : shape === "squircle"
          ? '<rect x="10" y="10" width="108" height="108" rx="26"/>'
          : shape === "square"
            ? '<rect x="10" y="10" width="108" height="108"/>'
            : (item.defaultClip ?? '<circle cx="64" cy="64" r="54"/>');
  }

  const variants = getBodyVariants(item);
  const tpl =
    item.pack === "profiles" && shape !== "auto"
      ? (isBoxFramed ? variants.framedBox ?? variants.base : variants.framedCircle ?? variants.base)
      : variants.base;

  let body = renderTemplate(tpl, [
    blobMarkup,
    color,
    color,
    inkColor ?? item.defaultInk ?? "#22204F",
    shape === "auto" ? "26" : "0",
    clipId,
    clipShape,
    uniqueToken,
    isBoxFramed && item.framedFill ? item.framedFill : "",
  ]);

  if (item.pack === "bloom" && inkColor) {
    // Use translucent light and shadow washes so any SVG fill can serve as the base color.
    body = body.replace(
      /stop-color="(#[\da-f]{6})"(?: stop-opacity="([\d.]+)")?/gi,
      (_, original: string, opacity?: string) => {
        const lightness = relativeLuminance(original) ?? 0.42;
        const wash = lightness >= 0.42 ? "#FFFFFF" : "#000000";
        const strength = 0.12 + 0.35 * Math.abs(lightness - 0.42);
        const stopOpacity = Number(opacity ?? 1) * strength;
        return `stop-color="${wash}" stop-opacity="${+stopOpacity.toFixed(3)}"`;
      }
    );
  }


  let innerMarkup = body;

  if (item.pack === "doodles") {
    if (shape === "auto") {
      if (backdropColor) {
        innerMarkup =
          `<circle cx="50" cy="50" r="50" fill="${backdropColor}"/>` +
          `<g transform="translate(7 7) scale(0.86)">${body}</g>`;
      }
    } else {
      const shapeEl =
        shape === "circle"
          ? '<circle cx="50" cy="50" r="50"/>'
          : shape === "squircle"
            ? '<rect x="0" y="0" width="100" height="100" rx="24"/>'
            : '<rect x="0" y="0" width="100" height="100"/>';
      innerMarkup =
        `<defs><clipPath id="${frameClipId}">${shapeEl}</clipPath></defs>` +
        `<g clip-path="url(#${frameClipId})">` +
        `<rect x="0" y="0" width="100" height="100" fill="${color}"/>` +
        `<g transform="translate(-5 -5) scale(1.1)">${body}</g></g>`;
    }
  } else if (item.pack === "blocks") {
    if (shape === "circle") {
      innerMarkup =
        `<defs><clipPath id="${frameClipId}"><circle cx="100" cy="100" r="100"/></clipPath></defs>` +
        `<g clip-path="url(#${frameClipId})">${body}</g>`;
    } else if (shape === "squircle") {
      innerMarkup =
        `<defs><clipPath id="${frameClipId}"><rect x="0" y="0" width="200" height="200" rx="48"/></clipPath></defs>` +
        `<g clip-path="url(#${frameClipId})">${body}</g>`;
    }
  } else if (item.pack === "profiles") {
    if (shape === "auto") {
      if (backdropColor) {
        innerMarkup = `<circle cx="60" cy="60" r="56" fill="${backdropColor}"/>${body}`;
      }
    } else {
      const shapeEl =
        shape === "circle"
          ? '<circle cx="60" cy="60" r="52"/>'
          : shape === "squircle"
            ? '<rect x="8" y="8" width="104" height="104" rx="25"/>'
            : '<rect x="8" y="8" width="104" height="104"/>';
      const fill = backdropColor || item.topFill;
      const topBackdrop = fill ? `<rect x="8" y="8" width="104" height="104" fill="${fill}"/>` : "";
      innerMarkup =
        `<defs><clipPath id="${frameClipId}">${shapeEl}</clipPath></defs>` +
        `<g clip-path="url(#${frameClipId})">${topBackdrop}${body}${item.framedOverlay ?? ""}</g>`;
    }
  } else if (item.pack === "bloom" && backdropColor) {
    innerMarkup =
      shape === "auto"
        ? `<circle cx="64" cy="64" r="64" fill="${backdropColor}"/>${body}`
        : `<defs><clipPath id="${frameClipId}">${clipShape}</clipPath></defs>` +
          `<g clip-path="url(#${frameClipId})"><rect x="10" y="10" width="108" height="108" fill="${backdropColor}"/>${body}</g>`;
  }

  const css = embedStyles ? buildAvatarCss(item, motion, interactive, reaction, profileReactionCss) : "";

  const dataAttributes: Record<string, string> = {
    "data-wf-id": item.id,
    "data-wf-pack": item.pack,
    "data-wf-motion": motion,
    "data-wf-shape": shape,
  };
  if (interactive) dataAttributes["data-wf-interactive"] = "true";
  if (reaction) dataAttributes["data-pa-reaction"] = reaction;

  const titleText =
    typeof options.title === "string"
      ? options.title.trim() || undefined
      : options.title === true
        ? options.name?.trim() || item.name
        : undefined;

  return {
    resolved,
    viewBox: resolved.viewBox,
    rootClass: item.rootClass,
    dataAttributes,
    css,
    innerMarkup,
    titleText,
  };
}

export function serializeBuiltSvg(built: BuiltAvatarSvg, size: number | string = 40): string {
  const sizeAttr = typeof size === "number" ? String(size) : escapeXml(String(size));
  const titleAttr = built.titleText
    ? ` role="img" aria-label="${escapeXml(built.titleText)}"`
    : ' aria-hidden="true"';
  const classAttr = built.rootClass ? ` class="${built.rootClass}"` : "";
  let dataStr = "";
  for (const [key, value] of Object.entries(built.dataAttributes)) {
    dataStr += ` ${key}="${escapeXml(value)}"`;
  }
  const titleTag = built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "";
  const styleTag = built.css ? `<style>${built.css}</style>` : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${built.viewBox}" width="${sizeAttr}" height="${sizeAttr}" fill="none"${titleAttr}${classAttr}${dataStr}>${titleTag}${styleTag}${built.innerMarkup}</svg>`;
}

export function renderSvgFromPool(
  pool: readonly CompiledAvatar[],
  options: AvatarBaseOptions = {},
  profileReactionCss?: string
): string {
  return serializeBuiltSvg(buildAvatarSvg(pool, options, profileReactionCss), options.size);
}

export function toSvgDataUri(svgMarkup: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

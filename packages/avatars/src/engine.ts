import { filterCollection, type AvatarCollection } from "./collections.js";
import { seasonalArt } from "./seasons/art.js";
import { resolveSeason, type AvatarSeason, type Season } from "./seasons/calendar.js";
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
  pickStampInk,
  relativeLuminance,
  resolvePalette,
  silhouetteInk,
  silhouetteRim,
  solveStampHalftone,
  tintColor,
  type PaletteName,
} from "./palettes.js";

export interface AvatarBaseOptions {
  name?: string;
  variant?: AvatarVariant;
  collection?: AvatarCollection;
  avatar?: AvatarId | (string & {});
  size?: number | string;
  colors?: readonly string[] | PaletteName;
  shape?: AvatarShape;
  /** Opt in to the current UTC season or pin a specific edition. */
  season?: AvatarSeason;
  square?: boolean;
  motion?: AvatarMotion;
  interactive?: boolean;
  reaction?: ProfileReaction | null;
  background?: string;
  title?: boolean | string;
  idPrefix?: string;
  nonce?: string;
}

export type ResolveAvatarOptions = Pick<AvatarBaseOptions,
  "name" | "variant" | "collection" | "avatar" | "colors" | "season" | "shape" | "square" | "background"
>;

export interface RenderAvatarSvgOptions extends AvatarBaseOptions {
  embedStyles?: boolean;
}

export interface ResolvedAvatar {
  readonly id: string;
  readonly slug: string;
  readonly pack: AvatarPack;
  readonly name: string;
  readonly seed: string;
  readonly shape: AvatarShape;
  readonly season?: Season;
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

export interface AvatarStylesheetOptions {
  motions?: readonly AvatarMotion[];
  interactive?: boolean;
  profileReactionCss?: string;
}

export const GROUP_MEMBER_STYLES =
  `[data-wf-member]:focus-within{z-index:1}` +
  `[data-wf-extra]{margin-inline-start:var(--wf-overlap)}` +
  `[data-wf-closing] [data-wf-extra]{margin-inline-start:var(--wf-fold);opacity:0;pointer-events:none}` +
  `[data-wf-tooltip][data-show]{visibility:visible;opacity:1;transform:none}` +
  `[data-wf-tooltip]{visibility:hidden;opacity:0;transform:translateY(4px) scale(.96)}` +
  `@media(hover:hover)and (pointer:fine){[data-wf-member]:hover{z-index:2}}` +
  `@media(prefers-reduced-motion:no-preference){` +
    `[data-wf-slide] [data-wf-extra]{transition:margin-inline-start 275ms cubic-bezier(.23,1,.32,1),opacity 170ms ease-out}` +
    `@starting-style{[data-wf-slide=""] [data-wf-extra]{margin-inline-start:var(--wf-fold);opacity:0}}` +
    `[data-wf-slide]~[data-wf-overflow-btn]>span{transition:transform 240ms cubic-bezier(.23,1,.32,1),opacity 120ms}` +
    `[data-wf-slide]~[data-wf-tooltip]{transition:opacity 110ms,transform 150ms cubic-bezier(.23,1,.32,1),visibility 110ms}` +
    `[data-wf-slide] [data-wf-member]>:is(svg,img){transition:translate 180ms cubic-bezier(.23,1,.32,1)}` +
    `[data-wf-slide] [data-wf-member]>:focus-visible{translate:0 -4px}` +
    `@media(hover:hover)and (pointer:fine){[data-wf-slide] [data-wf-member]:hover>:is(svg,img){translate:0 -4px}}` +
  `}`;

export const REACTION_CYCLE: readonly ProfileReaction[] = ["delight", "curious", "sleepy"];
export const REACTION_DURATIONS_MS: Record<ProfileReaction, number> = {
  delight: 1020,
  curious: 1140,
  sleepy: 1560,
};

export function shapeBorderRadius(shape: AvatarShape, size?: number | string): string {
  if (shape === "square") return "0px";
  if (shape === "squircle") return typeof size === "number" ? `${Math.round(size * 0.24)}px` : "24%";
  return "9999px";
}

export function resolveAltText(alt: string | undefined, title: boolean | string | undefined, fallback: string): string {
  return alt ?? (typeof title === "string" ? title : title === true ? fallback : "");
}

export function applyPointerTracking(el: SVGSVGElement, pack: string, clientX: number, clientY: number): void {
  const box = el.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return;
  const nx = Math.max(-1, Math.min(1, ((clientX - box.left) / box.width - 0.5) * 2));
  const ny = Math.max(-1, Math.min(1, ((clientY - box.top) / box.height - 0.5) * 2));
  if (!el.hasAttribute("data-wf-tracking")) el.setAttribute("data-wf-tracking", "true");
  if (pack === "blocks") {
    el.style.setProperty("--wf-eye-x", `${(nx * 7.5).toFixed(2)}px`);
    el.style.setProperty("--wf-eye-y", `${(ny * 6.5).toFixed(2)}px`);
  } else if (pack === "stamps") {
    const gx = `${Math.round(nx) * 4}px`;
    const gy = `${Math.round(ny * 0.75) * 4}px`;
    if (el.style.getPropertyValue("--wf-gx") !== gx) el.style.setProperty("--wf-gx", gx);
    if (el.style.getPropertyValue("--wf-gy") !== gy) el.style.setProperty("--wf-gy", gy);
  } else if (pack === "pixels") {
    el.style.setProperty("--wf-shift-x", `${(nx * 4.0).toFixed(2)}px`);
    el.style.setProperty("--wf-shift-y", `${(ny * 3.0).toFixed(2)}px`);
    el.style.setProperty("--wf-tilt", `${(nx * 4.5).toFixed(2)}deg`);
  } else {
    // These eyes already swing close to the inset at the peak of their animation.
    const { wfId, wfShape } = el.dataset;
    const tight = (wfShape !== "auto" && wfId === "bauhaus/flint")
      || (wfShape === "circle" && (wfId === "bauhaus/drift" || wfId === "bauhaus/streak"));
    const reach = tight ? 0.5 : 1;
    el.style.setProperty("--wf-shift-x", `${(nx * 2.4 * reach).toFixed(2)}px`);
    el.style.setProperty("--wf-shift-y", `${(ny * 2.0 * reach).toFixed(2)}px`);
    el.style.setProperty("--wf-tilt", `${(nx * 5.5 * reach).toFixed(2)}deg`);
  }
}

export function resetPointerTracking(el: SVGSVGElement, pack: string): void {
  el.removeAttribute("data-wf-tracking");
  if (pack === "blocks") {
    el.style.setProperty("--wf-eye-x", "0px");
    el.style.setProperty("--wf-eye-y", "0px");
  } else if (pack === "stamps") {
    el.style.setProperty("--wf-gx", "0px");
    el.style.setProperty("--wf-gy", "0px");
  } else {
    el.style.setProperty("--wf-shift-x", "0px");
    el.style.setProperty("--wf-shift-y", "0px");
    el.style.setProperty("--wf-tilt", "0deg");
  }
}

const FNV_PRIME = 16777619;

function hashPart(input: string, hash: number): number {
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

export function hashSeed(input: string): number {
  return hashPart(input, 2166136261);
}

// Continue the same FNV-1a hash across colon-separated fields without
// building and then scanning an intermediate string for each SVG.
function hashField(hash: number, field: string): number {
  return hashPart(`${field}`, Math.imul(hash ^ ":".charCodeAt(0), FNV_PRIME));
}

function frameHash({ item, seed, shape, color }: ResolvedAvatar): number {
  const face = hashField(hashSeed(`${item.id}`), seed);
  return hashField(hashField(face, shape), color);
}

const SAFE_COLOR_RE = /^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\([^<>;\"']+\)|[a-zA-Z]{3,24})$/;
const XML_SPECIAL_RE = /[&<>\"']/;
const ID_UNSAFE_RE = /[^a-zA-Z0-9_-]/g;

export function sanitizeCssColor(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const n = normalizeColor(color);
  if (n.length === 7 && n.charCodeAt(0) === 35) {
    let ok = true;
    for (let i = 1; i < 7; i++) {
      const c = n.charCodeAt(i);
      if (!((c >= 48 && c <= 57) || (c >= 65 && c <= 70))) { ok = false; break; }
    }
    if (ok) return n;
  }
  return SAFE_COLOR_RE.test(n) ? n : undefined;
}

export function escapeXml(value: string): string {
  if (!XML_SPECIAL_RE.test(value)) return value;
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function resolveShape(shape?: AvatarShape, square?: boolean): AvatarShape {
  return shape ?? (square === true ? "square" : square === false ? "circle" : "auto");
}

const usesTilt = (pack: AvatarPack) => pack === "pixels" || pack === "blots" || pack === "bauhaus";

interface PoolIndex {
  byId: Map<string, CompiledAvatar>;
  bySlug: Map<string, CompiledAvatar>;
  byVariant: Partial<Record<AvatarVariant, readonly CompiledAvatar[]>> & { all: readonly CompiledAvatar[] };
}

const poolIndexCache = new WeakMap<readonly CompiledAvatar[], PoolIndex>();

export function isDefaultPack(pack: string): boolean {
  return pack === "doodles" || pack === "blocks" || pack === "profiles";
}

function getPoolIndex(pool: readonly CompiledAvatar[]): PoolIndex {
  let index = poolIndexCache.get(pool);
  if (index) return index;

  const byId = new Map<string, CompiledAvatar>();
  const bySlug = new Map<string, CompiledAvatar>();
  const buckets: Partial<Record<AvatarPack, CompiledAvatar[]>> = {};
  const defaults: CompiledAvatar[] = [];

  for (let i = 0; i < pool.length; i++) {
    const entry = pool[i];
    const idLower = entry.id.toLowerCase();
    const slugLower = entry.slug.toLowerCase();
    byId.set(idLower, entry);
    if (!bySlug.has(slugLower)) bySlug.set(slugLower, entry);
    (buckets[entry.pack] ??= []).push(entry);
    if (isDefaultPack(entry.pack)) defaults.push(entry);
  }

  index = {
    byId,
    bySlug,
    byVariant: { ...buckets, all: defaults.length ? defaults : pool },
  };
  poolIndexCache.set(pool, index);
  return index;
}

function avatarChoices(pool: readonly CompiledAvatar[], index: PoolIndex, { variant, collection }: ResolveAvatarOptions) {
  if (collection === undefined) return index.byVariant[variant ?? "all"] ?? index.byVariant.all;
  // Opting into a collection unlocks every pack without reshuffling legacy names.
  const candidates = variant && variant !== "all" ? index.byVariant[variant] ?? pool : pool;
  return filterCollection(candidates, collection);
}

/** Reserve natural matches before allocating alternatives, so a collision
 * cannot displace an unrelated member later in the visible group. */
export function groupAvatarOverrides(
  pool: readonly CompiledAvatar[],
  members: readonly (Pick<AvatarBaseOptions, "name" | "variant" | "collection" | "avatar" | "colors"> & { src?: string | null })[],
  variant?: AvatarVariant,
  colors?: AvatarBaseOptions["colors"],
  collection?: AvatarCollection,
  // Keep the original faces when more members slide into an interactive group.
  initial?: readonly (string | undefined)[]
) {
  const used = new Set<string>();
  const key = ({ id, color }: ResolvedAvatar) => `${id}:${color.toLowerCase()}`;
  const matches = members.map((member, index) => {
    if (member.src) return;
    const options = {
      name: member.name, avatar: initial?.[index] ?? member.avatar, variant: member.variant ?? variant,
      collection: member.collection ?? collection, colors: member.colors ?? colors,
    };
    const face = resolveFromPool(pool, options);
    if (member.avatar || (initial && index < initial.length)) {
      used.add(key(face));
      return;
    }
    return { options, face };
  });

  const collisions = matches.map((match) => {
    if (!match || used.has(key(match.face))) return match;
    used.add(key(match.face));
  });

  return collisions.map((match, index) => {
    if (!match) return initial?.[index];
    const { options, face } = match;
    const choices = avatarChoices(pool, getPoolIndex(pool), options);
    const start = hashSeed(face.seed) % choices.length;
    for (let offset = 1; offset < choices.length; offset++) {
      const avatar = choices[(start + offset) % choices.length].id;
      const candidate = key(resolveFromPool(pool, { ...options, avatar }));
      if (!used.has(candidate)) {
        used.add(candidate);
        return avatar;
      }
    }
    // Exhausted the pack. Leave the original assignment in place.
  });
}

export function resolveFromPool(
  pool: readonly CompiledAvatar[],
  options: ResolveAvatarOptions = {}
): ResolvedAvatar {
  if (!pool.length) throw new Error("Winkfold avatar pool is empty.");
  const index = getPoolIndex(pool);
  const seed = options.name?.trim() || "Winkfold";
  const shape = resolveShape(options.shape, options.square);

  let item: CompiledAvatar | undefined;
  if (options.avatar) {
    // Preserve 2.5.0's first-match order for shared slugs. Full IDs select a specific pack.
    item = index.byId.get(options.avatar) ?? index.bySlug.get(options.avatar);
    if (!item) {
      const q = options.avatar.trim().toLowerCase();
      item = index.byId.get(q) ?? index.bySlug.get(q);
    }
  }
  if (!item) {
    const list = avatarChoices(pool, index, options);
    item = list[hashSeed(seed) % list.length] ?? list[0];
  }

  const palette = resolvePalette(options.colors);
  const paletteColor = sanitizeCssColor(palette ? palette[hashSeed(`${seed}::wf-color`) % palette.length] : undefined);
  const backdropColor = sanitizeCssColor(options.background);
  const season = resolveSeason(options.season);
  if (season) item = seasonalArt(item, season, Boolean(paletteColor));

  let color = paletteColor ?? item.defaultBg;
  let inkColor = item.defaultInk;
  if (item.framedBody) {
    if (paletteColor || season) inkColor = silhouetteInk(color);
    if (shape !== "auto" && backdropColor) inkColor = backdropColor;
  } else if (item.pack === "doodles") {
    inkColor = paletteColor ? pickContrastInk(paletteColor, item.defaultInk ?? "#22204F") : (item.defaultInk ?? "#22204F");
  } else if (item.pack === "blots") {
    color = backdropColor ?? color;
    inkColor = pickContrastInk(color, "#000000", "#FFFFFF");
  } else if (item.pack === "profiles" && paletteColor) {
    const lum = relativeLuminance(paletteColor);
    color = lum !== null && lum < 0.16 ? tintColor(paletteColor, 0.42) : paletteColor;
  } else if (item.pack === "bloom") {
    inkColor = paletteColor ? pickContrastInk(paletteColor, item.defaultInk) : undefined;
  } else if (item.pack === "stamps") {
    inkColor = season && !paletteColor ? item.defaultInk : pickStampInk(color);
  } else if (item.pack === "pixels") {
    inkColor = paletteColor ? pickContrastInk(paletteColor, item.defaultInk ?? "#221E28") : (item.defaultInk ?? "#221E28");
  }

  const viewBox = shape === "auto" ? item.viewBox
    : item.pack === "profiles" ? "8 8 104 104"
    : item.pack === "bloom" ? "10 10 108 108"
    : item.viewBox;

  return { id: item.id, slug: item.slug, pack: item.pack, name: item.name, seed, shape, color, inkColor, backdropColor, viewBox, item, ...(season && { season }) };
}

const centeredParts = "{R} [data-part]{transform-box:fill-box;transform-origin:center}";
const PACK_BASE_RULES: Record<AvatarPack, string> = {
  doodles: "{R} [data-part]{transform-box:fill-box}",
  bloom: "{R} [data-part]{transform-box:fill-box}",
  stamps: "{R} [data-part]{transform-box:fill-box}",
  blots: centeredParts,
  pixels: centeredParts,
  bauhaus: centeredParts,
  blocks: "{R} .m-el{transform-box:fill-box;transform-origin:center}",
  profiles: PROFILES_BASE_RULES,
};

const POP_KEYFRAME_BLOCKS = "@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.06,.94)}70%{transform:scale(.98,1.03)}100%{transform:scale(1)}}";
const POP_KEYFRAME_FACE = "@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.07,.93)}70%{transform:scale(.97,1.03)}100%{transform:scale(1)}}";
const STAMP_PRESS_KEYFRAMES =
  "@keyframes wf-st-press-open{0%,49%{opacity:0}50%,100%{opacity:1}}" +
  "@keyframes wf-st-press-closed{0%,49%{opacity:1}50%,100%{opacity:0}}" +
  "@keyframes wf-st-press-mouth{0%,20%{transform:translateY(0)}21%,57%{transform:translateY(4px)}58%,100%{transform:translateY(0)}}" +
  "@keyframes wf-st-press-ink{0%{opacity:.6}22%{opacity:.9}50%{opacity:1}78%{opacity:.78}100%{opacity:.6}}";

const stampsInteractiveCss = (sel: string) =>
  `${sel}[data-wf-interactive="true"] [data-part="gaze"]{transform:translate(var(--wf-gx,0px),var(--wf-gy,0px));transition:transform 85ms steps(2,end)}` +
  `@media (prefers-reduced-motion:no-preference){` +
  `${sel}[data-wf-interactive="true"]:is(:hover,:focus-visible) [data-part="hover-lift"]{transform:translateY(-2px);transition:transform 100ms steps(1,end)}` +
  `${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-eyes"]{animation:wf-st-press-open 280ms steps(1,end) both}` +
  `${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-lids"]{animation:wf-st-press-closed 280ms steps(1,end) both}` +
  `${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-mouth"]{animation:wf-st-press-mouth 280ms steps(1,end) both}` +
  `${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="halftone"]{animation:wf-st-press-ink 280ms linear both}}`;

const blocksInteractiveCss = (sel: string) =>
  `${sel}[data-wf-interactive="true"] .pupil-track{transform:translate(var(--wf-eye-x,0px),var(--wf-eye-y,0px));transition:transform 160ms cubic-bezier(.23,1,.32,1)}` +
  `${sel}[data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track{transition:transform 45ms linear}` +
  `${sel}[data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track>*{animation-play-state:paused!important}` +
  `${sel}[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}`;

const faceInteractiveCss = (sel: string) =>
  `${sel}[data-wf-interactive="true"] [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}` +
  `${sel}[data-wf-interactive="true"][data-wf-tracking="true"] [data-part="face"]{transition:transform 55ms linear}` +
  `${sel}[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}`;

const tiltInteractiveCss = (sel: string) => {
  const active = `${sel}[data-wf-interactive="true"]:not([data-wf-motion="off"])`;
  const tracking = `${active}[data-wf-tracking="true"]`;
  return `@media (prefers-reduced-motion:no-preference){` +
    `${active} [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}` +
    `${tracking} [data-part="face"]{transition:transform 55ms linear}` +
    `${active}[data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}}`;
};

const cssCache = new WeakMap<CompiledAvatar, { slots: (string | undefined)[]; profileCss?: string }>();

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
  if (entry?.slots[slot] !== undefined && (!hasProfileCss || entry.profileCss === profileReactionCss)) {
    return entry.slots[slot]!;
  }

  const rootSel = `[data-wf-id="${item.id}"]`;
  const parts: string[] = [];

  if (motion !== "off" || interactive || hasReaction) {
    parts.push(`:where(svg${rootSel}):focus{outline:none}`);
    const base = PACK_BASE_RULES[item.pack] + (item.baseRules ?? "");
    if (base) parts.push(base.replaceAll("{R}", rootSel));
  }

  if (motion === "always") {
    parts.push(item.animRules.replaceAll("{S}", `${rootSel}[data-wf-motion="always"]`), item.keyframes);
  } else if (motion === "auto" || motion === "hover") {
    const sel = motion === "auto"
      ? `${rootSel}[data-wf-motion="auto"]`
      : `${rootSel}[data-wf-motion="hover"]:is(:hover,:focus-visible,[data-wf-active="true"])`;
    parts.push(`@media (prefers-reduced-motion:no-preference){${item.animRules.replaceAll("{S}", sel)}${item.keyframes}}`);
  }

  if (interactive) {
    if (item.pack === "blocks") parts.push(blocksInteractiveCss(rootSel) + POP_KEYFRAME_BLOCKS);
    else if (item.pack === "doodles" || item.pack === "bloom") parts.push(faceInteractiveCss(rootSel) + POP_KEYFRAME_FACE);
    else if (item.pack === "stamps") parts.push(stampsInteractiveCss(rootSel) + STAMP_PRESS_KEYFRAMES);
    else if (usesTilt(item.pack) && motion !== "off") parts.push(tiltInteractiveCss(rootSel) + POP_KEYFRAME_BLOCKS);
  }

  if (item.pack === "profiles" && (interactive || hasReaction) && profileReactionCss) {
    parts.push(motion === "always" ? profileReactionCss : `@media (prefers-reduced-motion:no-preference){${profileReactionCss}}`);
  }

  const css = parts.join("");
  if (!entry) { entry = { slots: new Array(32) }; cssCache.set(item, entry); }
  if (hasProfileCss) entry.profileCss = profileReactionCss;
  entry.slots[slot] = css;
  return css;
}

const TOKEN_RE = /__(BLOB|BG|SKIN|INK|RX|CLIP|CLIP_SHAPE|ART_ID|FRAMED_FILL|HALFTONE|CONTOUR|RIM)__/g;
const TOKEN_IDS: Record<string, number> = { BLOB: 0, BG: 1, SKIN: 2, INK: 3, RX: 4, CLIP: 5, CLIP_SHAPE: 6, ART_ID: 7, FRAMED_FILL: 8, HALFTONE: 9, CONTOUR: 10, RIM: 11 };

function buildStampAutoPath(isSmall: boolean): string {
  const min = 4, max = 124, ch = isSmall ? 4 : 3, r = isSmall ? 7.2 : 6;
  const topX = isSmall ? [32, 64, 96] : [28, 52, 76, 100];
  const sideY = isSmall ? [44, 84] : [40, 64, 88];
  let d = `M${min + ch} ${min}`;
  for (const cx of topX) d += `L${+(cx - r).toFixed(1)} ${min}A${r} ${r} 0 0 0 ${+(cx + r).toFixed(1)} ${min}`;
  d += `L${max - ch} ${min}L${max} ${min + ch}`;
  for (const cy of sideY) d += `L${max} ${+(cy - r).toFixed(1)}A${r} ${r} 0 0 0 ${max} ${+(cy + r).toFixed(1)}`;
  d += `L${max} ${max - ch}L${max - ch} ${max}`;
  for (let i = topX.length - 1; i >= 0; i--) {
    const cx = topX[i];
    d += `L${+(cx + r).toFixed(1)} ${max}A${r} ${r} 0 0 0 ${+(cx - r).toFixed(1)} ${max}`;
  }
  d += `L${min + ch} ${max}L${min} ${max - ch}`;
  for (let i = sideY.length - 1; i >= 0; i--) {
    const cy = sideY[i];
    d += `L${min} ${+(cy + r).toFixed(1)}A${r} ${r} 0 0 0 ${min} ${+(cy - r).toFixed(1)}`;
  }
  return `${d}L${min} ${min + ch}Z`;
}

function buildStampCirclePath(isSmall: boolean): string {
  const cx = 64, cy = 64, R = 64;
  const rx = isSmall ? 7.8 : 6.4;
  const ry = isSmall ? 10.2 : 6.8;
  const dTheta = 2 * Math.asin(rx / (2 * R));
  const pt = (ang: number) => `${+(cx + R * Math.cos(ang)).toFixed(1)} ${+(cy + R * Math.sin(ang)).toFixed(1)}`;
  const angles = [66, 90, 114].map((deg) => (deg * Math.PI) / 180);
  let d = `M64 0`;
  for (const a of angles) d += `A${R} ${R} 0 0 1 ${pt(a - dTheta)}A${rx} ${ry} 0 0 0 ${pt(a + dTheta)}`;
  return `${d}A${R} ${R} 0 0 1 64 0Z`;
}

function buildStampBoxPath(rx: number, isSmall: boolean): string {
  const bxr = isSmall ? 7.8 : 6.4;
  const byr = isSmall ? 10.2 : 6.8;
  let d = rx > 0
    ? `M${rx} 0H${128 - rx}Q128 0 128 ${rx}V${128 - rx}Q128 128 ${128 - rx} 128`
    : `M0 0H128V128`;
  for (const bx of [88, 64, 40]) d += `L${+(bx + bxr).toFixed(1)} 128A${bxr} ${byr} 0 0 0 ${+(bx - bxr).toFixed(1)} 128`;
  return d + (rx > 0 ? `H${rx}Q0 128 0 ${128 - rx}V${rx}Q0 0 ${rx} 0Z` : `H0V0Z`);
}

const STAMP_PATHS: Record<`${AvatarShape}${"" | "24"}`, string> = {
  auto: buildStampAutoPath(false),
  auto24: buildStampAutoPath(true),
  circle: buildStampCirclePath(false),
  circle24: buildStampCirclePath(true),
  squircle: buildStampBoxPath(30, false),
  squircle24: buildStampBoxPath(30, true),
  square: buildStampBoxPath(0, false),
  square24: buildStampBoxPath(0, true),
};

// Only the last full-size print per stamp is retained, even with custom palettes.
const stampHalftones = new WeakMap<CompiledAvatar, { color: string; shape: AvatarShape; markup: string }>();

function stampRow(alpha: number, y: number, r: number, xs: number[]): string {
  if (alpha <= 0) return "";
  let d = "";
  for (const x of xs) d += `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  return `<path d="${d}" opacity="${alpha}"/>`;
}

function buildStampHalftone({ item, color, shape }: ResolvedAvatar): string {
  const cached = stampHalftones.get(item);
  if (cached && cached.color === color && cached.shape === shape) return cached.markup;

  const { shadeFill, peakAlpha } = solveStampHalftone(color);
  // Framing drops the two lower-left dots. The circle also trims the right edge.
  const circle = shape === "circle";
  const rows = stampRow(peakAlpha[0], 94, 1.5, [94, 104])
    + stampRow(peakAlpha[1], 102, 2, circle ? [79, 89, 99] : [79, 89, 99, 109])
    + stampRow(peakAlpha[2], 110, 2.5, shape === "auto" ? [74, 84, 94, 104] : circle ? [94] : [94, 104]);
  const markup = rows ? `<g data-part="halftone" fill="${shadeFill}" opacity="0.6">${rows}</g>` : "";
  stampHalftones.set(item, { color, shape, markup });
  return markup;
}

function collectUniqueKeyframes(raw: string, seen: Set<string>, out: string[]): void {
  let i = 0;
  while (i < raw.length) {
    const start = raw.indexOf("@keyframes", i);
    if (start === -1) break;
    const open = raw.indexOf("{", start);
    if (open === -1) break;
    let depth = 0, end = raw.length - 1;
    for (let j = open; j < raw.length; j++) {
      if (raw[j] === "{") depth++;
      else if (raw[j] === "}" && --depth === 0) { end = j; break; }
    }
    const block = raw.slice(start, end + 1);
    if (!seen.has(block)) {
      seen.add(block);
      out.push(block);
    }
    i = end + 1;
  }
}

interface CompiledTemplate { parts: string[]; tokens: number[] }
interface BodyVariants {
  base?: CompiledTemplate;
  framed?: CompiledTemplate;
  framedCircle?: CompiledTemplate;
  framedBox?: CompiledTemplate;
  bloomRecolored?: CompiledTemplate;
}

const bodyTemplateCache = new WeakMap<CompiledAvatar, BodyVariants>();
const BLOOM_STOP_RE = /stop-color="(#[\da-f]{6})"(?: stop-opacity="([\d.]+)")?/gi;

function compileTemplate(markup: string): CompiledTemplate {
  const parts: string[] = [];
  const tokens: number[] = [];
  let last = 0;
  TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(markup)) !== null) {
    parts.push(markup.slice(last, m.index));
    tokens.push(TOKEN_IDS[m[1]]);
    last = m.index + m[0].length;
  }
  parts.push(markup.slice(last));
  return { parts, tokens };
}

function recolorBloomStops(markup: string): string {
  return markup.replace(BLOOM_STOP_RE, (_, original: string, opacity?: string) => {
    const lightness = relativeLuminance(original) ?? 0.42;
    const stopOpacity = Number(opacity ?? 1) * (0.12 + 0.35 * Math.abs(lightness - 0.42));
    return `stop-color="${lightness >= 0.42 ? "#FFFFFF" : "#000000"}" stop-opacity="${+stopOpacity.toFixed(3)}"`;
  });
}

function getBodyTemplate({ item, shape, inkColor }: ResolvedAvatar, isBoxFramed: boolean): CompiledTemplate {
  let variants = bodyTemplateCache.get(item);
  if (!variants) bodyTemplateCache.set(item, variants = Object.create(null) as BodyVariants);
  if (item.framedBody && shape !== "auto") {
    return variants.framed ??= compileTemplate(item.framedBody);
  }
  if (item.pack === "bloom" && inkColor) {
    return variants.bloomRecolored ??= compileTemplate(recolorBloomStops(item.body));
  }
  const framed = item.pack === "profiles" && shape !== "auto";
  const hair = framed && isBoxFramed && item.framedHair;
  if (hair || (framed && item.hideHeadwearOnFramed)) {
    const key = hair ? "framedBox" : "framedCircle";
    if (variants[key]) return variants[key];
    let body = item.body;
    if (item.hideHeadwearOnFramed) body = body.replace(/<g data-layer="headwear">[\s\S]*?<\/g>/, "");
    if (hair) body = body.replace(/<g data-layer="hair">[\s\S]*?<\/g>/, `<g data-layer="hair">${hair}</g>`);
    return variants[key] = compileTemplate(body);
  }
  return variants.base ??= compileTemplate(item.body);
}

function renderTemplate(tpl: CompiledTemplate, values: readonly string[]): string {
  let out = tpl.parts[0];
  for (let i = 0; i < tpl.tokens.length; i++) out += values[tpl.tokens[i]] + tpl.parts[i + 1];
  return out;
}

export function buildAvatarStylesheet(
  pool: readonly CompiledAvatar[],
  options: AvatarStylesheetOptions = {}
): string {
  const motions = new Set<AvatarMotion>(options.motions ?? ["auto", "hover", "always"]);
  const interactive = options.interactive ?? true;
  const hasAlways = motions.has("always");
  const hasAuto = motions.has("auto");
  const hasHover = motions.has("hover");
  const wantsAnim = hasAlways || hasAuto || hasHover;

  const parts: string[] = [
    `winkfold-avatar{display:inline-block;line-height:0;vertical-align:middle}winkfold-avatar>svg{display:block}`,
    `:where(svg[data-wf-id]):focus{outline:none}`,
    `img[data-wf-image]{display:block;object-fit:cover;border-radius:9999px}` +
    `img[data-wf-image][data-wf-shape="square"]{border-radius:0}` +
    `img[data-wf-image][data-wf-shape="squircle"]{border-radius:24%}` +
    `svg[data-wf-photo]{display:block}svg[data-wf-photo] img{width:100%;height:100%}`,
  ];
  const animBlocks: string[] = [];
  const keyframes: string[] = [];
  const seenKeyframes = new Set<string>();
  const packs = new Set<AvatarPack>();

  for (const item of pool) {
    if (!packs.has(item.pack)) {
      const pr = PACK_BASE_RULES[item.pack].replaceAll("{R}", `[data-wf-pack="${item.pack}"]`);
      if (pr) parts.push(pr);
      packs.add(item.pack);
    }
    const rootSel = `[data-wf-id="${item.id}"]`;
    if (item.baseRules) parts.push(item.baseRules.replaceAll("{R}", rootSel));
    if (wantsAnim && item.keyframes) collectUniqueKeyframes(item.keyframes, seenKeyframes, keyframes);
    if (wantsAnim && item.animRules) {
      animBlocks.push(item.animRules.replaceAll("{S}", rootSel));
    }
  }

  if (keyframes.length) parts.push(keyframes.join(""));
  if (animBlocks.length) {
    const flat = animBlocks.join("");
    parts.push(hasAlways ? flat : `@media (prefers-reduced-motion:no-preference){${flat}}`);
    const paused: string[] = [
      '[data-wf-id][data-wf-motion="off"]',
      hasHover
        ? '[data-wf-id][data-wf-motion="hover"]:not(:hover,:focus-visible,[data-wf-active="true"])'
        : '[data-wf-id][data-wf-motion="hover"]',
    ];
    if (!hasAuto) paused.push('[data-wf-id][data-wf-motion="auto"]');
    if (!hasAlways) paused.push('[data-wf-id][data-wf-motion="always"]');
    parts.push(`${paused.map((s) => `${s} :is([data-part],.m-el,[data-pa-part],[data-dot])`).join(",")}{animation:none}`);
  }

  if (interactive) {
    parts.push(`[data-wf-interactive="true"]{cursor:pointer}`);
    parts.push(GROUP_MEMBER_STYLES);
    if (packs.has("blocks")) parts.push(blocksInteractiveCss('[data-wf-pack="blocks"]'));
    if (packs.has("doodles") || packs.has("bloom")) {
      const sel = packs.has("doodles") && packs.has("bloom")
        ? ':is([data-wf-pack="doodles"],[data-wf-pack="bloom"])'
        : packs.has("doodles") ? '[data-wf-pack="doodles"]' : '[data-wf-pack="bloom"]';
      parts.push(faceInteractiveCss(sel));
    }
    for (const pack of packs) {
      if (usesTilt(pack)) parts.push(tiltInteractiveCss(`[data-wf-pack="${pack}"]`));
    }
    if ([...packs].some(pack => pack !== "profiles" && pack !== "stamps")) parts.push(POP_KEYFRAME_BLOCKS);
    if (packs.has("stamps")) parts.push(stampsInteractiveCss('[data-wf-pack="stamps"]') + STAMP_PRESS_KEYFRAMES);
    if (packs.has("profiles") && options.profileReactionCss) {
      parts.push(
        hasAlways
          ? options.profileReactionCss
          : `@media (prefers-reduced-motion:no-preference){${options.profileReactionCss}}`
      );
    }
  }

  if (hasAlways && (hasAuto || hasHover || (interactive && packs.has("profiles") && options.profileReactionCss))) {
    parts.push(`@media (prefers-reduced-motion:reduce){[data-wf-id]:not([data-wf-motion="always"]) :is([data-part],.m-el,[data-pa-part],[data-dot]){animation:none!important}}`);
  }

  return parts.join("");
}

const wrapClip = (id: string, shapeEl: string, inner: string) =>
  `<defs><clipPath id="${id}">${shapeEl}</clipPath></defs><g clip-path="url(#${id})">${inner}</g>`;

export function buildAvatarSvg(
  pool: readonly CompiledAvatar[],
  options: AvatarBaseOptions = {},
  profileReactionCss?: string,
  embedStyles = true
): BuiltAvatarSvg {
  const resolved = resolveFromPool(pool, options);
  const { item, shape, color, inkColor, backdropColor, season } = resolved;
  const motion: AvatarMotion = options.motion ?? "auto";
  const interactive = Boolean(options.interactive);
  const reaction = item.pack === "profiles" ? (options.reaction ?? null) : null;
  const isBoxFramed = shape === "squircle" || shape === "square";

  const baseToken = options.idPrefix
    ? options.idPrefix.replace(ID_UNSAFE_RE, "")
    : `wf-${frameHash(resolved).toString(36)}`;
  const uniqueToken = season ? `${baseToken}-${season}` : baseToken;
  const frameClipId = `${uniqueToken}-frame`;

  const blobMarkup = item.pack === "doodles" && shape === "auto" && item.blobPath
    ? `<path fill="${color}" d="${item.blobPath}"/>`
    : "";

  let framedFill = isBoxFramed && item.framedFill ? item.framedFill : "";
  let stampHalftone = "";
  let stampContour = "";
  let rimFill = "";
  let clipShape = item.defaultClip ?? '<circle cx="60" cy="60" r="52"/>';
  if (item.pack === "profiles" && shape !== "auto") {
    if (item.clipTopY !== undefined) {
      if (isBoxFramed) clipShape = `<rect x="8" y="${item.clipTopY}" width="104" height="${+(112 - item.clipTopY).toFixed(2)}"/>`;
    } else if (shape === "squircle") clipShape = '<rect x="8" y="8" width="104" height="104" rx="25"/>';
    else if (shape === "square") clipShape = '<rect x="8" y="8" width="104" height="104"/>';
  } else if (item.pack === "bloom") {
    clipShape = shape === "circle" ? '<circle cx="64" cy="64" r="54"/>'
      : shape === "squircle" ? '<rect x="10" y="10" width="108" height="108" rx="26"/>'
      : shape === "square" ? '<rect x="10" y="10" width="108" height="108"/>'
      : (item.defaultClip ?? '<circle cx="64" cy="64" r="54"/>');
  } else if (item.pack === "pixels") {
    const [bx, by, bw, bh, cx, cy, r] = item.pixelHead ?? [24, 32, 112, 112, 80, 88, 56];
    framedFill = isBoxFramed
      ? `<rect x="${bx}" y="${by + bh - 8}" width="${bw}" height="8" fill="#000000" fill-opacity="0.14"/>`
      : (item.framedFill ?? "");
    clipShape = shape === "circle" ? `<circle cx="${cx}" cy="${cy}" r="${r}"/>`
      : shape === "squircle" ? `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="28"/>`
      : shape === "square" ? `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}"/>`
      : (item.defaultClip ?? `<circle cx="${cx}" cy="${cy}" r="${r}"/>`);
  } else if (item.framedBody && shape !== "auto") {
    // Offset the inset toward the light, leaving 4.5 units at the lower edge.
    clipShape = shape === "circle" ? '<circle cx="49.4" cy="47.9" r="47.6"/>'
      : `<rect x="1.8" y="0.3" width="95.2" height="95.2" rx="${shape === "square" ? 0 : 21.6}"/>`;
    const rim = silhouetteRim(inkColor ?? "#22204F");
    // Named and functional CSS inks can be shaded directly over the ink layer.
    rimFill = rim ? `fill="${rim}"` : 'fill="#000000" opacity="0.36"';
  } else if (item.pack === "stamps") {
    const isStampSmall = typeof options.size === "number" && options.size <= 28;
    const pathKey = `${shape}${isStampSmall ? "24" : ""}` as `${AvatarShape}${"" | "24"}`;
    clipShape = `<path id="${uniqueToken}-s" d="${STAMP_PATHS[pathKey]}"/>`;
    if (season) {
      stampContour = `<use href="#${uniqueToken}-s" fill="none" stroke="#222248" stroke-opacity="0.25" stroke-width="${isStampSmall ? 3 : 1.6}"/>`;
    } else {
      if (!isStampSmall) stampHalftone = buildStampHalftone(resolved);
      const bgLum = relativeLuminance(color);
      if (bgLum !== null && (bgLum > 0.78 || bgLum < 0.04)) {
        stampContour = `<use href="#${uniqueToken}-s" fill="none" stroke="${inkColor ?? item.defaultInk ?? "#141418"}" stroke-opacity="0.22" stroke-width="${isStampSmall ? 5 : 2}"/>`;
      }
    }
  }

  const body = renderTemplate(getBodyTemplate(resolved, isBoxFramed), [
    blobMarkup,
    color,
    color,
    inkColor ?? item.defaultInk ?? "#22204F",
    shape === "auto" ? "26" : "0",
    `${uniqueToken}-head`,
    clipShape,
    uniqueToken,
    framedFill,
    stampHalftone,
    stampContour,
    rimFill,
  ]);

  let innerMarkup = body;
  if (item.pack === "doodles") {
    if (shape === "auto") {
      if (backdropColor) innerMarkup = `<circle cx="50" cy="50" r="50" fill="${backdropColor}"/><g transform="translate(7 7) scale(0.86)">${body}</g>`;
    } else {
      const shapeEl = shape === "circle" ? '<circle cx="50" cy="50" r="50"/>' : shape === "squircle" ? '<rect x="0" y="0" width="100" height="100" rx="24"/>' : '<rect x="0" y="0" width="100" height="100"/>';
      innerMarkup = wrapClip(frameClipId, shapeEl, `<rect x="0" y="0" width="100" height="100" fill="${color}"/><g transform="translate(-5 -5) scale(1.1)">${body}</g>`);
    }
  } else if (item.pack === "blocks" && (shape === "circle" || shape === "squircle")) {
    innerMarkup = wrapClip(frameClipId, shape === "circle" ? '<circle cx="100" cy="100" r="100"/>' : '<rect x="0" y="0" width="200" height="200" rx="48"/>', body);
  } else if (item.pack === "profiles") {
    if (shape === "auto") {
      if (backdropColor) innerMarkup = `<circle cx="60" cy="60" r="56" fill="${backdropColor}"/>${body}`;
    } else {
      const shapeEl = shape === "circle" ? '<circle cx="60" cy="60" r="52"/>' : shape === "squircle" ? '<rect x="8" y="8" width="104" height="104" rx="25"/>' : '<rect x="8" y="8" width="104" height="104"/>';
      const fill = backdropColor || item.topFill;
      innerMarkup = wrapClip(frameClipId, shapeEl, `${fill ? `<rect x="8" y="8" width="104" height="104" fill="${fill}"/>` : ""}${body}${item.framedOverlay ?? ""}`);
    }
  } else if (item.pack === "bloom" && backdropColor) {
    innerMarkup = shape === "auto"
      ? `<circle cx="64" cy="64" r="64" fill="${backdropColor}"/>${body}`
      : wrapClip(frameClipId, clipShape, `<rect x="10" y="10" width="108" height="108" fill="${backdropColor}"/>${body}`);
  } else if (item.pack === "stamps" && backdropColor) {
    if (shape === "auto") {
      innerMarkup = `<rect width="128" height="128" fill="${backdropColor}"/>${body}`;
    } else {
      const frameShape = shape === "circle" ? '<circle cx="64" cy="64" r="64"/>'
        : shape === "squircle" ? '<rect width="128" height="128" rx="30"/>'
        : '<rect width="128" height="128"/>';
      innerMarkup = wrapClip(frameClipId, frameShape, `<rect width="128" height="128" fill="${backdropColor}"/>${body}`);
    }
  } else if (item.pack === "blots") {
    const frame = isBoxFramed
      ? `<rect width="100" height="100" rx="${shape === "square" ? 0 : 24}" fill="${color}"/>`
      : `<circle cx="50" cy="50" r="50" fill="${color}"/>`;
    innerMarkup = frame + body;
  } else if (item.framedBody) {
    if (shape === "auto") {
      if (backdropColor) innerMarkup = `<circle cx="50" cy="50" r="50" fill="${backdropColor}"/><g transform="translate(10 10) scale(0.8)">${body}</g>`;
    } else {
      const frame = shape === "circle" ? '<circle cx="50" cy="50" r="50"/>'
        : `<rect width="100" height="100" rx="${shape === "square" ? 0 : 24}"/>`;
      innerMarkup = wrapClip(frameClipId, frame, body);
    }
  } else if (item.pack === "pixels" && backdropColor) {
    const bgEl = shape === "squircle" ? `<rect width="160" height="160" rx="38" fill="${backdropColor}"/>`
      : shape === "square" ? `<rect width="160" height="160" fill="${backdropColor}"/>`
      : `<circle cx="80" cy="80" r="80" fill="${backdropColor}"/>`;
    innerMarkup = `${bgEl}${body}`;
  }

  const dataAttributes: Record<string, string> = {
    "data-wf-id": item.id,
    "data-wf-pack": item.pack,
    "data-wf-motion": motion,
    "data-wf-shape": shape,
  };
  if (season) dataAttributes["data-wf-season"] = season;
  if (interactive) dataAttributes["data-wf-interactive"] = "true";
  if (reaction) dataAttributes["data-pa-reaction"] = reaction;

  const titleText = typeof options.title === "string"
    ? options.title.trim() || undefined
    : options.title === true ? options.name?.trim() || item.name : undefined;

  return {
    resolved,
    viewBox: resolved.viewBox,
    rootClass: item.rootClass,
    dataAttributes,
    css: embedStyles ? buildAvatarCss(item, motion, interactive, reaction, profileReactionCss) : "",
    innerMarkup,
    titleText,
  };
}

export function serializeBuiltSvg(built: BuiltAvatarSvg, size: number | string = 40, nonce?: string): string {
  const sizeAttr = typeof size === "number" ? String(size) : escapeXml(String(size));
  const title = built.titleText ? escapeXml(built.titleText) : "";
  const titleAttr = title ? ` role="img" aria-label="${title}"` : ' aria-hidden="true"';
  const classAttr = built.rootClass ? ` class="${built.rootClass}"` : "";
  let dataStr = "";
  for (const [k, v] of Object.entries(built.dataAttributes)) dataStr += ` ${k}="${escapeXml(v)}"`;
  const titleTag = title ? `<title>${title}</title>` : "";
  const nonceAttr = nonce ? ` nonce="${escapeXml(nonce)}"` : "";
  const styleTag = built.css ? `<style${nonceAttr}>${built.css}</style>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${built.viewBox}" width="${sizeAttr}" height="${sizeAttr}" fill="none"${titleAttr}${classAttr}${dataStr}>${titleTag}${styleTag}${built.innerMarkup}</svg>`;
}

export function renderSvgFromPool(
  pool: readonly CompiledAvatar[],
  options: RenderAvatarSvgOptions = {},
  profileReactionCss?: string
): string {
  return serializeBuiltSvg(
    buildAvatarSvg(pool, options, profileReactionCss, options.embedStyles ?? true),
    options.size,
    options.nonce
  );
}

export function toSvgDataUri(svgMarkup: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

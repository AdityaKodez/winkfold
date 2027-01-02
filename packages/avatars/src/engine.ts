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

export const SQUIRCLE_CORNER_STYLE =
  `@supports (corner-shape:squircle){[data-wf-shape="squircle"]{border-radius:50%!important;corner-shape:squircle}}`;

export const GROUP_MEMBER_STYLES =
  SQUIRCLE_CORNER_STYLE +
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
  } else if (isPlant(pack)) {
    el.style.setProperty("--wf-shift-x", `${(nx * 1.5).toFixed(2)}px`);
    el.style.setProperty("--wf-shift-y", `${(ny * 1.5).toFixed(2)}px`);
    el.style.setProperty("--wf-tilt", `${(nx * 6).toFixed(2)}deg`);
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
  let i = 0;
  for (; i + 1 < input.length; i += 2) {
    hash = Math.imul(hash ^ input.charCodeAt(i), FNV_PRIME);
    hash = Math.imul(hash ^ input.charCodeAt(i + 1), FNV_PRIME);
  }
  if (i < input.length) hash = Math.imul(hash ^ input.charCodeAt(i), FNV_PRIME);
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

const frameIdHashes = new WeakMap<CompiledAvatar, { id: string; hash: number }>();

function frameHash({ item, seed, shape, color }: ResolvedAvatar): number {
  const id = item.id;
  let prefix = frameIdHashes.get(item);
  if (!prefix || prefix.id !== id) {
    prefix = { id, hash: hashSeed(`${id}`) };
    frameIdHashes.set(item, prefix);
  }
  const face = hashField(prefix.hash, seed);
  return hashField(hashField(face, shape), color);
}

const SAFE_COLOR_RE = /^(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\([^<>;\"']+\)|[a-zA-Z]{3,24})$/;
/** XML 1.0 forbids these C0 controls and noncharacters (tab/LF/CR remain valid). */
const XML_INVALID_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const XML_ESCAPE_RE = /[&<>"'\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const XML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const ID_UNSAFE_RE = /[^a-zA-Z0-9_-]/g;

export function sanitizeCssColor(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const n = normalizeColor(color);
  return SAFE_COLOR_RE.test(n) ? n : undefined;
}

export const stripXmlInvalid = (value: string): string => value.replace(XML_INVALID_RE, "");

export const escapeXml = (value: string): string =>
  XML_ESCAPE_RE.test(value) ? value.replace(XML_ESCAPE_RE, (ch) => XML_ENTITIES[ch] ?? "") : value;

export function resolveShape(shape?: AvatarShape, square?: boolean): AvatarShape {
  return shape ?? (square === true ? "square" : square === false ? "circle" : "auto");
}

const usesTilt = (pack: AvatarPack) => pack === "pixels" || pack === "blots" || pack === "bauhaus" || pack === "orcs";

interface PoolIndex {
  byId: Map<string, CompiledAvatar>;
  byVariant: Partial<Record<AvatarVariant, readonly CompiledAvatar[]>> & { all: readonly CompiledAvatar[] };
}

const poolIndexCache = new WeakMap<readonly CompiledAvatar[], PoolIndex>();

/** Packs whose artwork stays the same all year. */
export const isSeasonless = (pack: string): boolean => pack === "planets" || pack === "orcs" || isPlant(pack);

/** Petals and Fruits are painted without a backdrop and share their pointer and tap motion. */
const isPlant = (pack: string): boolean => pack === "petals" || pack === "fruits";

export function isDefaultPack(pack: string): boolean {
  return pack === "doodles" || pack === "blocks" || pack === "profiles";
}

function getPoolIndex(pool: readonly CompiledAvatar[]): PoolIndex {
  let index = poolIndexCache.get(pool);
  if (index) return index;

  const byId = new Map<string, CompiledAvatar>();
  const buckets: Partial<Record<AvatarPack, CompiledAvatar[]>> = {};
  const defaults: CompiledAvatar[] = [];

  for (let i = 0; i < pool.length; i++) {
    const entry = pool[i];
    // Full IDs contain a slash. Bare slugs retain the first match in catalog order.
    const slug = entry.slug.toLowerCase();
    byId.set(entry.id.toLowerCase(), entry);
    if (!byId.has(slug)) byId.set(slug, entry);
    (buckets[entry.pack] ??= []).push(entry);
    if (isDefaultPack(entry.pack)) defaults.push(entry);
  }

  index = {
    byId,
    byVariant: { ...buckets, all: defaults.length ? defaults : pool },
  };
  poolIndexCache.set(pool, index);
  return index;
}

/** Reserve natural matches before allocating alternatives, so a collision
 * cannot displace an unrelated member later in the visible group. */
export function groupAvatarOverrides(
  pool: readonly CompiledAvatar[],
  members: readonly (Pick<AvatarBaseOptions, "name" | "variant" | "avatar" | "colors"> & { src?: string | null })[],
  variant?: AvatarVariant,
  colors?: AvatarBaseOptions["colors"],
  // Keep the original faces when more members slide into an interactive group.
  initial?: readonly (string | undefined)[]
) {
  const used = new Set<string>();
  const key = ({ id, color }: ResolvedAvatar) => `${id}:${color.toLowerCase()}`;
  const matches = members.map((member, index) => {
    if (member.src) return;
    const options = { name: member.name, avatar: initial?.[index] ?? member.avatar, variant: member.variant ?? variant, colors: member.colors ?? colors };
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
    const variants = getPoolIndex(pool).byVariant;
    const choices = variants[options.variant ?? "all"] ?? variants.all;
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
  options: Pick<AvatarBaseOptions, "name" | "variant" | "avatar" | "colors" | "season" | "shape" | "square" | "background"> = {}
): ResolvedAvatar {
  if (!pool.length) throw new Error("Winkfold avatar pool is empty.");
  const index = getPoolIndex(pool);
  const seed = options.name?.trim() || "Winkfold";
  const shape = resolveShape(options.shape, options.square);

  let item: CompiledAvatar | undefined;
  if (options.avatar) {
    const q = options.avatar.trim().toLowerCase();
    item = index.byId.get(q);
  }
  if (!item) {
    const list = index.byVariant[options.variant ?? "all"] ?? index.byVariant.all;
    item = list[hashSeed(seed) % list.length] ?? list[0];
  }

  const palette = resolvePalette(options.colors);
  const paletteColor = sanitizeCssColor(palette ? palette[hashSeed(`${seed}::wf-color`) % palette.length] : undefined);
  const backdropColor = sanitizeCssColor(options.background);
  const season = isSeasonless(item.pack) ? undefined : resolveSeason(options.season);
  if (season) item = seasonalArt(item, season, Boolean(paletteColor));

  let color = paletteColor ?? item.defaultBg;
  let inkColor = isSeasonless(item.pack) && !item.framedBody ? paletteColor : item.defaultInk;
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
  orcs: centeredParts,
  planets: "",
  petals: "",
  fruits: "{R}{contain:layout style}",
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

const faceInteractiveCss = (sel: string, tilt = false) => {
  const active = `${sel}[data-wf-interactive="true"]${tilt ? ':not([data-wf-motion="off"])' : ""}`;
  const rules =
    `${active} [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}` +
    `${active}[data-wf-tracking="true"] [data-part="face"]{transition:transform 55ms linear}` +
    `${active}[data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}`;
  return tilt ? `@media (prefers-reduced-motion:no-preference){${rules}}` : rules;
};

// The stamens stand above the petals, so they travel further as the flower leans.
const petalsInteractiveCss = (sel: string) => {
  const active = `${sel}[data-wf-interactive="true"]:not([data-wf-motion="off"])`;
  return `@media (prefers-reduced-motion:no-preference){` +
    `${active} [data-part="face"]{transform-origin:50px 50px;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg))}` +
    `${active} [data-part="lean"]{transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px))}` +
    `${active} :is([data-part="face"],[data-part="lean"]){transition:transform 260ms cubic-bezier(.23,1,.32,1)}` +
    `${active}[data-wf-tracking="true"] :is([data-part="face"],[data-part="lean"]){transition:transform 70ms linear}` +
    `${active}[data-wf-pop="true"] [data-part="face"]{animation:wf-petals-open 620ms cubic-bezier(.23,1,.32,1)}}`;
};
const PETALS_OPEN_KEYFRAMES = "@keyframes wf-petals-open{0%{transform:scale(1)}26%{transform:scale(.86) rotate(-16deg)}66%{transform:scale(1.03) rotate(4deg)}100%{transform:scale(1)}}";

// A clicked orc widens its eyes and flashes its tusks.
const orcsRoarCss = (sel: string) =>
  `@media (prefers-reduced-motion:no-preference){${sel}[data-wf-interactive="true"][data-wf-pop="true"]:not([data-wf-motion="off"]) :is([data-part="tusks"],[data-part="eyes"]){animation:wf-orcs-roar 280ms}}` +
  "@keyframes wf-orcs-roar{40%{transform:scale(1.15)}}";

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

  if (motion === "always" || motion === "auto" || motion === "hover") {
    const hover = motion === "hover" ? ':is(:hover,:focus-visible,[data-wf-active="true"])' : "";
    const rules = item.animRules.replaceAll("{S}", `${rootSel}[data-wf-motion="${motion}"]${hover}`) + item.keyframes;
    parts.push(motion === "always" ? rules : `@media (prefers-reduced-motion:no-preference){${rules}}`);
  }

  if (interactive) {
    if (item.pack === "blocks") parts.push(blocksInteractiveCss(rootSel) + POP_KEYFRAME_BLOCKS);
    else if (item.pack === "doodles" || item.pack === "bloom") parts.push(faceInteractiveCss(rootSel) + POP_KEYFRAME_FACE);
    else if (item.pack === "stamps") parts.push(stampsInteractiveCss(rootSel) + STAMP_PRESS_KEYFRAMES);
    else if (isPlant(item.pack)) parts.push(petalsInteractiveCss(rootSel) + PETALS_OPEN_KEYFRAMES);
    else if (usesTilt(item.pack) && motion !== "off") parts.push(faceInteractiveCss(rootSel, true) + POP_KEYFRAME_BLOCKS + (item.pack === "orcs" ? orcsRoarCss(rootSel) : ""));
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

// Order matches the values passed to renderTemplate. Resolve indices once per template.
const TOKENS = ["BLOB", "BG", "SKIN", "INK", "RX", "CLIP", "CLIP_SHAPE", "ART_ID", "FRAMED_FILL", "HALFTONE", "CONTOUR", "RIM", "TINT"];
const TOKEN_RE = new RegExp(`__(${TOKENS.join("|")})__`, "g");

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

// 8-segment cubic Bezier superellipse (|x|^4 + |y|^4 = 1), zero overshoot, max radial error ~0.08%.
const sqR = (n: number) => +n.toFixed(1);

function squirclePathD(x: number, y: number, w: number, h: number): string {
  const rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
  let d = `M${sqR(cx)} ${sqR(y)}`;
  for (let i = 0; i < 4; i++) {
    const c = (i + 1 & 1) * (1 - i), s = (i & 1) * (2 - i);
    const p = (u: number, v: number) => `${sqR(cx + (u * c - v * s) * rx)} ${sqR(cy + (u * s + v * c) * ry)}`;
    d += `C${p(0.438, -1)} ${p(0.682, -1)} ${p(0.841, -0.841)}C${p(1, -0.682)} ${p(1, -0.438)} ${p(1, 0)}`;
  }
  return d + "Z";
}

const squirclePaths: Record<string, string> = {};
const squirclePathEl = (x: number, y: number, w: number, h: number, fill?: string) => {
  const key = `${x},${y},${w},${h}`;
  const d = squirclePaths[key] ??= squirclePathD(x, y, w, h);
  return `<path d="${d}"${fill ? ` fill="${fill}"` : ""}/>`;
};

function buildStampBoxPath(isSmall: boolean): string {
  const bxr = isSmall ? 7.8 : 6.4;
  const byr = isSmall ? 10.2 : 6.8;
  let d = `M0 0H128V128`;
  for (const bx of [88, 64, 40]) d += `L${+(bx + bxr).toFixed(1)} 128A${bxr} ${byr} 0 0 0 ${+(bx - bxr).toFixed(1)} 128`;
  return d + `H0V0Z`;
}

// Stamp squircle: the 128x128 squircle outline with the three bottom perforations seated on its lower curve.
function buildStampSquirclePath(small: boolean): string {
  const w = small ? 7.8 : 6.4, h = small ? 10.2 : 6.8;
  const bite = (x: number, y1: number, y2: number) => `${x + w} ${y1}A${w} ${h} 0 0 0 ${x - w} ${y2}`;
  const o = squirclePathD(0, 0, 128, 128);
  const right = small ? "C112.4 123.3 105.4 125.8 " : "C112.1 123.5 104.7 126 ";
  const left = small ? "C22.6 125.8 15.6 123.3 10.2 117.8" : "C23.3 126 15.9 123.5 10.2 117.8";
  return o.slice(0, 81) + right + `${bite(88, small ? 127 : 127.2, 127.9)}L${bite(64, 128, 128)}L${bite(40, 127.9, small ? 127 : 127.2)}` + left + o.slice(132);
}

const stampPaths: Record<string, string> = {};
function stampPath(shape: AvatarShape, small: boolean): string {
  const key = `${shape}${small ? "24" : ""}`;
  return stampPaths[key] ??= shape === "auto" ? buildStampAutoPath(small)
    : shape === "circle" ? buildStampCirclePath(small)
    : shape === "squircle" ? buildStampSquirclePath(small)
    : buildStampBoxPath(small);
}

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

let parsedKeyframes: WeakMap<CompiledAvatar, { raw: string; blocks: string[] }> | undefined;

function parseKeyframes(raw: string): string[] {
  const blocks: string[] = [];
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
    blocks.push(raw.slice(start, end + 1));
    i = end + 1;
  }
  return blocks;
}

function collectUniqueKeyframes(item: CompiledAvatar, raw: string, seen: Set<string>, out: string[]): void {
  const cache = parsedKeyframes ??= new WeakMap();
  let parsed = cache.get(item);
  if (!parsed || parsed.raw !== raw) {
    parsed = { raw, blocks: parseKeyframes(raw) };
    cache.set(item, parsed);
  }
  for (const block of parsed.blocks) {
    if (!seen.has(block)) {
      seen.add(block);
      out.push(block);
    }
  }
}

interface CompiledTemplate { parts: string[]; tokens: number[] }
interface BodyVariants {
  base?: CompiledTemplate;
  framed?: CompiledTemplate;
  framedCircle?: CompiledTemplate;
  framedBox?: CompiledTemplate;
  collars?: Record<string, CompiledTemplate>;
  bloomRecolored?: CompiledTemplate;
}

// Painted frame petals stay sharp up to this size on a 2x screen.
const isSmall = (size?: number | string) => Number(size) <= 64;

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
    tokens.push(TOKENS.indexOf(m[1]));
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

function getBodyTemplate({ item, shape, inkColor }: ResolvedAvatar, isBoxFramed: boolean, size?: number | string): CompiledTemplate {
  let variants = bodyTemplateCache.get(item);
  if (!variants) bodyTemplateCache.set(item, variants = Object.create(null) as BodyVariants);
  if (item.shapes) {
    // The skin follows the edge of each shape, so every shape has its own painting.
    // Without a tint the filter token compiles to "none", so the painting renders untouched.
    const key = inkColor ? `${shape}-t` : shape;
    const art = shape === "auto" ? item.body : inkColor ? `<g filter="__TINT__">${item.shapes[shape]}</g>` : item.shapes[shape];
    return (variants.collars ??= {})[key] ??= compileTemplate((inkColor ? item.framedFill : "") + art);
  }
  if (shape === "auto") {
    return item.pack === "bloom" && inkColor
      ? variants.bloomRecolored ??= compileTemplate(recolorBloomStops(item.body))
      : variants.base ??= compileTemplate(item.body);
  }
  if (item.collars) {
    const petals = isSmall(size) ? "painted" : "drawn";
    // More petals fill the shape behind the flower. They stay put while it sways.
    return (variants.collars ??= {})[`${shape}-${petals}`] ??= compileTemplate(
      `${item.framePetals![petals]}${item.framedFill}${item.collars[shape]}<g transform="translate(50 50) scale(${isBoxFramed ? 0.8 : 0.78}) translate(-50 -50)">${item.body}</g>`
    );
  }
  if (item.framedBody) {
    return variants.framed ??= compileTemplate(item.framedBody);
  }
  if (item.pack === "bloom" && inkColor) {
    return variants.bloomRecolored ??= compileTemplate(recolorBloomStops(item.body));
  }
  const framed = item.pack === "profiles";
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
    SQUIRCLE_CORNER_STYLE +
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
    if (wantsAnim && item.keyframes) collectUniqueKeyframes(item, item.keyframes, seenKeyframes, keyframes);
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
      if (usesTilt(pack)) parts.push(faceInteractiveCss(`[data-wf-pack="${pack}"]`, true));
    }
    if ([...packs].some(pack => pack !== "profiles" && pack !== "stamps" && !isPlant(pack))) parts.push(POP_KEYFRAME_BLOCKS);
    for (const pack of ["petals", "fruits"] as const) {
      if (packs.has(pack)) parts.push(petalsInteractiveCss(`[data-wf-pack="${pack}"]`));
    }
    if (packs.has("orcs")) parts.push(orcsRoarCss('[data-wf-pack="orcs"]'));
    if (packs.has("petals") || packs.has("fruits")) parts.push(PETALS_OPEN_KEYFRAMES);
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

function frameElement(shape: AvatarShape, size: number, fill?: string) {
  if (shape === "squircle") return squirclePathEl(0, 0, size, size, fill);
  const r = size / 2;
  const frame = shape === "square" ? `<rect width="${size}" height="${size}"` : `<circle cx="${r}" cy="${r}" r="${r}"`;
  return frame + (fill ? ` fill="${fill}"/>` : "/>");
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

  const idPrefix = options.idPrefix;
  const baseToken = idPrefix
    ? ID_UNSAFE_RE.test(idPrefix) ? idPrefix.replace(ID_UNSAFE_RE, "") : idPrefix
    // Both petal versions may sit on one page, so their shared IDs must not collide.
    : `wf-${frameHash(resolved).toString(36)}${item.framePetals && isSmall(options.size) ? "-s" : ""}`;
  const uniqueToken = season ? `${baseToken}-${season}` : baseToken;
  const frameClipId = `${uniqueToken}-frame`;

  const blobMarkup = item.pack === "doodles" && shape === "auto" && item.blobPath
    ? `<path fill="${color}" d="${item.blobPath}"/>`
    : "";

  // A palette color re-dyes these textures. Without one they keep their own pigments.
  const tinted = isSeasonless(item.pack) && inkColor;
  let framedFill = isBoxFramed && item.framedFill ? item.framedFill : "";
  let stampHalftone = "";
  let stampContour = "";
  let rimFill = "";
  let clipShape = item.defaultClip ?? '<circle cx="60" cy="60" r="52"/>';
  if (item.pack === "planets") {
    clipShape = frameElement(shape, 100);
  } else if (item.pack === "profiles" && shape !== "auto") {
    if (item.clipTopY !== undefined) {
      if (isBoxFramed) clipShape = `<rect x="8" y="${item.clipTopY}" width="104" height="${+(112 - item.clipTopY).toFixed(2)}"/>`;
    } else if (shape === "squircle") clipShape = squirclePathEl(8, 8, 104, 104);
    else if (shape === "square") clipShape = '<rect x="8" y="8" width="104" height="104"/>';
  } else if (item.pack === "bloom") {
    clipShape = shape === "circle" ? '<circle cx="64" cy="64" r="54"/>'
      : shape === "squircle" ? squirclePathEl(10, 10, 108, 108)
      : shape === "square" ? '<rect x="10" y="10" width="108" height="108"/>'
      : (item.defaultClip ?? '<circle cx="64" cy="64" r="54"/>');
  } else if (item.pack === "pixels") {
    const [bx, by, bw, bh, cx, cy, r] = item.pixelHead ?? [24, 32, 112, 112, 80, 88, 56];
    framedFill = isBoxFramed
      ? `<rect x="${bx}" y="${by + bh - 8}" width="${bw}" height="8" fill="#000000" fill-opacity="0.14"/>`
      : (item.framedFill ?? "");
    clipShape = shape === "circle" ? `<circle cx="${cx}" cy="${cy}" r="${r}"/>`
      : shape === "squircle" ? squirclePathEl(bx, by, bw, bh)
      : shape === "square" ? `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}"/>`
      : (item.defaultClip ?? `<circle cx="${cx}" cy="${cy}" r="${r}"/>`);
  } else if (item.framedBody && shape !== "auto") {
    // Offset the inset toward the light, leaving 4.5 units at the lower edge.
    clipShape = shape === "circle" ? '<circle cx="49.4" cy="47.9" r="47.6"/>'
      : shape === "squircle" ? squirclePathEl(1.8, 0.3, 95.2, 95.2)
      : '<rect x="1.8" y="0.3" width="95.2" height="95.2"/>';
    const rim = silhouetteRim(inkColor ?? "#22204F");
    // Named and functional CSS inks can be shaded directly over the ink layer.
    rimFill = rim ? `fill="${rim}"` : 'fill="#000000" opacity="0.36"';
  } else if (item.pack === "stamps") {
    const isStampSmall = typeof options.size === "number" && options.size <= 28;
    clipShape = `<path id="${uniqueToken}-s" d="${stampPath(shape, isStampSmall)}"/>`;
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

  const body = renderTemplate(getBodyTemplate(resolved, isBoxFramed, options.size), [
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
    tinted ? `url(#${uniqueToken}-color)` : "none",
  ]);

  let innerMarkup = body;
  // Square fruit art already fills the clipping viewport exactly, so a clipPath only adds raster work.
  if (item.shapes && shape !== "auto" && shape !== "square") innerMarkup = wrapClip(frameClipId, frameElement(shape, 100), body);
  if (isPlant(item.pack) && backdropColor) {
    innerMarkup = frameElement(shape, 100, backdropColor) + (shape === "auto" ? `<g transform="translate(50 50) scale(0.88) translate(-50 -50)">${innerMarkup}</g>` : innerMarkup);
  }
  if (item.pack === "doodles") {
    if (shape === "auto") {
      if (backdropColor) innerMarkup = frameElement(shape, 100, backdropColor) + `<g transform="translate(7 7) scale(0.86)">${body}</g>`;
    } else {
      const shapeEl = frameElement(shape, 100);
      innerMarkup = wrapClip(frameClipId, shapeEl, `<rect x="0" y="0" width="100" height="100" fill="${color}"/><g transform="translate(-5 -5) scale(1.1)">${body}</g>`);
    }
  } else if (item.pack === "blocks" && (shape === "circle" || shape === "squircle")) {
    innerMarkup = wrapClip(frameClipId, frameElement(shape, 200), body);
  } else if (item.pack === "profiles") {
    if (shape === "auto") {
      if (backdropColor) innerMarkup = `<circle cx="60" cy="60" r="56" fill="${backdropColor}"/>${body}`;
    } else {
      const shapeEl = shape === "circle" ? '<circle cx="60" cy="60" r="52"/>' : shape === "squircle" ? squirclePathEl(8, 8, 104, 104) : '<rect x="8" y="8" width="104" height="104"/>';
      const fill = backdropColor || item.topFill;
      innerMarkup = wrapClip(frameClipId, shapeEl, `${fill ? `<rect x="8" y="8" width="104" height="104" fill="${fill}"/>` : ""}${body}${item.framedOverlay ?? ""}`);
    }
  } else if (item.pack === "bloom" && backdropColor) {
    innerMarkup = shape === "auto"
      ? frameElement(shape, 128, backdropColor) + body
      : wrapClip(frameClipId, clipShape, `<rect x="10" y="10" width="108" height="108" fill="${backdropColor}"/>${body}`);
  } else if (item.pack === "stamps" && backdropColor) {
    const stamp = frameElement("square", 128, backdropColor) + body;
    innerMarkup = shape === "auto" ? stamp : wrapClip(frameClipId, frameElement(shape, 128), stamp);
  } else if (item.pack === "blots") {
    innerMarkup = frameElement(shape, 100, color) + body;
  } else if (item.framedBody) {
    if (shape === "auto") {
      if (backdropColor) innerMarkup = frameElement(shape, 100, backdropColor) + `<g transform="translate(10 10) scale(0.8)">${body}</g>`;
    } else {
      innerMarkup = wrapClip(frameClipId, frameElement(shape, 100), body);
    }
  } else if (item.pack === "pixels" && backdropColor) {
    innerMarkup = frameElement(shape, 160, backdropColor) + body;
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
    ? stripXmlInvalid(options.title).trim() || undefined
    : options.title === true ? stripXmlInvalid(options.name ?? "").trim() || item.name : undefined;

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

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
  /** Custom or built-in palette. Bloom retains its painted colors. */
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

export function sanitizeCssColor(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const normalized = normalizeColor(color);
  return SAFE_COLOR_RE.test(normalized) ? normalized : undefined;
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeIdToken(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

export function resolveShape(shape?: AvatarShape, square?: boolean): AvatarShape {
  if (shape) return shape;
  if (square === true) return "square";
  if (square === false) return "circle";
  return "auto";
}

function resolveProfileSkinColor(paletteColor: string): string {
  const lum = relativeLuminance(paletteColor);
  if (lum !== null && lum < 0.16) {
    return tintColor(paletteColor, 0.42);
  }
  return paletteColor;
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

  const seed = options.name?.trim() || "Winkfold";
  const shape = resolveShape(options.shape, options.square);

  let item: CompiledAvatar | undefined;
  if (options.avatar) {
    const query = options.avatar.trim().toLowerCase();
    item =
      pool.find((entry) => entry.id.toLowerCase() === query) ??
      pool.find((entry) => entry.slug.toLowerCase() === query);
  }

  if (!item) {
    const filtered =
      options.variant && options.variant !== "all"
        ? pool.filter((entry) => entry.pack === options.variant)
        // Bloom is opt-in so existing seeds keep their original avatar.
        : pool.filter((entry) => entry.pack !== "bloom");
    const candidates = filtered.length > 0 ? filtered : pool;
    const index = hashSeed(seed) % candidates.length;
    item = candidates[index] ?? candidates[0];
  }

  const palette = resolvePalette(options.colors);
  const rawPaletteColor = palette
    ? palette[hashSeed(`${seed}::wf-color`) % palette.length]
    : undefined;
  const paletteColor = sanitizeCssColor(rawPaletteColor);
  const explicitBg = sanitizeCssColor(options.background);

  let color = item.defaultBg;
  let inkColor = item.defaultInk;
  const backdropColor = explicitBg;

  if (item.pack === "doodles") {
    color = paletteColor ?? item.defaultBg;
    inkColor = paletteColor
      ? pickContrastInk(paletteColor, item.defaultInk ?? "#22204F")
      : (item.defaultInk ?? "#22204F");
  } else if (item.pack === "blocks") {
    color = paletteColor ?? item.defaultBg;
  } else if (item.pack === "profiles") {
    color = paletteColor ? resolveProfileSkinColor(paletteColor) : item.defaultBg;
  }

  const effectiveViewBox =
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
    viewBox: effectiveViewBox,
    item,
  };
}

function buildCss(
  item: CompiledAvatar,
  motion: AvatarMotion,
  interactive: boolean,
  reaction: ProfileReaction | null | undefined,
  profileReactionCss?: string
): string {
  const rootSel = `[data-wf-id="${item.id}"]`;
  const parts: string[] = [];

  const needsBase =
    motion !== "off" || interactive || Boolean(reaction);

  if (needsBase && item.baseRules) {
    parts.push(item.baseRules.replaceAll("{R}", rootSel));
  }

  if (motion === "always") {
    const sel = `${rootSel}[data-wf-motion="always"]`;
    parts.push(item.animRules.replaceAll("{S}", sel));
    parts.push(item.keyframes);
  } else if (motion === "auto") {
    const sel = `${rootSel}[data-wf-motion="auto"]`;
    parts.push(
      `@media (prefers-reduced-motion:no-preference){${item.animRules.replaceAll("{S}", sel)}${item.keyframes}}`
    );
  } else if (motion === "hover") {
    const sel = `:is(${rootSel}[data-wf-motion="hover"]:hover,${rootSel}[data-wf-motion="hover"]:focus-visible,${rootSel}[data-wf-motion="hover"][data-wf-active="true"])`;
    parts.push(
      `@media (prefers-reduced-motion:no-preference){${item.animRules.replaceAll("{S}", sel)}${item.keyframes}}`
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

  if (item.pack === "profiles" && (interactive || reaction) && profileReactionCss) {
    if (motion === "always") {
      parts.push(profileReactionCss);
    } else {
      parts.push(`@media (prefers-reduced-motion:no-preference){${profileReactionCss}}`);
    }
  }

  return parts.join("");
}

export function buildAvatarSvg(
  pool: readonly CompiledAvatar[],
  options: AvatarBaseOptions = {},
  profileReactionCss?: string
): BuiltAvatarSvg {
  const resolved = resolveFromPool(pool, options);
  const { item, shape, color, inkColor, backdropColor } = resolved;
  const motion: AvatarMotion = options.motion ?? "auto";
  const interactive = Boolean(options.interactive);
  const reaction = item.pack === "profiles" ? (options.reaction ?? null) : null;
  const isBoxFramed = shape === "squircle" || shape === "square";

  const uniqueToken = sanitizeIdToken(
    options.idPrefix ||
      `wf-${hashSeed(`${item.id}:${resolved.seed}:${shape}:${color}`).toString(36)}`
  );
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
    if (shape === "circle") {
      clipShape = '<circle cx="64" cy="64" r="54"/>';
    } else if (shape === "squircle") {
      clipShape = '<rect x="10" y="10" width="108" height="108" rx="26"/>';
    } else if (shape === "square") {
      clipShape = '<rect x="10" y="10" width="108" height="108"/>';
    } else {
      clipShape = item.defaultClip ?? '<circle cx="64" cy="64" r="54"/>';
    }
  }

  let body = item.body
    .replaceAll("__BLOB__", blobMarkup)
    .replaceAll("__BG__", color)
    .replaceAll("__SKIN__", color)
    .replaceAll("__INK__", inkColor ?? item.defaultInk ?? "#22204F")
    .replaceAll("__RX__", shape === "auto" ? "26" : "0")
    .replaceAll("__CLIP__", clipId)
    .replaceAll("__CLIP_SHAPE__", clipShape)
    .replaceAll("__ART_ID__", uniqueToken)
    .replaceAll("__FRAMED_FILL__", isBoxFramed && item.framedFill ? item.framedFill : "");

  if (item.pack === "profiles" && shape !== "auto" && item.hideHeadwearOnFramed) {
    body = body.replace(/<g data-layer="headwear">[\s\S]*?<\/g>/, "");
  }

  if (item.pack === "profiles" && isBoxFramed && item.framedHair) {
    body = body.replace(
      /<g data-layer="hair">[\s\S]*?<\/g>/,
      `<g data-layer="hair">${item.framedHair}</g>`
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
        `<g transform="translate(-5 -5) scale(1.1)">${body}</g>` +
        `</g>`;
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
      const topBackdrop =
        backdropColor
          ? `<rect x="8" y="8" width="104" height="104" fill="${backdropColor}"/>`
          : item.topFill
            ? `<rect x="8" y="8" width="104" height="104" fill="${item.topFill}"/>`
            : "";
      const framedOverlay = item.framedOverlay ?? "";
      innerMarkup =
        `<defs><clipPath id="${frameClipId}">${shapeEl}</clipPath></defs>` +
        `<g clip-path="url(#${frameClipId})">${topBackdrop}${body}${framedOverlay}</g>`;
    }
  } else if (item.pack === "bloom" && backdropColor) {
    if (shape === "auto") {
      innerMarkup = `<circle cx="64" cy="64" r="64" fill="${backdropColor}"/>${body}`;
    } else {
      innerMarkup =
        `<defs><clipPath id="${frameClipId}">${clipShape}</clipPath></defs>` +
        `<g clip-path="url(#${frameClipId})">` +
        `<rect x="10" y="10" width="108" height="108" fill="${backdropColor}"/>` +
        `${body}` +
        `</g>`;
    }
  }

  const css = buildCss(item, motion, interactive, reaction, profileReactionCss);

  const dataAttributes: Record<string, string> = {
    "data-wf-id": item.id,
    "data-wf-pack": item.pack,
    "data-wf-motion": motion,
    "data-wf-shape": shape,
  };
  if (interactive) {
    dataAttributes["data-wf-interactive"] = "true";
  }
  if (reaction) {
    dataAttributes["data-pa-reaction"] = reaction;
  }

  let titleText: string | undefined;
  if (typeof options.title === "string" && options.title.trim()) {
    titleText = options.title.trim();
  } else if (options.title === true) {
    titleText = options.name?.trim() || item.name;
  }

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

export function renderSvgFromPool(
  pool: readonly CompiledAvatar[],
  options: AvatarBaseOptions = {},
  profileReactionCss?: string
): string {
  const built = buildAvatarSvg(pool, options, profileReactionCss);
  const size = options.size ?? 40;
  const sizeAttr = typeof size === "number" ? String(size) : escapeXml(String(size));

  const attrs: string[] = [
    'xmlns="http://www.w3.org/2000/svg"',
    `viewBox="${built.viewBox}"`,
    `width="${sizeAttr}"`,
    `height="${sizeAttr}"`,
    'fill="none"',
  ];

  if (built.titleText) {
    attrs.push('role="img"');
    attrs.push(`aria-label="${escapeXml(built.titleText)}"`);
  } else {
    attrs.push('aria-hidden="true"');
  }

  if (built.rootClass) {
    attrs.push(`class="${built.rootClass}"`);
  }

  for (const [key, value] of Object.entries(built.dataAttributes)) {
    attrs.push(`${key}="${escapeXml(value)}"`);
  }

  const titleTag = built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "";
  const styleTag = built.css ? `<style>${built.css}</style>` : "";

  return `<svg ${attrs.join(" ")}>${titleTag}${styleTag}${built.innerMarkup}</svg>`;
}

export function toSvgDataUri(svgMarkup: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

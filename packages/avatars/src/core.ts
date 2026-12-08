import {
  ALL_AVATARS,
  BLOCKS_AVATARS,
  BLOOM_AVATARS,
  DOODLES_AVATARS,
  PROFILES_AVATARS,
  PROFILES_BASE_RULES,
  PROFILES_REACTION_CSS,
} from "./generated/index.js";
import {
  buildAvatarCss,
  buildAvatarStylesheet as buildStylesheetFromPool,
  buildAvatarSvg,
  hashSeed,
  renderSvgFromPool,
  resolveFromPool,
  resolveShape,
  serializeBuiltSvg,
  toSvgDataUri,
  type AvatarBaseOptions,
  type AvatarStylesheetOptions,
  type BuiltAvatarSvg,
  type ResolvedAvatar,
} from "./engine.js";
import {
  PALETTES,
  normalizeColor,
  pickContrastInk,
  relativeLuminance,
  resolvePalette,
  tintColor,
  type PaletteName,
} from "./palettes.js";

export type {
  AvatarId,
  AvatarMotion,
  AvatarPack,
  AvatarShape,
  AvatarVariant,
  BlockAvatarId,
  BloomAvatarId,
  CompiledAvatar,
  DoodleAvatarId,
  ProfileAvatarId,
  ProfileReaction,
} from "./generated/types.js";

export type {
  AvatarBaseOptions,
  AvatarStylesheetOptions,
  BuiltAvatarSvg,
  PaletteName,
  ResolvedAvatar,
};

export {
  ALL_AVATARS,
  BLOCKS_AVATARS,
  BLOOM_AVATARS,
  DOODLES_AVATARS,
  PALETTES,
  PROFILES_AVATARS,
  PROFILES_BASE_RULES,
  PROFILES_REACTION_CSS,
  buildAvatarCss,
  buildAvatarSvg,
  hashSeed,
  normalizeColor,
  pickContrastInk,
  relativeLuminance,
  renderSvgFromPool,
  resolveFromPool,
  resolvePalette,
  resolveShape,
  serializeBuiltSvg,
  tintColor,
  toSvgDataUri,
};

/** Resolve deterministic avatar metadata from any seed string (zero React dependency). */
export function resolveAvatar(
  options: Pick<
    AvatarBaseOptions,
    "name" | "variant" | "avatar" | "colors" | "shape" | "square" | "background"
  > = {}
): ResolvedAvatar {
  return resolveFromPool(ALL_AVATARS, options);
}

/** Render a standalone, self-contained SVG string (for SSR, emails, OG images, API routes, Node/Edge). */
export function renderAvatarSvg(options: AvatarBaseOptions = {}): string {
  return renderSvgFromPool(ALL_AVATARS, options, PROFILES_REACTION_CSS);
}

/** Render a ready-to-use `data:image/svg+xml` URI string. */
export function renderAvatarDataUri(options: AvatarBaseOptions = {}): string {
  return toSvgDataUri(renderAvatarSvg(options));
}

/** Build a deduplicated CSS stylesheet for all or a subset of Winkfold avatars. */
export function buildAvatarStylesheet(
  pool: readonly import("./generated/types.js").CompiledAvatar[] = ALL_AVATARS,
  options: AvatarStylesheetOptions = {}
): string {
  return buildStylesheetFromPool(pool, {
    profileReactionCss: PROFILES_REACTION_CSS,
    ...options,
  });
}

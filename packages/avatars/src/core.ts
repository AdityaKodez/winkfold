import {
  ALL_AVATARS, BLOCKS_AVATARS, BLOOM_AVATARS, DOODLES_AVATARS,
  BLOTS_AVATARS, PIXELS_AVATARS, PROFILES_AVATARS, PROFILES_BASE_RULES, PROFILES_REACTION_CSS, STAMPS_AVATARS,
  BAUHAUS_AVATARS,
  PLANETS_AVATARS,
  PETALS_AVATARS,
} from "./generated/index.js";
import {
  buildAvatarCss, buildAvatarStylesheet as buildStylesheetFromPool, buildAvatarSvg, hashSeed,
  renderSvgFromPool, resolveFromPool, resolveShape, serializeBuiltSvg, toSvgDataUri,
  type AvatarBaseOptions, type AvatarStylesheetOptions, type BuiltAvatarSvg, type RenderAvatarSvgOptions, type ResolvedAvatar,
} from "./engine.js";
import { PALETTES, normalizeColor, pickContrastInk, pickStampInk, relativeLuminance, resolvePalette, tintColor, type PaletteName } from "./palettes.js";
import type { CompiledAvatar } from "./generated/types.js";
export { SEASONS, resolveSeason, type AvatarSeason, type Season } from "./seasons/calendar.js";
export { assignAvatars, type AvatarAssignments, type AssignAvatarsOptions } from "./assign.js";

export type {
  AvatarId, AvatarMotion, AvatarPack, AvatarShape, AvatarVariant, BlockAvatarId,
  BloomAvatarId, CompiledAvatar, DoodleAvatarId, BlotAvatarId, PixelAvatarId, ProfileAvatarId, ProfileReaction, StampAvatarId,
  BauhausAvatarId,
  PlanetAvatarId,
  PetalAvatarId,
  FruitAvatarId,
} from "./generated/types.js";
export type { AvatarBaseOptions, AvatarStylesheetOptions, BuiltAvatarSvg, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar };
export {
  ALL_AVATARS, BLOCKS_AVATARS, BLOOM_AVATARS, DOODLES_AVATARS, PALETTES, BLOTS_AVATARS, PIXELS_AVATARS, PROFILES_AVATARS,
  BAUHAUS_AVATARS,
  PLANETS_AVATARS,
  PETALS_AVATARS,
  PROFILES_BASE_RULES, PROFILES_REACTION_CSS, STAMPS_AVATARS, buildAvatarCss, buildAvatarSvg, hashSeed,
  normalizeColor, pickContrastInk, pickStampInk, relativeLuminance, renderSvgFromPool, resolveFromPool,
  resolvePalette, resolveShape, serializeBuiltSvg, tintColor, toSvgDataUri,
};

export const resolveAvatar = (options: Pick<AvatarBaseOptions, "name" | "variant" | "avatar" | "colors" | "season" | "shape" | "square" | "background"> = {}): ResolvedAvatar =>
  resolveFromPool(ALL_AVATARS, options);

export const renderAvatarSvg = (options: RenderAvatarSvgOptions = {}): string =>
  renderSvgFromPool(ALL_AVATARS, options, PROFILES_REACTION_CSS);

export const renderAvatarDataUri = (options: RenderAvatarSvgOptions = {}): string =>
  toSvgDataUri(renderAvatarSvg(options));

export const buildAvatarStylesheet = (pool: readonly CompiledAvatar[] = ALL_AVATARS, options: AvatarStylesheetOptions = {}): string =>
  buildStylesheetFromPool(pool, { profileReactionCss: PROFILES_REACTION_CSS, ...options });

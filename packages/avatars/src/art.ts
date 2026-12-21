import {
  ALL_AVATAR_ART, BLOCKS_ART, BLOOM_ART, BLOTS_ART, DOODLES_ART, PIXELS_ART, PROFILES_ART, STAMPS_ART,
  BAUHAUS_ART,
} from "./generated/art-index.js";
import {
  REACTION_CYCLE, REACTION_DURATIONS_MS, applyPointerTracking, buildAvatarSvg, escapeXml,
  resetPointerTracking, resolveFromPool, resolveShape, type AvatarBaseOptions, type ResolveAvatarOptions, type BuiltAvatarSvg, type ResolvedAvatar,
} from "./engine.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import { BASE_AVATAR_STYLE, resolveSvgA11yProps } from "./react/shared.js";
export { AVATAR_COLLECTIONS, type AvatarCollection } from "./collections.js";
export { SEASONS, resolveSeason, type AvatarSeason, type Season } from "./seasons/calendar.js";

export const resolveArtAvatar = (
  options: ResolveAvatarOptions = {}
): ResolvedAvatar => resolveFromPool(ALL_AVATAR_ART, options);

export {
  ALL_AVATAR_ART, BASE_AVATAR_STYLE, BLOCKS_ART, BLOOM_ART, BLOTS_ART, DOODLES_ART, PIXELS_ART, PROFILES_ART, STAMPS_ART,
  BAUHAUS_ART,
  PALETTES, REACTION_CYCLE, REACTION_DURATIONS_MS, applyPointerTracking, buildAvatarSvg, escapeXml,
  resetPointerTracking, resolveFromPool, resolveShape, resolveSvgA11yProps,
};
export type { AvatarBaseOptions, BuiltAvatarSvg, PaletteName, ResolvedAvatar };
export type {
  AvatarId, AvatarMotion, AvatarPack, AvatarShape, AvatarVariant, CompiledAvatar, ProfileReaction,
} from "./generated/types.js";

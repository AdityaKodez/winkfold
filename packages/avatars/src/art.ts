import {
  ALL_AVATAR_ART, BLOCKS_ART, BLOOM_ART, BLOTS_ART, DOODLES_ART, PIXELS_ART, PROFILES_ART, STAMPS_ART,
  BAUHAUS_ART,
  PLANETS_ART,
  PETALS_ART,
} from "./generated/art-index.js";
import {
  REACTION_CYCLE, REACTION_DURATIONS_MS, applyPointerTracking, buildAvatarSvg, escapeXml,
  resetPointerTracking, resolveFromPool, resolveShape, type AvatarBaseOptions, type BuiltAvatarSvg, type ResolvedAvatar,
} from "./engine.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import { BASE_AVATAR_STYLE, resolveSvgA11yProps } from "./react/shared.js";
export { SEASONS, resolveSeason, type AvatarSeason, type Season } from "./seasons/calendar.js";

export const resolveArtAvatar = (
  options: Pick<AvatarBaseOptions, "name" | "variant" | "avatar" | "colors" | "season" | "shape" | "square" | "background"> = {}
): ResolvedAvatar => resolveFromPool(ALL_AVATAR_ART, options);

export {
  ALL_AVATAR_ART, BASE_AVATAR_STYLE, BLOCKS_ART, BLOOM_ART, BLOTS_ART, DOODLES_ART, PIXELS_ART, PROFILES_ART, STAMPS_ART,
  BAUHAUS_ART,
  PLANETS_ART,
  PETALS_ART,
  PALETTES, REACTION_CYCLE, REACTION_DURATIONS_MS, applyPointerTracking, buildAvatarSvg, escapeXml,
  resetPointerTracking, resolveFromPool, resolveShape, resolveSvgA11yProps,
};
export type { AvatarBaseOptions, BuiltAvatarSvg, PaletteName, ResolvedAvatar };
export type {
  AvatarId, AvatarMotion, AvatarPack, AvatarShape, AvatarVariant, CompiledAvatar, ProfileReaction,
} from "./generated/types.js";

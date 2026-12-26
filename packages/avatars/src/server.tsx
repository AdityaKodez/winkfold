import {
  ALL_AVATARS, BLOCKS_AVATARS, BLOOM_AVATARS, DOODLES_AVATARS, BLOTS_AVATARS, PIXELS_AVATARS,
  PROFILES_AVATARS, PROFILES_REACTION_CSS, STAMPS_AVATARS,
  BAUHAUS_AVATARS,
  PLANETS_AVATARS,
  PETALS_AVATARS,
} from "./generated/index.js";
import {
  createStaticAvatarComponent, createStaticAvatarGroupComponent,
  type StaticAvatarGroupItem, type StaticAvatarGroupProps, type StaticAvatarProps,
} from "./react/static-avatar.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import {
  buildAvatarStylesheet, hashSeed, renderAvatarDataUri, renderAvatarSvg, resolveAvatar,
  type AvatarBaseOptions, type AvatarId, type AvatarMotion, type AvatarPack, type AvatarShape,
  type AvatarStylesheetOptions, type AvatarVariant, type BlockAvatarId, type BloomAvatarId,
  type CompiledAvatar, type DoodleAvatarId, type BlotAvatarId, type PixelAvatarId, type ProfileAvatarId, type ProfileReaction, type ResolvedAvatar, type StampAvatarId,
  type BauhausAvatarId,
  type PlanetAvatarId,
  type PetalAvatarId,
} from "./core.js";

export type ServerAvatarProps = StaticAvatarProps;
export type ServerAvatarGroupProps = StaticAvatarGroupProps;
export type ServerAvatarGroupItem = StaticAvatarGroupItem;
export type ServerBlocksAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction"> & { avatar?: BlockAvatarId | (string & {}) };
export type ServerDoodlesAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction"> & { avatar?: DoodleAvatarId | (string & {}) };
export type ServerProfilesAvatarProps = Omit<StaticAvatarProps, "variant"> & { avatar?: ProfileAvatarId | (string & {}) };
export type ServerBloomAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction"> & { avatar?: BloomAvatarId | (string & {}) };
export type ServerPlanetsAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction" | "season"> & { avatar?: PlanetAvatarId | (string & {}) };
export type ServerPetalsAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction" | "season"> & { avatar?: PetalAvatarId | (string & {}) };
export type ServerPlanetsAvatarGroupProps = Omit<StaticAvatarGroupProps, "variant" | "season" | "names"> & {
  names: readonly (string | Omit<StaticAvatarGroupItem, "season">)[];
};
export type ServerPetalsAvatarGroupProps = Omit<StaticAvatarGroupProps, "variant" | "season" | "names"> & {
  names: readonly (string | Omit<StaticAvatarGroupItem, "season">)[];
};
export type ServerStampsAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction"> & { avatar?: StampAvatarId | (string & {}) };
export type ServerPixelsAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction"> & { avatar?: PixelAvatarId | (string & {}) };
export type ServerBlotsAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction"> & { avatar?: BlotAvatarId | (string & {}) };
export type ServerBauhausAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction"> & { avatar?: BauhausAvatarId | (string & {}) };

type ServerAvatarComp = ReturnType<typeof createStaticAvatarComponent>;

export const Avatar = createStaticAvatarComponent<ServerAvatarProps>(ALL_AVATARS, "ServerAvatar", PROFILES_REACTION_CSS);
export const AvatarGroup = createStaticAvatarGroupComponent(ALL_AVATARS, Avatar, "ServerAvatarGroup");
export const BlocksAvatar = createStaticAvatarComponent<ServerBlocksAvatarProps>(BLOCKS_AVATARS, "ServerBlocksAvatar");
export const BlocksAvatarGroup = createStaticAvatarGroupComponent(BLOCKS_AVATARS, BlocksAvatar as ServerAvatarComp, "ServerBlocksAvatarGroup");
export const DoodlesAvatar = createStaticAvatarComponent<ServerDoodlesAvatarProps>(DOODLES_AVATARS, "ServerDoodlesAvatar");
export const DoodlesAvatarGroup = createStaticAvatarGroupComponent(DOODLES_AVATARS, DoodlesAvatar as ServerAvatarComp, "ServerDoodlesAvatarGroup");
export const ProfilesAvatar = createStaticAvatarComponent<ServerProfilesAvatarProps>(PROFILES_AVATARS, "ServerProfilesAvatar", PROFILES_REACTION_CSS);
export const ProfilesAvatarGroup = createStaticAvatarGroupComponent(PROFILES_AVATARS, ProfilesAvatar as ServerAvatarComp, "ServerProfilesAvatarGroup");
export const BloomAvatar = createStaticAvatarComponent<ServerBloomAvatarProps>(BLOOM_AVATARS, "ServerBloomAvatar");
export const PlanetsAvatar = createStaticAvatarComponent<ServerPlanetsAvatarProps>(PLANETS_AVATARS, "ServerPlanetsAvatar");
export const PetalsAvatar = createStaticAvatarComponent<ServerPetalsAvatarProps>(PETALS_AVATARS, "ServerPetalsAvatar");
export const BloomAvatarGroup = createStaticAvatarGroupComponent(BLOOM_AVATARS, BloomAvatar as ServerAvatarComp, "ServerBloomAvatarGroup");
export const PlanetsAvatarGroup = createStaticAvatarGroupComponent<ServerPlanetsAvatarGroupProps>(PLANETS_AVATARS, PlanetsAvatar as ServerAvatarComp, "ServerPlanetsAvatarGroup");
export const PetalsAvatarGroup = createStaticAvatarGroupComponent<ServerPetalsAvatarGroupProps>(PETALS_AVATARS, PetalsAvatar as ServerAvatarComp, "ServerPetalsAvatarGroup");
export const StampsAvatar = createStaticAvatarComponent<ServerStampsAvatarProps>(STAMPS_AVATARS, "ServerStampsAvatar");
export const StampsAvatarGroup = createStaticAvatarGroupComponent(STAMPS_AVATARS, StampsAvatar as ServerAvatarComp, "ServerStampsAvatarGroup");
export const PixelsAvatar = createStaticAvatarComponent<ServerPixelsAvatarProps>(PIXELS_AVATARS, "ServerPixelsAvatar");
export const BlotsAvatar = createStaticAvatarComponent<ServerBlotsAvatarProps>(BLOTS_AVATARS, "ServerBlotsAvatar");
export const PixelsAvatarGroup = createStaticAvatarGroupComponent(PIXELS_AVATARS, PixelsAvatar as ServerAvatarComp, "ServerPixelsAvatarGroup");
export const BlotsAvatarGroup = createStaticAvatarGroupComponent(BLOTS_AVATARS, BlotsAvatar as ServerAvatarComp, "ServerBlotsAvatarGroup");
export const BauhausAvatar = createStaticAvatarComponent<ServerBauhausAvatarProps>(BAUHAUS_AVATARS, "ServerBauhausAvatar");
export const BauhausAvatarGroup = createStaticAvatarGroupComponent(BAUHAUS_AVATARS, BauhausAvatar as ServerAvatarComp, "ServerBauhausAvatarGroup");
export default Avatar;

export {
  ALL_AVATARS, BLOCKS_AVATARS, BLOOM_AVATARS, DOODLES_AVATARS, PALETTES, BLOTS_AVATARS, PIXELS_AVATARS, PROFILES_AVATARS, STAMPS_AVATARS,
  BAUHAUS_AVATARS,
  PLANETS_AVATARS,
  PETALS_AVATARS,
  buildAvatarStylesheet, hashSeed, renderAvatarDataUri, renderAvatarSvg, resolveAvatar,
};
export type { AvatarSeason, Season } from "./seasons/calendar.js";
export type {
  AvatarBaseOptions, AvatarId, AvatarMotion, AvatarPack, AvatarShape, AvatarStylesheetOptions,
  AvatarVariant, BlockAvatarId, BloomAvatarId, CompiledAvatar, DoodleAvatarId, PaletteName,
  BlotAvatarId, PixelAvatarId, ProfileAvatarId, ProfileReaction, ResolvedAvatar, StampAvatarId,
  BauhausAvatarId,
  PlanetAvatarId,
  PetalAvatarId,
};

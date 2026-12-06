"use client";

import { ALL_AVATARS, PROFILES_REACTION_CSS } from "./generated/index.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import {
  createAvatarGroupComponent,
  type AvatarGroupItem,
  type AvatarGroupProps,
} from "./react/avatar-group.js";
import {
  PALETTES,
  type PaletteName,
} from "./palettes.js";
import {
  hashSeed,
  renderAvatarDataUri,
  renderAvatarSvg,
  resolveAvatar,
  type AvatarBaseOptions,
  type AvatarId,
  type AvatarMotion,
  type AvatarPack,
  type AvatarShape,
  type AvatarVariant,
  type BlockAvatarId,
  type BloomAvatarId,
  type CompiledAvatar,
  type DoodleAvatarId,
  type ProfileAvatarId,
  type ProfileReaction,
  type ResolvedAvatar,
} from "./core.js";

export const Avatar = createAvatarComponent(
  ALL_AVATARS,
  "Avatar",
  PROFILES_REACTION_CSS
);

export const AvatarGroup = createAvatarGroupComponent(ALL_AVATARS, Avatar);

export default Avatar;

export {
  ALL_AVATARS,
  PALETTES,
  hashSeed,
  renderAvatarDataUri,
  renderAvatarSvg,
  resolveAvatar,
};

export type {
  AvatarBaseOptions,
  AvatarGroupItem,
  AvatarGroupProps,
  AvatarId,
  AvatarMotion,
  AvatarPack,
  AvatarProps,
  AvatarShape,
  AvatarVariant,
  BlockAvatarId,
  BloomAvatarId,
  CompiledAvatar,
  DoodleAvatarId,
  PaletteName,
  ProfileAvatarId,
  ProfileReaction,
  ResolvedAvatar,
};

"use client";

import { PROFILES_AVATARS } from "./generated/profiles.js";
import { PROFILES_REACTION_CSS } from "./generated/profile-reactions.js";
import {
  renderSvgFromPool,
  resolveFromPool,
  toSvgDataUri,
  type AvatarBaseOptions,
  type ResolvedAvatar,
} from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type {
  AvatarMotion,
  AvatarShape,
  CompiledAvatar,
  ProfileAvatarId,
  ProfileReaction,
} from "./generated/types.js";

export type ProfilesAvatarProps = Omit<AvatarProps, "variant"> & {
  avatar?: ProfileAvatarId | (string & {});
};

export const ProfilesAvatar = createAvatarComponent<ProfilesAvatarProps>(
  PROFILES_AVATARS,
  "ProfilesAvatar",
  PROFILES_REACTION_CSS
);

export default ProfilesAvatar;

export function resolveProfilesAvatar(
  options: Omit<
    Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background">,
    "variant"
  > = {}
): ResolvedAvatar {
  return resolveFromPool(PROFILES_AVATARS, { ...options, variant: "profiles" });
}

export function renderProfilesSvg(
  options: Omit<AvatarBaseOptions, "variant"> = {}
): string {
  return renderSvgFromPool(
    PROFILES_AVATARS,
    { ...options, variant: "profiles" },
    PROFILES_REACTION_CSS
  );
}

export function renderProfilesDataUri(
  options: Omit<AvatarBaseOptions, "variant"> = {}
): string {
  return toSvgDataUri(renderProfilesSvg(options));
}

export { PALETTES, PROFILES_AVATARS };
export type {
  AvatarMotion,
  AvatarShape,
  CompiledAvatar,
  PaletteName,
  ProfileAvatarId,
  ProfileReaction,
  ResolvedAvatar,
};

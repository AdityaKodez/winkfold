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
import {
  createAvatarGroupComponent,
  type AvatarGroupItem,
  type AvatarGroupProps,
} from "./react/avatar-group.js";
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

export type ProfilesAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const ProfilesAvatar = createAvatarComponent<ProfilesAvatarProps>(
  PROFILES_AVATARS,
  "ProfilesAvatar",
  PROFILES_REACTION_CSS
);

export const ProfilesAvatarGroup = createAvatarGroupComponent<ProfilesAvatarGroupProps>(
  PROFILES_AVATARS,
  ProfilesAvatar as ReturnType<typeof createAvatarComponent>,
  "ProfilesAvatarGroup"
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
  AvatarGroupItem,
  AvatarMotion,
  AvatarShape,
  CompiledAvatar,
  PaletteName,
  ProfileAvatarId,
  ProfileReaction,
  ResolvedAvatar,
};

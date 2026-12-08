"use client";

import { DOODLES_AVATARS } from "./generated/doodles.js";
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
  DoodleAvatarId,
} from "./generated/types.js";

export type DoodlesAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & {
  avatar?: DoodleAvatarId | (string & {});
};

export type DoodlesAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const DoodlesAvatar = createAvatarComponent<DoodlesAvatarProps>(
  DOODLES_AVATARS,
  "DoodlesAvatar"
);

export const DoodlesAvatarGroup = createAvatarGroupComponent<DoodlesAvatarGroupProps>(
  DOODLES_AVATARS,
  DoodlesAvatar as ReturnType<typeof createAvatarComponent>,
  "DoodlesAvatarGroup"
);

export default DoodlesAvatar;

export function resolveDoodlesAvatar(
  options: Omit<
    Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background">,
    "variant"
  > = {}
): ResolvedAvatar {
  return resolveFromPool(DOODLES_AVATARS, { ...options, variant: "doodles" });
}

export function renderDoodlesSvg(
  options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}
): string {
  return renderSvgFromPool(DOODLES_AVATARS, { ...options, variant: "doodles" });
}

export function renderDoodlesDataUri(
  options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}
): string {
  return toSvgDataUri(renderDoodlesSvg(options));
}

export { DOODLES_AVATARS, PALETTES };
export type {
  AvatarGroupItem,
  AvatarMotion,
  AvatarShape,
  CompiledAvatar,
  DoodleAvatarId,
  PaletteName,
  ResolvedAvatar,
};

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

export const DoodlesAvatar = createAvatarComponent<DoodlesAvatarProps>(
  DOODLES_AVATARS,
  "DoodlesAvatar"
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
  AvatarMotion,
  AvatarShape,
  CompiledAvatar,
  DoodleAvatarId,
  PaletteName,
  ResolvedAvatar,
};

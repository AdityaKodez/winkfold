"use client";

import { BLOOM_AVATARS } from "./generated/bloom.js";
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
  BloomAvatarId,
} from "./generated/types.js";

export type BloomAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & {
  avatar?: BloomAvatarId | (string & {});
};

export type BloomAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const BloomAvatar = createAvatarComponent<BloomAvatarProps>(
  BLOOM_AVATARS,
  "BloomAvatar"
);

export const BloomAvatarGroup = createAvatarGroupComponent<BloomAvatarGroupProps>(
  BLOOM_AVATARS,
  BloomAvatar as ReturnType<typeof createAvatarComponent>,
  "BloomAvatarGroup"
);

export default BloomAvatar;

export function resolveBloomAvatar(
  options: Omit<
    Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background">,
    "variant"
  > = {}
): ResolvedAvatar {
  return resolveFromPool(BLOOM_AVATARS, { ...options, variant: "bloom" });
}

export function renderBloomSvg(
  options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}
): string {
  return renderSvgFromPool(BLOOM_AVATARS, { ...options, variant: "bloom" });
}

export function renderBloomDataUri(
  options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}
): string {
  return toSvgDataUri(renderBloomSvg(options));
}

export { BLOOM_AVATARS, PALETTES };
export type {
  AvatarGroupItem,
  AvatarMotion,
  AvatarShape,
  CompiledAvatar,
  BloomAvatarId,
  PaletteName,
  ResolvedAvatar,
};

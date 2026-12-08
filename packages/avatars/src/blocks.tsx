"use client";

import { BLOCKS_AVATARS } from "./generated/blocks.js";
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
  BlockAvatarId,
  CompiledAvatar,
} from "./generated/types.js";

export type BlocksAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & {
  avatar?: BlockAvatarId | (string & {});
};

export type BlocksAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const BlocksAvatar = createAvatarComponent<BlocksAvatarProps>(
  BLOCKS_AVATARS,
  "BlocksAvatar"
);

export const BlocksAvatarGroup = createAvatarGroupComponent<BlocksAvatarGroupProps>(
  BLOCKS_AVATARS,
  BlocksAvatar as ReturnType<typeof createAvatarComponent>,
  "BlocksAvatarGroup"
);

export default BlocksAvatar;

export function resolveBlocksAvatar(
  options: Omit<
    Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background">,
    "variant"
  > = {}
): ResolvedAvatar {
  return resolveFromPool(BLOCKS_AVATARS, { ...options, variant: "blocks" });
}

export function renderBlocksSvg(
  options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}
): string {
  return renderSvgFromPool(BLOCKS_AVATARS, { ...options, variant: "blocks" });
}

export function renderBlocksDataUri(
  options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}
): string {
  return toSvgDataUri(renderBlocksSvg(options));
}

export { BLOCKS_AVATARS, PALETTES };
export type {
  AvatarGroupItem,
  AvatarMotion,
  AvatarShape,
  BlockAvatarId,
  CompiledAvatar,
  PaletteName,
  ResolvedAvatar,
};

"use client";

import { FRUITS_AVATARS } from "./generated/fruits.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type RenderAvatarSvgOptions, type ResolvedAvatar } from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { createAvatarGroupComponent, type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { WinkfoldProvider, useWinkfoldConfig, type WinkfoldConfig, type WinkfoldProviderProps } from "./react/config.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, FruitAvatarId } from "./generated/types.js";

export type FruitsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction" | "season"> & { avatar?: FruitAvatarId | (string & {}) };
export type FruitsAvatarGroupProps = Omit<AvatarGroupProps, "variant" | "season" | "names"> & {
  names: readonly (string | Omit<AvatarGroupItem, "season">)[];
};

export const FruitsAvatar = createAvatarComponent<FruitsAvatarProps>(FRUITS_AVATARS, "FruitsAvatar");
export const FruitsAvatarGroup = createAvatarGroupComponent<FruitsAvatarGroupProps>(FRUITS_AVATARS, FruitsAvatar as ReturnType<typeof createAvatarComponent>, "FruitsAvatarGroup");
export default FruitsAvatar;

export const resolveFruitsAvatar = (options: Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background"> = {}): ResolvedAvatar =>
  resolveFromPool(FRUITS_AVATARS, options);

export const renderFruitsSvg = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season"> = {}): string =>
  renderSvgFromPool(FRUITS_AVATARS, options);

export const renderFruitsDataUri = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season"> = {}): string =>
  toSvgDataUri(renderFruitsSvg(options));

export { FRUITS_AVATARS, PALETTES, WinkfoldProvider, useWinkfoldConfig };
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, FruitAvatarId, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar, WinkfoldConfig, WinkfoldProviderProps };

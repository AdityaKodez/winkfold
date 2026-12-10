"use client";

import { PIXELS_AVATARS } from "./generated/pixels.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type RenderAvatarSvgOptions, type ResolvedAvatar } from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { createAvatarGroupComponent, type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { WinkfoldProvider, useWinkfoldConfig, type WinkfoldConfig, type WinkfoldProviderProps } from "./react/config.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, PixelAvatarId } from "./generated/types.js";

export type PixelsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & { avatar?: PixelAvatarId | (string & {}) };
export type PixelsAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const PixelsAvatar = createAvatarComponent<PixelsAvatarProps>(PIXELS_AVATARS, "PixelsAvatar");
export const PixelsAvatarGroup = createAvatarGroupComponent<PixelsAvatarGroupProps>(PIXELS_AVATARS, PixelsAvatar as ReturnType<typeof createAvatarComponent>, "PixelsAvatarGroup");
export default PixelsAvatar;

export const resolvePixelsAvatar = (options: Omit<Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background">, "variant"> = {}): ResolvedAvatar =>
  resolveFromPool(PIXELS_AVATARS, { ...options, variant: "pixels" });

export const renderPixelsSvg = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction"> = {}): string =>
  renderSvgFromPool(PIXELS_AVATARS, { ...options, variant: "pixels" });

export const renderPixelsDataUri = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction"> = {}): string =>
  toSvgDataUri(renderPixelsSvg(options));

export { PIXELS_AVATARS, PALETTES, WinkfoldProvider, useWinkfoldConfig };
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, PixelAvatarId, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar, WinkfoldConfig, WinkfoldProviderProps };

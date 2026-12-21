"use client";

import { PIXELS_AVATARS } from "./generated/pixels.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type ResolveAvatarOptions, type ResolvedAvatar } from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { createAvatarGroupComponent, type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, PixelAvatarId } from "./generated/types.js";

export type PixelsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & { avatar?: PixelAvatarId | (string & {}) };
export type PixelsAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const PixelsAvatar = createAvatarComponent<PixelsAvatarProps>(PIXELS_AVATARS, "PixelsAvatar");
export const PixelsAvatarGroup = createAvatarGroupComponent<PixelsAvatarGroupProps>(PIXELS_AVATARS, PixelsAvatar as ReturnType<typeof createAvatarComponent>, "PixelsAvatarGroup");
export default PixelsAvatar;

export const resolvePixelsAvatar = (options: Omit<ResolveAvatarOptions, "variant"> = {}): ResolvedAvatar =>
  resolveFromPool(PIXELS_AVATARS, { ...options, variant: "pixels" });

export const renderPixelsSvg = (options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}): string =>
  renderSvgFromPool(PIXELS_AVATARS, { ...options, variant: "pixels" });

export const renderPixelsDataUri = (options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}): string =>
  toSvgDataUri(renderPixelsSvg(options));

export { PIXELS_AVATARS, PALETTES };
export type { AvatarCollection } from "./collections.js";
export type { AvatarSeason, Season } from "./seasons/calendar.js";
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, PaletteName, PixelAvatarId, ResolvedAvatar };

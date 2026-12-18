"use client";

import { BLOTS_AVATARS } from "./generated/blots.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type RenderAvatarSvgOptions, type ResolvedAvatar } from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { createAvatarGroupComponent, type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { WinkfoldProvider, useWinkfoldConfig, type WinkfoldConfig, type WinkfoldProviderProps } from "./react/config.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, BlotAvatarId } from "./generated/types.js";

export type BlotsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & { avatar?: BlotAvatarId | (string & {}) };
export type BlotsAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const BlotsAvatar = createAvatarComponent<BlotsAvatarProps>(BLOTS_AVATARS, "BlotsAvatar");
export const BlotsAvatarGroup = createAvatarGroupComponent<BlotsAvatarGroupProps>(BLOTS_AVATARS, BlotsAvatar as ReturnType<typeof createAvatarComponent>, "BlotsAvatarGroup");
export default BlotsAvatar;

export const resolveBlotsAvatar = (options: Omit<Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "season" | "shape" | "square" | "background">, "variant"> = {}): ResolvedAvatar =>
  resolveFromPool(BLOTS_AVATARS, { ...options, variant: "blots" });

export const renderBlotsSvg = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction"> = {}): string =>
  renderSvgFromPool(BLOTS_AVATARS, { ...options, variant: "blots" });

export const renderBlotsDataUri = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction"> = {}): string =>
  toSvgDataUri(renderBlotsSvg(options));

export { BLOTS_AVATARS, PALETTES, WinkfoldProvider, useWinkfoldConfig };
export type { AvatarSeason, Season } from "./seasons/calendar.js";
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, BlotAvatarId, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar, WinkfoldConfig, WinkfoldProviderProps };

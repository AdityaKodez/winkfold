"use client";

import { BAUHAUS_AVATARS } from "./generated/bauhaus.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type RenderAvatarSvgOptions, type ResolvedAvatar } from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { createAvatarGroupComponent, type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { WinkfoldProvider, useWinkfoldConfig, type WinkfoldConfig, type WinkfoldProviderProps } from "./react/config.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, BauhausAvatarId } from "./generated/types.js";

export type BauhausAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & { avatar?: BauhausAvatarId | (string & {}) };
export type BauhausAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const BauhausAvatar = createAvatarComponent<BauhausAvatarProps>(BAUHAUS_AVATARS, "BauhausAvatar");
export const BauhausAvatarGroup = createAvatarGroupComponent<BauhausAvatarGroupProps>(BAUHAUS_AVATARS, BauhausAvatar as ReturnType<typeof createAvatarComponent>, "BauhausAvatarGroup");
export default BauhausAvatar;

export const resolveBauhausAvatar = (options: Omit<Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "season" | "shape" | "square" | "background">, "variant"> = {}): ResolvedAvatar =>
  resolveFromPool(BAUHAUS_AVATARS, { ...options, variant: "bauhaus" });

export const renderBauhausSvg = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction"> = {}): string =>
  renderSvgFromPool(BAUHAUS_AVATARS, { ...options, variant: "bauhaus" });

export const renderBauhausDataUri = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction"> = {}): string =>
  toSvgDataUri(renderBauhausSvg(options));

export { BAUHAUS_AVATARS, PALETTES, WinkfoldProvider, useWinkfoldConfig };
export type { AvatarSeason, Season } from "./seasons/calendar.js";
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, BauhausAvatarId, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar, WinkfoldConfig, WinkfoldProviderProps };

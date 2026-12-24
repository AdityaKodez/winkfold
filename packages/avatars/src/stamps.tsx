"use client";

import { STAMPS_AVATARS } from "./generated/stamps.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type ResolveAvatarOptions, type ResolvedAvatar } from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { createAvatarGroupComponent, type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, StampAvatarId } from "./generated/types.js";

export type StampsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & { avatar?: StampAvatarId | (string & {}) };
export type StampsAvatarGroupProps = Omit<AvatarGroupProps, "variant">;

export const StampsAvatar = createAvatarComponent<StampsAvatarProps>(STAMPS_AVATARS, "StampsAvatar");
export const StampsAvatarGroup = createAvatarGroupComponent<StampsAvatarGroupProps>(STAMPS_AVATARS, StampsAvatar as ReturnType<typeof createAvatarComponent>, "StampsAvatarGroup");
export default StampsAvatar;

export const resolveStampsAvatar = (options: Omit<ResolveAvatarOptions, "variant"> = {}): ResolvedAvatar =>
  resolveFromPool(STAMPS_AVATARS, { ...options, variant: "stamps" });

export const renderStampsSvg = (options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}): string =>
  renderSvgFromPool(STAMPS_AVATARS, { ...options, variant: "stamps" });

export const renderStampsDataUri = (options: Omit<AvatarBaseOptions, "variant" | "reaction"> = {}): string =>
  toSvgDataUri(renderStampsSvg(options));

export { STAMPS_AVATARS, PALETTES };
export type { AvatarCollection } from "./collections.js";
export type { AvatarSeason, Season } from "./seasons/calendar.js";
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, PaletteName, ResolvedAvatar, StampAvatarId };

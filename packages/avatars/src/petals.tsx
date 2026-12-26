"use client";

import { PETALS_AVATARS } from "./generated/petals.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type RenderAvatarSvgOptions, type ResolvedAvatar } from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { createAvatarGroupComponent, type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { WinkfoldProvider, useWinkfoldConfig, type WinkfoldConfig, type WinkfoldProviderProps } from "./react/config.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, PetalAvatarId } from "./generated/types.js";

export type PetalsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction" | "season"> & { avatar?: PetalAvatarId | (string & {}) };
export type PetalsAvatarGroupProps = Omit<AvatarGroupProps, "variant" | "season" | "names"> & {
  names: readonly (string | Omit<AvatarGroupItem, "season">)[];
};

export const PetalsAvatar = createAvatarComponent<PetalsAvatarProps>(PETALS_AVATARS, "PetalsAvatar");
export const PetalsAvatarGroup = createAvatarGroupComponent<PetalsAvatarGroupProps>(PETALS_AVATARS, PetalsAvatar as ReturnType<typeof createAvatarComponent>, "PetalsAvatarGroup");
export default PetalsAvatar;

export const resolvePetalsAvatar = (options: Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background"> = {}): ResolvedAvatar =>
  resolveFromPool(PETALS_AVATARS, { ...options, variant: "petals" });

export const renderPetalsSvg = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season"> = {}): string =>
  renderSvgFromPool(PETALS_AVATARS, { ...options, variant: "petals" });

export const renderPetalsDataUri = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season"> = {}): string =>
  toSvgDataUri(renderPetalsSvg(options));

export { PETALS_AVATARS, PALETTES, WinkfoldProvider, useWinkfoldConfig };
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, PetalAvatarId, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar, WinkfoldConfig, WinkfoldProviderProps };

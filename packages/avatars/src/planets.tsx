"use client";

import { PLANETS_AVATARS } from "./generated/planets.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type RenderAvatarSvgOptions, type ResolvedAvatar } from "./engine.js";
import { createAvatarComponent, type AvatarProps } from "./react/avatar-renderer.js";
import { createAvatarGroupComponent, type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { WinkfoldProvider, useWinkfoldConfig, type WinkfoldConfig, type WinkfoldProviderProps } from "./react/config.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, PlanetAvatarId } from "./generated/types.js";

export type PlanetsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction" | "season"> & { avatar?: PlanetAvatarId | (string & {}) };
export type PlanetsAvatarGroupProps = Omit<AvatarGroupProps, "variant" | "season" | "names"> & {
  names: readonly (string | Omit<AvatarGroupItem, "season">)[];
};

export const PlanetsAvatar = createAvatarComponent<PlanetsAvatarProps>(PLANETS_AVATARS, "PlanetsAvatar");
export const PlanetsAvatarGroup = createAvatarGroupComponent<PlanetsAvatarGroupProps>(PLANETS_AVATARS, PlanetsAvatar as ReturnType<typeof createAvatarComponent>, "PlanetsAvatarGroup");
export default PlanetsAvatar;

export const resolvePlanetsAvatar = (options: Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background"> = {}): ResolvedAvatar =>
  resolveFromPool(PLANETS_AVATARS, { ...options, variant: "planets" });

export const renderPlanetsSvg = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season"> = {}): string =>
  renderSvgFromPool(PLANETS_AVATARS, { ...options, variant: "planets" });

export const renderPlanetsDataUri = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season"> = {}): string =>
  toSvgDataUri(renderPlanetsSvg(options));

export { PLANETS_AVATARS, PALETTES, WinkfoldProvider, useWinkfoldConfig };
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, PlanetAvatarId, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar, WinkfoldConfig, WinkfoldProviderProps };

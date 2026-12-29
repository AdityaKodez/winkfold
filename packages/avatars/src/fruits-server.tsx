import { FRUITS_AVATARS } from "./generated/fruits.js";
import { renderSvgFromPool, resolveFromPool, toSvgDataUri, type AvatarBaseOptions, type RenderAvatarSvgOptions, type ResolvedAvatar } from "./engine.js";
import {
  createStaticAvatarComponent, createStaticAvatarGroupComponent,
  type StaticAvatarGroupItem, type StaticAvatarGroupProps, type StaticAvatarProps,
} from "./react/static-avatar.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, FruitAvatarId } from "./generated/types.js";

export type ServerFruitsAvatarProps = Omit<StaticAvatarProps, "variant" | "reaction" | "season"> & { avatar?: FruitAvatarId | (string & {}) };
export type ServerFruitsAvatarGroupProps = Omit<StaticAvatarGroupProps, "variant" | "season" | "names"> & {
  names: readonly (string | Omit<StaticAvatarGroupItem, "season">)[];
};

export const FruitsAvatar = createStaticAvatarComponent<ServerFruitsAvatarProps>(FRUITS_AVATARS, "ServerFruitsAvatar");
export const FruitsAvatarGroup = createStaticAvatarGroupComponent<ServerFruitsAvatarGroupProps>(FRUITS_AVATARS, FruitsAvatar as ReturnType<typeof createStaticAvatarComponent>, "ServerFruitsAvatarGroup");
export default FruitsAvatar;

export const resolveFruitsAvatar = (options: Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background"> = {}): ResolvedAvatar =>
  resolveFromPool(FRUITS_AVATARS, options);

export const renderFruitsSvg = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season"> = {}): string =>
  renderSvgFromPool(FRUITS_AVATARS, options);

export const renderFruitsDataUri = (options: Omit<RenderAvatarSvgOptions, "variant" | "reaction" | "season"> = {}): string =>
  toSvgDataUri(renderFruitsSvg(options));

export { FRUITS_AVATARS, PALETTES };
export type { AvatarMotion, AvatarShape, CompiledAvatar, FruitAvatarId, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar };

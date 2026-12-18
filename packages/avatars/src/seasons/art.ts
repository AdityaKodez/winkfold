import type { AvatarPack, CompiledAvatar } from "../generated/types.js";
import type { Season } from "./calendar.js";

type Paint = (item: CompiledAvatar, season: Season, customColor: boolean) => Partial<CompiledAvatar>;
export type AvatarCssTuple = readonly [animRules: string, keyframes: string, baseRules?: string];

// Keep the pack-specific artwork in its own import graph. Compile an edition
// once on first use so the renderer can reuse its SVG templates and styles.
const painters = new WeakMap<CompiledAvatar, Paint>();
const packPainters = new Map<AvatarPack, Paint>();
const editions = new WeakMap<CompiledAvatar, Map<Season, CompiledAvatar>>();
const customEditions = new WeakMap<CompiledAvatar, Map<Season, CompiledAvatar>>();

export function withSeasons(items: readonly CompiledAvatar[], painter: Paint): readonly CompiledAvatar[] {
  if (items.length) packPainters.set(items[0].pack, painter);
  for (const item of items) painters.set(item, painter);
  return items;
}

export function attachPackCss(
  items: readonly CompiledAvatar[],
  css: readonly AvatarCssTuple[]
): readonly CompiledAvatar[] {
  const painter = items.length ? (painters.get(items[0]) ?? packPainters.get(items[0].pack)) : undefined;
  const full = items.map((item, i) => {
    const [animRules, keyframes, baseRules] = css[i];
    return baseRules
      ? { ...item, animRules, keyframes, baseRules }
      : { ...item, animRules, keyframes };
  });
  return painter ? withSeasons(full, painter) : full;
}

export function seasonalArt(item: CompiledAvatar, season: Season, customColor: boolean): CompiledAvatar {
  const store = customColor ? customEditions : editions;
  let cache = store.get(item);
  const cached = cache?.get(season);
  if (cached) return cached;

  const painter = painters.get(item) ?? packPainters.get(item.pack);
  if (!painter) return item;
  if (!cache) store.set(item, cache = new Map());
  const result = { ...item, ...painter(item, season, customColor) };
  cache.set(season, result);
  return result;
}

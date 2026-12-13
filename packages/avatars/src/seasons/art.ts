import type { CompiledAvatar } from "../generated/types.js";
import type { Season } from "./calendar.js";

type Paint = (item: CompiledAvatar, season: Season, customColor: boolean) => Partial<CompiledAvatar>;

// Keep the pack-specific artwork in its own import graph. Compile an edition
// once on first use so the renderer can reuse its SVG templates and styles.
const painters = new WeakMap<CompiledAvatar, Paint>();
const editions = new WeakMap<CompiledAvatar, Map<Season, CompiledAvatar>>();
const customEditions = new WeakMap<CompiledAvatar, Map<Season, CompiledAvatar>>();

export function withSeasons(items: readonly CompiledAvatar[], painter: Paint): readonly CompiledAvatar[] {
  for (const item of items) painters.set(item, painter);
  return items;
}

export function seasonalArt(item: CompiledAvatar, season: Season, customColor: boolean): CompiledAvatar {
  const store = customColor ? customEditions : editions;
  let cache = store.get(item);
  const cached = cache?.get(season);
  if (cached) return cached;

  const painter = painters.get(item);
  if (!painter) return item;
  if (!cache) store.set(item, cache = new Map());
  const result = { ...item, ...painter(item, season, customColor) };
  cache.set(season, result);
  return result;
}

import type { CompiledAvatar } from "./generated/types.js";

export const AVATAR_COLLECTIONS = ["friendly", "professional", "playful", "calm", "all"] as const;
export type AvatarCollection = (typeof AVATAR_COLLECTIONS)[number];

const cache = new WeakMap<readonly CompiledAvatar[], Map<AvatarCollection, readonly CompiledAvatar[]>>();

export function filterCollection(pool: readonly CompiledAvatar[], collection: AvatarCollection) {
  if (collection === "all") return pool;
  let matches = cache.get(pool);
  if (!matches) cache.set(pool, matches = new Map());
  let result = matches.get(collection);
  if (!result) {
    if (!AVATAR_COLLECTIONS.includes(collection)) throw new RangeError("Invalid avatar collection");
    result = pool.filter(item => item.collections?.includes(collection));
    if (!result.length) throw new RangeError("No avatars in this pool match the collection");
    matches.set(collection, result);
  }
  return result;
}

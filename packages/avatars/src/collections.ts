import type { AvatarId, CompiledAvatar } from "./generated/types.js";

export const AVATAR_COLLECTIONS = ["friendly", "professional", "playful", "calm", "all"] as const;
export type AvatarCollection = (typeof AVATAR_COLLECTIONS)[number];

const selections = {
  friendly: [
    "doodles/winking", "doodles/sparkling", "doodles/starry-grin", "doodles/blissful", "doodles/beaming", "doodles/shy",
    "blocks/bright-eyed", "blocks/zen-bliss", "blocks/shy-glance", "blocks/ecstatic-pop", "blocks/sunny-grin",
    "blocks/curious-tilt", "blocks/gentle-calm", "blocks/starry-beam",
    "profiles/blue-boater", "profiles/chestnut-fringe", "profiles/charcoal-fade", "profiles/floppy-dog",
    "profiles/flower-bob", "profiles/grey-ball-cap", "profiles/round-frames", "profiles/silver-bun",
    "profiles/swept-bun", "profiles/tabby-cat", "profiles/warm-receding", "profiles/yellow-bow",
    "bloom/chuckle", "bloom/wink", "bloom/giddy",
    "stamps/beaming", "stamps/delighted",
    "pixels/beret", "pixels/headphones", "pixels/ball-cap", "pixels/sprout", "pixels/blossom", "pixels/side-sweep", "pixels/spark",
    "blots/hehe", "blots/yippee", "blots/starstruck", "blots/wink",
    "bauhaus/clover", "bauhaus/cuppa", "bauhaus/pip", "bauhaus/chime", "bauhaus/plop", "bauhaus/flare",
  ],
  professional: [
    "doodles/blissful", "doodles/beaming", "doodles/shy",
    "blocks/bright-eyed", "blocks/curious-tilt", "blocks/gentle-calm", "blocks/thoughtful-hm",
    "profiles/bald-moustache", "profiles/brush-pompadour", "profiles/charcoal-fade", "profiles/chestnut-fringe",
    "profiles/combed-side-part", "profiles/copper-side-part", "profiles/flat-top", "profiles/hero-side-part",
    "profiles/notched-fringe", "profiles/rolled-quiff", "profiles/round-frames", "profiles/scalloped-bob",
    "profiles/silver-bun", "profiles/square-frames", "profiles/swept-bun", "profiles/temple-comb", "profiles/victory-roll",
    "bloom/peeking", "bloom/smirk",
    "stamps/delighted", "stamps/beaming",
    "pixels/beret", "pixels/side-sweep", "pixels/bucket-hat",
    "blots/meh", "blots/yippee",
    "bauhaus/frill", "bauhaus/quill", "bauhaus/vault", "bauhaus/dawn",
  ],
  playful: [
    "doodles/tongue-out", "doodles/winking", "doodles/sparkling", "doodles/starry-grin", "doodles/laughing-tear",
    "doodles/sunglasses", "doodles/heart-eyes",
    "blocks/manic-glee", "blocks/wink-swagger", "blocks/cheeky-bleb", "blocks/ecstatic-pop", "blocks/sunny-grin", "blocks/starry-beam",
    "profiles/blue-visor", "profiles/floppy-dog", "profiles/flower-bob", "profiles/green-helmet", "profiles/tabby-cat", "profiles/yellow-bow",
    "bloom/chuckle", "bloom/wink", "bloom/giddy",
    "stamps/wink", "stamps/shades", "stamps/beaming", "stamps/stifled-laugh",
    "pixels/headphones", "pixels/shades", "pixels/cat-ears", "pixels/sprout", "pixels/crown", "pixels/goggles", "pixels/spark",
    "blots/mlem", "blots/hehe", "blots/swoon", "blots/yippee", "blots/starstruck", "blots/nom", "blots/wink",
    "bauhaus/dizzy", "bauhaus/fizz", "bauhaus/pip", "bauhaus/fiddle", "bauhaus/skip", "bauhaus/curl", "bauhaus/glint", "bauhaus/streak",
  ],
  calm: [
    "doodles/blissful", "doodles/beaming", "doodles/shy",
    "blocks/zen-bliss", "blocks/shy-glance", "blocks/snooze-drift", "blocks/cozy-doze", "blocks/gentle-calm",
    "profiles/chestnut-fringe", "profiles/copper-side-part", "profiles/first-curl", "profiles/scalloped-bob",
    "profiles/silver-bun", "profiles/swept-bun", "profiles/warm-receding",
    "bloom/peeking", "bloom/drowsy", "bloom/smirk",
    "stamps/delighted", "stamps/drowsy",
    "pixels/beanie", "pixels/sprout", "pixels/blossom", "pixels/tilted-nap",
    "blots/snooze", "blots/meh",
    "bauhaus/cuppa", "bauhaus/frill", "bauhaus/chime", "bauhaus/drift", "bauhaus/vault",
  ],
} satisfies Record<Exclude<AvatarCollection, "all">, AvatarId[]>;

const cache = new WeakMap<readonly CompiledAvatar[], Map<AvatarCollection, readonly CompiledAvatar[]>>();

export function filterCollection(pool: readonly CompiledAvatar[], collection: AvatarCollection) {
  if (collection === "all") return pool;
  let matches = cache.get(pool);
  if (!matches) cache.set(pool, matches = new Map());
  let result = matches.get(collection);
  if (!result) {
    if (!AVATAR_COLLECTIONS.includes(collection)) throw new RangeError("Invalid avatar collection");
    const ids = new Set<string>(selections[collection]);
    result = pool.filter(item => ids.has(item.id));
    if (!result.length) throw new RangeError("No avatars in this pool match the collection");
    matches.set(collection, result);
  }
  return result;
}

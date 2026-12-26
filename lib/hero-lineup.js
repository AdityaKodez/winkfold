export const desktopFillLimit = 16;
export const mobileFillLimit = 36;

export function defaultHeroSlug(name) {
  return name.toLowerCase().replaceAll(" ", "-");
}

const openingIds = new Set([
  "doodles/winking", "blocks/bright-eyed", "profiles/blue-boater",
  "bloom/chuckle", "stamps/wink", "pixels/beret", "doodles/heart-eyes", "blocks/cheeky-bleb", "profiles/yellow-bow",
  "pixels/headphones", "doodles/sunglasses", "profiles/tabby-cat",
]);

const pieceIds = [
  "blocks/cheeky-bleb", "doodles/starry-grin", "planets/lagoon",
  "stamps/wink", "bloom/wink", "profiles/yellow-bow",
  "blocks/ecstatic-pop", "doodles/beaming", "profiles/tabby-cat",
  "bloom/chuckle", "planets/ember", "profiles/floppy-dog", "stamps/beaming",
  "doodles/sunglasses", "profiles/blue-boater", "pixels/beret",
  "stamps/shades", "profiles/round-frames", "pixels/headphones",
  "blocks/wink-swagger",
];

export function heroLineup(catalog) {
  const byId = new Map(catalog.map(item => [item.id, item]));
  const face = id => {
    const asset = byId.get(id);
    if (!asset) throw new Error(`Unknown hero avatar: ${id}`);
    return asset;
  };
  const packs = ["doodles", "blocks", "profiles", "bloom", "stamps", "pixels", "blots", "bauhaus", "planets", "petals"].map(pack => catalog.filter(a => a.pack === pack));
  const mixed = Array.from({ length: Math.max(...packs.map(p => p.length)) }, (_, i) =>
    packs.flatMap(p => p[i] ? [p[i]] : [])
  ).flat();
  const lineup = [...Array.from(openingIds, face), ...mixed.filter(a => !openingIds.has(a.id))];
  return { lineup, pieces: pieceIds.map(face) };
}

"use client";

import { ALL_AVATAR_ART } from "@winkfold/avatars/art";
import { PACKS } from "@/lib/avatar-packs";
import { createGridAvatar } from "./grid-avatar";

// Both grid views already load the catalog. Its stable order also gives each
// SVG a short, unique prefix for clip paths, gradients and internal links.
const gridItems = ALL_AVATAR_ART.map(({ id, slug, name, pack }, index) => ({ id, slug, name, pack, index }));
export type LibraryAvatarItem = (typeof gridItems)[number];
export const itemsByPack = Object.fromEntries(PACKS.map(({ id }) => [
  id, gridItems.filter(item => item.pack === id),
]));

export const GridAvatar = createGridAvatar(ALL_AVATAR_ART);

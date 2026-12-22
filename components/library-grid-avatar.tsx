"use client";

import { memo } from "react";
import {
  ALL_AVATAR_ART as ALL_AVATARS, buildAvatarSvg, escapeXml, type AvatarShape,
} from "@winkfold/avatars/art";
import { PACKS } from "@/lib/avatar-packs";
import { paletteColors, type PaletteSelection } from "@/lib/library-palettes";

// Both grid views already load the catalog. Its stable order also gives each
// SVG a short, unique prefix for clip paths, gradients and internal links.
const gridItems = ALL_AVATARS.map(({ id, slug, name, pack }, index) => ({ id, slug, name, pack, index }));
export type LibraryAvatarItem = (typeof gridItems)[number];
export const itemsByPack = Object.fromEntries(PACKS.map(({ id }) => [
  id, gridItems.filter(item => item.pack === id),
]));

interface CachedGridSvg {
  readonly viewBox: string;
  readonly className: string;
  readonly dataAttributes: Record<string, string>;
  readonly html: { readonly __html: string };
}

const gridSvgCache = new Map<string, CachedGridSvg>();

function getGridSvg(
  avatar: string,
  name: string,
  shape: AvatarShape,
  palette: PaletteSelection,
  colors: ReturnType<typeof paletteColors>,
  size: number,
  interactive: boolean,
  motion: "hover" | "auto",
  title: string | undefined,
  idPrefix: string
): CachedGridSvg {
  const key = `${idPrefix}|${avatar}|${name}|${shape}|${palette}|${size}|${interactive ? 1 : 0}|${motion}`;
  const cached = gridSvgCache.get(key);
  if (cached) return cached;
  const built = buildAvatarSvg(
    ALL_AVATARS,
    { name, avatar, shape, colors, size, motion, interactive, title, idPrefix },
    undefined,
    false
  );
  const titleTag = built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "";
  const entry: CachedGridSvg = {
    viewBox: built.viewBox,
    className: built.rootClass ? `wf-lib-grid-svg ${built.rootClass}` : "wf-lib-grid-svg",
    dataAttributes: built.dataAttributes,
    html: { __html: `${titleTag}${built.innerMarkup}` },
  };
  if (gridSvgCache.size >= 1200) gridSvgCache.clear();
  gridSvgCache.set(key, entry);
  return entry;
}

// Ultra-lean, zero-hook avatar renderer for Library grid cards.
// Avoids mounting React hooks/effects per SVG while emitting identical DOM markup.
export const GridAvatar = memo(function GridAvatar({
  avatar, name, shape, palette, colors, size, interactive = false, motion = "hover", title, idPrefix, accessibleLabel,
}: {
  avatar: string;
  name: string;
  shape: AvatarShape;
  palette: PaletteSelection;
  colors?: ReturnType<typeof paletteColors>;
  size: number;
  interactive?: boolean;
  motion?: "hover" | "auto";
  title?: string;
  idPrefix: string;
  accessibleLabel?: string;
}) {
  const svg = getGridSvg(avatar, name, shape, palette, colors, size, interactive, motion, title, idPrefix);
  return (
    <svg
      viewBox={svg.viewBox}
      width={size}
      height={size}
      fill="none"
      {...svg.dataAttributes}
      role={accessibleLabel ? "button" : undefined}
      tabIndex={accessibleLabel ? 0 : -1}
      aria-hidden={accessibleLabel ? undefined : true}
      aria-label={accessibleLabel}
      className={svg.className}
      dangerouslySetInnerHTML={svg.html}
    />
  );
});

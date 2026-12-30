import { memo } from "react";
import type { AvatarShape, CompiledAvatar } from "@winkfold/avatars/art";
import { buildAvatarSvg, escapeXml } from "@/lib/avatar-engine";
import { paletteColors, type PaletteSelection } from "@/lib/library-palettes";

interface CachedGridSvg {
  readonly viewBox: string;
  readonly className: string;
  readonly dataAttributes: Record<string, string>;
  readonly html: { readonly __html: string };
}

const gridSvgCaches = new WeakMap<readonly CompiledAvatar[], Map<string, CachedGridSvg>>();

function getGridSvg(
  pool: readonly CompiledAvatar[],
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
  let gridSvgCache = gridSvgCaches.get(pool);
  if (!gridSvgCache) {
    gridSvgCache = new Map();
    gridSvgCaches.set(pool, gridSvgCache);
  }
  const key = `${idPrefix}|${avatar}|${name}|${shape}|${palette}|${size}|${interactive ? 1 : 0}|${motion}`;
  const cached = gridSvgCache.get(key);
  if (cached) return cached;
  const built = buildAvatarSvg(
    pool,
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

export interface GridAvatarProps {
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
}

// Ultra-lean, zero-hook avatar renderer for Library grid cards.
// Avoids mounting React hooks/effects per SVG while emitting identical DOM markup.
export function renderGridAvatar(pool: readonly CompiledAvatar[], {
  avatar, name, shape, palette, colors, size, interactive = false, motion = "hover", title, idPrefix, accessibleLabel,
}: GridAvatarProps) {
  const svg = getGridSvg(pool, avatar, name, shape, palette, colors, size, interactive, motion, title, idPrefix);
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
}

export function createGridAvatar(pool: readonly CompiledAvatar[]) {
  return memo(function GridAvatar(props: GridAvatarProps) {
    return renderGridAvatar(pool, props);
  });
}

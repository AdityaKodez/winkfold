"use client";

import type { AvatarPack, AvatarShape, CompiledAvatar } from "@winkfold/avatars/art";
import { createContext, memo, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PaletteSelection } from "@/lib/library-palettes";
import { loadFruitGrid } from "@/lib/fruit-grid";
import { getLibraryGridSsrArtwork } from "@/lib/pack-grid-ssr";
import { renderGridAvatar, type GridAvatarProps } from "./grid-avatar";

export type LibraryGridDisplay = { shape: AvatarShape; palette: PaletteSelection };
type GridArtwork = { pool: readonly CompiledAvatar[]; shape?: AvatarShape };

const artworkLoaders: Record<Exclude<AvatarPack, "fruits">, () => Promise<readonly CompiledAvatar[]>> = {
  doodles: () => import("@/packages/avatars/dist/seasons/doodles.js").then(mod => mod.DOODLES_ART),
  blocks: () => import("@/packages/avatars/dist/seasons/blocks.js").then(mod => mod.BLOCKS_ART),
  profiles: () => import("@/packages/avatars/dist/seasons/profiles.js").then(mod => mod.PROFILES_ART),
  bloom: () => import("@/packages/avatars/dist/seasons/bloom.js").then(mod => mod.BLOOM_ART),
  stamps: () => import("@/packages/avatars/dist/seasons/stamps.js").then(mod => mod.STAMPS_ART),
  pixels: () => import("@/packages/avatars/dist/seasons/pixels.js").then(mod => mod.PIXELS_ART),
  blots: () => import("@/packages/avatars/dist/seasons/blots.js").then(mod => mod.BLOTS_ART),
  bauhaus: () => import("@/packages/avatars/dist/seasons/bauhaus.js").then(mod => mod.BAUHAUS_ART),
  planets: () => import("@/packages/avatars/dist/generated/planets-art.js").then(mod => mod.PLANETS_ART),
  petals: () => import("@/packages/avatars/dist/generated/petals-art.js").then(mod => mod.PETALS_ART),
};

const artworkPromises = new Map<string, Promise<GridArtwork>>();

function loadArtwork(pack: AvatarPack, shape: AvatarShape): Promise<GridArtwork> {
  const key = pack === "fruits" ? `${pack}:${shape}` : pack;
  let promise = artworkPromises.get(key);
  if (!promise) {
    promise = (pack === "fruits" ? loadFruitGrid(shape) : artworkLoaders[pack]())
      .then(pool => ({ pool, ...(pack === "fruits" ? { shape } : {}) }));
    promise.catch(() => artworkPromises.delete(key));
    artworkPromises.set(key, promise);
  }
  return promise;
}

function displayKey({ shape, palette }: LibraryGridDisplay) {
  return `${shape}:${palette}`;
}

function findSsrPreview(id: string, key: string) {
  if (typeof document === "undefined") return null;
  const node = document.getElementById(id);
  return node?.dataset.wfPreview === key && node.firstElementChild ? node : null;
}

export const LibraryGridArtwork = createContext<GridArtwork | null>(null);

export function useLibraryGridArtwork(
  pack: AvatarPack,
  firstIndex: number | undefined,
  initialDisplay: LibraryGridDisplay,
  display: LibraryGridDisplay,
) {
  const root = useRef<HTMLUListElement>(null);
  const [artwork, setArtwork] = useState<GridArtwork | null>(null);
  const [failed, setFailed] = useState(false);
  const [hasSsrArtwork] = useState(() =>
    !!findSsrPreview(`wf-c${firstIndex}-preview`, displayKey(initialDisplay)));
  const [restoringDisplay] = useState(() =>
    typeof document !== "undefined" && !!document.querySelector(".wf-lib-page > script[data-restore=display]"));
  const needsArtwork = firstIndex !== undefined && (restoringDisplay || !hasSsrArtwork ||
    display.shape !== initialDisplay.shape || display.palette !== initialDisplay.palette);
  const staleFruitShape = pack === "fruits" && artwork !== null && artwork.shape !== display.shape;
  const shouldLoad = (needsArtwork && !artwork) || staleFruitShape;

  useLayoutEffect(() => {
    root.current?.toggleAttribute("data-wf-awaits-preview", restoringDisplay && !artwork && !failed);
  }, [artwork, failed, restoringDisplay]);

  useEffect(() => {
    if (!shouldLoad) return;
    let cancelled = false;
    void loadArtwork(pack, display.shape).then(
      value => { if (!cancelled) { setFailed(false); setArtwork(value); } },
      () => { if (!cancelled) setFailed(true); },
    );
    return () => { cancelled = true; };
  }, [shouldLoad, pack, display.shape]);

  return { artwork, failed: failed && (needsArtwork || staleFruitShape), root };
}

export const GridAvatar = memo(function LibraryGridAvatar(props: GridAvatarProps) {
  const context = useContext(LibraryGridArtwork);
  const pack = props.avatar.split("/")[0] as AvatarPack;
  const ssrPool = context ? null : getLibraryGridSsrArtwork(pack, props.shape);
  const artwork = context ?? (ssrPool ? { pool: ssrPool, ...(pack === "fruits" ? { shape: props.shape } : {}) } : null);
  const id = `${props.idPrefix}-preview`;
  const key = displayKey(props);
  const [initialKey] = useState(key);
  const [html] = useState(() => findSsrPreview(id, key)?.innerHTML);

  if (artwork) {
    const renderProps = artwork.shape ? { ...props, shape: artwork.shape } : props;
    return (
      <span className="wf-lib-grid-preview" id={id} data-wf-preview={key}>
        {renderGridAvatar(artwork.pool, renderProps)}
      </span>
    );
  }
  return (
    <span
      className="wf-lib-grid-preview"
      id={id}
      data-wf-preview={initialKey}
      dangerouslySetInnerHTML={html === undefined ? undefined : { __html: html }}
    />
  );
});

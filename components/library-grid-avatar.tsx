"use client";

import catalog from "@winkfold/avatars/catalog";
import type { AvatarPack, AvatarShape, CompiledAvatar } from "@winkfold/avatars/art";
import { createContext, memo, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PACKS } from "@/lib/avatar-packs";
import type { PaletteSelection } from "@/lib/library-palettes";
import { libraryGridSsrArtwork } from "@/lib/pack-grid-ssr";
import { renderGridAvatar, type GridAvatarProps } from "./grid-avatar";

export const gridItems = catalog.map(({ id, slug, name, pack }, index) => ({ id, slug, name, pack: pack as AvatarPack, index }));
export type LibraryAvatarItem = (typeof gridItems)[number];
export const itemsByPack = Object.fromEntries(PACKS.map(({ id }) => [
  id, gridItems.filter(item => item.pack === id),
]));

export type LibraryGridDisplay = { shape: AvatarShape; palette: PaletteSelection };

const artworkLoaders: Record<AvatarPack, () => Promise<readonly CompiledAvatar[]>> = {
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

const artworkPromises = new Map<AvatarPack, Promise<readonly CompiledAvatar[]>>();

function loadArtwork(pack: AvatarPack) {
  let promise = artworkPromises.get(pack);
  if (!promise) {
    promise = artworkLoaders[pack]();
    artworkPromises.set(pack, promise);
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

export const LibraryGridArtwork = createContext<readonly CompiledAvatar[] | null>(null);

export function useLibraryGridArtwork(
  pack: AvatarPack,
  firstIndex: number | undefined,
  initialDisplay: LibraryGridDisplay,
  display: LibraryGridDisplay,
) {
  const root = useRef<HTMLUListElement>(null);
  const [artwork, setArtwork] = useState<readonly CompiledAvatar[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [hasSsrArtwork] = useState(() => !!libraryGridSsrArtwork ||
    !!findSsrPreview(`wf-c${firstIndex}-preview`, displayKey(initialDisplay)));
  const [restoringDisplay] = useState(() =>
    typeof document !== "undefined" && !!document.querySelector(".wf-lib-page > script[data-restore=display]"));
  const needsArtwork = firstIndex !== undefined && (restoringDisplay || !hasSsrArtwork ||
    display.shape !== initialDisplay.shape || display.palette !== initialDisplay.palette);

  useLayoutEffect(() => {
    root.current?.toggleAttribute("data-wf-awaits-preview", restoringDisplay && !artwork);
  }, [artwork, restoringDisplay]);

  useEffect(() => {
    if (!needsArtwork || artwork) return;
    let cancelled = false;
    void loadArtwork(pack).then(
      pool => { if (!cancelled) setArtwork(pool); },
      () => { if (!cancelled) setFailed(true); },
    );
    return () => { cancelled = true; };
  }, [artwork, needsArtwork, pack]);

  return { artwork, failed: failed && needsArtwork, root };
}

export const GridAvatar = memo(function LibraryGridAvatar(props: GridAvatarProps) {
  const artwork = useContext(LibraryGridArtwork) ?? libraryGridSsrArtwork;
  const id = `${props.idPrefix}-preview`;
  const key = displayKey(props);
  const [initialKey] = useState(key);
  const [html] = useState(() => findSsrPreview(id, key)?.innerHTML);

  if (artwork) {
    return (
      <span className="wf-lib-grid-preview" id={id} data-wf-preview={key}>
        {renderGridAvatar(artwork, props)}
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

import type { AvatarShape, CompiledAvatar } from "@winkfold/avatars/art";

const gridFiles: Record<AvatarShape, string> = {
  auto: "field-fruits-grid-auto.json",
  circle: "field-fruits-grid-circle.json",
  squircle: "field-fruits-grid-squircle.json",
  square: "field-fruits-grid-square.json",
};

const artQuery = typeof process === "undefined" ? "" : process.env.WINKFOLD_ART_QUERY ?? "";
const gridPromises = new Map<AvatarShape, Promise<readonly CompiledAvatar[]>>();

/** Load the static preview bundle without wrapping it in an executable JS chunk. */
export function loadFruitGrid(shape: AvatarShape): Promise<readonly CompiledAvatar[]> {
  let promise = gridPromises.get(shape);
  if (!promise) {
    promise = fetch(`/art/${gridFiles[shape]}${artQuery}`).then(async response => {
      if (!response.ok) throw new Error(`Could not load fruit grid (${response.status})`);
      return await response.json() as readonly CompiledAvatar[];
    });
    promise.catch(() => gridPromises.delete(shape));
    gridPromises.set(shape, promise);
  }
  return promise;
}

const prefetchedTextureUrls = new Set<string>();
const textureUrlRe = /href="(\/art\/fruit-textures\/[a-f0-9]+\.webp)"/g;

function prefetchTextures(pool: readonly CompiledAvatar[], isCancelled: () => boolean) {
  const urls: string[] = [];
  for (const item of pool) {
    const drawings = [item.body, ...Object.values(item.shapes ?? {})];
    for (const drawing of drawings) {
      for (const match of drawing.matchAll(textureUrlRe)) {
        const url = match[1];
        if (prefetchedTextureUrls.has(url)) continue;
        prefetchedTextureUrls.add(url);
        urls.push(url);
      }
    }
  }
  let index = 0;
  const pump = () => {
    if (isCancelled()) return;
    for (const end = Math.min(index + 12, urls.length); index < end; index++) {
      const image = new Image();
      image.decoding = "async";
      image.src = urls[index];
    }
    if (index < urls.length) window.setTimeout(pump, 90);
  };
  pump();
}

/** Warm alternate shape data after the first paint so switching shapes does not wait on the network. */
export function prefetchFruitGrids(): () => void {
  if (typeof window === "undefined") return () => {};
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || connection?.effectiveType === "2g" || connection?.effectiveType === "slow-2g") return () => {};
  const timers: number[] = [];
  const shapes = Object.keys(gridFiles) as AvatarShape[];
  timers.push(window.setTimeout(() => {
    shapes.forEach((shape, index) => {
      timers.push(window.setTimeout(() => {
        void loadFruitGrid(shape).then(pool => prefetchTextures(pool, () => cancelled)).catch(() => {});
      }, index * 450));
    });
  }, 1400));
  let cancelled = false;
  return () => {
    cancelled = true;
    timers.forEach(timer => window.clearTimeout(timer));
  };
}

import type { AvatarShape } from "@winkfold/avatars/art";
import { createAvatarComponent } from "../packages/avatars/dist/react/avatar-renderer.js";
import { renderSvgFromPool, resolveFromPool } from "../packages/avatars/dist/engine.js";
import type { FruitRenderer } from "./avatar-inspector";
import { loadFruitGrid } from "@/lib/fruit-grid";

// The grid already holds the vector paths, animation rules and pivots.
// Only fetch the full-resolution WebP layers for the active shape.
async function createFruitRenderer(shape: AvatarShape, signal: AbortSignal): Promise<FruitRenderer> {
  const url = `/art/field-fruits-inspector-${shape}.json${process.env.WINKFOLD_ART_QUERY ?? ""}`;
  const [previews, response] = await Promise.all([loadFruitGrid(shape), fetch(url, { signal })]);
  if (!response.ok) throw new Error(`Could not load fruit textures (${response.status})`);
  const textures = await response.json();
  const pool = previews.map(item => {
    const layers: unknown = textures[item.slug];
    if (!Array.isArray(layers)) throw new Error(`Missing textures for ${item.id}`);
    const drawing = shape === "auto" ? item.body : item.shapes![shape];
    let index = 0;
    const original = drawing.replace(/data:image\/webp;base64,[^"]+|\/art\/fruit-textures\/[a-f0-9]+\.webp/g, () => {
      const data = layers[index++];
      if (typeof data !== "string" || !/^UklGR[A-Za-z0-9+/]+=*$/.test(data)) throw new Error(`Invalid texture for ${item.id}`);
      return `data:image/webp;base64,${data}`;
    });
    if (index !== layers.length) throw new Error(`Unexpected texture count for ${item.id}`);
    return shape === "auto" ? { ...item, body: original } : { ...item, shapes: { [shape]: original } };
  });
  return {
    shape,
    Avatar: createAvatarComponent(pool, "FruitPreview"),
    resolve: options => resolveFromPool(pool, options),
    renderSvg: options => renderSvgFromPool(pool, options),
  };
}

const rendererPromises = new Map<AvatarShape, Promise<FruitRenderer>>();

export function loadFruitRenderer(shape: AvatarShape, signal: AbortSignal): Promise<FruitRenderer> {
  let promise = rendererPromises.get(shape);
  if (!promise) {
    promise = createFruitRenderer(shape, signal);
    promise.catch(() => {
      if (rendererPromises.get(shape) === promise) rendererPromises.delete(shape);
    });
    rendererPromises.set(shape, promise);
  }
  return promise.then(renderer => {
    if (signal.aborted) throw new DOMException("Fruit renderer load aborted", "AbortError");
    return renderer;
  });
}

import sharp from "sharp";

const transcodeCache = new Map();

function cachedTranscode(source, transcode) {
  let pending = transcodeCache.get(source);
  if (!pending) {
    pending = transcode();
    transcodeCache.set(source, pending);
    if (transcodeCache.size > 64) transcodeCache.delete(transcodeCache.keys().next().value);
    pending.catch(() => {
      if (transcodeCache.get(source) === pending) transcodeCache.delete(source);
    });
  }
  return pending;
}

/**
 * Resvg can't read WebP, which Fruits uses for its paintings. It leaves them out without an error.
 * @param {string} svg
 */
export async function decodeWebp(svg) {
  const sources = [...new Set(svg.match(/data:image\/webp;base64,[^"]+/g) ?? [])];
  if (!sources.length) return svg;
  const images = await Promise.all(sources.map(source => cachedTranscode(source, () =>
    sharp(Buffer.from(source.slice(source.indexOf(",") + 1), "base64")).png({ compressionLevel: 1 }).toBuffer())));
  return sources.reduce((out, source, index) => out.replaceAll(source, `data:image/png;base64,${images[index].toString("base64")}`), svg);
}

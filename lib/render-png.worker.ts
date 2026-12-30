import { crc32, deflateSync } from "node:zlib";
import decode, { init as initWebp } from "@jsquash/webp/decode.js";
import webpWasm from "@jsquash/webp/codec/dec/webp_dec.wasm?module";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm?module";

await initWasm(wasm);

export function renderPng(svg: string, size: number) {
  const renderer = new Resvg(svg, { fitTo: { mode: "width", value: size }, font: { loadSystemFonts: false } });
  try {
    const image = renderer.render();
    try {
      return Uint8Array.from(image.asPng());
    } finally {
      image.free();
    }
  } finally {
    renderer.free();
  }
}

function pngChunk(type: string, data: Uint8Array) {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, "latin1");
  chunk.set(data, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, data.length + 8)), data.length + 8);
  return chunk;
}

function encodePng({ data, width, height }: ImageData) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6], 8); // 8-bit RGBA
  const stride = width * 4;
  const rows = Buffer.alloc((stride + 1) * height); // Each row starts with filter type 0.
  for (let row = 0; row < height; row++) {
    rows.set(data.subarray(row * stride, (row + 1) * stride), row * (stride + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(rows, { level: 1 })),
    pngChunk("IEND", new Uint8Array()),
  ]);
}

let webpReady: Promise<void> | undefined;

const transcodeCache = new Map<string, Promise<Buffer>>();

function cachedTranscode(source: string, transcode: () => Promise<Buffer>): Promise<Buffer> {
  let pending = transcodeCache.get(source);
  if (!pending) {
    pending = transcode();
    transcodeCache.set(source, pending);
    if (transcodeCache.size > 64) transcodeCache.delete(transcodeCache.keys().next().value!);
    pending.catch(() => {
      if (transcodeCache.get(source) === pending) transcodeCache.delete(source);
    });
  }
  return pending;
}

/** Resvg can't read WebP and leaves it out without an error. Sharp doesn't run on Workers. */
export async function decodeWebp(svg: string) {
  const sources = [...new Set(svg.match(/data:image\/webp;base64,[^"]+/g) ?? [])];
  if (!sources.length) return svg;
  await (webpReady ??= initWebp(webpWasm));
  let out = svg;
  for (const source of sources) {
    const png = await cachedTranscode(source, async () => {
      const image = await decode(Uint8Array.from(Buffer.from(source.slice(source.indexOf(",") + 1), "base64")).buffer);
      return encodePng(image);
    });
    out = out.replaceAll(source, `data:image/png;base64,${png.toString("base64")}`);
  }
  return out;
}

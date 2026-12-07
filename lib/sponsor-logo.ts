import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { crc32, inflateSync } from "node:zlib";

export type DecodedSponsorLogo = {
  extension: "png" | "jpg" | "webp";
  content: string;
  sha256: string;
  width: number;
  height: number;
};

type Dims = { width: number; height: number };

const MAX_LOGO_DIMENSION = 4096;
const MAX_LOGO_PIXELS = 16_777_216;
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ADAM7_PASSES: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2],
];
const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const EXPECTED_SHARP_FORMAT: Record<DecodedSponsorLogo["extension"], string> = {
  png: "png", jpg: "jpeg", webp: "webp",
};

function validDimensions(width: number, height: number): boolean {
  return (
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width >= 1 &&
    height >= 1 &&
    width <= MAX_LOGO_DIMENSION &&
    height <= MAX_LOGO_DIMENSION &&
    width * height <= MAX_LOGO_PIXELS
  );
}

function pngChannels(colorType: number, bitDepth: number): number | undefined {
  if (colorType === 0 && [1, 2, 4, 8, 16].includes(bitDepth)) return 1;
  if (colorType === 3 && [1, 2, 4, 8].includes(bitDepth)) return 1;
  if (bitDepth !== 8 && bitDepth !== 16) return undefined;
  return colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 6 ? 4 : undefined;
}

function decodePng(bytes: Buffer): Dims | undefined {
  if (bytes.length < 33 || bytes.subarray(0, 8).compare(PNG_SIG) !== 0) return undefined;

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let channels: number | undefined;
  let sawIhdr = false;
  let sawPlte = false;
  let sawIend = false;
  const idatChunks: Buffer[] = [];

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) return undefined;
    const length = bytes.readUInt32BE(offset);
    if (length > 0x7fffffff || offset + 12 + length > bytes.length) return undefined;
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (bytes.readUInt32BE(dataEnd) !== (crc32(bytes.subarray(offset + 4, dataEnd)) >>> 0)) {
      return undefined;
    }

    if (!sawIhdr) {
      if (type !== "IHDR" || length !== 13) return undefined;
      width = bytes.readUInt32BE(dataStart);
      height = bytes.readUInt32BE(dataStart + 4);
      bitDepth = bytes[dataStart + 8];
      colorType = bytes[dataStart + 9];
      interlace = bytes[dataStart + 12];
      channels = pngChannels(colorType, bitDepth);
      if (
        !validDimensions(width, height) ||
        channels === undefined ||
        bytes[dataStart + 10] !== 0 ||
        bytes[dataStart + 11] !== 0 ||
        (interlace !== 0 && interlace !== 1)
      ) {
        return undefined;
      }
      sawIhdr = true;
    } else if (type === "PLTE") {
      if (length === 0 || length % 3 !== 0 || length > 256 * 3) return undefined;
      sawPlte = true;
    } else if (type === "IDAT") {
      idatChunks.push(bytes.subarray(dataStart, dataEnd));
    } else if (type === "IEND") {
      if (length !== 0) return undefined;
      sawIend = true;
      break;
    }
    offset = dataEnd + 4;
  }

  if (!sawIhdr || !sawIend || idatChunks.length === 0 || channels === undefined) return undefined;
  if (colorType === 3 && !sawPlte) return undefined;

  const scanlines =
    interlace === 0
      ? [{ count: height, rowBytes: Math.ceil((width * channels * bitDepth) / 8) }]
      : ADAM7_PASSES.filter(([x0, y0]) => width > x0 && height > y0).map(([x0, y0, dx, dy]) => ({
          count: Math.ceil((height - y0) / dy),
          rowBytes: Math.ceil((Math.ceil((width - x0) / dx) * channels! * bitDepth) / 8),
        }));

  const expectedLen = scanlines.reduce((sum, p) => sum + p.count * (1 + p.rowBytes), 0);
  if (expectedLen <= 0 || expectedLen > 64 * 1024 * 1024) return undefined;

  let inflated: Buffer;
  try {
    inflated = inflateSync(Buffer.concat(idatChunks), { maxOutputLength: expectedLen + 1 });
  } catch {
    return undefined;
  }
  if (inflated.length !== expectedLen) return undefined;

  let pos = 0;
  for (const pass of scanlines) {
    for (let row = 0; row < pass.count; row++) {
      if (inflated[pos] > 4) return undefined;
      pos += 1 + pass.rowBytes;
    }
  }
  return { width, height };
}

function decodeJpeg(bytes: Buffer): Dims | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;

  let offset = 2;
  let width = 0;
  let height = 0;
  let components = 0;
  let sofMarker = 0;
  let sawSof = false;
  let sawDqt = false;
  let sawDht = false;
  let sawSos = false;
  let sawEntropy = false;
  let sawEoi = false;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) return undefined;
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) return undefined;

    const marker = bytes[offset++];
    if (marker === 0xd9) {
      sawEoi = true;
      break;
    }
    if (marker === 0xd8 || marker === 0x00) return undefined;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;

    if (offset + 2 > bytes.length) return undefined;
    const segLen = bytes.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > bytes.length) return undefined;
    const dataStart = offset + 2;

    if (marker === 0xdb) {
      if (segLen < 67) return undefined;
      sawDqt = true;
    } else if (marker === 0xc4) {
      if (segLen < 19) return undefined;
      sawDht = true;
    } else if (JPEG_SOF_MARKERS.has(marker)) {
      if (segLen < 8) return undefined;
      const precision = bytes[dataStart];
      height = bytes.readUInt16BE(dataStart + 1);
      width = bytes.readUInt16BE(dataStart + 3);
      components = bytes[dataStart + 5];
      if (
        (precision !== 8 && precision !== 12) ||
        !validDimensions(width, height) ||
        components < 1 ||
        components > 4 ||
        segLen !== 8 + components * 3
      ) {
        return undefined;
      }
      sofMarker = marker;
      sawSof = true;
    } else if (marker === 0xda) {
      const scanComponents = bytes[dataStart];
      if (!sawSof || scanComponents < 1 || scanComponents > components || segLen !== 6 + scanComponents * 2) {
        return undefined;
      }
      sawSos = true;
      offset += segLen;

      // Scan entropy-coded data until the next real JPEG marker.
      const entropyStart = offset;
      let foundNextMarker = false;
      while (offset < bytes.length) {
        if (bytes[offset] !== 0xff) {
          offset++;
          continue;
        }
        let next = offset + 1;
        while (next < bytes.length && bytes[next] === 0xff) next++;
        if (next >= bytes.length) return undefined;
        const code = bytes[next];
        if (code === 0x00 || (code >= 0xd0 && code <= 0xd7)) {
          offset = next + 1;
          continue;
        }
        if (offset > entropyStart) sawEntropy = true;
        offset = next - 1;
        foundNextMarker = true;
        break;
      }
      if (!foundNextMarker) return undefined;
      continue;
    }
    offset += segLen;
  }

  const needsHuffman = sofMarker === 0xc0 || sofMarker === 0xc1 || sofMarker === 0xc2;
  return sawSof && sawDqt && (!needsHuffman || sawDht) && sawSos && sawEntropy && sawEoi
    ? { width, height }
    : undefined;
}

function decodeVp8Chunk(chunk: Buffer): Dims | undefined {
  if (chunk.length < 10) return undefined;
  const tag = chunk[0] | (chunk[1] << 8) | (chunk[2] << 16);
  if ((tag & 1) !== 0 || chunk[3] !== 0x9d || chunk[4] !== 0x01 || chunk[5] !== 0x2a) return undefined;
  if (10 + (tag >>> 5) > chunk.length) return undefined;
  const width = chunk.readUInt16LE(6) & 0x3fff;
  const height = chunk.readUInt16LE(8) & 0x3fff;
  return validDimensions(width, height) ? { width, height } : undefined;
}

function decodeVp8lChunk(chunk: Buffer): Dims | undefined {
  if (chunk.length < 6 || chunk[0] !== 0x2f) return undefined;
  const bits = chunk.readUInt32LE(1);
  if ((bits >>> 29) !== 0) return undefined;
  const width = (bits & 0x3fff) + 1;
  const height = ((bits >>> 14) & 0x3fff) + 1;
  return validDimensions(width, height) ? { width, height } : undefined;
}

function decodeAnmfSubChunks(payload: Buffer): boolean {
  if (payload.length < 16) return false;
  let offset = 16;
  let hasImage = false;
  while (offset < payload.length) {
    if (offset + 8 > payload.length) return false;
    const fourcc = payload.toString("ascii", offset, offset + 4);
    const size = payload.readUInt32LE(offset + 4);
    const end = offset + 8 + size;
    if (end > payload.length) return false;
    const sub = payload.subarray(offset + 8, end);
    if (fourcc === "VP8 " || fourcc === "VP8L") {
      if (!(fourcc === "VP8 " ? decodeVp8Chunk(sub) : decodeVp8lChunk(sub))) return false;
      hasImage = true;
    }
    offset = end + (size & 1);
  }
  return hasImage && offset === payload.length;
}

function decodeWebp(bytes: Buffer): Dims | undefined {
  if (bytes.length < 20 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") {
    return undefined;
  }
  const riffSize = bytes.readUInt32LE(4);
  if (riffSize < 12 || 8 + riffSize > bytes.length) return undefined;

  const end = 8 + riffSize;
  let offset = 12;
  let canvas: Dims | undefined;
  let hasImage = false;

  while (offset < end) {
    if (offset + 8 > end) return undefined;
    const fourcc = bytes.toString("ascii", offset, offset + 4);
    const chunkSize = bytes.readUInt32LE(offset + 4);
    const dataEnd = offset + 8 + chunkSize;
    if (dataEnd > end) return undefined;
    const chunk = bytes.subarray(offset + 8, dataEnd);

    if (fourcc === "VP8 " || fourcc === "VP8L") {
      const dims = fourcc === "VP8 " ? decodeVp8Chunk(chunk) : decodeVp8lChunk(chunk);
      if (!dims) return undefined;
      canvas ??= dims;
      hasImage = true;
    } else if (fourcc === "VP8X") {
      if (chunkSize !== 10) return undefined;
      const width = 1 + (chunk[4] | (chunk[5] << 8) | (chunk[6] << 16));
      const height = 1 + (chunk[7] | (chunk[8] << 8) | (chunk[9] << 16));
      if (!validDimensions(width, height)) return undefined;
      canvas = { width, height };
    } else if (fourcc === "ANMF") {
      if (!decodeAnmfSubChunks(chunk)) return undefined;
      hasImage = true;
    }
    offset = dataEnd + (chunkSize & 1);
  }

  return offset === end && canvas && hasImage ? canvas : undefined;
}

type SharpFn = (
  input: Buffer,
  options?: { failOn?: "error"; limitInputPixels?: number }
) => {
  metadata(): Promise<{ format?: string; width?: number; height?: number }>;
  raw(): { toBuffer(): Promise<Buffer> };
};

let cachedSharp: SharpFn | null | undefined;

function loadSharp(): SharpFn | null {
  if (cachedSharp !== undefined) return cachedSharp;
  try {
    const mod = createRequire(import.meta.url)("sharp") as SharpFn | { default?: SharpFn };
    cachedSharp = typeof mod === "function" ? mod : typeof mod?.default === "function" ? mod.default : null;
  } catch {
    cachedSharp = null;
  }
  return cachedSharp;
}

async function verifyPixelDecode(bytes: Buffer, ext: DecodedSponsorLogo["extension"]): Promise<boolean> {
  const sharp = loadSharp();
  if (!sharp) return true;
  try {
    const instance = sharp(bytes, { failOn: "error", limitInputPixels: MAX_LOGO_PIXELS });
    const meta = await instance.metadata();
    if (meta.format !== EXPECTED_SHARP_FORMAT[ext] || !validDimensions(meta.width ?? 0, meta.height ?? 0)) {
      return false;
    }
    return (await instance.raw().toBuffer()).length > 0;
  } catch {
    return false;
  }
}

export async function decodeSponsorLogo(bytes: Buffer): Promise<DecodedSponsorLogo | undefined> {
  if (bytes.length === 0) return undefined;
  const detected =
    (() => {
      const png = decodePng(bytes);
      if (png) return { extension: "png" as const, ...png };
      const jpg = decodeJpeg(bytes);
      if (jpg) return { extension: "jpg" as const, ...jpg };
      const webp = decodeWebp(bytes);
      if (webp) return { extension: "webp" as const, ...webp };
      return undefined;
    })();

  if (!detected || !(await verifyPixelDecode(bytes, detected.extension))) return undefined;

  return {
    ...detected,
    content: bytes.toString("base64"),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

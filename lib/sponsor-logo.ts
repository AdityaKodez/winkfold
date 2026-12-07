import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { inflateSync } from "node:zlib";

export type DecodedSponsorLogo = {
  extension: "png" | "jpg" | "webp";
  content: string;
  sha256: string;
  width: number;
  height: number;
};

const MAX_LOGO_DIMENSION = 4096;
const MAX_LOGO_PIXELS = 16_777_216;

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = CRC32_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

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
  switch (colorType) {
    case 0:
      return [1, 2, 4, 8, 16].includes(bitDepth) ? 1 : undefined;
    case 2:
      return [8, 16].includes(bitDepth) ? 3 : undefined;
    case 3:
      return [1, 2, 4, 8].includes(bitDepth) ? 1 : undefined;
    case 4:
      return [8, 16].includes(bitDepth) ? 2 : undefined;
    case 6:
      return [8, 16].includes(bitDepth) ? 4 : undefined;
    default:
      return undefined;
  }
}

const ADAM7_PASSES: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
];

function decodePng(bytes: Buffer): { width: number; height: number } | undefined {
  if (bytes.length < 33) return undefined;
  if (bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") return undefined;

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
    const expectedCrc = bytes.readUInt32BE(dataEnd);
    const actualCrc = crc32(bytes.subarray(offset + 4, dataEnd));
    if (expectedCrc !== actualCrc) return undefined;

    if (!sawIhdr) {
      if (type !== "IHDR" || length !== 13) return undefined;
      width = bytes.readUInt32BE(dataStart);
      height = bytes.readUInt32BE(dataStart + 4);
      bitDepth = bytes[dataStart + 8];
      colorType = bytes[dataStart + 9];
      const compression = bytes[dataStart + 10];
      const filter = bytes[dataStart + 11];
      interlace = bytes[dataStart + 12];
      channels = pngChannels(colorType, bitDepth);
      if (
        !validDimensions(width, height) ||
        channels === undefined ||
        compression !== 0 ||
        filter !== 0 ||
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
      offset = dataEnd + 4;
      break;
    }

    offset = dataEnd + 4;
  }

  if (!sawIhdr || !sawIend || idatChunks.length === 0 || channels === undefined) return undefined;
  if (colorType === 3 && !sawPlte) return undefined;

  const scanlines: { count: number; rowBytes: number }[] = [];
  if (interlace === 0) {
    scanlines.push({ count: height, rowBytes: Math.ceil((width * channels * bitDepth) / 8) });
  } else {
    for (const [x0, y0, dx, dy] of ADAM7_PASSES) {
      if (width <= x0 || height <= y0) continue;
      const passW = Math.ceil((width - x0) / dx);
      const passH = Math.ceil((height - y0) / dy);
      scanlines.push({ count: passH, rowBytes: Math.ceil((passW * channels * bitDepth) / 8) });
    }
  }

  const expectedInflatedLength = scanlines.reduce(
    (total, pass) => total + pass.count * (1 + pass.rowBytes),
    0
  );
  if (expectedInflatedLength <= 0 || expectedInflatedLength > 64 * 1024 * 1024) return undefined;

  let inflated: Buffer;
  try {
    inflated = inflateSync(Buffer.concat(idatChunks), {
      maxOutputLength: expectedInflatedLength + 1,
    });
  } catch {
    return undefined;
  }
  if (inflated.length !== expectedInflatedLength) return undefined;

  let pos = 0;
  for (const pass of scanlines) {
    for (let row = 0; row < pass.count; row += 1) {
      if (inflated[pos] > 4) return undefined;
      pos += 1 + pass.rowBytes;
    }
  }

  return { width, height };
}

const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function decodeJpeg(bytes: Buffer): { width: number; height: number } | undefined {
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
  let sawEntropyData = false;
  let sawEoi = false;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) return undefined;
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) return undefined;

    const marker = bytes[offset];
    offset += 1;

    if (marker === 0xd9) {
      sawEoi = true;
      break;
    }
    if (marker === 0xd8 || marker === 0x00) return undefined;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;

    if (offset + 2 > bytes.length) return undefined;
    const segmentLength = bytes.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return undefined;
    const dataStart = offset + 2;

    if (marker === 0xdb) {
      if (segmentLength < 67) return undefined;
      sawDqt = true;
      offset += segmentLength;
    } else if (marker === 0xc4) {
      if (segmentLength < 19) return undefined;
      sawDht = true;
      offset += segmentLength;
    } else if (JPEG_SOF_MARKERS.has(marker)) {
      if (segmentLength < 8) return undefined;
      const precision = bytes[dataStart];
      height = bytes.readUInt16BE(dataStart + 1);
      width = bytes.readUInt16BE(dataStart + 3);
      components = bytes[dataStart + 5];
      if (
        (precision !== 8 && precision !== 12) ||
        !validDimensions(width, height) ||
        components < 1 ||
        components > 4 ||
        segmentLength !== 8 + components * 3
      ) {
        return undefined;
      }
      sofMarker = marker;
      sawSof = true;
      offset += segmentLength;
    } else if (marker === 0xda) {
      if (!sawSof) return undefined;
      const scanComponents = bytes[dataStart];
      if (
        scanComponents < 1 ||
        scanComponents > components ||
        segmentLength !== 6 + scanComponents * 2
      ) {
        return undefined;
      }
      sawSos = true;
      offset += segmentLength;

      // Scan entropy-coded data until the next real JPEG marker.
      const entropyStart = offset;
      let foundNextMarker = false;
      while (offset < bytes.length) {
        if (bytes[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        let next = offset + 1;
        while (next < bytes.length && bytes[next] === 0xff) next += 1;
        if (next >= bytes.length) return undefined;
        const code = bytes[next];
        if (code === 0x00 || (code >= 0xd0 && code <= 0xd7)) {
          offset = next + 1;
          continue;
        }
        if (offset > entropyStart) sawEntropyData = true;
        // Leave offset pointing at the marker's 0xFF prefix for the outer loop.
        offset = next - 1;
        foundNextMarker = true;
        break;
      }
      if (!foundNextMarker) return undefined;
    } else {
      offset += segmentLength;
    }
  }

  const requiresHuffman = sofMarker === 0xc0 || sofMarker === 0xc1 || sofMarker === 0xc2;
  if (!sawSof || !sawDqt || (requiresHuffman && !sawDht) || !sawSos || !sawEntropyData || !sawEoi) {
    return undefined;
  }
  return { width, height };
}

function decodeVp8Chunk(chunk: Buffer): { width: number; height: number } | undefined {
  if (chunk.length < 10) return undefined;
  const frameTag = chunk[0] | (chunk[1] << 8) | (chunk[2] << 16);
  const frameType = frameTag & 1;
  const firstPartitionSize = frameTag >>> 5;
  if (frameType !== 0) return undefined;
  if (chunk[3] !== 0x9d || chunk[4] !== 0x01 || chunk[5] !== 0x2a) return undefined;
  if (10 + firstPartitionSize > chunk.length) return undefined;
  const width = chunk.readUInt16LE(6) & 0x3fff;
  const height = chunk.readUInt16LE(8) & 0x3fff;
  return validDimensions(width, height) ? { width, height } : undefined;
}

function decodeVp8lChunk(chunk: Buffer): { width: number; height: number } | undefined {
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
    const dataStart = offset + 8;
    const dataEnd = dataStart + size;
    if (dataEnd > payload.length) return false;
    const sub = payload.subarray(dataStart, dataEnd);
    if (fourcc === "VP8 ") {
      if (!decodeVp8Chunk(sub)) return false;
      hasImage = true;
    } else if (fourcc === "VP8L") {
      if (!decodeVp8lChunk(sub)) return false;
      hasImage = true;
    }
    offset = dataEnd + (size & 1);
  }
  return hasImage && offset === payload.length;
}

function decodeWebp(bytes: Buffer): { width: number; height: number } | undefined {
  if (bytes.length < 20) return undefined;
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") {
    return undefined;
  }
  const riffSize = bytes.readUInt32LE(4);
  if (riffSize < 12 || 8 + riffSize > bytes.length) return undefined;

  const end = 8 + riffSize;
  let offset = 12;
  let canvas: { width: number; height: number } | undefined;
  let hasImagePayload = false;

  while (offset < end) {
    if (offset + 8 > end) return undefined;
    const fourcc = bytes.toString("ascii", offset, offset + 4);
    const chunkSize = bytes.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkSize;
    if (dataEnd > end) return undefined;
    const chunk = bytes.subarray(dataStart, dataEnd);

    if (fourcc === "VP8 ") {
      const dims = decodeVp8Chunk(chunk);
      if (!dims) return undefined;
      canvas ??= dims;
      hasImagePayload = true;
    } else if (fourcc === "VP8L") {
      const dims = decodeVp8lChunk(chunk);
      if (!dims) return undefined;
      canvas ??= dims;
      hasImagePayload = true;
    } else if (fourcc === "VP8X") {
      if (chunkSize !== 10) return undefined;
      const width = 1 + (chunk[4] | (chunk[5] << 8) | (chunk[6] << 16));
      const height = 1 + (chunk[7] | (chunk[8] << 8) | (chunk[9] << 16));
      if (!validDimensions(width, height)) return undefined;
      canvas = { width, height };
    } else if (fourcc === "ANMF") {
      if (!decodeAnmfSubChunks(chunk)) return undefined;
      hasImagePayload = true;
    }

    offset = dataEnd + (chunkSize & 1);
  }

  if (offset !== end || !canvas || !hasImagePayload) return undefined;
  return canvas;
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
    const req = createRequire(import.meta.url);
    const mod = req("sharp") as SharpFn | { default?: SharpFn };
    cachedSharp = typeof mod === "function" ? mod : typeof mod?.default === "function" ? mod.default : null;
  } catch {
    cachedSharp = null;
  }
  return cachedSharp;
}

const EXPECTED_SHARP_FORMAT: Record<DecodedSponsorLogo["extension"], string> = {
  png: "png",
  jpg: "jpeg",
  webp: "webp",
};

async function verifyPixelDecode(
  bytes: Buffer,
  expectedExtension: DecodedSponsorLogo["extension"]
): Promise<boolean> {
  const sharp = loadSharp();
  if (!sharp) return true;
  try {
    const instance = sharp(bytes, { failOn: "error", limitInputPixels: MAX_LOGO_PIXELS });
    const meta = await instance.metadata();
    if (
      meta.format !== EXPECTED_SHARP_FORMAT[expectedExtension] ||
      !validDimensions(meta.width ?? 0, meta.height ?? 0)
    ) {
      return false;
    }
    const raw = await instance.raw().toBuffer();
    return raw.length > 0;
  } catch {
    return false;
  }
}

export async function decodeSponsorLogo(bytes: Buffer): Promise<DecodedSponsorLogo | undefined> {
  if (bytes.length === 0) return undefined;
  let detected: { extension: DecodedSponsorLogo["extension"]; width: number; height: number } | undefined;

  const png = decodePng(bytes);
  if (png) {
    detected = { extension: "png", width: png.width, height: png.height };
  } else {
    const jpg = decodeJpeg(bytes);
    if (jpg) {
      detected = { extension: "jpg", width: jpg.width, height: jpg.height };
    } else {
      const webp = decodeWebp(bytes);
      if (webp) {
        detected = { extension: "webp", width: webp.width, height: webp.height };
      }
    }
  }

  if (!detected) return undefined;
  if (!(await verifyPixelDecode(bytes, detected.extension))) return undefined;

  return {
    extension: detected.extension,
    content: bytes.toString("base64"),
    sha256: createHash("sha256").update(bytes).digest("hex"),
    width: detected.width,
    height: detected.height,
  };
}

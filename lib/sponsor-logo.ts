import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { crc32, inflateSync } from "node:zlib";

export type DecodedSponsorLogo = { extension: "png" | "jpg" | "webp"; content: string; sha256: string; width: number; height: number };
type Dims = { width: number; height: number };

const MAX_DIM = 4096;
const MAX_PIXELS = 16_777_216;
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ADAM7: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2],
];
const JPEG_SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
const SHARP_FORMAT: Record<DecodedSponsorLogo["extension"], string> = { png: "png", jpg: "jpeg", webp: "webp" };

const validDims = (w: number, h: number) =>
  Number.isInteger(w) && Number.isInteger(h) && w >= 1 && h >= 1 && w <= MAX_DIM && h <= MAX_DIM && w * h <= MAX_PIXELS;

function pngChannels(ct: number, bd: number): number | undefined {
  if (ct === 0 && [1, 2, 4, 8, 16].includes(bd)) return 1;
  if (ct === 3 && [1, 2, 4, 8].includes(bd)) return 1;
  if (bd !== 8 && bd !== 16) return undefined;
  return ct === 2 ? 3 : ct === 4 ? 2 : ct === 6 ? 4 : undefined;
}

function decodePng(bytes: Buffer): Dims | undefined {
  if (bytes.length < 33 || bytes.subarray(0, 8).compare(PNG_SIG) !== 0) return undefined;
  let offset = 8, width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  let channels: number | undefined;
  let sawIhdr = false, sawPlte = false, sawIend = false;
  const idat: Buffer[] = [];

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) return undefined;
    const len = bytes.readUInt32BE(offset);
    if (len > 0x7fffffff || offset + 12 + len > bytes.length) return undefined;
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    const start = offset + 8, end = start + len;
    if (bytes.readUInt32BE(end) !== (crc32(bytes.subarray(offset + 4, end)) >>> 0)) return undefined;

    if (!sawIhdr) {
      if (type !== "IHDR" || len !== 13) return undefined;
      width = bytes.readUInt32BE(start); height = bytes.readUInt32BE(start + 4);
      bitDepth = bytes[start + 8]; colorType = bytes[start + 9]; interlace = bytes[start + 12];
      channels = pngChannels(colorType, bitDepth);
      if (!validDims(width, height) || channels === undefined || bytes[start + 10] !== 0 || bytes[start + 11] !== 0 || (interlace !== 0 && interlace !== 1)) return undefined;
      sawIhdr = true;
    } else if (type === "PLTE") {
      if (!len || len % 3 !== 0 || len > 768) return undefined;
      sawPlte = true;
    } else if (type === "IDAT") idat.push(bytes.subarray(start, end));
    else if (type === "IEND") { if (len !== 0) return undefined; sawIend = true; break; }
    offset = end + 4;
  }

  if (!sawIhdr || !sawIend || !idat.length || channels === undefined || (colorType === 3 && !sawPlte)) return undefined;
  const passes = interlace === 0
    ? [{ count: height, rowBytes: Math.ceil((width * channels * bitDepth) / 8) }]
    : ADAM7.filter(([x0, y0]) => width > x0 && height > y0).map(([x0, y0, dx, dy]) => ({
        count: Math.ceil((height - y0) / dy),
        rowBytes: Math.ceil((Math.ceil((width - x0) / dx) * channels! * bitDepth) / 8),
      }));
  const expected = passes.reduce((s, p) => s + p.count * (1 + p.rowBytes), 0);
  if (expected <= 0 || expected > 64 * 1024 * 1024) return undefined;

  let inflated: Buffer;
  try { inflated = inflateSync(Buffer.concat(idat), { maxOutputLength: expected + 1 }); } catch { return undefined; }
  if (inflated.length !== expected) return undefined;
  let pos = 0;
  for (const p of passes) for (let r = 0; r < p.count; r++) { if (inflated[pos] > 4) return undefined; pos += 1 + p.rowBytes; }
  return { width, height };
}

function decodeJpeg(bytes: Buffer): Dims | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  let offset = 2, width = 0, height = 0, comps = 0, sof = 0;
  let sawSof = false, sawDqt = false, sawDht = false, sawSos = false, sawEntropy = false, sawEoi = false;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) return undefined;
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) return undefined;
    const marker = bytes[offset++];
    if (marker === 0xd9) { sawEoi = true; break; }
    if (marker === 0xd8 || marker === 0x00) return undefined;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) return undefined;
    const segLen = bytes.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > bytes.length) return undefined;
    const data = offset + 2;

    if (marker === 0xdb) { if (segLen < 67) return undefined; sawDqt = true; }
    else if (marker === 0xc4) { if (segLen < 19) return undefined; sawDht = true; }
    else if (JPEG_SOF.has(marker)) {
      if (segLen < 8) return undefined;
      const prec = bytes[data]; height = bytes.readUInt16BE(data + 1); width = bytes.readUInt16BE(data + 3); comps = bytes[data + 5];
      if ((prec !== 8 && prec !== 12) || !validDims(width, height) || comps < 1 || comps > 4 || segLen !== 8 + comps * 3) return undefined;
      sof = marker; sawSof = true;
    } else if (marker === 0xda) {
      const sc = bytes[data];
      if (!sawSof || sc < 1 || sc > comps || segLen !== 6 + sc * 2) return undefined;
      sawSos = true; offset += segLen;
      const eStart = offset;
      let found = false;
      while (offset < bytes.length) {
        if (bytes[offset] !== 0xff) { offset++; continue; }
        let next = offset + 1;
        while (next < bytes.length && bytes[next] === 0xff) next++;
        if (next >= bytes.length) return undefined;
        const code = bytes[next];
        if (code === 0x00 || (code >= 0xd0 && code <= 0xd7)) { offset = next + 1; continue; }
        if (offset > eStart) sawEntropy = true;
        offset = next - 1; found = true; break;
      }
      if (!found) return undefined;
      continue;
    }
    offset += segLen;
  }
  const needsHuff = sof === 0xc0 || sof === 0xc1 || sof === 0xc2;
  return sawSof && sawDqt && (!needsHuff || sawDht) && sawSos && sawEntropy && sawEoi ? { width, height } : undefined;
}

const decodeVp8 = (c: Buffer): Dims | undefined => {
  if (c.length < 10) return undefined;
  const tag = c[0] | (c[1] << 8) | (c[2] << 16);
  if ((tag & 1) !== 0 || c[3] !== 0x9d || c[4] !== 0x01 || c[5] !== 0x2a || 10 + (tag >>> 5) > c.length) return undefined;
  const width = c.readUInt16LE(6) & 0x3fff, height = c.readUInt16LE(8) & 0x3fff;
  return validDims(width, height) ? { width, height } : undefined;
};

const decodeVp8l = (c: Buffer): Dims | undefined => {
  if (c.length < 6 || c[0] !== 0x2f) return undefined;
  const bits = c.readUInt32LE(1);
  if ((bits >>> 29) !== 0) return undefined;
  const width = (bits & 0x3fff) + 1, height = ((bits >>> 14) & 0x3fff) + 1;
  return validDims(width, height) ? { width, height } : undefined;
};

function decodeAnmf(payload: Buffer): boolean {
  if (payload.length < 16) return false;
  let offset = 16, hasImg = false;
  while (offset < payload.length) {
    if (offset + 8 > payload.length) return false;
    const fcc = payload.toString("ascii", offset, offset + 4);
    const sz = payload.readUInt32LE(offset + 4), end = offset + 8 + sz;
    if (end > payload.length) return false;
    if (fcc === "VP8 " || fcc === "VP8L") {
      if (!(fcc === "VP8 " ? decodeVp8 : decodeVp8l)(payload.subarray(offset + 8, end))) return false;
      hasImg = true;
    }
    offset = end + (sz & 1);
  }
  return hasImg && offset === payload.length;
}

function decodeWebp(bytes: Buffer): Dims | undefined {
  if (bytes.length < 20 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") return undefined;
  const riffSize = bytes.readUInt32LE(4);
  if (riffSize < 12 || 8 + riffSize > bytes.length) return undefined;
  const end = 8 + riffSize;
  let offset = 12, canvas: Dims | undefined, hasImg = false;
  while (offset < end) {
    if (offset + 8 > end) return undefined;
    const fcc = bytes.toString("ascii", offset, offset + 4);
    const sz = bytes.readUInt32LE(offset + 4), dataEnd = offset + 8 + sz;
    if (dataEnd > end) return undefined;
    const chunk = bytes.subarray(offset + 8, dataEnd);
    if (fcc === "VP8 " || fcc === "VP8L") {
      const dims = (fcc === "VP8 " ? decodeVp8 : decodeVp8l)(chunk);
      if (!dims) return undefined;
      canvas ??= dims; hasImg = true;
    } else if (fcc === "VP8X") {
      if (sz !== 10) return undefined;
      const width = 1 + (chunk[4] | (chunk[5] << 8) | (chunk[6] << 16));
      const height = 1 + (chunk[7] | (chunk[8] << 8) | (chunk[9] << 16));
      if (!validDims(width, height)) return undefined;
      canvas = { width, height };
    } else if (fcc === "ANMF") {
      if (!decodeAnmf(chunk)) return undefined;
      hasImg = true;
    }
    offset = dataEnd + (sz & 1);
  }
  return offset === end && canvas && hasImg ? canvas : undefined;
}

type SharpFn = (input: Buffer, opts?: { failOn?: "error"; limitInputPixels?: number }) => {
  metadata(): Promise<{ format?: string; width?: number; height?: number }>;
  raw(): { toBuffer(): Promise<Buffer> };
};

let cachedSharp: SharpFn | null | undefined;
function loadSharp(): SharpFn | null {
  if (cachedSharp !== undefined) return cachedSharp;
  try {
    const mod = createRequire(import.meta.url)("sharp") as SharpFn | { default?: SharpFn };
    cachedSharp = typeof mod === "function" ? mod : typeof mod?.default === "function" ? mod.default : null;
  } catch { cachedSharp = null; }
  return cachedSharp;
}

async function verifyPixelDecode(bytes: Buffer, ext: DecodedSponsorLogo["extension"]): Promise<boolean> {
  const sharp = loadSharp();
  if (!sharp) return true;
  try {
    const inst = sharp(bytes, { failOn: "error", limitInputPixels: MAX_PIXELS });
    const meta = await inst.metadata();
    return meta.format === SHARP_FORMAT[ext] && validDims(meta.width ?? 0, meta.height ?? 0) && (await inst.raw().toBuffer()).length > 0;
  } catch { return false; }
}

export async function decodeSponsorLogo(bytes: Buffer): Promise<DecodedSponsorLogo | undefined> {
  if (!bytes.length) return undefined;
  const png = decodePng(bytes), jpg = png ? undefined : decodeJpeg(bytes), webp = png || jpg ? undefined : decodeWebp(bytes);
  const detected = png ? { extension: "png" as const, ...png } : jpg ? { extension: "jpg" as const, ...jpg } : webp ? { extension: "webp" as const, ...webp } : undefined;
  if (!detected || !(await verifyPixelDecode(bytes, detected.extension))) return undefined;
  return { ...detected, content: bytes.toString("base64"), sha256: createHash("sha256").update(bytes).digest("hex") };
}

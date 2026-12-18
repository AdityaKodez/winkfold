import { crc32, deflateRawSync } from "node:zlib";

export interface ZipEntryInput {
  readonly name: string;
  readonly data: string | Uint8Array | PackedEntry;
}

interface PackedEntry {
  payload: Buffer;
  rawLen: number;
  method: number;
  crc: number;
}

export type ZipIndex = Map<string, PackedEntry>;

const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

function pack(data: ZipEntryInput["data"]): PackedEntry {
  if (typeof data !== "string" && "payload" in data) return data;
  const raw = typeof data === "string"
    ? Buffer.from(data, "utf8")
    : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  // Each compressed avatar normally fits in 4 KiB. Larger files can still span chunks.
  const deflated = deflateRawSync(raw, { level: 6, chunkSize: 4096 });
  const useDeflate = deflated.length < raw.length;
  return { payload: useDeflate ? deflated : raw, rawLen: raw.length, method: useDeflate ? 8 : 0, crc: crc32(raw) >>> 0 };
}

export function createZip(entries: readonly ZipEntryInput[], index?: ZipIndex): Buffer<ArrayBuffer> {
  const items: (PackedEntry & { name: Buffer; offset: number })[] = [];
  let localTotal = 0, centralTotal = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name.replace(/^\/+/, "").replaceAll("\\", "/"), "utf8");
    const { payload, rawLen, method, crc } = pack(entry.data);
    items.push({ name, payload, rawLen, method, crc, offset: localTotal });
    localTotal += 30 + name.length + payload.length;
    centralTotal += 46 + name.length;
  }

  const out = Buffer.allocUnsafe(localTotal + centralTotal + 22);
  let pos = 0;

  for (const it of items) {
    out.writeUInt32LE(0x04034b50, pos);
    out.writeUInt16LE(20, pos + 4);
    out.writeUInt16LE(0x0800, pos + 6);
    out.writeUInt16LE(it.method, pos + 8);
    out.writeUInt16LE(0, pos + 10);
    out.writeUInt16LE(DOS_DATE, pos + 12);
    out.writeUInt32LE(it.crc, pos + 14);
    out.writeUInt32LE(it.payload.length, pos + 18);
    out.writeUInt32LE(it.rawLen, pos + 22);
    out.writeUInt16LE(it.name.length, pos + 26);
    out.writeUInt16LE(0, pos + 28);
    pos += 30;
    it.name.copy(out, pos); pos += it.name.length;
    it.payload.copy(out, pos);
    // Keep views into this archive only. A pack must never pin the full library after eviction.
    if (index) index.set(it.name.toString(), {
      payload: out.subarray(pos, pos + it.payload.length), rawLen: it.rawLen, method: it.method, crc: it.crc,
    });
    pos += it.payload.length;
  }

  for (const it of items) {
    out.writeUInt32LE(0x02014b50, pos);
    out.writeUInt16LE(20, pos + 4);
    out.writeUInt16LE(20, pos + 6);
    out.writeUInt16LE(0x0800, pos + 8);
    out.writeUInt16LE(it.method, pos + 10);
    out.writeUInt16LE(0, pos + 12);
    out.writeUInt16LE(DOS_DATE, pos + 14);
    out.writeUInt32LE(it.crc, pos + 16);
    out.writeUInt32LE(it.payload.length, pos + 20);
    out.writeUInt32LE(it.rawLen, pos + 24);
    out.writeUInt16LE(it.name.length, pos + 28);
    out.fill(0, pos + 30, pos + 42);
    out.writeUInt32LE(it.offset, pos + 42);
    pos += 46;
    it.name.copy(out, pos); pos += it.name.length;
  }

  out.writeUInt32LE(0x06054b50, pos);
  out.writeUInt32LE(0, pos + 4);
  out.writeUInt16LE(entries.length, pos + 8);
  out.writeUInt16LE(entries.length, pos + 10);
  out.writeUInt32LE(centralTotal, pos + 12);
  out.writeUInt32LE(localTotal, pos + 16);
  out.writeUInt16LE(0, pos + 20);
  return out;
}

import { crc32, deflateRawSync } from "node:zlib";

export interface ZipEntryInput {
  /** Forward-slash relative path inside the archive (e.g. "animated/winking.svg"). */
  readonly name: string;
  /** File contents as UTF-8 text or raw bytes. */
  readonly data: string | Uint8Array;
}

const UTF8_FLAG = 0x0800;
const METHOD_STORE = 0;
const METHOD_DEFLATE = 8;
const VERSION_NEEDED = 20;
// Deterministic DOS timestamp (2026-01-01 00:00:00) for cacheable archives.
const DOS_TIME = 0x0000;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

/**
 * Builds a standards-compliant DEFLATE-compressed PKZIP archive in memory
 * using Node's native zlib CRC32 and raw deflate.
 */
export function createZip(entries: readonly ZipEntryInput[]): Uint8Array {
  const prepared: {
    nameBytes: Buffer;
    payload: Buffer;
    rawLen: number;
    method: number;
    checksum: number;
    offset: number;
  }[] = [];

  let localTotal = 0;
  let centralTotal = 0;

  for (const entry of entries) {
    const safeName = entry.name.replace(/^\/+/, "").replaceAll("\\", "/");
    const nameBytes = Buffer.from(safeName, "utf8");
    const rawBytes =
      typeof entry.data === "string"
        ? Buffer.from(entry.data, "utf8")
        : Buffer.from(entry.data.buffer, entry.data.byteOffset, entry.data.byteLength);

    const deflated = deflateRawSync(rawBytes, { level: 6 });
    const useDeflate = deflated.length < rawBytes.length;
    const payload = useDeflate ? deflated : rawBytes;

    prepared.push({
      nameBytes,
      payload,
      rawLen: rawBytes.length,
      method: useDeflate ? METHOD_DEFLATE : METHOD_STORE,
      checksum: crc32(rawBytes) >>> 0,
      offset: localTotal,
    });

    localTotal += 30 + nameBytes.length + payload.length;
    centralTotal += 46 + nameBytes.length;
  }

  const out = Buffer.allocUnsafe(localTotal + centralTotal + 22);
  let pos = 0;

  for (const item of prepared) {
    out.writeUInt32LE(0x04034b50, pos);
    out.writeUInt16LE(VERSION_NEEDED, pos + 4);
    out.writeUInt16LE(UTF8_FLAG, pos + 6);
    out.writeUInt16LE(item.method, pos + 8);
    out.writeUInt16LE(DOS_TIME, pos + 10);
    out.writeUInt16LE(DOS_DATE, pos + 12);
    out.writeUInt32LE(item.checksum, pos + 14);
    out.writeUInt32LE(item.payload.length, pos + 18);
    out.writeUInt32LE(item.rawLen, pos + 22);
    out.writeUInt16LE(item.nameBytes.length, pos + 26);
    out.writeUInt16LE(0, pos + 28);
    pos += 30;
    item.nameBytes.copy(out, pos);
    pos += item.nameBytes.length;
    item.payload.copy(out, pos);
    pos += item.payload.length;
  }

  for (const item of prepared) {
    out.writeUInt32LE(0x02014b50, pos);
    out.writeUInt16LE(VERSION_NEEDED, pos + 4);
    out.writeUInt16LE(VERSION_NEEDED, pos + 6);
    out.writeUInt16LE(UTF8_FLAG, pos + 8);
    out.writeUInt16LE(item.method, pos + 10);
    out.writeUInt16LE(DOS_TIME, pos + 12);
    out.writeUInt16LE(DOS_DATE, pos + 14);
    out.writeUInt32LE(item.checksum, pos + 16);
    out.writeUInt32LE(item.payload.length, pos + 20);
    out.writeUInt32LE(item.rawLen, pos + 24);
    out.writeUInt16LE(item.nameBytes.length, pos + 28);
    out.fill(0, pos + 30, pos + 42);
    out.writeUInt32LE(item.offset, pos + 42);
    pos += 46;
    item.nameBytes.copy(out, pos);
    pos += item.nameBytes.length;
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

import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import {
  ALL_AVATARS,
  BLOCKS_AVATARS,
  BLOOM_AVATARS,
  BLOTS_AVATARS,
  DOODLES_AVATARS,
  PIXELS_AVATARS,
  PROFILES_AVATARS,
  PROFILES_REACTION_CSS,
  STAMPS_AVATARS,
  buildAvatarSvg,
  serializeBuiltSvg,
  type AvatarPack,
  type AvatarShape,
  type CompiledAvatar,
  type PaletteName,
  type Season,
} from "@winkfold/avatars/core";
import { VALID_SHAPES, VALID_VARIANTS, matchesIfNoneMatch, parseColorsParam, parseSeasonParam, parseSizeParam } from "@/lib/avatar-api";
import { LruCache } from "@/lib/lru-cache";
import { createZip, type ZipEntryInput } from "@/lib/zip";

type ZipPackParam = AvatarPack | "all";
const PACK_POOLS: Record<ZipPackParam, readonly CompiledAvatar[]> = {
  all: ALL_AVATARS,
  doodles: DOODLES_AVATARS,
  blocks: BLOCKS_AVATARS,
  profiles: PROFILES_AVATARS,
  bloom: BLOOM_AVATARS,
  stamps: STAMPS_AVATARS,
  pixels: PIXELS_AVATARS,
  blots: BLOTS_AVATARS,
};

const libraryArchives = new LruCache<string, { bytes: Buffer<ArrayBuffer>; etag: string }>(64);

function buildArchive(
  pack: ZipPackParam,
  shape: AvatarShape,
  size: number,
  colors?: readonly string[] | PaletteName,
  background?: string,
  season?: Season
): { bytes: Buffer<ArrayBuffer>; etag: string } {
  const items = PACK_POOLS[pack];
  const entries: ZipEntryInput[] = new Array(items.length * 2);
  let idx = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const prefix = pack === "all" ? `${item.pack}/` : "";
    const animatedBuilt = buildAvatarSvg(
      items,
      { name: item.name, avatar: item.id, shape, size, colors, background, season, title: item.name, motion: "auto" },
      PROFILES_REACTION_CSS,
      true
    );
    const stillBuilt = {
      ...animatedBuilt,
      css: "",
      dataAttributes: { ...animatedBuilt.dataAttributes, "data-wf-motion": "off" },
    };
    entries[idx++] = { name: `${prefix}animated/${item.slug}.svg`, data: serializeBuiltSvg(animatedBuilt, size) };
    entries[idx++] = { name: `${prefix}still/${item.slug}.svg`, data: serializeBuiltSvg(stillBuilt, size) };
  }
  const bytes = createZip(entries);
  const etag = `"${createHash("sha256").update(bytes).digest("base64url").slice(0, 20)}"`;
  return { bytes, etag };
}

function getOrBuildArchive(
  filename: string,
  cacheable: boolean,
  pack: ZipPackParam,
  shape: AvatarShape,
  size: number,
  colors?: readonly string[] | PaletteName,
  background?: string,
  season?: Season
): { bytes: Buffer<ArrayBuffer>; etag: string } {
  return cacheable
    ? libraryArchives.getOrCreate(filename, () => buildArchive(pack, shape, size, colors, background, season))
    : buildArchive(pack, shape, size, colors, background, season);
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const edition = parseSeasonParam(params.get("season"));
  if (!edition) return new Response("Invalid season", { status: 400 });
  const { season, cacheControl } = edition;
  const rawPack = (params.get("pack") ?? params.get("variant"))?.trim().toLowerCase();
  const pack: ZipPackParam = rawPack && VALID_VARIANTS.has(rawPack as ZipPackParam) ? (rawPack as ZipPackParam) : "all";
  const rawShape = params.get("shape")?.trim().toLowerCase();
  const shape: AvatarShape = rawShape && VALID_SHAPES.has(rawShape as AvatarShape) ? (rawShape as AvatarShape) : "auto";
  const size = parseSizeParam(params.get("size"), 128, 32);
  const { colors, presetName } = parseColorsParam(params.get("colors"), params.get("palette"));
  const background = params.get("background")?.trim().slice(0, 40) || undefined;

  const filename = `winkfold-${pack}${presetName ? `-${presetName}` : ""}${shape === "auto" ? "" : `-${shape}`}${season ? `-${season}` : ""}.zip`;
  const archive = getOrBuildArchive(filename, size === 128 && !background && (!colors || Boolean(presetName)), pack, shape, size, colors, background, season);

  const headers = {
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Content-Length": String(archive.bytes.byteLength),
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    ETag: archive.etag,
  };

  if (matchesIfNoneMatch(request.headers.get("if-none-match"), archive.etag)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(archive.bytes, { headers });
}

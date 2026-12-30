import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import {
  ALL_AVATARS,
  BLOCKS_AVATARS,
  BLOOM_AVATARS,
  BLOTS_AVATARS,
  BAUHAUS_AVATARS,
  PLANETS_AVATARS,
  PETALS_AVATARS,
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
import { PUBLIC_CORS_HEADERS, VALID_SHAPES, VALID_VARIANTS, corsPreflight, matchesIfNoneMatch, parseColorsParam, parseSeasonParam, parseSizeParam } from "@/lib/avatar-api";
import { isSeasonless } from "@/lib/avatar-engine";
import { LruCache } from "@/lib/lru-cache";
import { createZip, type ZipEntryInput, type ZipIndex } from "@/lib/zip";

type ZipPackParam = AvatarPack | "all";
const SHARED_PACK_POOLS: Record<Exclude<ZipPackParam, "all" | "fruits">, readonly CompiledAvatar[]> = {
  doodles: DOODLES_AVATARS,
  blocks: BLOCKS_AVATARS,
  profiles: PROFILES_AVATARS,
  bloom: BLOOM_AVATARS,
  stamps: STAMPS_AVATARS,
  pixels: PIXELS_AVATARS,
  blots: BLOTS_AVATARS,
  bauhaus: BAUHAUS_AVATARS,
  planets: PLANETS_AVATARS,
  petals: PETALS_AVATARS,
};

async function getPackItems(pack: ZipPackParam): Promise<readonly CompiledAvatar[]> {
  if (pack === "fruits") return (await import("@winkfold/avatars/fruits/server")).FRUITS_AVATARS;
  if (pack === "all") return [...ALL_AVATARS, ...(await import("@winkfold/avatars/fruits/server")).FRUITS_AVATARS];
  return SHARED_PACK_POOLS[pack];
}

const libraryArchives = new LruCache<string, { bytes: Buffer<ArrayBuffer>; etag: string; index?: ZipIndex }>(64);

function buildArchive(
  pack: ZipPackParam,
  items: readonly CompiledAvatar[],
  shape: AvatarShape,
  size: number,
  colors?: readonly string[] | PaletteName,
  background?: string,
  season?: Season,
  cacheSuffix?: string
) {
  const entries: ZipEntryInput[] = new Array(items.length * 2);
  let sourcePack: ZipPackParam | undefined;
  let source: ZipIndex | undefined;
  let idx = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const prefix = pack === "all" ? `${item.pack}/` : "";
    const animated = `animated/${item.slug}.svg`;
    const still = `still/${item.slug}.svg`;
    // The same avatar in a matching public pack and full library differs only in its ZIP path.
    const sibling = pack === "all" ? item.pack : "all";
    if (cacheSuffix && sibling !== sourcePack) {
      sourcePack = sibling;
      const siblingSuffix = isSeasonless(sibling) && season
        ? cacheSuffix.replace(`-${season}`, "")
        : cacheSuffix;
      source = libraryArchives.get(`winkfold-${sibling}${siblingSuffix}`)?.index;
    }
    if (source) {
      const from = sibling === "all" ? `${item.pack}/` : "";
      const motionData = source.get(from + animated);
      const stillData = source.get(from + still);
      if (motionData && stillData) {
        entries[idx++] = { name: prefix + animated, data: motionData };
        entries[idx++] = { name: prefix + still, data: stillData };
        continue;
      }
    }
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
    entries[idx++] = { name: prefix + animated, data: serializeBuiltSvg(animatedBuilt, size) };
    entries[idx++] = { name: prefix + still, data: serializeBuiltSvg(stillBuilt, size) };
  }
  const index: ZipIndex | undefined = cacheSuffix ? new Map() : undefined;
  const bytes = createZip(entries, index);
  const etag = `"${createHash("sha256").update(bytes).digest("base64url").slice(0, 20)}"`;
  return { bytes, etag, index };
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const edition = parseSeasonParam(params.get("season"));
  if (!edition) return new Response("Invalid season", { status: 400, headers: PUBLIC_CORS_HEADERS });
  const { cacheControl } = edition;
  const rawPack = (params.get("pack") ?? params.get("variant"))?.trim().toLowerCase();
  const pack: ZipPackParam = rawPack && VALID_VARIANTS.has(rawPack as ZipPackParam) ? (rawPack as ZipPackParam) : "all";
  const season = isSeasonless(pack) ? undefined : edition.season;
  const rawShape = params.get("shape")?.trim().toLowerCase();
  const shape: AvatarShape = rawShape && VALID_SHAPES.has(rawShape as AvatarShape) ? (rawShape as AvatarShape) : "auto";
  const size = parseSizeParam(params.get("size"), 128, 32);
  const { colors, presetName } = parseColorsParam(params.get("colors"), params.get("palette"));
  const background = params.get("background")?.trim().slice(0, 40) || undefined;

  const suffix = `${presetName ? `-${presetName}` : ""}${shape === "auto" ? "" : `-${shape}`}${season ? `-${season}` : ""}.zip`;
  const filename = `winkfold-${pack}${suffix}`;
  const cacheable = size === 128 && !background && (!colors || Boolean(presetName));
  const items = await getPackItems(pack);
  const archive = cacheable
    ? libraryArchives.getOrCreate(filename, () => buildArchive(pack, items, shape, size, colors, background, season, suffix))
    : buildArchive(pack, items, shape, size, colors, background, season);

  const headers = {
    ...PUBLIC_CORS_HEADERS,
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

export const OPTIONS = corsPreflight;

import type { NextRequest } from "next/server";
import { ALL_AVATARS, renderAvatarSvg, type AvatarPack, type AvatarShape, type PaletteName } from "@winkfold/avatars/core";
import { VALID_SHAPES, VALID_VARIANTS, parseColorsParam, parseSizeParam } from "@/lib/avatar-api";
import { createZip, type ZipEntryInput } from "@/lib/zip";

type ZipPackParam = AvatarPack | "all";
const MAX_CACHED_ARCHIVES = 64;
const libraryArchives = new Map<string, Buffer<ArrayBuffer>>();

function getOrBuildArchive(
  filename: string,
  cacheable: boolean,
  pack: ZipPackParam,
  shape: AvatarShape,
  size: number,
  colors?: readonly string[] | PaletteName,
  background?: string
): Buffer<ArrayBuffer> {
  if (cacheable) {
    const cached = libraryArchives.get(filename);
    if (cached) {
      libraryArchives.delete(filename);
      libraryArchives.set(filename, cached);
      return cached;
    }
  }
  const items = pack === "all" ? ALL_AVATARS : ALL_AVATARS.filter((i) => i.pack === pack);
  const entries: ZipEntryInput[] = [];
  for (const item of items) {
    const prefix = pack === "all" ? `${item.pack}/` : "";
    const base = { name: item.name, avatar: item.id, shape, size, colors, background, title: item.name };
    entries.push(
      { name: `${prefix}animated/${item.slug}.svg`, data: renderAvatarSvg({ ...base, motion: "auto" }) },
      { name: `${prefix}still/${item.slug}.svg`, data: renderAvatarSvg({ ...base, motion: "off" }) }
    );
  }
  const zip = Buffer.from(createZip(entries));
  if (cacheable) {
    if (libraryArchives.size >= MAX_CACHED_ARCHIVES) libraryArchives.delete(libraryArchives.keys().next().value!);
    libraryArchives.set(filename, zip);
  }
  return zip;
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawPack = (params.get("pack") ?? params.get("variant"))?.trim().toLowerCase();
  const pack: ZipPackParam = rawPack && VALID_VARIANTS.has(rawPack as ZipPackParam) ? (rawPack as ZipPackParam) : "all";
  const rawShape = params.get("shape")?.trim().toLowerCase();
  const shape: AvatarShape = rawShape && VALID_SHAPES.has(rawShape as AvatarShape) ? (rawShape as AvatarShape) : "auto";
  const size = parseSizeParam(params.get("size"), 128, 32);
  const { colors, presetName } = parseColorsParam(params.get("colors"), params.get("palette"));
  const background = params.get("background")?.trim().slice(0, 40) || undefined;

  const filename = `winkfold-${pack}${presetName ? `-${presetName}` : ""}${shape === "auto" ? "" : `-${shape}`}.zip`;
  const zip = getOrBuildArchive(filename, size === 128 && !background && (!colors || Boolean(presetName)), pack, shape, size, colors, background);

  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(zip.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

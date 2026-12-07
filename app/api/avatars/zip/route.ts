import type { NextRequest } from "next/server";
import { ALL_AVATARS, renderAvatarSvg, type AvatarPack, type AvatarShape } from "@winkfold/avatars/core";
import { createZip, type ZipEntryInput } from "@/lib/zip";

type ZipPackParam = AvatarPack | "all";
const VALID_PACKS = new Set<ZipPackParam>(["all", "doodles", "blocks", "profiles", "bloom"]);
const VALID_SHAPES = new Set<AvatarShape>(["auto", "circle", "squircle", "square"]);

// Cache the 20 standard 128px library archives; custom sizes stay uncached.
const libraryArchives = new Map<string, Buffer<ArrayBuffer>>();

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawPack = (params.get("pack") ?? params.get("variant"))?.trim().toLowerCase();
  const pack: ZipPackParam =
    rawPack && VALID_PACKS.has(rawPack as ZipPackParam) ? (rawPack as ZipPackParam) : "all";
  const rawShape = params.get("shape")?.trim().toLowerCase();
  const shape: AvatarShape =
    rawShape && VALID_SHAPES.has(rawShape as AvatarShape) ? (rawShape as AvatarShape) : "auto";
  const parsedSize = Number(params.get("size"));
  const size = params.get("size") && Number.isFinite(parsedSize)
    ? Math.max(32, Math.min(512, Math.round(parsedSize)))
    : 128;

  const filename = `winkfold-${pack}${shape === "auto" ? "" : `-${shape}`}.zip`;
  let zip = size === 128 ? libraryArchives.get(filename) : undefined;
  if (!zip) {
    const items = pack === "all" ? ALL_AVATARS : ALL_AVATARS.filter((item) => item.pack === pack);
    const entries: ZipEntryInput[] = [];
    for (const item of items) {
      const prefix = pack === "all" ? `${item.pack}/` : "";
      entries.push(
        { name: `${prefix}animated/${item.slug}.svg`, data: renderAvatarSvg({ avatar: item.id, shape, size, motion: "auto", title: item.name }) },
        { name: `${prefix}still/${item.slug}.svg`, data: renderAvatarSvg({ avatar: item.id, shape, size, motion: "off", title: item.name }) }
      );
    }
    zip = Buffer.from(createZip(entries));
    if (size === 128) libraryArchives.set(filename, zip);
  }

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

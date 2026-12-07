import type { NextRequest } from "next/server";
import {
  ALL_AVATARS,
  renderAvatarSvg,
  type AvatarPack,
  type AvatarShape,
} from "@winkfold/avatars/core";
import { createZip, type ZipEntryInput } from "@/lib/zip";

type ZipPackParam = AvatarPack | "all";

const VALID_PACKS = new Set<ZipPackParam>([
  "all",
  "doodles",
  "blocks",
  "profiles",
  "bloom",
]);

const VALID_SHAPES = new Set<AvatarShape>([
  "auto",
  "circle",
  "squircle",
  "square",
]);

function parseSize(value: string | null): number {
  if (!value) return 128;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 128;
  return Math.max(32, Math.min(512, Math.round(parsed)));
}

// The library offers five pack selections in four shapes at 128px.
// Custom sizes stay on demand so user input cannot grow this cache.
const libraryArchives = new Map<string, Buffer<ArrayBuffer>>();

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  const rawPack = (params.get("pack") ?? params.get("variant"))?.trim().toLowerCase();
  const pack: ZipPackParam =
    rawPack && VALID_PACKS.has(rawPack as ZipPackParam)
      ? (rawPack as ZipPackParam)
      : "all";

  const rawShape = params.get("shape")?.trim().toLowerCase();
  const shape: AvatarShape =
    rawShape && VALID_SHAPES.has(rawShape as AvatarShape)
      ? (rawShape as AvatarShape)
      : "auto";

  const size = parseSize(params.get("size"));
  const shapeSuffix = shape === "auto" ? "" : `-${shape}`;
  const filename = `winkfold-${pack}${shapeSuffix}.zip`;
  let zip = size === 128 ? libraryArchives.get(filename) : undefined;
  if (!zip) {
    zip = buildArchive(pack, shape, size);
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

function buildArchive(pack: ZipPackParam, shape: AvatarShape, size: number) {
  const items =
    pack === "all"
      ? ALL_AVATARS
      : ALL_AVATARS.filter((item) => item.pack === pack);

  const entries: ZipEntryInput[] = [];

  for (const item of items) {
    const prefix = pack === "all" ? `${item.pack}/` : "";

    const animatedSvg = renderAvatarSvg({
      avatar: item.id,
      shape,
      size,
      motion: "auto",
      title: item.name,
    });
    const stillSvg = renderAvatarSvg({
      avatar: item.id,
      shape,
      size,
      motion: "off",
      title: item.name,
    });

    entries.push(
      {
        name: `${prefix}animated/${item.slug}.svg`,
        data: animatedSvg,
      },
      {
        name: `${prefix}still/${item.slug}.svg`,
        data: stillSvg,
      }
    );
  }

  return Buffer.from(createZip(entries));
}

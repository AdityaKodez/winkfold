import type { NextRequest } from "next/server";
import {
  ALL_AVATARS,
  PALETTES,
  renderAvatarSvg,
  type AvatarPack,
  type AvatarShape,
  type PaletteName,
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

function parseColors(
  colorsParam: string | null,
  paletteParam: string | null
): {
  colors?: readonly string[] | PaletteName;
  presetName?: PaletteName;
} {
  const paletteKey = (paletteParam ?? colorsParam)?.trim().toLowerCase();
  if (paletteKey && paletteKey in PALETTES) {
    return {
      colors: paletteKey as PaletteName,
      presetName: paletteKey as PaletteName,
    };
  }
  if (!colorsParam) return {};
  const list = colorsParam
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 12);
  return list.length > 0 ? { colors: list } : {};
}

// Bounded cache for default + preset palette archives at 128px.
const MAX_CACHED_ARCHIVES = 64;
const libraryArchives = new Map<string, Buffer<ArrayBuffer>>();

function setCachedArchive(key: string, value: Buffer<ArrayBuffer>) {
  if (libraryArchives.has(key)) {
    libraryArchives.delete(key);
  } else if (libraryArchives.size >= MAX_CACHED_ARCHIVES) {
    const oldest = libraryArchives.keys().next().value;
    if (oldest !== undefined) libraryArchives.delete(oldest);
  }
  libraryArchives.set(key, value);
}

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
  const { colors, presetName } = parseColors(params.get("colors"), params.get("palette"));
  const background = params.get("background")?.trim().slice(0, 40) || undefined;

  const paletteSuffix = presetName ? `-${presetName}` : "";
  const shapeSuffix = shape === "auto" ? "" : `-${shape}`;
  const filename = `winkfold-${pack}${paletteSuffix}${shapeSuffix}.zip`;

  const isCacheable = size === 128 && !background && (!colors || Boolean(presetName));
  let zip = isCacheable ? libraryArchives.get(filename) : undefined;
  if (!zip) {
    zip = buildArchive(pack, shape, size, colors, background);
    if (isCacheable) setCachedArchive(filename, zip);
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

function buildArchive(
  pack: ZipPackParam,
  shape: AvatarShape,
  size: number,
  colors?: readonly string[] | PaletteName,
  background?: string
) {
  const items =
    pack === "all"
      ? ALL_AVATARS
      : ALL_AVATARS.filter((item) => item.pack === pack);

  const entries: ZipEntryInput[] = [];

  for (const item of items) {
    const prefix = pack === "all" ? `${item.pack}/` : "";

    const animatedSvg = renderAvatarSvg({
      name: item.name,
      avatar: item.id,
      shape,
      size,
      colors,
      background,
      motion: "auto",
      title: item.name,
    });
    const stillSvg = renderAvatarSvg({
      name: item.name,
      avatar: item.id,
      shape,
      size,
      colors,
      background,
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

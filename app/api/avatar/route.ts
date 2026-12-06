import type { NextRequest } from "next/server";
import {
  PALETTES,
  renderAvatarSvg,
  resolveAvatar,
  type AvatarMotion,
  type AvatarShape,
  type AvatarVariant,
  type PaletteName,
} from "@winkfold/avatars/core";

const VALID_VARIANTS = new Set<AvatarVariant>(["all", "doodles", "blocks", "profiles", "bloom"]);
const VALID_SHAPES = new Set<AvatarShape>(["auto", "circle", "squircle", "square"]);
const VALID_MOTIONS = new Set<AvatarMotion>(["auto", "always", "off"]);

function parseBoolean(value: string | null): boolean | undefined {
  if (value === null) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "") return true;
  if (normalized === "false" || normalized === "0") return false;
  return undefined;
}

function parseSize(value: string | null): number {
  if (!value) return 64;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 64;
  return Math.max(16, Math.min(512, Math.round(parsed)));
}

function parseColors(
  colorsParam: string | null,
  paletteParam: string | null
): readonly string[] | PaletteName | undefined {
  const paletteKey = (paletteParam ?? colorsParam)?.trim().toLowerCase();
  if (paletteKey && paletteKey in PALETTES) {
    return paletteKey as PaletteName;
  }
  if (!colorsParam) return undefined;
  const list = colorsParam
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 12);
  return list.length > 0 ? list : undefined;
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  const name = params.get("name")?.slice(0, 120) || "Winkfold";
  const rawVariant = (params.get("variant") ?? params.get("pack"))?.trim().toLowerCase();
  const variant: AvatarVariant =
    rawVariant && VALID_VARIANTS.has(rawVariant as AvatarVariant)
      ? (rawVariant as AvatarVariant)
      : "all";

  const avatar = params.get("avatar")?.trim().slice(0, 80) || undefined;
  const size = parseSize(params.get("size"));

  const rawShape = params.get("shape")?.trim().toLowerCase();
  const shape =
    rawShape && VALID_SHAPES.has(rawShape as AvatarShape)
      ? (rawShape as AvatarShape)
      : undefined;

  const square = parseBoolean(params.get("square"));
  const colors = parseColors(params.get("colors"), params.get("palette"));
  const background = params.get("background")?.trim().slice(0, 40) || undefined;

  const rawMotion = params.get("motion")?.trim().toLowerCase();
  const motion: AvatarMotion =
    rawMotion && VALID_MOTIONS.has(rawMotion as AvatarMotion)
      ? (rawMotion as AvatarMotion)
      : "auto";

  const rawTitle = params.get("title");
  const title =
    rawTitle === null
      ? true
      : rawTitle.toLowerCase() === "false" || rawTitle === "0"
        ? false
        : rawTitle.toLowerCase() === "true" || rawTitle === "1"
          ? true
          : rawTitle.slice(0, 120);

  const download = parseBoolean(params.get("download")) === true;

  const svg = renderAvatarSvg({
    name,
    variant,
    avatar,
    size,
    colors,
    shape,
    square,
    background,
    motion,
    title,
  });

  const headers: Record<string, string> = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  };

  if (download) {
    const resolved = resolveAvatar({
      name,
      variant,
      avatar,
      colors,
      shape,
      square,
      background,
    });
    const safeSlug = resolved.slug.replace(/[^a-z0-9_-]/gi, "") || "avatar";
    const shapeSuffix = resolved.shape === "auto" ? "" : `-${resolved.shape}`;
    headers["Content-Disposition"] =
      `attachment; filename="winkfold-${resolved.pack}-${safeSlug}${shapeSuffix}.svg"`;
  }

  return new Response(svg, {
    status: 200,
    headers,
  });
}

import type { NextRequest } from "next/server";
import {
  ALL_AVATARS,
  PALETTES,
  PROFILES_REACTION_CSS,
  buildAvatarSvg,
  serializeBuiltSvg,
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
  const v = value.trim().toLowerCase();
  if (v === "true" || v === "1" || v === "") return true;
  if (v === "false" || v === "0") return false;
  return undefined;
}

function parseSize(value: string | null): number {
  const parsed = value ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? Math.max(16, Math.min(512, Math.round(parsed))) : 64;
}

function parseColors(colorsParam: string | null, paletteParam: string | null): readonly string[] | PaletteName | undefined {
  const paletteKey = (paletteParam ?? colorsParam)?.trim().toLowerCase();
  if (paletteKey && paletteKey in PALETTES) return paletteKey as PaletteName;
  if (!colorsParam) return undefined;
  const list = colorsParam.split(",").map((p) => p.trim()).filter(Boolean).slice(0, 12);
  return list.length > 0 ? list : undefined;
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawVariant = (params.get("variant") ?? params.get("pack"))?.trim().toLowerCase();
  const rawShape = params.get("shape")?.trim().toLowerCase();
  const rawMotion = params.get("motion")?.trim().toLowerCase();
  const rawTitle = params.get("title");
  const size = parseSize(params.get("size"));

  const built = buildAvatarSvg(
    ALL_AVATARS,
    {
      name: params.get("name")?.slice(0, 120) || "Winkfold",
      variant: rawVariant && VALID_VARIANTS.has(rawVariant as AvatarVariant) ? (rawVariant as AvatarVariant) : "all",
      avatar: params.get("avatar")?.trim().slice(0, 80) || undefined,
      colors: parseColors(params.get("colors"), params.get("palette")),
      shape: rawShape && VALID_SHAPES.has(rawShape as AvatarShape) ? (rawShape as AvatarShape) : undefined,
      square: parseBoolean(params.get("square")),
      background: params.get("background")?.trim().slice(0, 40) || undefined,
      motion: rawMotion && VALID_MOTIONS.has(rawMotion as AvatarMotion) ? (rawMotion as AvatarMotion) : "auto",
      title:
        rawTitle === null
          ? true
          : rawTitle.toLowerCase() === "false" || rawTitle === "0"
            ? false
            : rawTitle.toLowerCase() === "true" || rawTitle === "1"
              ? true
              : rawTitle.slice(0, 120),
    },
    PROFILES_REACTION_CSS
  );

  const headers: Record<string, string> = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  };

  if (parseBoolean(params.get("download")) === true) {
    const { resolved } = built;
    const safeSlug = resolved.slug.replace(/[^a-z0-9_-]/gi, "") || "avatar";
    const shapeSuffix = resolved.shape === "auto" ? "" : `-${resolved.shape}`;
    headers["Content-Disposition"] =
      `attachment; filename="winkfold-${resolved.pack}-${safeSlug}${shapeSuffix}.svg"`;
  }

  return new Response(serializeBuiltSvg(built, size), { status: 200, headers });
}

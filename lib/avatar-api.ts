import type { AvatarMotion, AvatarPack, AvatarSeason, AvatarShape, AvatarVariant, PaletteName, ProfileReaction } from "@winkfold/avatars/art";
import { SEASONS, isSeasonless, resolveSeason } from "./avatar-engine";
import { PACKS } from "./avatar-packs";
import { isLibraryPalette, paletteColors, type LibraryPalette, type PaletteSelection } from "./library-palettes";

export const VALID_VARIANTS = new Set<AvatarVariant>(["all", ...PACKS.map(pack => pack.id)]);
export const VALID_SHAPES = new Set<AvatarShape>(["auto", "circle", "squircle", "square"]);
export const VALID_MOTIONS = new Set<AvatarMotion>(["auto", "always", "off"]);
export const VALID_REACTIONS = new Set<ProfileReaction>(["delight", "curious", "sleepy"]);

export const PUBLIC_CORS_HEADERS = { "Access-Control-Allow-Origin": "*" } as const;

export const corsPreflight = () =>
  new Response(null, {
    status: 204,
    headers: {
      ...PUBLIC_CORS_HEADERS,
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, If-None-Match",
      "Access-Control-Max-Age": "86400",
    },
  });

export function parseSeasonParam(value: string | null) {
  const key = value?.trim().toLowerCase();
  const season = key === "auto" ? resolveSeason("auto") : SEASONS.find(s => s === key);
  if (key && !season) return null;
  return {
    season,
    cacheControl: key === "auto" ? "public, no-cache" : "public, max-age=31536000, immutable",
  };
}

export const escapeHtmlAttr = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("'", "&#39;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export const toJsxAttr = (value: string) =>
  /["\\{}&\n\r]/.test(value) ? `{${JSON.stringify(value)}}` : `"${value}"`;

export function parseBoolParam(value: string | null): boolean | undefined {
  if (value === null) return undefined;
  const n = value.trim().toLowerCase();
  return n === "true" || n === "1" || n === "" ? true : n === "false" || n === "0" ? false : undefined;
}

export function parseSizeParam(value: string | null, fallback: number, min: number, max = 512): number {
  const n = value ? Number(value) : NaN;
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
}

export function parseColorsParam(colorsParam: string | null, paletteParam: string | null): {
  colors?: readonly string[] | PaletteName;
  presetName?: LibraryPalette;
} {
  const key = (paletteParam ?? colorsParam)?.trim().toLowerCase();
  if (isLibraryPalette(key)) return { colors: paletteColors(key), presetName: key };
  if (!colorsParam) return {};
  const list = colorsParam.split(",").map((p) => p.trim()).filter(Boolean).slice(0, 12);
  return list.length ? { colors: list } : {};
}

export function buildAvatarHref({
  avatar,
  shape = "auto",
  season,
  palette = "default",
  format = "svg",
  size,
  download = false,
  color,
  name,
}: {
  avatar: string;
  shape?: AvatarShape;
  season?: AvatarSeason;
  palette?: PaletteSelection;
  format?: "svg" | "png";
  size?: number;
  download?: boolean;
  color?: string;
  name?: string;
}): string {
  const params = new URLSearchParams({
    avatar,
    size: String(size ?? (format === "png" ? 256 : 128)),
    ...(format === "png" ? { format: "png" } : { motion: "auto" }),
    ...(download ? { download: "1" } : {}),
  });
  if (shape !== "auto") params.set("shape", shape);
  if (season && !isSeasonless(avatar.split("/")[0])) params.set("season", season);
  if (palette !== "default") {
    if (color) params.set("colors", color);
    else {
      params.set("palette", palette);
      if (name) params.set("name", name);
    }
  } else if (name && !download) {
    params.set("name", name);
  }
  return `/api/avatar?${params}`;
}

export function matchesIfNoneMatch(header: string | null, etag: string): boolean {
  if (!header) return false;
  if (header.trim() === "*") return true;
  for (const part of header.split(",")) {
    const candidate = part.trim();
    if (candidate === etag || candidate === `W/${etag}`) return true;
  }
  return false;
}

export function buildZipHref(pack: AvatarPack | "all", shape: AvatarShape, palette: PaletteSelection): string {
  const params = new URLSearchParams({ pack });
  // ZIPs are cached as immutable, so the full library needs a new URL whenever a pack is added.
  if (pack === "all") params.set("v", String(PACKS.length));
  if (shape !== "auto") params.set("shape", shape);
  if (palette !== "default") params.set("palette", palette);
  return `/api/avatars/zip?${params}`;
}

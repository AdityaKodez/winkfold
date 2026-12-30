import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import {
  ALL_AVATARS,
  PROFILES_REACTION_CSS,
  buildAvatarSvg,
  resolveFromPool,
  serializeBuiltSvg,
  type AvatarMotion,
  type AvatarShape,
  type AvatarVariant,
  type CompiledAvatar,
  type ProfileReaction,
} from "@winkfold/avatars/core";
import {
  PUBLIC_CORS_HEADERS,
  VALID_MOTIONS,
  VALID_REACTIONS,
  VALID_SHAPES,
  VALID_VARIANTS,
  corsPreflight,
  matchesIfNoneMatch,
  parseBoolParam,
  parseColorsParam,
  parseSeasonParam,
  parseSizeParam,
} from "@/lib/avatar-api";
import { isSeasonless } from "@/lib/avatar-engine";
import { LruCache } from "@/lib/lru-cache";

export const runtime = "nodejs";

const svgCache = new LruCache<string, { svg: string; etag: string }>(256);
const pngCache = new LruCache<string, { bytes: Uint8Array<ArrayBuffer>; etag: string }>(128);
const pngInFlight = new Map<string, Promise<{ bytes: Uint8Array<ArrayBuffer>; etag: string }>>();

const parseEnum = <T extends string>(v: string | null, set: Set<T>): T | undefined => {
  const n = v?.trim().toLowerCase();
  return n && set.has(n as T) ? (n as T) : undefined;
};

const computeEtag = (body: string | Uint8Array) =>
  `"${createHash("sha256").update(body).digest("base64url").slice(0, 20)}"`;

function getOrBuildSvg(
  pool: readonly CompiledAvatar[],
  cacheKey: string,
  options: Parameters<typeof buildAvatarSvg>[1],
  size: number
): { svg: string; etag: string } {
  return svgCache.getOrCreate(cacheKey, () => {
    const built = buildAvatarSvg(pool, options, PROFILES_REACTION_CSS);
    const svg = serializeBuiltSvg(built, size);
    return { svg, etag: computeEtag(svg) };
  });
}

async function buildPngOnMiss(
  pool: readonly CompiledAvatar[],
  cacheKey: string,
  options: Parameters<typeof buildAvatarSvg>[1],
  size: number
) {
  const cached = pngCache.get(cacheKey);
  if (cached) return cached;
  const inFlight = pngInFlight.get(cacheKey);
  if (inFlight) return inFlight;

  const pending = (async () => {
    const { decodeWebp, renderPng } = await import("@/lib/render-png");
    const built = buildAvatarSvg(pool, options, PROFILES_REACTION_CSS);
    const svg = await decodeWebp(serializeBuiltSvg(built, size));
    return pngCache.getOrCreate(cacheKey, () => {
      const bytes = renderPng(svg, size);
      return { bytes, etag: computeEtag(bytes) };
    });
  })();
  pngInFlight.set(cacheKey, pending);
  try {
    return await pending;
  } finally {
    pngInFlight.delete(cacheKey);
  }
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const edition = parseSeasonParam(params.get("season"));
  if (!edition) return new Response("Invalid season", { status: 400, headers: PUBLIC_CORS_HEADERS });
  const { cacheControl } = edition;
  const format = params.get("format")?.trim().toLowerCase() === "png" ? "png" : "svg";
  const name = params.get("name")?.slice(0, 120) || "Winkfold";
  const avatarParam = params.get("avatar");
  // A bare pack name in `avatar` (e.g. `avatar=stamps`) selects that pack.
  const avatarVariant = parseEnum(avatarParam, VALID_VARIANTS);
  const avatarPack = avatarVariant === "all" ? undefined : avatarVariant;
  const requested = avatarPack ?? parseEnum(params.get("variant") ?? params.get("pack"), VALID_VARIANTS) ?? "all";
  const avatar = avatarPack ? undefined : avatarParam?.trim().slice(0, 80) || undefined;
  const fruits = requested === "fruits" || (avatar ? /^fruits\//i.test(avatar) : false);
  const variant: AvatarVariant | undefined = requested === "fruits" ? undefined : requested;
  // Fruits is not in the shared pool. Load its paintings only when one is requested.
  const pool = fruits ? (await import("@winkfold/avatars/fruits/server")).FRUITS_AVATARS : ALL_AVATARS;
  const size = parseSizeParam(params.get("size"), 64, 16);
  const shape: AvatarShape | undefined = parseEnum(params.get("shape"), VALID_SHAPES);
  const square = parseBoolParam(params.get("square"));
  const { colors } = parseColorsParam(params.get("colors"), params.get("palette"));
  const background = params.get("background")?.trim().slice(0, 40) || undefined;
  const motion: AvatarMotion = format === "png" ? "off" : (parseEnum(params.get("motion"), VALID_MOTIONS) ?? "auto");
  const reaction: ProfileReaction | null = format === "svg" ? (parseEnum(params.get("reaction"), VALID_REACTIONS) ?? null) : null;
  const rawTitle = params.get("title");
  const title = format === "png"
    ? false
    : rawTitle === null ? true
    : rawTitle.toLowerCase() === "false" || rawTitle === "0" ? false
    : rawTitle.toLowerCase() === "true" || rawTitle === "1" ? true
    : rawTitle.slice(0, 120);
  const download = parseBoolParam(params.get("download")) === true;

  const resolved = resolveFromPool(pool, { name, variant, avatar, season: edition.season, colors, shape, square, background });
  const { season } = resolved;
  const titleKey = typeof title === "string" ? `s:${title}` : title ? `t:${resolved.seed}` : "f";
  const baseCacheKey = `${resolved.id}|${season ?? ""}|${resolved.shape}|${resolved.color}|${resolved.inkColor ?? ""}|${resolved.backdropColor ?? ""}|${motion}|${reaction ?? ""}|${size}|${titleKey}`;
  // Use the small stamp cutout on seasonal exports while preserving existing image URLs.
  const options = {
    name, variant, avatar: resolved.id, colors, shape: resolved.shape, background, motion, reaction, title,
    ...(season && { season, size }),
  };

  const headers: Record<string, string> = {
    ...PUBLIC_CORS_HEADERS,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
  };
  if (download) {
    const safeSlug = resolved.slug.replace(/[^a-z0-9_-]/gi, "") || "avatar";
    const shapeSuffix = resolved.shape !== "auto" ? `-${resolved.shape}` : "";
    headers["Content-Disposition"] = `attachment; filename="winkfold-${resolved.pack}-${safeSlug}${shapeSuffix}${season ? `-${season}` : ""}.${format}"`;
  }

  let body: BodyInit;
  let etag: string;
  if (format === "png") {
    const png = pngCache.get(baseCacheKey) ?? await buildPngOnMiss(pool, baseCacheKey, options, size);
    body = png.bytes;
    etag = png.etag;
    headers["Content-Type"] = "image/png";
    headers["Content-Length"] = String(png.bytes.byteLength);
  } else {
    const svgCacheKey = `${baseCacheKey}|${resolved.seed.replaceAll("%", "%25").replaceAll("|", "%7C")}`;
    const svg = getOrBuildSvg(pool, svgCacheKey, options, size);
    body = svg.svg;
    etag = svg.etag;
    headers["Content-Type"] = "image/svg+xml; charset=utf-8";
    headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox" + (isSeasonless(resolved.pack) ? "; img-src data:" : "");
  }
  headers.ETag = etag;

  if (matchesIfNoneMatch(request.headers.get("if-none-match"), etag)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, { status: 200, headers });
}

export const OPTIONS = corsPreflight;

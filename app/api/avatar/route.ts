import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { Resvg } from "@resvg/resvg-js";
import {
  ALL_AVATARS,
  PROFILES_REACTION_CSS,
  buildAvatarSvg,
  serializeBuiltSvg,
  type AvatarMotion,
  type AvatarShape,
  type AvatarVariant,
  type ProfileReaction,
} from "@winkfold/avatars/core";
import {
  VALID_MOTIONS,
  VALID_REACTIONS,
  VALID_SHAPES,
  VALID_VARIANTS,
  parseBoolParam,
  parseColorsParam,
  parseSizeParam,
} from "@/lib/avatar-api";

export const runtime = "nodejs";

const MAX_PNG_CACHE = 128;
const pngCache = new Map<string, { bytes: Uint8Array; etag: string }>();

const parseEnum = <T extends string>(v: string | null, set: Set<T>): T | undefined => {
  const n = v?.trim().toLowerCase();
  return n && set.has(n as T) ? (n as T) : undefined;
};

const computeEtag = (body: string | Uint8Array) =>
  `"${createHash("sha256").update(body).digest("base64url").slice(0, 20)}"`;

function getCachedPng(svg: string, size: number) {
  const key = `${size}:${svg}`;
  const hit = pngCache.get(key);
  if (hit) { pngCache.delete(key); pngCache.set(key, hit); return hit; }
  const pngBuffer = new Resvg(svg, { fitTo: { mode: "width", value: size }, font: { loadSystemFonts: false } }).render().asPng();
  const entry = { bytes: new Uint8Array(pngBuffer), etag: computeEtag(pngBuffer) };
  if (pngCache.size >= MAX_PNG_CACHE) pngCache.delete(pngCache.keys().next().value!);
  pngCache.set(key, entry);
  return entry;
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const format = params.get("format")?.trim().toLowerCase() === "png" ? "png" : "svg";
  const name = params.get("name")?.slice(0, 120) || "Winkfold";
  const variant: AvatarVariant = parseEnum(params.get("variant") ?? params.get("pack"), VALID_VARIANTS) ?? "all";
  const avatar = params.get("avatar")?.trim().slice(0, 80) || undefined;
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

  const built = buildAvatarSvg(
    ALL_AVATARS,
    { name, variant, avatar, colors, shape, square, background, motion, reaction, title },
    PROFILES_REACTION_CSS
  );
  const svg = serializeBuiltSvg(built, size);
  const resolved = download ? built.resolved : null;
  const safeSlug = resolved?.slug.replace(/[^a-z0-9_-]/gi, "") || "avatar";
  const shapeSuffix = resolved && resolved.shape !== "auto" ? `-${resolved.shape}` : "";

  const headers: Record<string, string> = {
    "Cache-Control": "public, max-age=31536000, immutable",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
  };
  if (download && resolved) {
    headers["Content-Disposition"] = `attachment; filename="winkfold-${resolved.pack}-${safeSlug}${shapeSuffix}.${format}"`;
  }

  let body: BodyInit;
  let etag: string;
  if (format === "png") {
    const png = getCachedPng(svg, size);
    body = new Uint8Array(png.bytes);
    etag = png.etag;
    headers["Content-Type"] = "image/png";
    headers["Content-Length"] = String(png.bytes.byteLength);
  } else {
    body = svg;
    etag = computeEtag(svg);
    headers["Content-Type"] = "image/svg+xml; charset=utf-8";
    headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  }
  headers.ETag = etag;

  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  return new Response(body, { status: 200, headers });
}

import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { Resvg } from "@resvg/resvg-js";
import {
  PALETTES,
  ALL_AVATARS,
  PROFILES_REACTION_CSS,
  buildAvatarSvg,
  serializeBuiltSvg,
  type AvatarMotion,
  type AvatarShape,
  type AvatarVariant,
  type PaletteName,
  type ProfileReaction,
} from "@winkfold/avatars/core";

export const runtime = "nodejs";

const VALID_VARIANTS = new Set<AvatarVariant>(["all", "doodles", "blocks", "profiles", "bloom"]);
const VALID_SHAPES = new Set<AvatarShape>(["auto", "circle", "squircle", "square"]);
const VALID_MOTIONS = new Set<AvatarMotion>(["auto", "always", "off"]);
const VALID_REACTIONS = new Set<ProfileReaction>(["delight", "curious", "sleepy"]);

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

function computeEtag(body: string | Uint8Array): string {
  const digest = createHash("sha256").update(body).digest("base64url").slice(0, 20);
  return `"${digest}"`;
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

  const rawFormat = params.get("format")?.trim().toLowerCase();
  const format: "svg" | "png" = rawFormat === "png" ? "png" : "svg";

  const rawMotion = params.get("motion")?.trim().toLowerCase();
  const motion: AvatarMotion =
    format === "png"
      ? "off"
      : rawMotion && VALID_MOTIONS.has(rawMotion as AvatarMotion)
        ? (rawMotion as AvatarMotion)
        : "auto";

  const rawReaction = params.get("reaction")?.trim().toLowerCase();
  const reaction: ProfileReaction | null =
    format === "svg" && rawReaction && VALID_REACTIONS.has(rawReaction as ProfileReaction)
      ? (rawReaction as ProfileReaction)
      : null;

  const rawTitle = params.get("title");
  const title =
    format === "png"
      ? false
      : rawTitle === null
        ? true
        : rawTitle.toLowerCase() === "false" || rawTitle === "0"
          ? false
          : rawTitle.toLowerCase() === "true" || rawTitle === "1"
            ? true
            : rawTitle.slice(0, 120);

  const download = parseBoolean(params.get("download")) === true;

  const built = buildAvatarSvg(
    ALL_AVATARS,
    { name, variant, avatar, colors, shape, square, background, motion, reaction, title },
    PROFILES_REACTION_CSS
  );
  const svg = serializeBuiltSvg(built, size);
  const resolved = download ? built.resolved : null;
  const safeSlug = resolved?.slug.replace(/[^a-z0-9_-]/gi, "") || "avatar";
  const shapeSuffix = resolved && resolved.shape !== "auto" ? `-${resolved.shape}` : "";

  if (format === "png") {
    const resvg = new Resvg(svg, {
      fitTo: { mode: "width", value: size },
      font: { loadSystemFonts: false },
    });
    const pngBuffer = resvg.render().asPng();
    const etag = computeEtag(pngBuffer);

    const headers: Record<string, string> = {
      "Content-Type": "image/png",
      "Content-Length": String(pngBuffer.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: etag,
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    };

    if (download && resolved) {
      headers["Content-Disposition"] =
        `attachment; filename="winkfold-${resolved.pack}-${safeSlug}${shapeSuffix}.png"`;
    }

    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers });
    }

    return new Response(new Uint8Array(pngBuffer), {
      status: 200,
      headers,
    });
  }

  const etag = computeEtag(svg);
  const headers: Record<string, string> = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=31536000, immutable",
    ETag: etag,
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  };

  if (download && resolved) {
    headers["Content-Disposition"] =
      `attachment; filename="winkfold-${resolved.pack}-${safeSlug}${shapeSuffix}.svg"`;
  }

  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(svg, {
    status: 200,
    headers,
  });
}

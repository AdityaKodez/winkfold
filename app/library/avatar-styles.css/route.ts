import type { NextRequest } from "next/server";
import {
  ALL_AVATARS,
  PROFILES_REACTION_CSS,
  buildAvatarStylesheet,
  type AvatarPack,
  type AvatarStylesheetOptions,
} from "@winkfold/avatars/core";
import { findAvatarPack } from "@/lib/avatar-packs";

const STYLESHEET_OPTIONS: AvatarStylesheetOptions = {
  motions: ["auto", "hover", "always"],
  interactive: true,
  profileReactionCss: PROFILES_REACTION_CSS,
};
const AVATAR_STYLESHEET = buildAvatarStylesheet(ALL_AVATARS, STYLESHEET_OPTIONS);
const packStylesheets = new Map<AvatarPack, Promise<string>>();

async function buildPackStylesheet(pack: AvatarPack) {
  const avatars = pack === "fruits"
    ? (await import("@winkfold/avatars/fruits/server")).FRUITS_AVATARS
    : ALL_AVATARS.filter((avatar) => avatar.pack === pack);
  return buildAvatarStylesheet(avatars, STYLESHEET_OPTIONS);
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("pack");
  const pack = id === null ? undefined : findAvatarPack(id.trim().toLowerCase());
  if (id !== null && !pack) {
    return new Response("Invalid pack", { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  let css = AVATAR_STYLESHEET;
  if (pack) {
    let stylesheet = packStylesheets.get(pack.id);
    if (!stylesheet) {
      stylesheet = buildPackStylesheet(pack.id).catch((error) => {
        packStylesheets.delete(pack.id);
        throw error;
      });
      packStylesheets.set(pack.id, stylesheet);
    }
    css = await stylesheet;
  }
  return new Response(css, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}

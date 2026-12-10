import {
  ALL_AVATARS,
  PROFILES_REACTION_CSS,
  buildAvatarStylesheet,
} from "@winkfold/avatars/core";

export const dynamic = "force-static";

const AVATAR_STYLESHEET = buildAvatarStylesheet(ALL_AVATARS, {
  motions: ["auto", "hover", "always"],
  interactive: true,
  profileReactionCss: PROFILES_REACTION_CSS,
});

export function GET() {
  return new Response(AVATAR_STYLESHEET, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}

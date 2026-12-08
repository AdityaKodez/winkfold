import {
  ALL_AVATARS,
  PROFILES_REACTION_CSS,
  buildAvatarStylesheet,
} from "@winkfold/avatars/core";

export const dynamic = "force-static";

export function GET() {
  const css = buildAvatarStylesheet(ALL_AVATARS, {
    motions: ["auto", "hover", "always"],
    interactive: true,
    profileReactionCss: PROFILES_REACTION_CSS,
  });
  return new Response(css, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}

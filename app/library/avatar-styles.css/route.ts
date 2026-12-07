import { ALL_AVATARS, buildAvatarCss, PROFILES_REACTION_CSS } from "@winkfold/avatars/core";

export const dynamic = "force-static";

export function GET() {
  const rules = ALL_AVATARS.map((item) => buildAvatarCss(item, "hover", true, null));
  // Every interactive portrait uses the same reactions.
  rules.push(`@media (prefers-reduced-motion:no-preference){${PROFILES_REACTION_CSS}}`);
  return new Response(rules.join("\n"), {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
}

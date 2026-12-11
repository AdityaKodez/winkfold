import catalog from "@winkfold/avatars/catalog";
import { packageName } from "@/lib/avatar-package";

export const dynamic = "force-static";

const countByPack = catalog.reduce<Record<string, number>>((acc, item) => {
  acc[item.pack] = (acc[item.pack] ?? 0) + 1;
  return acc;
}, {});

const body = `# Winkfold (${packageName})

> Drop-in animated, interactive, deterministic SVG avatars for React, React Server Components, Web Components, and the web. Zero runtime dependencies, MIT-licensed code and original SVG artwork, and a modern replacement for boring-avatars.

## Links
- Site & Interactive Playground: https://winkfold.akoder.xyz
- Documentation: https://winkfold.akoder.xyz/docs
- Full LLM Reference: https://winkfold.akoder.xyz/llms-full.txt
- Avatar Library (${catalog.length} characters): https://winkfold.akoder.xyz/library
- Sponsor: https://winkfold.akoder.xyz/sponsor
- GitHub Repository: https://github.com/adityakodez/winkfold
- Migration Guide (boring-avatars & v1 -> v2): https://github.com/adityakodez/winkfold/blob/main/MIGRATION.md
- Changelog: https://github.com/adityakodez/winkfold/blob/main/CHANGELOG.md
- npm Package: https://www.npmjs.com/package/${packageName}

## Installation
\`\`\`bash
npm install ${packageName}
\`\`\`

## Avatar Packs (${catalog.length} total)
- Doodles (${countByPack.doodles ?? 0}): playful hand-drawn expressions, face tilt & click pop — \`@winkfold/avatars/doodles\`
- Blocks (${countByPack.blocks ?? 0}): bold geometric characters, cursor eye-tracking & click pop — \`@winkfold/avatars/blocks\`
- Profiles (${countByPack.profiles ?? 0}): illustrated portraits, click/hover/keyboard reactions (delight, curious, sleepy) — \`@winkfold/avatars/profiles\`
- Bloom (${countByPack.bloom ?? 0}): hand-painted gradient characters (opt-in) — \`@winkfold/avatars/bloom\`
- Pixels (${countByPack.pixels ?? 0}): chunky crisp-edge pixel-art characters, stepped face tracking & click pop (opt-in) — \`@winkfold/avatars/pixels\`

## Migrating from boring-avatars
Swap the import from \`boring-avatars\` to \`@winkfold/avatars\`. Existing props (\`name\`, \`size\`, \`colors\`, \`square\`, \`title\`) work out of the box, and \`colors="boring"\` preserves the classic boring-avatars palette. Use \`variant="all" | "doodles" | "blocks" | "profiles" | "bloom" | "pixels"\` or pin a character with \`avatar="blocks/sunny-grin"\`.

## Subpath Exports
- \`@winkfold/avatars\`: React \`Avatar\`, \`AvatarGroup\`, \`WinkfoldProvider\`, \`PALETTES\`, core helpers
- \`@winkfold/avatars/server\`: True React Server Components with 0 KB client JS
- \`@winkfold/avatars/web\` & \`@winkfold/avatars/web/register\`: \`<winkfold-avatar>\` custom element and \`mountAvatar()\`
- \`@winkfold/avatars/core\`: Zero-React \`renderAvatarSvg\`, \`renderAvatarDataUri\`, \`buildAvatarStylesheet\`, \`resolveAvatar\`
- \`@winkfold/avatars/styles.css\` & \`@winkfold/avatars/styles/<pack>.css\`: Prebuilt static stylesheets for strict CSP

## Strict CSP
Import \`@winkfold/avatars/styles.css\` and set \`embedStyles={false}\` (or wrap your app in \`<WinkfoldProvider embedStyles={false}>\`) to emit zero inline \`<style>\` tags, including on interactive \`AvatarGroup\` / \`BlocksAvatarGroup\`. Alternatively pass \`nonce={cspNonce}\` on components or \`<WinkfoldProvider nonce={cspNonce}>\`.

## Hosted Image API
- SVG / PNG endpoint: https://winkfold.akoder.xyz/api/avatar?name=Maria+Mitchell&variant=blocks&shape=circle&size=96
- Add \`&format=png\` for rasterized PNG output (emails, Open Graph cards, Markdown)
- Catalog JSON: https://winkfold.akoder.xyz/api/avatars
`;

export function GET() {
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

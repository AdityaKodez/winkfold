import catalog from "@winkfold/avatars/catalog";
import { packageName } from "@/lib/avatar-package";
import { PACKS, SHARED_PACKS } from "@/lib/avatar-packs";
import { GITHUB_URL, NPM_URL, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

const countByPack = catalog.reduce<Record<string, number>>((acc, item) => {
  acc[item.pack] = (acc[item.pack] ?? 0) + 1;
  return acc;
}, {});

const packLines = PACKS.map(
  (pack) =>
    `- ${pack.label} (${countByPack[pack.id] ?? 0} ${pack.unit}): ${pack.shortSummary} Best for: ${pack.bestFor}.\n  \`${packageName}/${pack.id}\` (${SITE_URL}/library/${pack.id})`
).join("\n");

const body = `# Winkfold (${packageName})

> Drop-in animated, interactive, deterministic SVG avatars for React, React Server Components, Web Components, and the web. Zero runtime dependencies, MIT-licensed code and original SVG artwork, and a modern replacement for boring-avatars.

## Links
- [Site & Interactive Playground](${SITE_URL})
- [Documentation](${SITE_URL}/docs)
- [boring-avatars Alternative & Migration Guide](${SITE_URL}/docs/boring-avatars-alternative)
- [Flutter & Dart (community port)](${SITE_URL}/docs/flutter)
- [Full LLM Reference](${SITE_URL}/llms-full.txt)
- [Avatar Library (${catalog.length} avatars)](${SITE_URL}/library)
- [Sponsor](${SITE_URL}/sponsor)
- [GitHub Repository](${GITHUB_URL})
- [Migration Guide (boring-avatars & v1 -> v2)](${GITHUB_URL}/blob/main/MIGRATION.md)
- [Changelog](${GITHUB_URL}/blob/main/CHANGELOG.md)
- [npm Package](${NPM_URL})

## Installation
\`\`\`bash
npm install ${packageName}
\`\`\`

## React Quick Start
\`\`\`tsx
import { BlocksAvatar } from "${packageName}/blocks";

<BlocksAvatar name="Maria Mitchell" size={48} shape="circle" colors="vivid" interactive />
\`\`\`
For one pack, import its named components and omit \`variant\` to keep unused artwork out of the client bundle. For multiple packs or \`variant="all"\`, use \`Avatar\` and \`AvatarGroup\` from \`${packageName}\`.

In Next.js Server Components, pass palette names like \`colors="vivid"\`. To read color values on the server, import \`PALETTES\` from \`${packageName}/core\`.

## Avatar Packs (${catalog.length} total)
${packLines}

## Pack sponsorship
See ${SITE_URL}/sponsor#sponsor-packs for current pricing, placements and availability. Only packs with a sponsorship checkout link are open. The suggested uses above describe where each style fits. They do not measure audience or traffic.

## Migrating from boring-avatars
Replace \`boring-avatars\` with a pack component such as \`BlocksAvatar\` and remove the old \`variant\`. Keep \`name\`, \`size\`, \`colors\`, \`square\` and \`title\`. Use \`colors="boring"\` for the classic palette. The generic \`Avatar\` accepts \`variant="all" | ${SHARED_PACKS.map(p => JSON.stringify(p.id)).join(" | ")}\`. Pin a character with \`avatar="blocks/sunny-grin"\`.

## Subpath Exports
- \`${packageName}\`: React \`Avatar\`, \`AvatarGroup\`, \`WinkfoldProvider\`, \`PALETTES\`, core helpers
- \`${packageName}/server\`: True React Server Components with 0 KB client JS
- \`${packageName}/web\` & \`${packageName}/web/register\`: \`<winkfold-avatar>\` custom element and \`mountAvatar()\`
- \`${packageName}/core\`: Zero-React \`renderAvatarSvg\`, \`renderAvatarDataUri\`, \`buildAvatarStylesheet\`, \`resolveAvatar\`, \`PALETTES\`
- \`${packageName}/styles.css\` & \`${packageName}/styles/<pack>.css\`: Prebuilt static stylesheets for strict CSP

## Strict CSP
Import \`${packageName}/styles.css\` and set \`embedStyles={false}\` (or wrap your app in \`<WinkfoldProvider embedStyles={false}>\`) to emit zero inline \`<style>\` tags, including on interactive \`AvatarGroup\` / \`BlocksAvatarGroup\`. Alternatively pass \`nonce={cspNonce}\` on components or \`<WinkfoldProvider nonce={cspNonce}>\`.

## Hosted Image API
- Optional seasonal art uses \`season="auto"\` or a fixed season (spring, summer, autumn, winter). Omit it for the original artwork. Planets ignore \`season\` and use \`colors\` for the clouds and rim. Petals, Fruits and Orcs ignore \`season\` too.
- Fruits has dedicated imports. Use \`@winkfold/avatars/fruits/server\` for static rendering, \`import Kiwi from "@winkfold/avatars/fruits/kiwi"\` with \`<Kiwi interactive />\` for just one fruit, or \`@winkfold/avatars/fruits\` for the full interactive pack (849 KiB gzipped). The URL API accepts \`avatar=fruits/kiwi\` and \`variant=fruits\`.
- SVG / PNG endpoint: ${SITE_URL}/api/avatar?name=Maria+Mitchell&variant=blocks&shape=circle&size=96
- Add \`&format=png\` for rasterized PNG output (emails, Open Graph cards, Markdown)
- Catalog JSON: ${SITE_URL}/api/avatars
`;

export function GET() {
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

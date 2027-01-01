import catalog from "@winkfold/avatars/catalog";
import { packageName } from "@/lib/avatar-package";
import { PACKS, SHARED_PACKS } from "@/lib/avatar-packs";
import { GITHUB_URL, NPM_URL, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

const countByPack = catalog.reduce<Record<string, number>>((acc, item) => {
  acc[item.pack] = (acc[item.pack] ?? 0) + 1;
  return acc;
}, {});

const packLinks = PACKS.map(
  (pack) => `- ${pack.label} (${countByPack[pack.id] ?? 0} ${pack.unit}): ${SITE_URL}/library/${pack.id}`
).join("\n");

const body = `# Winkfold (${packageName}) - Full Reference

> Drop-in animated, interactive, deterministic SVG avatars for React, React Server Components, Web Components, and the web. Zero runtime dependencies, MIT-licensed code and original SVG artwork, and a modern replacement for boring-avatars.

## Overview
- Website: ${SITE_URL}
- Docs: ${SITE_URL}/docs
- boring-avatars Alternative: ${SITE_URL}/docs/boring-avatars-alternative
- Flutter & Dart (community port, pub.dev package \`winkfold\`): ${SITE_URL}/docs/flutter
- Library (${catalog.length} avatars): ${SITE_URL}/library
${packLinks}
- Sponsor: ${SITE_URL}/sponsor
- GitHub: ${GITHUB_URL}
- npm: ${NPM_URL}
- License: MIT (both code and all ${catalog.length} bundled original SVG avatars)

## Installation
\`\`\`bash
npm install ${packageName}
\`\`\`
Requires Node.js >= 18. \`react >= 18\` is an optional peer dependency.

## Avatar Packs (${catalog.length} total)
${PACKS.map(p => `- **${p.label}** (${countByPack[p.id]} ${p.unit}, @winkfold/avatars/${p.id}) ${p.shortSummary}`).join("\n")}

## React Quick Start
For a single pack, import the named components from its subpath and omit \`variant\`. This keeps unused artwork out of the client bundle.

\`\`\`tsx
import { BlocksAvatar, BlocksAvatarGroup } from "${packageName}/blocks";

export function Team() {
  return (
    <>
      <BlocksAvatar name="Maria Mitchell" size={48} shape="circle" colors="vivid" interactive />
      <BlocksAvatarGroup names={["Ada", "Grace", "Alan", "Katherine", "Margaret"]} max={3} size={36} interactive />
    </>
  );
}
\`\`\`

For multiple packs or \`variant="all"\`, import \`Avatar\` and \`AvatarGroup\` from \`${packageName}\`. The default pool includes Doodles, Blocks and Profiles.

In Next.js Server Components, pass preset names like \`colors="vivid"\`. The root and pack React entry points are client modules. To read color values on the server, import \`PALETTES\` from \`${packageName}/core\`.

## <Avatar /> Props
- \`name?: string\` (default \`"Winkfold"\`): Deterministic seed.
- \`variant?: "all" | ${SHARED_PACKS.map(p => JSON.stringify(p.id)).join(" | ")}\` (default \`"all"\`).
- \`avatar?: AvatarId | string\`: Pin a specific character by ID (e.g. \`"blocks/sunny-grin"\`) or slug.
- \`size?: number | string\` (default \`40\`).
- \`colors?: readonly string[] | PaletteName\`: Hex/CSS array or preset (\`sunny\`, \`vivid\`, \`pastel\`, \`editorial\`, \`ocean\`, \`candy\`, \`earth\`, \`mono\`, \`boring\`).
- \`shape?: "auto" | "circle" | "squircle" | "square"\` (default \`"auto"\`).
- \`square?: boolean\`: \`boring-avatars\` alias (\`true\` -> \`"square"\`, \`false\` -> \`"circle"\`).
- \`season?: "auto" | "spring" | "summer" | "autumn" | "winter"\` preserves identity. Omit for original art. Auto switches March 1, June 1, September 1 and December 1 at midnight UTC. Server and file output captures the season at render time. Planets ignore \`season\` and use \`colors\` for the clouds and rim. Petals, Fruits and Orcs ignore \`season\` too.
- Fruits has dedicated imports. Use \`@winkfold/avatars/fruits/server\` for static rendering, \`import Kiwi from "@winkfold/avatars/fruits/kiwi"\` with \`<Kiwi interactive />\` for just one fruit, or \`@winkfold/avatars/fruits\` for the full interactive pack (849 KiB gzipped). The URL API accepts \`avatar=fruits/kiwi\` and \`variant=fruits\`.
- \`motion?: "auto" | "hover" | "always" | "off"\` (default \`"auto"\`, respects \`prefers-reduced-motion\`).
- \`interactive?: boolean\` (default \`false\`): Cursor eye-tracking, reactions, tilt, and keyboard focus.
- \`reaction?: "delight" | "curious" | "sleepy" | null\` & \`onReaction\`: Controlled reactions for \`profiles\`.
- \`src?: string | null\`, \`alt\`, \`imgProps\`, \`onImageError\`: Photo-with-fallback to deterministic SVG.
- \`background?: string\`: Backdrop color. For Bauhaus and Orcs in \`circle\`, \`squircle\` or \`square\`, it recolors the second tone instead: the skin-edged lines on an orc. Tuft, Ruk, Boggit, Hexa and Nib have no such lines.
- \`title?: boolean | string\`: Accessible \`<title>\`.
- \`embedStyles?: boolean | "inline"\` (default \`true\`): \`true\` deduplicates in \`<head>\`, \`"inline"\` embeds per SVG, \`false\` emits zero \`<style>\` tags.
- \`nonce?: string\`: CSP nonce applied to injected \`<style>\` tags.

## <AvatarGroup /> Props
- With \`interactive\`, hover or focus a face to see its name. Click \`+N\` to expand the same row. The close button or Escape collapses it back to \`max\` members.
- For photo activation, set both \`interactive\` and \`interactivePhotos\` on the group. Standalone photos use \`interactivePhoto\` with \`interactive\` and \`imgProps.onClick\`. Top-level click and key callbacks remain SVG-only.
- Use full IDs for exact matches. Shared short slugs keep 2.5.0 behavior even when the generic component has a variant.
- \`names\`: Array of strings or \`{ name, variant?, avatar?, colors?, season?, title?, src?, alt? }\`.
- \`max?: number\` (default \`5\`), \`size?: number\` (default \`36\`), \`overlap?: number\` (default 20%).
- \`shape\`, \`season\`, \`motion\`, \`interactive\`, \`onMemberClick\`, \`ringColor\`, \`ringWidth\`, \`embedStyles\`, \`nonce\`.

Use \`avoidDuplicates\` for visible groups only. For persistent identities import \`assignAvatars\` from \`${packageName}/assign\`. Pass the full roster of stable IDs and \`{ variant, existing }\`. Save \`assignments\` by user ID and reuse them as \`existing\`. Exhausted users have null assignments and appear in \`unassigned\`.

## React Server Components (0 KB Client JS) & Strict CSP
\`\`\`tsx
import "${packageName}/styles/blocks.css";
import { BlocksAvatar, BlocksAvatarGroup } from "${packageName}/server";

export function StaticTeam() {
  return (
    <>
      <BlocksAvatar name="Maria Mitchell" shape="circle" embedStyles={false} />
      <BlocksAvatarGroup names={["Ada", "Grace", "Alan"]} embedStyles={false} />
    </>
  );
}
\`\`\`
For interactive client trees, configure strict CSP globally with \`<WinkfoldProvider embedStyles={false}>\` or \`<WinkfoldProvider nonce={cspNonce}>\`.

## Web Components & Core (No React)
- Web Component: \`import "@winkfold/avatars/web/register"\` -> \`<winkfold-avatar name="Ada" variant="blocks" interactive></winkfold-avatar>\` (supports \`embed-styles="false"\` and \`nonce\`).
- Imperative DOM: \`mountAvatar(el, options)\` from \`@winkfold/avatars/web\`.
- Zero-React SVG string / data URI / CSS: \`renderAvatarSvg\`, \`renderAvatarDataUri\`, \`buildAvatarStylesheet\`, \`resolveAvatar\` from \`@winkfold/avatars/core\`.

## Migrating from boring-avatars
\`\`\`diff
- import Avatar from "boring-avatars";
+ import { BlocksAvatar } from "${packageName}/blocks";
- <Avatar size={40} name="Maria Mitchell" variant="beam" />
+ <BlocksAvatar size={40} name="Maria Mitchell" colors="boring" />
\`\`\`
- Drop-in props: \`name\`, \`size\`, \`colors\`, \`square\`, \`title\`.
- On the generic \`Avatar\`, replace the old \`variant\` with \`"all" | ${SHARED_PACKS.map(p => JSON.stringify(p.id)).join(" | ")}\`.
- Full guide: https://github.com/adityakodez/winkfold/blob/main/MIGRATION.md

## Hosted Image API
- Endpoint: \`GET ${SITE_URL}/api/avatar\`
- Query params: \`name\`, \`variant\` (or \`pack\`), \`avatar\` (full ID like \`stamps/wink\`, or a pack name like \`stamps\`), \`size\` (16-512, default 64), \`shape\`, \`square\`, \`season\`, \`colors\`, \`palette\`, \`background\`, \`format\` (\`svg\` | \`png\`), \`motion\` (\`auto\` | \`always\` | \`off\`), \`reaction\`, \`title\`, \`download=1\`.
- Catalog JSON: \`GET ${SITE_URL}/api/avatars\`
`;

export function GET() {
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

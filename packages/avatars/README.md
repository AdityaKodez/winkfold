# @winkfold/avatars

Drop-in animated, interactive, deterministic SVG avatars for React, React Server Components, Web Components, and the web — built as a modern replacement for `boring-avatars`.

- **Zero runtime dependencies** — pure inline SVG, works in Next.js App Router (RSC + SSR), Vite, Remix, Astro, Vue, Svelte, plain HTML, and Node/Edge.
- **Drop-in `boring-avatars` API** — `name`, `size`, `variant`, `colors`, `square`, `title`, plus `shape`, `motion`, `interactive`, `reaction`, and `src` photo-with-fallback.
- **80 handcrafted characters** — all four packs support custom palettes. Bloom uses hand-painted gradients by default and shades them around the selected color.
- **Interactive micro-delight & keyboard a11y** — cursor eye-tracking on `blocks`, click/hover/keyboard reactions (`delight`, `curious`, `sleepy`) on `profiles`, playful face tilt on `doodles` and `bloom`.
- **Tree-shakeable subpaths & CSP-safe CSS** — import only `/blocks`, `/doodles`, `/profiles`, `/bloom` (each with its own `*AvatarGroup`), `/server` (0 KB client JS), `/web`, `/styles.css`, or zero-React `/core`.

## Installation

```bash
npm install @winkfold/avatars
```

## Quick start

```tsx
import Avatar, { AvatarGroup, PALETTES } from "@winkfold/avatars";

export function UserBadge({ photoUrl }: { photoUrl?: string }) {
  return (
    <>
      <Avatar
        src={photoUrl}
        name="Maria Mitchell"
        variant="blocks"
        size={48}
        shape="circle"
        colors={PALETTES.vivid}
        interactive
      />

      <AvatarGroup
        names={["Ada Lovelace", "Grace Hopper", "Alan Turing", "Linus Torvalds", "Margaret Hamilton"]}
        max={4}
        size={36}
        motion="hover"
      />
    </>
  );
}
```

## React Server Components (0 KB client JS) & Strict CSP

```tsx
import "@winkfold/avatars/styles.css";
import { Avatar, BlocksAvatarGroup } from "@winkfold/avatars/server";

export function StaticTeam() {
  return (
    <>
      <Avatar name="Maria Mitchell" variant="blocks" shape="circle" embedStyles={false} />
      <BlocksAvatarGroup names={["Ada", "Grace", "Alan"]} embedStyles={false} />
    </>
  );
}
```

Prefer automatic style injection with a nonce-based CSP? Pass `nonce={cspNonce}` on `Avatar`, `AvatarGroup`, or `/server` components instead of `embedStyles={false}`.

## Web Component (Vue, Svelte, Astro, plain HTML)

```html
<script type="module">
  import "@winkfold/avatars/web/register";
</script>

<winkfold-avatar name="Maria Mitchell" variant="blocks" shape="circle" size="48" interactive></winkfold-avatar>
```

## Tree-shakeable imports

```tsx
import { BlocksAvatar, BlocksAvatarGroup } from "@winkfold/avatars/blocks";
import { DoodlesAvatar, DoodlesAvatarGroup } from "@winkfold/avatars/doodles";
import { ProfilesAvatar, ProfilesAvatarGroup } from "@winkfold/avatars/profiles";
import { BloomAvatar, BloomAvatarGroup } from "@winkfold/avatars/bloom";
import { Avatar } from "@winkfold/avatars/server";
import { defineWinkfoldAvatar, mountAvatar } from "@winkfold/avatars/web";
import { renderAvatarSvg, renderAvatarDataUri, buildAvatarStylesheet } from "@winkfold/avatars/core";
```

## License

[MIT](./LICENSE)

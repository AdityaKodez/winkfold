# @winkfold/avatars

Drop-in animated, interactive, deterministic SVG avatars for React and the web — built as a modern replacement for `boring-avatars`.

- **Zero runtime dependencies** — pure inline SVG, works in Next.js App Router (RSC + SSR), Vite, Remix, Astro, and Node/Edge.
- **Drop-in `boring-avatars` API** — `name`, `size`, `variant`, `colors`, `square`, `title`, plus `shape`, `motion`, `interactive`, and `reaction`.
- **80 handcrafted characters** — Doodles, Blocks, and Profiles support custom palettes. Bloom uses fixed, hand-painted gradients.
- **Interactive micro-delight** — cursor eye-tracking on `blocks`, click/hover reactions (`delight`, `curious`, `sleepy`) on `profiles`, playful face tilt on `doodles` and `bloom`.
- **Tree-shakeable subpaths** — import only `@winkfold/avatars/blocks`, `/doodles`, `/profiles`, `/bloom`, or zero-React `/core`.

## Installation

```bash
npm install @winkfold/avatars
```

## Quick start

```tsx
import Avatar, { AvatarGroup, PALETTES } from "@winkfold/avatars";

export function UserBadge() {
  return (
    <>
      <Avatar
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

Choose `variant="bloom"` or a specific ID such as `avatar="bloom/chuckle"` for Bloom. The default name-based selection continues to use Doodles, Blocks, and Profiles.

## Tree-shakeable imports

```tsx
import { BlocksAvatar } from "@winkfold/avatars/blocks";
import { DoodlesAvatar } from "@winkfold/avatars/doodles";
import { ProfilesAvatar } from "@winkfold/avatars/profiles";
import { BloomAvatar } from "@winkfold/avatars/bloom";
import { renderAvatarSvg, resolveAvatar } from "@winkfold/avatars/core";
```

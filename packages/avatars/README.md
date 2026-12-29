# @winkfold/avatars

[![npm version](https://img.shields.io/npm/v/%40winkfold%2Favatars)](https://www.npmjs.com/package/@winkfold/avatars) [![npm downloads](https://img.shields.io/npm/dw/%40winkfold%2Favatars)](https://www.npmjs.com/package/@winkfold/avatars) [![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE) [![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](https://www.npmjs.com/package/@winkfold/avatars)

Drop-in animated, interactive, deterministic SVG avatars for React, React Server Components, Web Components, and the web - built as a modern, zero-dependency replacement for `boring-avatars`.

<p align="center">
  <img src="https://winkfold.dev/api/avatar?avatar=doodles/winking&shape=circle&format=png&size=72" alt="Doodles Winking" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=doodles/starry-grin&shape=circle&format=png&size=72" alt="Doodles Starry Grin" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=blocks/bright-eyed&shape=squircle&format=png&size=72" alt="Blocks Bright Eyed" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=blocks/cheeky-bleb&shape=squircle&format=png&size=72" alt="Blocks Cheeky Bleb" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=profiles/blue-boater&shape=circle&format=png&size=72" alt="Profiles Blue Boater" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=profiles/tabby-cat&shape=circle&format=png&size=72" alt="Profiles Tabby Cat" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=bloom/chuckle&shape=circle&format=png&size=72" alt="Bloom Chuckle" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=bloom/wink&shape=circle&format=png&size=72" alt="Bloom Wink" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=stamps/wink&shape=auto&format=png&size=72" alt="Stamps Wink" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=stamps/side-eye&shape=auto&format=png&size=72" alt="Stamps Side Eye" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=pixels/beret&shape=auto&format=png&size=72" alt="Pixels Beret" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=pixels/sprout&shape=auto&format=png&size=72" alt="Pixels Sprout" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=blots/mlem&shape=auto&format=png&size=72" alt="Blots Mlem" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=blots/hmph&shape=auto&format=png&size=72" alt="Blots Hmph" width="56" height="56" />
</p>

[Live Demo](https://winkfold.dev) · [Docs](https://winkfold.dev/docs) · [Library](https://winkfold.dev/library) · [Hosted API](https://winkfold.dev/docs#server-api) · [Sponsor](https://winkfold.dev/sponsor) · [GitHub](https://github.com/adityakodez/winkfold) · [Migration Guide](https://github.com/adityakodez/winkfold/blob/main/MIGRATION.md) · [Changelog](https://github.com/adityakodez/winkfold/blob/main/CHANGELOG.md)

- **Zero runtime dependencies** - pure inline SVG, works in Next.js App Router (RSC + SSR), Vite, Remix, Astro, Vue, Svelte, plain HTML, and Node/Edge.
- **Drop-in `boring-avatars` API** - `name`, `size`, `variant`, `colors`, `square`, `title`, plus `shape`, `motion`, `interactive`, `reaction`, and `src` photo-with-fallback.
- **215 handcrafted avatars** - **Doodles** (20), **Blocks** (26), **Profiles** (32), **Bloom** (8), **Stamps** (16), **Pixels** (16), **Blots** (20), **Bauhaus** (25), **Planets** (20), **Petals** (12), and **Fruits** (20). Bloom uses hand-painted gradients; Stamps uses perforated paper silhouettes with contrast-safe ink; Pixels uses crisp-edge pixel art. Blots uses minimal ink faces with individual expression loops.
- **Interactive micro-delight & keyboard a11y** - cursor eye-tracking on `blocks` and `stamps`, ink-press click beats on `stamps`, click/hover/keyboard reactions (`delight`, `curious`, `sleepy`) on `profiles`, playful face tilt on `doodles`, `bloom`, `pixels`, `blots`, `bauhaus`.
- **Tree-shakeable subpaths & first-class strict CSP** - import only `/blocks`, `/doodles`, `/profiles`, `/bloom`, `/stamps`, `/pixels`, `/blots`, `/bauhaus`, `/planets`, `/petals`, `/fruits` (each with its own `*AvatarGroup`), `/server` (0 KB client JS), `/web`, `/styles.css`, or zero-React `/core`.

## Installation

```bash
npm install @winkfold/avatars
```

## Quick start

If you only use Blocks, import both components from the pack to keep other artwork out of the client bundle.

```tsx
import { BlocksAvatar, BlocksAvatarGroup } from "@winkfold/avatars/blocks";

export function UserBadge({ photoUrl }: { photoUrl?: string }) {
  return (
    <>
      <BlocksAvatar
        src={photoUrl}
        name="Maria Mitchell"
        size={48}
        shape="circle"
        colors="vivid"
        interactive
      />
      <BlocksAvatarGroup
        names={["Ada Lovelace", "Grace Hopper", "Alan Turing", "Katherine Johnson", "Margaret Hamilton"]}
        max={3}
        size={36}
        interactive
      />
    </>
  );
}
```

For multiple packs or `variant="all"`, import `Avatar` and `AvatarGroup` from `@winkfold/avatars`. Pack components already select their artwork, so omit `variant`.

In Next.js Server Components, pass preset names like `colors="vivid"`. If you need the color values on the server, import `PALETTES` from `@winkfold/avatars/core`. The root and pack React entry points are client modules.

With `interactive`, hover or focus a face to see its name. Click `+N` to slide the remaining members into the same row. Use the close button or Escape to return to the first `max` faces.

Use `<BlocksAvatarGroup names={users} avoidDuplicates />` to give matching visible faces and colors a deterministic alternative in the same pack. Photos and explicit avatar IDs stay fixed. Results depend on visible order and can repeat when choices run out. This also works on generic and server groups.

## Compatibility with 2.5.0

Existing names and short slugs keep their assignments. In the generic component, `variant="stamps" avatar="wink"` still resolves to `bloom/wink`. Use `avatar="stamps/wink"` to select the Stamps character explicitly.

Photo activation is opt-in. For a group, use `<AvatarGroup names={members} interactive interactivePhotos onMemberClick={openProfile} />`. For a single avatar, use `<Avatar src={photo} interactive interactivePhoto imgProps={{ onClick: openProfile }} onClick={openProfile} />`. The image calls `imgProps.onClick` on click, Enter or Space. The top-level handler receives SVG events only, including after a failed photo load.

## Persistent team avatars

Run `assignAvatars` on the server when membership changes. Supply the entire team, including members hidden by `max`. Use stable account IDs so renaming or reordering people keeps their faces.

```tsx
import { assignAvatars } from "@winkfold/avatars/assign";
import { BlocksAvatarGroup } from "@winkfold/avatars/blocks";

const team = [{ id: "u1", name: "Ada" }, { id: "u2", name: "Grace" }];
const existing = { u1: "blocks/bright-eyed" }; // Load from your database.
const { assignments, unassigned } = assignAvatars(
  team.map(user => user.id),
  { variant: "blocks", existing }
);

if (unassigned.length) throw new Error("No free Blocks avatars");
// Save assignments by user ID before rendering.
const members = team.map(({ id, name }) => ({
  name, avatar: assignments[id]!
}));

export function Team() {
  return <BlocksAvatarGroup names={members} />;
}
```

Save the full IDs and pass them back as `existing` on every update. Use the same ID as the profile's `avatar` prop. Keep uploaded photos in `src` and use the assigned ID as their fallback. Serialize updates per team or enforce unique team/face pairs and retry conflicts with fresh data.

- Without a variant, new assignments use Doodles, Blocks and Profiles. A variant only limits new choices. Use the generic group for saved IDs spanning multiple packs.
- Saved IDs survive catalog changes while those IDs remain valid. Unknown or duplicate saved faces throw a RangeError. Departed members free their faces.
- When a pool runs out, affected users get `null` and appear in `unassigned`. Choose a fallback or expand the pool before saving. The helper does no storage.

## Planets

The 20 planets have moving clouds and an illuminated inner edge. Use `auto` or `circle` for the round artwork. With `square` or `squircle`, the clouds fill the frame and the light follows its edges.

```tsx
import { PlanetsAvatar } from "@winkfold/avatars/planets";

<PlanetsAvatar avatar="planets/opal" shape="squircle" size={64} motion="auto" />
```

Use `variant="planets"` for a seeded choice or `/api/avatar?avatar=planets/viridian&shape=square` for a URL. The SVG embeds JPEG texture layers. Inline use requires `img-src data:` under a restrictive Content Security Policy.

## Petals

Petals has 12 flowers, modeled petal by petal, path-traced so light passes through them, then finished with drawn petal edges and highlights. With `auto` the flower is loose on a transparent background. With `circle`, `squircle` or `square` more petals grow out from behind the flower until they fill the shape, so there is no backdrop and no border.

```tsx
import { PetalsAvatar } from "@winkfold/avatars/petals";

<PetalsAvatar avatar="petals/cosmos" shape="squircle" size={64} motion="auto" />
```

Use `variant="petals"` for a seeded choice or `/api/avatar?avatar=petals/lily&shape=square` for a URL. Petals ignore `season`. Pass `colors` to recolor a flower, or `background` to put a color behind it. Like Planets, the SVG embeds JPEG textures, so inline use requires `img-src data:` under a restrictive Content Security Policy.

## Fruits

Fruits has 20 painted fruit and vegetable slices, each with its own motion: citrus segments shift, seeds jostle and onion rings ripple. With `auto` the slice is loose on a transparent background. With `circle`, `squircle` or `square` the skin follows the edge of the shape, so there is no backdrop.

```tsx
import { FruitsAvatar } from "@winkfold/avatars/fruits/server";

<FruitsAvatar avatar="fruits/kiwi" shape="squircle" size={64} />
```

The paintings are too large to load with every other pack, so Fruits has its own imports:

- `@winkfold/avatars/fruits/server` renders static or looping avatars in Server Components without client JavaScript.
- `@winkfold/avatars/fruits/kiwi` includes just Kiwi in all four shapes, about 74 KiB gzipped with interaction. Replace `kiwi` with any fruit slug. Each single-fruit entry also exports `renderFruitsSvg`.
- `@winkfold/avatars/fruits` includes all 20 interactive slices and groups, about 1.45 MiB gzipped. Use it when choosing a fruit by name or ID at runtime.
- `/api/avatar?avatar=fruits/kiwi&shape=square` returns a self-contained SVG for one shape.

```tsx
import Kiwi from "@winkfold/avatars/fruits/kiwi";

<Kiwi shape="squircle" size={64} interactive />
```

The shared `Avatar`, `<winkfold-avatar>` and `renderAvatarSvg` don't include Fruits. Passing them `avatar="fruits/kiwi"` picks a face from another pack. Fruits ignores `season`. Pass `colors` to recolor a slice, or `background` to put a color behind it. The SVG embeds WebP textures, so inline use requires `img-src data:` under a restrictive Content Security Policy.

For strict CSP, import `@winkfold/avatars/styles/fruits.css`. It isn't part of `styles.css`.

## Bauhaus

The 25 Bauhaus characters have a shaded edge and a transparent background with `shape="auto"`. Choose `circle`, `squircle` or `square` for a portrait with a shaded lower rim. Set `colors` for the primary color and `background` to override the second tone. The rim automatically picks up a third shade from that tone. In `auto`, a custom background adds a circle behind the silhouette.

```tsx
import { BauhausAvatar } from "@winkfold/avatars/bauhaus";

<BauhausAvatar avatar="bauhaus/dizzy" shape="squircle" size={48} motion="auto" interactive />
```

The URL API accepts the same IDs, such as `/api/avatar?avatar=bauhaus/slink&shape=circle&size=64`.

## Seasonal editions

<p align="center">
  <img src="https://winkfold.dev/api/avatar?avatar=pixels/sprout&amp;season=spring&amp;format=png&amp;size=128" alt="sprout in spring" width="64" height="64" />
  <img src="https://winkfold.dev/api/avatar?avatar=pixels/sprout&amp;season=summer&amp;format=png&amp;size=128" alt="sprout in summer" width="64" height="64" />
  <img src="https://winkfold.dev/api/avatar?avatar=pixels/sprout&amp;season=autumn&amp;format=png&amp;size=128" alt="sprout in autumn" width="64" height="64" />
  <img src="https://winkfold.dev/api/avatar?avatar=pixels/sprout&amp;season=winter&amp;format=png&amp;size=128" alt="sprout in winter" width="64" height="64" />
</p>

```tsx
import Avatar, { AvatarGroup } from "@winkfold/avatars";

<Avatar name="Aditya" variant="pixels" season="auto" />
<Avatar avatar="stamps/wink" season="winter" />
<AvatarGroup names={["Ada", "Grace", "Alan"]} variant="bloom" season="spring" />
```

The same name keeps its character. Omit `season` for the original art, or pin `spring`, `summer`, `autumn` or `winter`. With `auto`, seasonal artwork follows the Northern Hemisphere calendar at 00:00 UTC on March 1, June 1, September 1 and December 1 respectively.

Planets ignore `season` and keep their original colors year-round. Use `colors="ocean"` or a custom swatch like `colors={["#267ADC"]}` to recolor the clouds, shadows and rim together.

React applies the current edition after hydration. The `useAvatarSeason("auto")` hook from `@winkfold/avatars` returns the active season for matching UI, starting with `undefined` during server rendering and hydration. Mounted React avatars and web components update while the page stays open. The `/server` and `/core` renderers resolve `auto` when they render. Cached pages and downloaded files keep that image until regenerated. Add `&season=auto` or a fixed season to `/api/avatar` and `/api/avatars/zip` to choose artwork at request time.

## Migrating from `boring-avatars`

For one pack, switch to its named component and remove the old `variant` prop. For a runtime choice of packs, use `Avatar` from `@winkfold/avatars` with a Winkfold `variant`.

```diff
- import Avatar from "boring-avatars";
+ import { BlocksAvatar } from "@winkfold/avatars/blocks";

- <Avatar
+ <BlocksAvatar
    size={40}
    name="Maria Mitchell"
-   variant="beam"
    colors={["#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"]}
  />
```

| `boring-avatars` | `@winkfold/avatars` | Notes |
| --- | --- | --- |
| `name`, `size`, `colors`, `title` | `name`, `size`, `colors`, `title` | Drop-in compatible (`colors="boring"` matches the default `boring-avatars` palette). |
| `variant` (`marble`, `beam`, `pixel`, `sunset`, `ring`, `bauhaus`) | `variant` (`all`, `doodles`, `blocks`, `profiles`, `bloom`, `stamps`, `pixels`, `blots`, `bauhaus`, `planets`, `petals`) | Defaults to `"all"` (Doodles + Blocks + Profiles). |
| `square` | `square` or `shape` | `square={true}` → `"square"`, `square={false}` → `"circle"`, omitted → `"auto"`. |
| - | `avatar="blocks/sunny-grin"` | Pin a specific character by ID or slug. |
| - | `motion`, `interactive`, `reaction`, `src`, `embedStyles`, `nonce` | Animation, micro-interactions, photo fallback, and strict-CSP controls. |

Upgrading from `@winkfold/avatars@1.x`? Runtime React and `/core` APIs are 100% additive; only raw `./assets/*` exports were removed in `2.0.0`. See [MIGRATION.md](https://github.com/adityakodez/winkfold/blob/main/MIGRATION.md) and [CHANGELOG.md](https://github.com/adityakodez/winkfold/blob/main/CHANGELOG.md).

## React Server Components (0 KB client JS) & Strict CSP

```tsx
import "@winkfold/avatars/styles/blocks.css";
import { BlocksAvatar, BlocksAvatarGroup } from "@winkfold/avatars/server";

export function StaticTeam() {
  return (
    <>
      <BlocksAvatar name="Maria Mitchell" shape="circle" embedStyles={false} />
      <BlocksAvatarGroup names={["Ada", "Grace", "Alan"]} embedStyles={false} />
    </>
  );
}
```

For interactive client apps, configure strict CSP once at the root with `<WinkfoldProvider>`:

```tsx
import "@winkfold/avatars/styles.css";
import { WinkfoldProvider } from "@winkfold/avatars";

export function Providers({ children }: { children: React.ReactNode }) {
  return <WinkfoldProvider embedStyles={false}>{children}</WinkfoldProvider>;
}
```

Prefer automatic style injection with a nonce-based CSP? Pass `nonce={cspNonce}` on `<WinkfoldProvider>`, `Avatar`, `AvatarGroup`, `/server`, `/core`, or `<winkfold-avatar>`. All text attributes (`title`, `name`, `nonce`) are XML-escaped via `escapeXml`, and all color inputs (`colors`, `background`) are validated against `SAFE_COLOR_RE`.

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
import { StampsAvatar, StampsAvatarGroup } from "@winkfold/avatars/stamps";
import { PixelsAvatar, PixelsAvatarGroup } from "@winkfold/avatars/pixels";
import { BlotsAvatar, BlotsAvatarGroup } from "@winkfold/avatars/blots";
import { BauhausAvatar, BauhausAvatarGroup } from "@winkfold/avatars/bauhaus";
import { PlanetsAvatar, PlanetsAvatarGroup } from "@winkfold/avatars/planets";
import { PetalsAvatar, PetalsAvatarGroup } from "@winkfold/avatars/petals";
import { FruitsAvatar, FruitsAvatarGroup } from "@winkfold/avatars/fruits/server";
import { Avatar } from "@winkfold/avatars/server";
import { defineWinkfoldAvatar, mountAvatar } from "@winkfold/avatars/web";
import { renderAvatarSvg, renderAvatarDataUri, buildAvatarStylesheet } from "@winkfold/avatars/core";
```

## Sponsors

- **Title Sponsor:** [Openinary](https://openinary.dev/?utm_source=winkfold&utm_medium=readme) - *The open-source Cloudinary alternative*
- **Avatar Pack Sponsors ($9/mo):** Open spots across Doodles, Blocks, Profiles, and Bloom - [Sponsor a pack →](https://winkfold.dev/sponsor)

## Artwork Provenance & License

Both the source code and all 215 bundled SVG avatars are original artwork created for Winkfold by Aditya (`adityakodez`) and licensed under [MIT](./LICENSE) (see [NOTICE](./NOTICE)).

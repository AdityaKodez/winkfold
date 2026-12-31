# Winkfold

[![npm version](https://img.shields.io/npm/v/%40winkfold%2Favatars)](https://www.npmjs.com/package/@winkfold/avatars) [![npm downloads](https://img.shields.io/npm/dw/%40winkfold%2Favatars)](https://www.npmjs.com/package/@winkfold/avatars) [![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE) [![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](https://www.npmjs.com/package/@winkfold/avatars)

Animated, interactive, deterministic SVG avatars for React, React Server Components, Web Components, and the web - built as a modern, zero-dependency replacement for [`boring-avatars`](https://github.com/boringdesigners/boring-avatars).

<p align="center">
  <img src="https://winkfold.dev/api/avatar?avatar=doodles/winking&shape=circle&format=png&size=72" alt="Doodles Winking" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=doodles/starry-grin&shape=circle&format=png&size=72" alt="Doodles Starry Grin" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=blocks/bright-eyed&shape=squircle&format=png&size=72" alt="Blocks Bright Eyed" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=blocks/cheeky-bleb&shape=squircle&format=png&size=72" alt="Blocks Cheeky Bleb" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=profiles/blue-boater&shape=circle&format=png&size=72" alt="Profiles Blue Boater" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=profiles/tabby-cat&shape=circle&format=png&size=72" alt="Profiles Tabby Cat" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=bloom/chuckle&shape=circle&format=png&size=72" alt="Bloom Chuckle" width="56" height="56" />
  <img src="https://winkfold.dev/api/avatar?avatar=bloom/wink&shape=circle&format=png&size=72" alt="Bloom Wink" width="56" height="56" />
</p>

[Live Demo](https://winkfold.dev) · [Documentation](https://winkfold.dev/docs) · [Avatar Library](https://winkfold.dev/library) · [Sponsor](https://winkfold.dev/sponsor) · [npm (`@winkfold/avatars`)](https://www.npmjs.com/package/@winkfold/avatars)

---

## Why Winkfold

- **239 handcrafted avatars** across twelve packs (**Doodles**, **Blocks**, **Profiles**, **Bloom**, **Stamps**, **Pixels**, **Blots**, **Bauhaus**, **Planets**, **Petals**, **Fruits**, and **Orcs**), all rendered as crisp inline SVG.
- **Deterministic by default** - pass any username, email, or user ID (`name`) and get the same character and color every time.
- **Drop-in `boring-avatars` compatibility** - supports `name`, `size`, `variant`, `colors`, `square`, and `title`, plus `shape`, `motion`, `interactive`, `reaction`, and `src` photo fallback.
- **Built-in micro-interactions & accessibility** - cursor eye-tracking on `blocks`, click/hover/keyboard reactions on `profiles`, face tilt on `doodles` and `bloom`, with full keyboard navigation and `prefers-reduced-motion` support.
- **Zero runtime dependencies** - works in Next.js App Router (RSC + SSR), Vite, Remix, Astro, Vue, Svelte, plain HTML, and Node/Edge runtimes.
- **Tree-shakeable & CSP-safe** - import only the pack you use, render with 0 KB of client JS via `/server`, or load static CSS from `@winkfold/avatars/styles.css`.

---

## Installation

```bash
npm install @winkfold/avatars
```

> Requires Node.js 18+. `react >= 18` is an optional peer dependency and is only needed for React entry points.

---

## Quick Start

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
        names={[
          "Ada Lovelace",
          "Grace Hopper",
          "Alan Turing",
          "Linus Torvalds",
          "Margaret Hamilton",
        ]}
        max={4}
        size={36}
        motion="hover"
        interactive
      />
    </>
  );
}
```

When `src` is provided, `<BlocksAvatar />` renders the user's photo and falls back to a deterministic SVG if the URL is empty or fails to load.

For multiple packs or `variant="all"`, import `Avatar` and `AvatarGroup` from `@winkfold/avatars`. Pack components already select their artwork, so omit `variant`.

In Next.js Server Components, pass preset names like `colors="vivid"`. If you need the color values on the server, import `PALETTES` from `@winkfold/avatars/core`. The root and pack React entry points are client modules.

---

## Avatar Packs

| Pack | Avatars | Style | Interactive behavior (`interactive`) | Subpath |
| --- | ---: | --- | --- | --- |
| **Doodles** | 20 | Playful hand-drawn expressions | Subtle face tilt & click pop | `@winkfold/avatars/doodles` |
| **Blocks** | 26 | Bold geometric characters | Cursor eye-tracking & click pop | `@winkfold/avatars/blocks` |
| **Profiles** | 32 | Illustrated portraits | Hover, click & keyboard reactions (`delight`, `curious`, `sleepy`) | `@winkfold/avatars/profiles` |
| **Bloom** | 8 | Hand-painted gradient characters (opt-in) | Subtle face tilt & click pop | `@winkfold/avatars/bloom` |
| **Stamps** | 16 | Perforated postage stamps | Gaze tracking and ink press | `@winkfold/avatars/stamps` |
| **Pixels** | 16 | Pixel sprites | Tracking and click pop | `@winkfold/avatars/pixels` |
| **Blots** | 20 | Minimal ink faces | Tilt and click pop | `@winkfold/avatars/blots` |
| **Bauhaus** | 25 | Geometric silhouettes | Tilt and click pop | `@winkfold/avatars/bauhaus` |
| **Planets** | 20 | Luminous atmospheres | Flowing cloud layers | `@winkfold/avatars/planets` |
| **Petals** | 12 | Path-traced flowers | Swaying petals and stamens | `@winkfold/avatars/petals` |
| **Fruits** | 20 | Painted fruit and vegetable slices | Per-fruit motion, cursor tilt and a squeeze on click | `@winkfold/avatars/fruits` |
| **Orcs** | 24 | Flat cutout orcs with tusks and big jaws | Per-orc motion, cursor tilt and a tusk flash on click | `@winkfold/avatars/orcs` |

> `variant="all"` (the default) deterministically picks from Doodles, Blocks, and Profiles so existing seeds stay stable. Pass `variant="bloom"` or import from `@winkfold/avatars/bloom` to use Bloom.

---

## Planets

The 20 planets have moving clouds and an illuminated inner edge. Use `auto` or `circle` for the round artwork. With `square` or `squircle`, the clouds fill the frame and the light follows its edges.

```tsx
import { PlanetsAvatar } from "@winkfold/avatars/planets";

<PlanetsAvatar avatar="planets/opal" shape="squircle" size={64} motion="auto" />
```

Use `variant="planets"` for a seeded choice or `/api/avatar?avatar=planets/viridian&shape=square` for a URL. The SVG embeds JPEG texture layers. Inline use requires `img-src data:` under a restrictive Content Security Policy.

## Orcs

The 24 orcs are flat vector cutouts with tusks, big jaws and their own idle habits: Krag roars, Snorl snores in his helmet and Mopp peeks out from under his hair. With `auto` the head is loose on a transparent background. With `circle`, `squircle` or `square` the skin fills the shape and the face grows to fit, so there is no backdrop.

```tsx
import { OrcsAvatar } from "@winkfold/avatars/orcs";

<OrcsAvatar avatar="orcs/krag" shape="squircle" size={64} motion="auto" interactive />
```

Use `variant="orcs"` for a seeded choice or `/api/avatar?avatar=orcs/stew&shape=circle` for a URL. Orcs ignore `season`. Pass `colors` to change the skin. `background` recolors the skin-edged lines in a shape, or adds a circle behind the loose head. Tuft, Ruk, Boggit, Hexa and Nib have no such lines, so in a shape it does not change them.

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

Open any avatar in the [Library](https://winkfold.dev/library) to compare all four seasons. Select **Auto** for a live snippet or **Original** to clear the setting. SVG and PNG downloads capture the selected look.

The same name keeps its character. Omit `season` for the original art, or pin `spring`, `summer`, `autumn` or `winter`. With `auto`, seasonal artwork follows the Northern Hemisphere calendar at 00:00 UTC on March 1, June 1, September 1 and December 1 respectively.

Planets ignore `season` and keep their original colors year-round. Use `colors="ocean"` or a custom swatch like `colors={["#267ADC"]}` to recolor the clouds, shadows and rim together.

React applies the current edition after hydration. The `useAvatarSeason("auto")` hook from `@winkfold/avatars` returns the active season for matching UI, starting with `undefined` during server rendering and hydration. Mounted React avatars and web components update while the page stays open. The `/server` and `/core` renderers resolve `auto` when they render. Cached pages and downloaded files keep that image until regenerated. Add `&season=auto` or a fixed season to `/api/avatar` and `/api/avatars/zip` to choose artwork at request time.

## Usage Across Environments

### React Server Components (0 KB client JS) & Strict CSP

Use `@winkfold/avatars/server` with the prebuilt stylesheet to render static or animated avatars with zero client JavaScript and no inline `<style>` tags:

```tsx
import "@winkfold/avatars/styles/blocks.css";
import { BlocksAvatar, BlocksAvatarGroup } from "@winkfold/avatars/server";

export function TeamStrip() {
  return (
    <>
      <BlocksAvatar
        name="Maria Mitchell"
        shape="circle"
        embedStyles={false}
      />
      <BlocksAvatarGroup
        names={["Ada Lovelace", "Grace Hopper", "Alan Turing"]}
        embedStyles={false}
      />
    </>
  );
}
```

Use `@winkfold/avatars/styles/<pack>.css` for a single pack or `@winkfold/avatars/styles.css` for all packs.

### Web Components & Framework-Agnostic DOM

Use the `<winkfold-avatar>` custom element in plain HTML, Vue, Svelte, or Astro:

```html
<script type="module">
  import "@winkfold/avatars/web/register";
</script>

<winkfold-avatar
  name="Maria Mitchell"
  variant="blocks"
  shape="circle"
  size="48"
  interactive
></winkfold-avatar>
```

Or mount imperatively into any DOM node:

```ts
import { mountAvatar } from "@winkfold/avatars/web";

const handle = mountAvatar(document.getElementById("avatar")!, {
  name: "Maria Mitchell",
  variant: "profiles",
  size: 56,
  interactive: true,
});

handle.update({ variant: "bloom" });
handle.destroy();
```

### Core / Node & Edge (Zero React)

Generate standalone SVG strings, data URIs, or deduplicated stylesheets for emails, OG images, PDFs, or API routes:

```ts
import {
  renderAvatarSvg,
  renderAvatarDataUri,
  resolveAvatar,
} from "@winkfold/avatars/core";

const svg = renderAvatarSvg({
  name: "Maria Mitchell",
  variant: "doodles",
  shape: "circle",
  colors: "vivid",
  size: 96,
});

const dataUri = renderAvatarDataUri({ name: "Maria Mitchell", variant: "blocks" });
const meta = resolveAvatar({ name: "Maria Mitchell", variant: "profiles" });
```

### Tree-Shakeable Subpath Exports

| Import path | Contents |
| --- | --- |
| `@winkfold/avatars` | React `Avatar`, `AvatarGroup`, `PALETTES`, core helpers |
| `@winkfold/avatars/server` | RSC `Avatar`, `AvatarGroup`, and pack-specific server components (0 KB client JS) |
| `@winkfold/avatars/doodles` | `DoodlesAvatar`, `DoodlesAvatarGroup`, `renderDoodlesSvg`, `renderDoodlesDataUri`, `resolveDoodlesAvatar` |
| `@winkfold/avatars/blocks` | `BlocksAvatar`, `BlocksAvatarGroup`, `renderBlocksSvg`, `renderBlocksDataUri`, `resolveBlocksAvatar` |
| `@winkfold/avatars/profiles` | `ProfilesAvatar`, `ProfilesAvatarGroup`, `renderProfilesSvg`, `renderProfilesDataUri`, `resolveProfilesAvatar` |
| `@winkfold/avatars/bloom` | `BloomAvatar`, `BloomAvatarGroup`, `renderBloomSvg`, `renderBloomDataUri`, `resolveBloomAvatar` |
| `@winkfold/avatars/stamps` | `StampsAvatar`, `StampsAvatarGroup`, `renderStampsSvg`, `renderStampsDataUri`, `resolveStampsAvatar` |
| `@winkfold/avatars/pixels` | `PixelsAvatar`, `PixelsAvatarGroup`, `renderPixelsSvg`, `renderPixelsDataUri`, `resolvePixelsAvatar` |
| `@winkfold/avatars/blots` | `BlotsAvatar`, `BlotsAvatarGroup`, `renderBlotsSvg`, `renderBlotsDataUri`, `resolveBlotsAvatar` |
| `@winkfold/avatars/bauhaus` | `BauhausAvatar`, `BauhausAvatarGroup`, `renderBauhausSvg`, `renderBauhausDataUri`, `resolveBauhausAvatar` |
| `@winkfold/avatars/planets` | `PlanetsAvatar`, `PlanetsAvatarGroup`, `renderPlanetsSvg`, `renderPlanetsDataUri`, `resolvePlanetsAvatar` |
| `@winkfold/avatars/petals` | `PetalsAvatar`, `PetalsAvatarGroup`, `renderPetalsSvg`, `renderPetalsDataUri`, `resolvePetalsAvatar` |
| `@winkfold/avatars/fruits` | `FruitsAvatar`, `FruitsAvatarGroup`, `renderFruitsSvg`, `renderFruitsDataUri`, `resolveFruitsAvatar` |
| `@winkfold/avatars/orcs` | `OrcsAvatar`, `OrcsAvatarGroup`, `renderOrcsSvg`, `renderOrcsDataUri`, `resolveOrcsAvatar` |
| `@winkfold/avatars/fruits/server` | The same exports with static server components |
| `@winkfold/avatars/web` | `defineWinkfoldAvatar`, `mountAvatar`, `PALETTES` |
| `@winkfold/avatars/web/register` | Auto-registers the `<winkfold-avatar>` custom element |
| `@winkfold/avatars/core` | Zero-React `renderAvatarSvg`, `renderAvatarDataUri`, `resolveAvatar`, `buildAvatarStylesheet`, `hashSeed`, `PALETTES` |
| `@winkfold/avatars/styles.css` | Full prebuilt animation & interaction stylesheet (pack CSS also under `/styles/<pack>.css`) |
| `@winkfold/avatars/catalog` | JSON metadata for all 239 avatars |

---

## API Reference

### `<Avatar />` Props

All standard `<svg>` props are forwarded to the root SVG element.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | `string` | `"Winkfold"` | Deterministic seed (username, email, ID, etc.). |
| `variant` | `"all" \| "doodles" \| "blocks" \| "profiles" \| "bloom" \| "stamps" \| "pixels" \| "blots" \| "bauhaus" \| "planets" \| "petals" \| "orcs"` | `"all"` | Selects a character pack. |
| `avatar` | `AvatarId \| string` | - | Pin a specific character by ID (`"doodles/winking"`) or slug (`"winking"`). |
| `size` | `number \| string` | `40` | Width and height in pixels or any CSS length. |
| `colors` | `readonly string[] \| PaletteName` | Pack default | Custom hex/CSS color array or a built-in palette name. |
| `shape` | `"auto" \| "circle" \| "squircle" \| "square"` | `"auto"` | Framing shape applied consistently across packs. |
| `square` | `boolean` | - | `boring-avatars` compatibility alias (`true` → `"square"`, `false` → `"circle"`). |
| `season` | `AvatarSeason` | Omitted | Use `auto` or pin `spring`, `summer`, `autumn` or `winter`. |
| `motion` | `"auto" \| "hover" \| "always" \| "off"` | `"auto"` | Animation mode. `"auto"` respects `prefers-reduced-motion`. |
| `interactive` | `boolean` | `false` | Enables eye-tracking, face tilt, click/keyboard reactions, and focus styles. |
| `reaction` | `"delight" \| "curious" \| "sleepy" \| null` | - | Controlled reaction state for `profiles` avatars. |
| `onReaction` | `(reaction: ProfileReaction) => void` | - | Fired when an interactive `profiles` avatar triggers a reaction. |
| `background` | `string` | - | Backdrop color, or the secondary ink for framed silhouettes. |
| `title` | `boolean \| string` | `false` | Adds an accessible `<title>`. Pass `true` to use `name`, or a custom string. |
| `src` | `string \| null` | - | Optional photo URL; falls back to the SVG if missing or on load error. |
| `alt` | `string` | - | Alt text for the `<img>` when `src` is active. |
| `imgProps` | `ImgHTMLAttributes<HTMLImageElement>` | - | Extra props forwarded to the `<img>` element when `src` is active. |
| `interactivePhoto` | `boolean` | `false` | With `interactive`, make the photo keyboard accessible and activate `imgProps.onClick` on Enter or Space. Top-level handlers remain SVG-only. |
| `onImageError` | `(event) => void` | - | Called when `src` fails to load before falling back to SVG. |
| `embedStyles` | `boolean \| "inline"` | `true` | `true` deduplicates CSS in `<head>`, `"inline"` embeds `<style>` per SVG, `false` omits CSS (use with `/styles.css`). |
| `nonce` | `string` | - | Optional CSP nonce applied to injected `<style>` tags when `embedStyles` is enabled. |

### `<AvatarGroup />` Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `names` | `readonly (string \| AvatarGroupItem)[]` | - | Member names or per-item config objects (`name`, `variant`, `avatar`, `colors`, `season`, `title`, `src`, `alt`). |
| `max` | `number` | `5` | Maximum visible avatars before collapsing the rest into a `+N` badge. |
| `size` | `number` | `36` | Diameter of each avatar in pixels. |
| `avoidDuplicates` | `boolean` | `false` | Try other faces in the same variant when visible members share a face and color. Pinned IDs and photos stay fixed. Results depend on visible order and may repeat when choices run out. For stable profile and team IDs, use [assignAvatars](packages/avatars/README.md#persistent-team-avatars). |
| `overlap` | `number` | `20%` of `size` | Negative overlap spacing in pixels. |
| `shape` | `AvatarShape` | `"circle"` | Shared framing shape for the stack. |
| `season` | `AvatarSeason` | Omitted | Shared edition. A member can override it with its own `season`. |
| `motion` | `AvatarMotion` | `"hover"` | Shared animation playback mode. |
| `interactive` | `boolean` | `false` | Hover or focus a face to show its name. Click `+N` to expand the row and use the close button or Escape to collapse it. |
| `embedStyles` | `boolean \| "inline"` | `true` | Controls style injection for both the group container and child avatars. Set `false` with `/styles.css` for strict CSP. |
| `nonce` | `string` | - | Optional CSP nonce forwarded to group and child `<style>` tags when `embedStyles` is enabled. |
| `interactivePhotos` | `boolean` | `false` | With `interactive`, include photos in mouse and keyboard activation. |
| `onMemberClick` | `(item, index) => void` | - | Fired for SVG members and opted-in photos. |
| `ringColor` | `string` | `"var(--wf-ring, Canvas)"` | Separator ring color between overlapping avatars. |
| `ringWidth` | `number` | `2` | Separator ring thickness in pixels. |

### Built-in Palettes

Pass any of these names directly to `colors`, for example `colors="vivid"`.

`sunny` · `vivid` · `pastel` · `editorial` · `ocean` · `candy` · `earth` · `mono` · `boring`

---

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
| `name`, `size`, `colors`, `title` | `name`, `size`, `colors`, `title` | Drop-in compatible (`colors` also accepts named `PALETTES`). |
| `variant`: `"marble" \| "beam" \| "pixel" \| "sunset" \| "ring" \| "bauhaus"` | `variant`: `"all" \| "doodles" \| "blocks" \| "profiles" \| "bloom" \| "stamps" \| "pixels" \| "blots" \| "bauhaus" \| "planets" \| "petals" \| "orcs"` | Defaults to `"all"` (hashes across Doodles, Blocks, and Profiles). |
| `square` | `square` or `shape` | `square={true}` maps to `shape="square"`; `square={false}` maps to `shape="circle"`; omitted uses `shape="auto"`. |
| - | `avatar="doodles/winking"` | Pin a specific character by ID or slug. |
| - | `motion`, `interactive`, `reaction`, `src`, `onImageError`, `embedStyles`, `nonce` | Animation, micro-interactions, photo fallback, and strict-CSP controls. |

> **Full guide & `v1` → `v2` notes:** See [MIGRATION.md](./MIGRATION.md) for the complete `boring-avatars` migration checklist, `v1` → `v2` upgrade details, and bundler/ESM notes, and [CHANGELOG.md](./CHANGELOG.md) for release history.

## Strict CSP & Security

- **Zero inline styles:** Import `@winkfold/avatars/styles.css` (or a per-pack sheet like `@winkfold/avatars/styles/blocks.css`) and wrap React client trees once in `<WinkfoldProvider embedStyles={false}>` (or pass `embedStyles={false}` on `Avatar`, `AvatarGroup`, and pack components/groups including interactive `BlocksAvatarGroup`). For `/server`, `/core`, and `/web`, pass `embedStyles={false}` (or `embed-styles="false"` on `<winkfold-avatar>`) directly so zero `<style>` tags are emitted.
- **CSP nonces:** Prefer automatic style injection under a strict `style-src` policy? Wrap React client trees in `<WinkfoldProvider nonce={cspNonce}>` (or pass `nonce={cspNonce}` per component) for SSR and deduplicated `<head>` `<style>` tags, and pass `nonce` directly to `/server`, `/core`, or `<winkfold-avatar nonce="...">`.
- **Escaping invariants:** All user-controlled text (`title`, `name`, `nonce`, and data attributes) is XML-escaped via `escapeXml` (`&`, `<`, `>`, `"`, `'`), and all color inputs (`colors`, `background`) are validated against `SAFE_COLOR_RE` (3-, 4-, 6-, or 8-digit hex, safe CSS color functions without quotes/semicolons/angle brackets, or 3–24 char named CSS colors) before interpolation into SVG markup.

## Versioning

`@winkfold/avatars` follows [Semantic Versioning](https://semver.org/). Pinned `avatar` IDs (e.g. `avatar="blocks/bright-eyed"`) remain stable across releases, and opt-in packs (like `bloom`) do not alter `variant="all"`. Expanding an existing pool (such as growing `blocks` from 20 → 26) changes modulo-hashed defaults for unpinned `name` seeds under `variant="blocks"` and `variant="all"` - a behavioral breaking change for apps relying on unchanged default character assignments - and is called out explicitly in [CHANGELOG.md](./CHANGELOG.md) and [MIGRATION.md](./MIGRATION.md) (pin `avatar="..."` if an assignment must never move across pool expansions).

---

## Hosted Image API

Use the hosted endpoint directly in `<img>` tags, Markdown, emails, or Open Graph cards without installing anything:

```html
<!-- Animated SVG -->
<img
  src="https://winkfold.dev/api/avatar?name=Maria+Mitchell&variant=blocks&shape=circle&size=96"
  alt="Maria Mitchell"
  width="96"
  height="96"
/>

<!-- Rasterized PNG -->
<img
  src="https://winkfold.dev/api/avatar?name=Maria+Mitchell&variant=profiles&shape=circle&size=128&format=png"
  alt="Maria Mitchell"
  width="128"
  height="128"
/>
```

**Supported query parameters:** `name`, `variant` (or `pack`), `avatar` (a full ID like `stamps/wink`, or a pack name like `stamps`), `size` (`16`–`512`, default `64`), `shape`, `square`, `season`, `colors` / `palette`, `background`, `format` (`svg` | `png`), `motion` (`auto` | `always` | `off`), `reaction`, `title`, and `download=1`.

The full avatar catalog is also exposed as JSON at `GET https://winkfold.dev/api/avatars`.

---

## Repository & Local Development

This repository is an npm workspace containing both the published `@winkfold/avatars` package and the Next.js docs/showcase site:

```text
├── packages/avatars/   # @winkfold/avatars library (source, art compiler, styles, tests)
├── app/                # Next.js showcase, /docs, /library, and /api/avatar endpoints
├── components/         # Site UI and interactive docs demos
├── lib/                # Site helpers and sponsor store
└── scripts/            # Art compilation, packaging, and end-to-end verification
```

### Running Locally

```bash
npm install
npm run dev
```

Before `dev` and `build`, `scripts/prepare-art.mjs` compiles the SVG sources, builds ESM + TypeScript declarations and CSS into `packages/avatars/dist`, copies raw art to `public/art`, and packs downloadable archives into `public/downloads`.

### Useful Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Prepare assets and start the Next.js dev server |
| `npm run build` | Compile the library and build the Next.js site |
| `npm run build:vinext` | Prepare artwork and build the Cloudflare Worker |
| `npm run start:vinext` | Preview the built Worker locally |
| `npm run deploy:vinext` | Build and deploy the Winkfold Worker with the Cloudflare CLI |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run test:package` | Run `@winkfold/avatars` package verification tests |
| `npm run newsletter:preview -- planets` | Render an offline example of [The Winkfold Post](docs/newsletter.md) |
| `npm test` | Run newsletter, pack-grid, package and end-to-end verification suites |

### Cloudflare hosting

Every push to `main`, including a merged pull request, triggers [Deploy to Cloudflare](.github/workflows/cloudflare.yml). The workflow builds and checks the Worker, then deploys it if the commit is still at the tip of `main`. Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as GitHub Actions repository secrets. To retry after updating credentials, run the workflow manually on `main`.

Use Node 22.24 and `npm ci`. Authenticate with `npx cf auth login`, then run `npm run deploy:vinext`. The Worker serves the app and assets, uses Workers KV for revalidation, and renders PNGs with resvg WebAssembly. The local Next.js build keeps the native renderer.

Configure the `DODO_*` and `SPONSOR_*` entries from `.env.example` as Worker secrets on `winkfold`. Keep `SPONSOR_SITE_URL` set to the canonical HTTPS origin. Set any override for `NEXT_PUBLIC_TRACWELL_PROJECT_KEY` before building. Keep private values out of source control.

The canonical site is `https://winkfold.dev`. Its zone lives in a separate Cloudflare account, where the `winkfold-domain` Worker serves `winkfold.dev` and `www.winkfold.dev`. It redirects `www` to the apex and forwards every other request to `winkfold.pages.dev`.

The `winkfold` Pages project forwards requests to the Worker through a service binding. On the legacy `winkfold.akoder.xyz` host, it permanently redirects page requests to `winkfold.dev` and keeps API, artwork and asset URLs working in place. Only redeploy Pages when the forwarding code or binding changes. From `cloudflare/pages`, run `npx wrangler pages deploy --project-name winkfold --branch main`. Keep `SPONSOR_SITE_URL` and the Dodo webhook endpoint on `https://winkfold.dev`.

<details>
<summary>Sponsor checkout &amp; webhook setup (self-hosting / maintainer notes)</summary>

The checkout form at `/sponsor/checkout/[placement]` sends buyers to Dodo's hosted checkout:
- **Title Sponsor:** $49 USD one-time pass for 3 calendar months (no auto-renew), displayed in the home hero, `/docs` & `/library` headers (with tagline), and `/sponsor`.
- **Pack Sponsors:** $9 USD monthly subscription per pack, featured in the Library bottom bar, beside the pack heading, on a card with a tagline in the pack grid, and in the Docs playground and subpaths list.

Setup steps:
1. Configure server environment variables from `.env.example`. The listed product IDs are for Dodo Live mode. For test deployments, set `DODO_PAYMENTS_MODE=test` with test product IDs, a test API key, and a test webhook signing key, and set `SPONSOR_SITE_URL` to the site origin.
2. Provide a fine-grained GitHub token scoped to `AdityaKodez/winkfold` with **Contents: Read and write**. The webhook writes `bookings.json` (and any unmatched payment records under `reconciliation/`) to the `sponsor-bookings` branch.
3. Enable the **Winkfold sponsor bookings** webhook endpoint at `https://winkfold.dev/api/dodo-webhook` with its signing key, subscribed to `payment.succeeded`, `subscription.active`, `subscription.renewed`, `subscription.on_hold`, `subscription.past_due`, `subscription.cancelled`, `subscription.expired`, and `subscription.failed`.

Open placements are never locked during checkout - the first confirmed payment wins. On confirmation, the webhook updates `bookings.json` on `sponsor-bookings` and revalidates `/`, `/docs`, `/library`, `/sponsor`, and `/sponsor/checkout/[placement]` so the sponsor's name, tagline, link, and uploaded logo (served via `/api/sponsor-logo/[file]`) go live automatically. Simultaneous checkouts for the same placement keep the winning booking, cancel/refund the colliding order via Dodo's API, and log the result under `reconciliation/`. Title passes expire after 3 calendar months; pack subscriptions track `paidThroughAt`, allow a 7-day grace window on `subscription.on_hold` / `subscription.past_due`, recover on `subscription.active` / `subscription.renewed`, and end immediately on `subscription.cancelled` / `subscription.expired`. Manual overrides and hidden booking IDs live in `lib/title-sponsor.ts`. Review one-time refunds in Dodo before reopening a Title Sponsor spot.

</details>

---

## Sponsors

- **Title Sponsor:** [Openinary](https://openinary.dev/?utm_source=winkfold&utm_medium=readme) - *The open-source Cloudinary alternative*
- **Avatar Pack Sponsors ($9/mo):** Open spots across Doodles, Blocks, Profiles, and Bloom - [Sponsor a pack →](https://winkfold.dev/sponsor)

---

## Artwork Provenance & Licensing

All source code and all 86 bundled SVG avatars across **Doodles** (20), **Blocks** (26), **Profiles** (32), and **Bloom** (8) were created specifically for Winkfold and are copyright Aditya (`adityakodez`).

- **Same MIT grant for code and art:** Both the library code and every bundled SVG asset are licensed under the [MIT License](./LICENSE) (see also [NOTICE](./NOTICE)), permitting commercial and open-source redistribution with no separate artwork attribution requirement beyond the MIT notice.
- **Original assets:** The `emonji-svg e01`–`e26` class names in the Blocks SVG sources are internal Winkfold CSS animation hooks, not derived from an upstream emoji or icon set. No third-party or CC-licensed artwork packs are redistributed.
- **Tooling:** Built with [Capy.ai](https://capy.ai) as a coding and development assistant.

---

## License

[MIT](./LICENSE) · [NOTICE](./NOTICE)

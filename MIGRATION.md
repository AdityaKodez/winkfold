# Migration Guide

- [Upgrading Winkfold](#upgrading-winkfold)
- [Migrating from `boring-avatars`](#migrating-from-boring-avatars)
- [Bundlers, Next.js & ESM notes](#bundlers-nextjs--esm-notes)
- [Versioning & seed stability](#versioning--seed-stability-policy)

## Upgrading Winkfold

**Coming from v1?** Check the [v1 to v2 packaging changes](#upgrading-winkfoldavatars-from-v1-to-v2) first, especially if you import raw SVG files.

### From v2.5.0 to v2.6.0

You can keep your current imports, names and saved avatar IDs. In interactive groups, `+N` now expands the row. Hover or focus a face to see its name. The following changes are optional.

| If you need to… | What to change |
| --- | --- |
| Select an exact face | Use `avatar="stamps/wink"`. The short name `"wink"` still selects `bloom/wink` in the general avatar component. Check the existing face before changing a saved slug. |
| Keep team members recognizable across views | Keep `avoidDuplicates` for a single group. For persistent identities, import `assignAvatars` from `@winkfold/avatars/assign`, save the IDs and pass them back as `existing`. Seed the first call with any faces you already pinned. |
| Make photos clickable by keyboard or pointer | Add `interactivePhotos` to an interactive group. For a standalone photo, set `interactive`, `interactivePhoto` and `imgProps.onClick`. Existing SVG handlers keep their behavior. |
| Pass a preset from a Server Component | Use `colors="vivid"` instead of reading `PALETTES.vivid` from a client module. Import `PALETTES` from `@winkfold/avatars/core` if you need the actual values. |
| Reduce a single-pack bundle | Replace `<Avatar variant="blocks" name={name} />` with `<BlocksAvatar name={name} />` from `@winkfold/avatars/blocks`. Keep the general import if you switch packs at runtime. |

---

## Migrating from `boring-avatars`

`@winkfold/avatars` is designed as a drop-in, zero-dependency replacement for [`boring-avatars`](https://github.com/boringdesigners/boring-avatars) with animated inline SVG characters, interactive micro-delight, React Server Component support, and strict-CSP compatibility.

### 1. Swap the package

```bash
npm uninstall boring-avatars
npm install @winkfold/avatars
```

### 2. Swap the import

For one pack, import its named component and remove the old `variant` prop. This keeps other packs out of the client bundle.

```diff
- import Avatar from "boring-avatars";
+ import { BlocksAvatar } from "@winkfold/avatars/blocks";

  export function UserAvatar({ name }: { name: string }) {
    return (
-     <Avatar
+     <BlocksAvatar
        size={40}
        name={name}
-       variant="beam"
        colors={["#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"]}
      />
    );
  }
```

Pass `colors="boring"` to keep the classic palette without listing the hex codes.

If the pack changes at runtime or you use the default `"all"` pool, import `Avatar` and `AvatarGroup` from `@winkfold/avatars` and pass a Winkfold `variant`.

### 3. Prop-by-prop mapping

| `boring-avatars` | `@winkfold/avatars` | Behavior & notes |
| --- | --- | --- |
| `name` | `name` | Deterministic seed (username, email, user ID). Defaults to `"Winkfold"`. |
| `size` | `size` | Rendered width/height in px (or any CSS length). Defaults to `40`. |
| `colors` | `colors` | Accepts validated hex/CSS colors (3-, 4-, 6-, or 8-digit hex, `rgb`/`hsl`/`oklch`/`lab`/`lch`/`color-mix`, or named colors) **or** a built-in palette name (`"sunny"`, `"vivid"`, `"pastel"`, `"editorial"`, `"ocean"`, `"candy"`, `"earth"`, `"mono"`, `"boring"`). |
| `variant`: `"marble" \| "beam" \| "pixel" \| "sunset" \| "ring" \| "bauhaus"` | `variant`: `"all" \| "doodles" \| "blocks" \| "profiles" \| "bloom" \| "stamps" \| "pixels" \| "blots" \| "bauhaus"` | Defaults to `"all"` (deterministically hashes across Doodles, Blocks, and Profiles). Omit on pack components. |
| `square` | `square` or `shape` | `square={true}` → `shape="square"`; `square={false}` → `shape="circle"`; omitted → `shape="auto"` (native silhouette). `shape` also supports `"squircle"`. |
| `title` | `title` | Adds an accessible `<title>`. Pass `true` to use `name`, or pass a custom string. |
| - | `avatar="blocks/sunny-grin"` | Pin a specific character by full ID or slug. |
| - | `motion` | `"auto"` (default, honors `prefers-reduced-motion`), `"hover"`, `"always"`, or `"off"`. |
| - | `interactive` | Enables cursor eye-tracking on `blocks`, click/hover/keyboard reactions on `profiles`, and face tilt on `doodles` / `bloom`. |
| - | `reaction` / `onReaction` | Controlled reaction state (`"delight" \| "curious" \| "sleepy"`) for `profiles`. |
| - | `src` / `alt` / `imgProps` / `onImageError` | Photo-with-fallback: renders an `<img>` when `src` loads and falls back automatically to the deterministic SVG if `src` is empty or errors. |
| - | `embedStyles` / `nonce` / `<WinkfoldProvider>` | Strict-CSP controls: emit zero inline `<style>` tags with static `@winkfold/avatars/styles.css`, or attach CSP nonces. |
| - | `<AvatarGroup />` | Overlapping avatar stacks with `max`, `ringColor`, and an accessible `+N` overflow popover. |

### 4. Strict CSP & React Server Components (0 KB client JS)

If your app forbids `style-src 'unsafe-inline'` or renders avatars in Next.js App Router Server Components:

```tsx
import "@winkfold/avatars/styles/blocks.css";
import { BlocksAvatar, BlocksAvatarGroup } from "@winkfold/avatars/server";

export function TeamList({ users }: { users: string[] }) {
  return (
    <>
      <BlocksAvatar name="Maria Mitchell" shape="circle" embedStyles={false} />
      <BlocksAvatarGroup names={users} max={4} embedStyles={false} />
    </>
  );
}
```

For interactive client trees, wrap your app once in `<WinkfoldProvider embedStyles={false}>` (with static CSS) or `<WinkfoldProvider nonce={cspNonce}>` so you never have to repeat CSP props on individual avatars.

---

## Upgrading `@winkfold/avatars` from `v1` to `v2`

**Summary:** Every runtime React component and `@winkfold/avatars/core` helper from `1.0.0` is **100% backwards-compatible** in `2.0.0`. The major version bump reflects a **packaging** change only:

1. **Removed raw `./assets/*` subpath export**
   - In `1.0.0`, raw source SVGs were published under `packages/avatars/assets/` and exported via `@winkfold/avatars/assets/*`.
   - In `2.0.0`, compiled SVGs are bundled inside `dist/` (significantly shrinking the tarball), and the raw `./assets/*` export was removed.
   - **If you imported raw SVGs from `@winkfold/avatars/assets/*`:** use `renderAvatarSvg({ avatar: "blocks/bright-eyed", motion: "off" })` from `@winkfold/avatars/core` - or the pack-specific helpers from their pack subpaths (`renderBlocksSvg` from `@winkfold/avatars/blocks`, `renderDoodlesSvg` from `/doodles`, `renderProfilesSvg` from `/profiles`, `renderBloomSvg` from `/bloom`) - to produce the exact SVG string in Node, Edge, or the browser.
   - **Catalog metadata** remains available at `@winkfold/avatars/catalog`.
2. **Updated `sideEffects` manifest**
   - `package.json` changed `sideEffects` from `false` to `["./dist/web/register.js", "./dist/styles.css", "./dist/styles/*.css"]` so bundlers never tree-shake CSS imports or custom-element auto-registration.
3. **New additive entry points in `2.0.0`**
   - `@winkfold/avatars/server` - True RSC entry point with 0 KB client JS.
   - `@winkfold/avatars/web` & `@winkfold/avatars/web/register` - `<winkfold-avatar>` custom element and imperative `mountAvatar()`.
   - `@winkfold/avatars/styles.css` & `@winkfold/avatars/styles/<pack>.css` - Prebuilt static stylesheets.
   - Pack-specific `*AvatarGroup` exports (`BlocksAvatarGroup`, `DoodlesAvatarGroup`, `ProfilesAvatarGroup`, `BloomAvatarGroup`).

See [CHANGELOG.md](./CHANGELOG.md) for the complete release history.

---

## Bundlers, Next.js & ESM Notes

- **ESM-only:** `@winkfold/avatars` ships pure ESM targeting Node.js `>= 18` and modern bundlers (Next.js App Router, Vite, Remix, Astro, esbuild, Rollup).
- **Next.js:** Works out of the box with Next.js 14–16 (Webpack & Turbopack) without `transpilePackages`. If you use a legacy Jest/CJS test runner that does not transform `node_modules` ESM packages, add `"@winkfold/avatars"` to your transform allowlist (or `transpilePackages` on older Pages Router setups).
- **Server Component palettes** - the root and pack React entry points are client modules. Pass a preset name such as `colors="vivid"` across the boundary. If you need to read the color values on the server, import `PALETTES` from `@winkfold/avatars/core`.
- **Tree-shaking** - use a pack subpath such as `@winkfold/avatars/blocks` for both the avatar and its group. Use `@winkfold/avatars/styles.css` when loading static styles for all packs.

---

## Versioning & Seed Stability Policy

`@winkfold/avatars` follows [Semantic Versioning](https://semver.org/):

- **Existing avatar IDs** (e.g. `avatar="blocks/bright-eyed"`) are stable across minor and patch releases.
- **Deterministic hashing:** Given a fixed pool of characters, `hashSeed(name)` always resolves to the same character and color.
- **Pool expansions:** Adding a brand-new opt-in pack (such as `bloom`) keeps `variant="all"` unchanged. Expanding an existing pack (such as adding 6 new friendly characters to `blocks` to take it from 20 → 26) increases the pool size of `variant="blocks"` and `variant="all"`, which changes modulo-based default assignments for unpinned `name` seeds while keeping every existing pinned `avatar` ID identical. Pool expansions are always called out explicitly in [CHANGELOG.md](./CHANGELOG.md).

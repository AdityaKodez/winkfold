# Migration Guide

This guide covers:
1. [Migrating from `boring-avatars` to `@winkfold/avatars`](#migrating-from-boring-avatars)
2. [Upgrading `@winkfold/avatars` from `v1` to `v2`](#upgrading-winkfoldavatars-from-v1-to-v2)
3. [Bundlers, Next.js & ESM Notes](#bundlers-nextjs--esm-notes)
4. [Versioning & Seed Stability Policy](#versioning--seed-stability-policy)

---

## Migrating from `boring-avatars`

`@winkfold/avatars` is designed as a drop-in, zero-dependency replacement for [`boring-avatars`](https://github.com/boringdesigners/boring-avatars) with animated inline SVG characters, interactive micro-delight, React Server Component support, and strict-CSP compatibility.

### 1. Swap the package

```bash
npm uninstall boring-avatars
npm install @winkfold/avatars
```

### 2. Swap the import

```diff
- import Avatar from "boring-avatars";
+ import Avatar from "@winkfold/avatars";

  export function UserAvatar({ name }: { name: string }) {
    return (
      <Avatar
        size={40}
        name={name}
-       variant="beam"
+       variant="blocks"
        colors={["#92A1C6", "#146A7C", "#F0AB3D", "#C271B4", "#C20D90"]}
      />
    );
  }
```

> Want to keep the classic `boring-avatars` palette without typing hex codes? Pass `colors="boring"` or `colors={PALETTES.boring}`.

### 3. Prop-by-prop mapping

| `boring-avatars` | `@winkfold/avatars` | Behavior & notes |
| --- | --- | --- |
| `name` | `name` | Deterministic seed (username, email, user ID). Defaults to `"Winkfold"`. |
| `size` | `size` | Rendered width/height in px (or any CSS length). Defaults to `40`. |
| `colors` | `colors` | Accepts validated hex/CSS colors (3–8 digit hex, `rgb`/`hsl`/`oklch`/`lab`/`lch`/`color-mix`, or named colors) **or** a built-in palette name (`"sunny"`, `"vivid"`, `"pastel"`, `"editorial"`, `"ocean"`, `"candy"`, `"earth"`, `"mono"`, `"boring"`). |
| `variant`: `"marble" \| "beam" \| "pixel" \| "sunset" \| "ring" \| "bauhaus"` | `variant`: `"all" \| "doodles" \| "blocks" \| "profiles" \| "bloom"` | Defaults to `"all"` (deterministically hashes across Doodles, Blocks, and Profiles). |
| `square` | `square` or `shape` | `square={true}` → `shape="square"`; `square={false}` → `shape="circle"`; omitted → `shape="auto"` (native silhouette). `shape` also supports `"squircle"`. |
| `title` | `title` | Adds an accessible `<title>`. Pass `true` to use `name`, or pass a custom string. |
| — | `avatar="blocks/sunny-grin"` | Pin a specific character by full ID or slug. |
| — | `motion` | `"auto"` (default, honors `prefers-reduced-motion`), `"hover"`, `"always"`, or `"off"`. |
| — | `interactive` | Enables cursor eye-tracking on `blocks`, click/hover/keyboard reactions on `profiles`, and face tilt on `doodles` / `bloom`. |
| — | `reaction` / `onReaction` | Controlled reaction state (`"delight" \| "curious" \| "sleepy"`) for `profiles`. |
| — | `src` / `alt` / `imgProps` / `onImageError` | Photo-with-fallback: renders an `<img>` when `src` loads and falls back automatically to the deterministic SVG if `src` is empty or errors. |
| — | `embedStyles` / `nonce` / `<WinkfoldProvider>` | Strict-CSP controls: emit zero inline `<style>` tags with static `@winkfold/avatars/styles.css`, or attach CSP nonces. |
| — | `<AvatarGroup />` | Overlapping avatar stacks with `max`, `ringColor`, and an accessible `+N` overflow popover. |

### 4. Strict CSP & React Server Components (0 KB client JS)

If your app forbids `style-src 'unsafe-inline'` or renders avatars in Next.js App Router Server Components:

```tsx
import "@winkfold/avatars/styles.css"; // or @winkfold/avatars/styles/blocks.css
import { Avatar, BlocksAvatarGroup } from "@winkfold/avatars/server";

export function TeamList({ users }: { users: string[] }) {
  return (
    <>
      <Avatar name="Maria Mitchell" variant="blocks" shape="circle" embedStyles={false} />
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
   - **If you imported raw SVGs from `@winkfold/avatars/assets/*`:** use `renderAvatarSvg({ avatar: "blocks/bright-eyed", motion: "off" })` from `@winkfold/avatars/core` — or the pack-specific helpers from their pack subpaths (`renderBlocksSvg` from `@winkfold/avatars/blocks`, `renderDoodlesSvg` from `/doodles`, `renderProfilesSvg` from `/profiles`, `renderBloomSvg` from `/bloom`) — to produce the exact SVG string in Node, Edge, or the browser.
   - **Catalog metadata** remains available at `@winkfold/avatars/catalog`.
2. **Updated `sideEffects` manifest**
   - `package.json` changed `sideEffects` from `false` to `["./dist/web/register.js", "./dist/styles.css", "./dist/styles/*.css"]` so bundlers never tree-shake CSS imports or custom-element auto-registration.
3. **New additive entry points in `2.0.0`**
   - `@winkfold/avatars/server` — True RSC entry point with 0 KB client JS.
   - `@winkfold/avatars/web` & `@winkfold/avatars/web/register` — `<winkfold-avatar>` custom element and imperative `mountAvatar()`.
   - `@winkfold/avatars/styles.css` & `@winkfold/avatars/styles/<pack>.css` — Prebuilt static stylesheets.
   - Pack-specific `*AvatarGroup` exports (`BlocksAvatarGroup`, `DoodlesAvatarGroup`, `ProfilesAvatarGroup`, `BloomAvatarGroup`).

See [CHANGELOG.md](./CHANGELOG.md) for the complete release history.

---

## Bundlers, Next.js & ESM Notes

- **ESM-only:** `@winkfold/avatars` ships pure ESM targeting Node.js `>= 18` and modern bundlers (Next.js App Router, Vite, Remix, Astro, esbuild, Rollup).
- **Next.js:** Works out of the box with Next.js 14–16 (Webpack & Turbopack) without `transpilePackages`. If you use a legacy Jest/CJS test runner that does not transform `node_modules` ESM packages, add `"@winkfold/avatars"` to your transform allowlist (or `transpilePackages` on older Pages Router setups).
- **Tree-shaking:** Import from pack subpaths (`@winkfold/avatars/blocks`, `/doodles`, `/profiles`, `/bloom`) to exclude unused artwork from client bundles.

---

## Versioning & Seed Stability Policy

`@winkfold/avatars` follows [Semantic Versioning](https://semver.org/):

- **Existing avatar IDs** (e.g. `avatar="blocks/bright-eyed"`) are stable across minor and patch releases.
- **Deterministic hashing:** Given a fixed pool of characters, `hashSeed(name)` always resolves to the same character and color.
- **Pool expansions:** Adding a brand-new opt-in pack (such as `bloom`) keeps `variant="all"` unchanged. Expanding an existing pack (such as adding 6 new friendly characters to `blocks` to take it from 20 → 26) increases the pool size of `variant="blocks"` and `variant="all"`, which changes modulo-based default assignments for unpinned `name` seeds while keeping every existing pinned `avatar` ID identical. Pool expansions are always called out explicitly in [CHANGELOG.md](./CHANGELOG.md).

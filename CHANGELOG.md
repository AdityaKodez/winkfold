# Changelog

All notable changes to `@winkfold/avatars` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- 6 new friendly, playful, and calm characters in the **Blocks** pack (`blocks/sunny-grin`, `blocks/curious-tilt`, `blocks/cozy-doze`, `blocks/gentle-calm`, `blocks/starry-beam`, and `blocks/thoughtful-hm`), expanding Blocks from 20 → 26 characters and the full catalog from 80 → 86.
- `<WinkfoldProvider embedStyles={...} nonce={...}>` and `useWinkfoldConfig()` (exported from `@winkfold/avatars` and pack subpaths) for app-wide strict-CSP configuration without repeating props on every avatar.
- Optional `nonce` prop on `Avatar`, `AvatarGroup`, pack-specific components, `/server` components, `@winkfold/avatars/core` (`renderAvatarSvg` / `serializeBuiltSvg`), and `@winkfold/avatars/web` (`<winkfold-avatar embed-styles="false" nonce="...">` / `mountAvatar`), plus `embedStyles` support in `/core` and `/web`.
- Group interactive member rules (`[data-wf-member]`) in prebuilt `@winkfold/avatars/styles.css` and per-pack `@winkfold/avatars/styles/<pack>.css` stylesheets.
- MIT `LICENSE` and artwork provenance `NOTICE` files at the repository root and in the published `@winkfold/avatars` package.
- Comprehensive [`MIGRATION.md`](./MIGRATION.md) covering `boring-avatars` drop-in migration, `v1` → `v2` upgrade notes, bundler/ESM guidance, and versioning policy.

### Changed
- **Breaking (seed pool expansion):** Expanding the `blocks` pack from 20 → 26 characters changes which character unpinned `name` seeds resolve to under the default `variant="all"` and `variant="blocks"` (existing pinned `avatar` IDs and `doodles` / `profiles` / `bloom` pools remain unchanged; ship as a major or minor bump per SemVer preference and pin `avatar="..."` when an assignment must never change).

### Fixed
- Interactive `AvatarGroup` and pack-specific `*AvatarGroup` components (including `BlocksAvatarGroup`) now respect `embedStyles={false}` and emit zero `<style>` tags during SSR and after hydration.

## [2.0.0] - 2026-12-08

### Added
- True React Server Component entry point at `@winkfold/avatars/server` with 0 KB client JS (`Avatar`, `AvatarGroup`, and pack-specific server components).
- Framework-agnostic Web Component entry points at `@winkfold/avatars/web` (`defineWinkfoldAvatar`, `mountAvatar`) and `@winkfold/avatars/web/register`.
- Prebuilt static stylesheets at `@winkfold/avatars/styles.css` and `@winkfold/avatars/styles/<pack>.css`, plus `buildAvatarStylesheet()` in `@winkfold/avatars/core`.
- Pack-specific `*AvatarGroup` exports (`BlocksAvatarGroup`, `DoodlesAvatarGroup`, `ProfilesAvatarGroup`, `BloomAvatarGroup`).
- Client-side `<head>` style deduplication via `embedStyles={true}` (with `"inline"` and `false` modes).
- Photo-with-fallback props (`src`, `alt`, `imgProps`, `onImageError`) and interactive overflow disclosure on `AvatarGroup`.
- Public npm provenance and `./package.json` export.

### Changed
- **Breaking (packaging):** Removed the raw `./assets/*` subpath export and excluded raw SVG `assets/` from the published npm tarball (compiled SVGs are bundled in `dist/`, and metadata remains at `@winkfold/avatars/catalog`). Runtime React and core APIs remain additive over `1.0.0`.
- Updated `sideEffects` from `false` to explicitly mark `./dist/web/register.js`, `./dist/styles.css`, and `./dist/styles/*.css`.

## [1.0.0] - 2026-12-06

### Added
- Initial release of `@winkfold/avatars` with 80 deterministic, animated inline SVG characters across 4 packs: Doodles (20), Blocks (20), Profiles (32), and Bloom (8).
- Drop-in `boring-avatars` compatible React `Avatar` and `AvatarGroup` components, plus tree-shakeable pack subpaths (`/doodles`, `/blocks`, `/profiles`, `/bloom`) and zero-React `/core`.
- Built-in color palettes, WCAG contrast ink selection, framing shapes (`auto`, `circle`, `squircle`, `square`), and interactive eye-tracking/reactions/tilt.

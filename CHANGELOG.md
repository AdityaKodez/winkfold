# Changelog

All notable changes to `@winkfold/avatars` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.9.0] - 2026-12-30

### Added
- Fruits adds 20 painted fruit and vegetable slices, each with its own motion, bringing the catalog to 215 avatars across eleven packs. `auto` keeps the slice loose on a transparent background; `circle`, `squircle` and `square` carry its skin to the edge, without a backdrop.
- Import `FruitsAvatar` from `@winkfold/avatars/fruits/server` for static rendering or `@winkfold/avatars/fruits` for interaction. The shared `Avatar`, `/server`, `/core` and `/web` entries exclude the paintings.
- Fruits has its own stylesheet at `@winkfold/avatars/styles/fruits.css` and needs `data:` in `img-src` under a restrictive Content Security Policy.

### Performance
- Individual interactive imports such as `@winkfold/avatars/fruits/kiwi` include all four shapes for one fruit at 39–159 KiB gzipped. The whole pack weighs about 1.45 MiB gzipped. Library cards use smaller textures with the same animation layers.

## [2.8.2] - 2026-12-27

### Fixed
- Petals frames larger than 64px draw their petal edges as vector lines again. In 2.8.1 they looked soft at large sizes. Frames up to 64px repeat a painted copy of each petal, and the Petals import is about 18 KiB smaller.

## [2.8.1] - 2026-12-27

### Fixed
- Petals avatars render faster with smaller embedded textures. Circle, squircle and square frames now reuse a single painted background petal while keeping the foreground lines and animated highlights separate.

## [2.8.0] - 2026-12-27

### Added
- Petals adds 12 path-traced flowers with translucent petals and drawn edges, bringing the catalog to 195 avatars across ten packs.
- Use `variant="petals"` or import `PetalsAvatar` and `PetalsAvatarGroup` from `@winkfold/avatars/petals`. `auto` keeps the flower loose on a transparent background; `circle`, `squircle` and `square` fill the shape with more petals, without a backdrop or border.
- Petals includes a dedicated stylesheet at `@winkfold/avatars/styles/petals.css`. Like Planets, it needs `data:` in `img-src` under a restrictive Content Security Policy.

## [2.7.0] - 2026-12-26

### Added
- Planets adds 20 avatars with moving clouds and illuminated edges, bringing the catalog to 183 avatars across nine packs.
- Use `variant="planets"` or import `PlanetsAvatar` and `PlanetsAvatarGroup` from `@winkfold/avatars/planets`. Use `auto` or `circle` for a round planet, or `square` or `squircle` for an edge-to-edge texture.
- Planets includes a dedicated stylesheet at `@winkfold/avatars/styles/planets.css`. Sites with a restrictive Content Security Policy must allow `data:` in `img-src` for the embedded JPEG textures.

## [2.6.1] - 2026-12-22

### Changed
- Minify each compiled module in `dist/` in place while preserving all subpaths, exports, and `"use client"` boundaries.
- Group keyframe stops that share a pose and join neighbouring stylesheet rules that share a body without reordering them.
- Stop generating and publishing declaration map files (`.d.ts.map`).

## [2.6.0] - 2026-12-22

### Added
- Save team members’ avatar IDs across roster changes with `assignAvatars` from `@winkfold/avatars/assign` or `@winkfold/avatars/core`.
- Opt in to keyboard and pointer activation for photos with `interactivePhoto` on avatars and `interactivePhotos` on groups.

### Changed
- In interactive groups, `+N` slides the remaining members into the same row. Hover or focus a face to see its name. Use the close button or Escape to collapse the row.
- Avatar SVGs no longer draw a rectangular focus outline. Keyboard activation still works.

### Fixed
- Avatar press animations respect reduced motion and `motion="off"`. If a focused photo fails to load, its SVG fallback keeps focus.

## [2.4.0] - 2026-12-17

### Added
- Blots adds 20 animated ink faces with seasonal artwork, palette-aware ink and interactive tilt. The catalog now includes 138 avatars across seven packs. Existing name assignments stay the same.
- Use `variant="blots"` or import `BlotsAvatar` and `BlotsAvatarGroup` from `@winkfold/avatars/blots`. The pack also supports server rendering, web components and a dedicated stylesheet.

### Fixed
- Web component photos keep their size and shape with `embedStyles={false}`, including sizes in CSS units.

## [2.3.0] - 2026-12-13

### Added
- Season previews in the Library inspector. The selection follows you across faces, snippets and SVG or PNG downloads.
- Optional `season="auto"` across all six packs. Choose `spring`, `summer`, `autumn` or `winter` to pin the artwork. Existing IDs, name assignments and original artwork stay unchanged.

## [2.1.0] - 2026-12-11

### Added
- Stamps pack with 16 perforated stamp avatars, contrast-safe ink, palette-aware halftone shading, and interactive press reactions.
- Pixels pack with 16 crisp-edge pixel avatars, shape framing, and interactive tracking.
- Stamps and Pixels exports for React, React Server Components, the web component, and per-pack stylesheets.
- Six new friendly, playful, and calm Blocks characters: `sunny-grin`, `curious-tilt`, `cozy-doze`, `gentle-calm`, `starry-beam`, and `thoughtful-hm`.
- `<WinkfoldProvider embedStyles={...} nonce={...}>` and `useWinkfoldConfig()` (exported from `@winkfold/avatars` and pack subpaths) for app-wide strict-CSP configuration without repeating props on every avatar.
- Optional `nonce` prop on `Avatar`, `AvatarGroup`, pack-specific components, `/server` components, `@winkfold/avatars/core` (`renderAvatarSvg` / `serializeBuiltSvg`), and `@winkfold/avatars/web` (`<winkfold-avatar embed-styles="false" nonce="...">` / `mountAvatar`), plus `embedStyles` support in `/core` and `/web`.
- Group interactive member rules (`[data-wf-member]`) in prebuilt `@winkfold/avatars/styles.css` and per-pack `@winkfold/avatars/styles/<pack>.css` stylesheets.
- MIT `LICENSE` and artwork provenance `NOTICE` files at the repository root and in the published `@winkfold/avatars` package.
- Comprehensive [`MIGRATION.md`](./MIGRATION.md) covering `boring-avatars` drop-in migration, `v1` â†’ `v2` upgrade notes, bundler/ESM guidance, and versioning policy.

### Changed
- Expanded the catalog from 80 to 118 avatars. Expanding Blocks from 20 to 26 changes unpinned name-to-avatar selection for `variant="all"` and `variant="blocks"`; pinned avatar IDs remain stable.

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

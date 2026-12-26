# Winkfold for Swift

A Swift Package port of [`@winkfold/avatars`](https://www.npmjs.com/package/@winkfold/avatars) **2.7.0** — deterministic, animated SVG avatars across 9 packs and 183 designs (Doodles, Blocks, Profiles, Bloom, Stamps, Pixels, Blots, Bauhaus, Planets).

The package is Foundation-only: `Winkfold.resolve(_:)` reproduces the TypeScript selection/colour engine, and `Winkfold.renderSVG(_:)` returns SVG byte-identical to the JavaScript renderer for default (non-seasonal) avatars. The 183 compiled templates ship inside the package as a bundled resource (`Resources/compiled-art.json`), so callers get the same artwork and CSS without any network or asset build step.

- Version: `2.7.0` (tracks the `@winkfold/avatars` catalog it snapshots)
- Platforms: iOS 15+, macOS 12+, tvOS 15+, watchOS 8+
- Dependencies: none (Foundation only)

## Installation

The package lives in the monorepo under `packages/winkfold-swift`. In a checkout:

```swift
// Package.swift
dependencies: [
    .package(path: "path/to/winkfold/packages/winkfold-swift"),
],
targets: [
    .target(
        name: "YourApp",
        dependencies: [.product(name: "Winkfold", package: "winkfold-swift")]
    ),
]
```

If the package is published from its own repository, use `.package(url: "...", from: "2.7.0")` instead.

## Quick start

```swift
import Winkfold

// Deterministic avatar from a name (default size 40, shape auto, CSS embedded)
let svg = Winkfold.renderSVG(AvatarOptions(name: "Ada Lovelace"))

// Explicit avatar, shape and size
let explicit = Winkfold.renderSVG(
    AvatarOptions(avatar: "blocks/bright-eyed", shape: .squircle, size: 64)
)

// Palettes: a named palette or any custom colour list
let vivid = Winkfold.renderSVG(AvatarOptions(name: "Ada", colors: "vivid"))
let custom = Winkfold.renderSVG(
    AvatarOptions(name: "Ada", colors: ["#abc", "red", "#12345678"])
)

// Backdrop (pack-dependent), accessible title, custom DOM id prefix
let labelled = Winkfold.renderSVG(
    AvatarOptions(name: "Ada", background: "#101010", title: true, idPrefix: "team-ada")
)

// Data URI for <img src="…">
let uri = Winkfold.renderDataURI(AvatarOptions(name: "Ada", size: 48))

// Same resolution fields the TS engine exposes (seed, colour, viewBox, frame hash, id prefix)
let resolved = Winkfold.resolve(AvatarOptions(name: "Ada"))
print(resolved.id, resolved.color, resolved.idPrefix)
```

## API

| Symbol | Description |
| --- | --- |
| `hashSeed(_:) -> UInt32` | FNV-1a over UTF-16 code units, matching the TS seed hash. |
| `Winkfold.catalog` | The 183 `CompiledAvatar` entries in fixed catalog order. |
| `Winkfold.palettes` / `Palettes` | The 9 named palettes, exact colour arrays. |
| `Winkfold.resolve(_:)` (`resolveAvatar(_:)`) | Tier A: seed hash, pool/avatar selection, palette + colour/ink/backdrop resolution, viewBox, `frameHash`, `idPrefix`. |
| `Winkfold.renderSVG(_:)` (`renderAvatarSvg(_:)`) | Tier B: full SVG string, byte-identical to `@winkfold/avatars` 2.7.0. |
| `Winkfold.renderDataURI(_:)` (`toSvgDataURI(_:)`) | `data:image/svg+xml;utf8,` + JS `encodeURIComponent`-compatible percent encoding. |
| `AvatarOptions` | `name`, `variant`, `avatar`, `colors`, `shape`, `square`, `size`, `background`, `title`, `idPrefix`, `motion`, `interactive`, `reaction`, `embedStyles`, `nonce`. |
| `normalizeColor(_:)`, `relativeLuminance(_:)`, `pickContrastInk(_:darkInk:lightInk:)`, `pickStampInk(_:darkInk:lightInk:)`, `tintColor(_:whiteRatio:)`, `silhouetteInk(_:)`, `silhouetteRim(_:)`, `solveStampHalftone(_:)`, `sanitizeCssColor(_:)`, `resolvePalette(_:)` | Colour helpers ported 1:1 from `palettes.ts`. |

`AvatarOptions` mirrors the core options of `@winkfold/avatars/core`:

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `String?` | `"Winkfold"` | Trimmed before hashing. |
| `variant` | `AvatarVariant?` | all packs | `"all"` or a pack name; unknown values fall back to the default pool (doodles + blocks + profiles). |
| `avatar` | `String?` | hash-selected | Full id (`"blocks/bright-eyed"`) or bare slug (`"wink"` → first match in catalog order, `bloom/wink`). |
| `colors` | `PaletteInput?` | `nil` | Named palette (`"vivid"`) or custom string array. |
| `shape` | `AvatarShape?` | `.auto` | `.auto`, `.circle`, `.squircle`, `.square`. |
| `square` | `Bool?` | `nil` | Legacy shorthand when `shape` is nil. |
| `size` | `AvatarSize?` | `40` | Number (points) or CSS string such as `"3rem"`. Stamps at a numeric size `<= 28` use the small perforation path and skip the halftone. |
| `background` | `String?` | `nil` | Backdrop colour where the pack supports one. |
| `title` | `AvatarTitle?` | `nil` | `true` uses the name (or catalog name); a string sets an accessible label; otherwise `aria-hidden="true"`. |
| `idPrefix` | `String?` | `wf-<base36 frame hash>` | Sanitised to `[A-Za-z0-9_-]`. |
| `motion` | `AvatarMotion?` | `.auto` | `.auto`, `.hover`, `.always`, `.off`. |
| `interactive` | `Bool` | `false` | Adds pointer/reaction CSS and attributes. |
| `reaction` | `ProfileReaction?` | `nil` | `.delight`, `.curious`, `.sleepy` (profiles pack only). |
| `embedStyles` | `Bool` | `true` | Emit the `<style>` block when true. |
| `nonce` | `String?` | `nil` | CSP nonce on the `<style>` element. |

## Conformance

Parity target: `@winkfold/avatars` **2.7.0** (`404khai/winkfold` @ `380d3f2`, upstream `AdityaKodez/winkfold`).

- The test target bundles `goldens.json`, 27 vectors produced by running the real TypeScript engine. Every Tier A field (seed, seed hash, pack, avatar id, slug, name, catalog index, shape, viewBox, colour, ink, backdrop, frame hash, id prefix, asset paths) is asserted, and the rendered SVG is compared byte-for-byte against the TypeScript output for all 27 vectors plus the CSS-embedded `fullDefaultSvg`.
- Hash test vectors from the spec and the colour/contrast helper worked examples are also covered.
- Avatar ids, slugs, catalog order and name→avatar assignments match the TypeScript release exactly; the catalog must be regenerated alongside `@winkfold/avatars` when avatars are added or reordered.

### Seasons

Seasons are **not implemented** in this port and `season` is intentionally absent from `AvatarOptions`. Rendering always matches the TypeScript output for `season` unset; no seasonal artwork or `data-wf-season` attribute is emitted. Planets ignore seasons in the TypeScript engine as well.

### Bundled artwork data

`Sources/Winkfold/Resources/compiled-art.json` (~674 KB) contains the 183 `CompiledAvatar` templates plus `PROFILES_BASE_RULES` and `PROFILES_REACTION_CSS`, serialized from the TypeScript build. To update it when the upstream catalog changes, run the upstream compiler (`npm --workspace=@winkfold/avatars run compile:art`) and re-serialize those exports into the same JSON shape (`source`, `order`, `profilesBaseRules`, `profilesReactionCss`, `avatars`). The raw source SVGs under `packages/avatars/assets/` are not bundled; `ResolvedAvatar.assetPath` / `stillAssetPath` point at them in the repository.

## Testing

```sh
cd packages/winkfold-swift
swift build
swift test
```

The tests were run on Linux with the official Swift 6.0.3 (Ubuntu 24.04) toolchain. No changes to the TypeScript package, root `package.json`, or lockfile are required.

## Licence

MIT — see [LICENSE](LICENSE). Artwork and code provenance is in [NOTICE](NOTICE); both files are copied verbatim from the repository root. All nine avatar packs and the compiled templates are covered by the same MIT licence.

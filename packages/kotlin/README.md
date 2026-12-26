# Winkfold avatars for Kotlin/JVM

Kotlin port of `@winkfold/avatars` **2.7.0**. It ships the full byte-identical SVG renderer
(Tier A selection + Tier B SVG assembly) as a plain Kotlin/JVM library with no runtime
dependencies beyond the Kotlin standard library.

- Catalog: 183 avatars across 9 packs, default pool of 78 (`doodles`, `blocks`, `profiles`).
- Parity: IDs, name assignments, colours and SVG markup match `@winkfold/avatars` 2.7.0
  (upstream `380d3f2`) byte-for-byte.
- **Seasons are not implemented yet.** The default (season unset) output is byte-identical to
  the TypeScript engine; the seasonal artwork layer (spring/summer/autumn/winter) is out of scope
  for this package and no `season` option is exposed.

## Usage

The package is not published to Maven Central yet; include it as a Gradle project module
(`implementation(project(":winkfold-avatars"))` after copying `packages/kotlin` or adding it
with `includeBuild`) or build the jar with `./gradlew jar` and add it as a file dependency.

```kotlin
import dev.winkfold.avatar.*

val svg = renderSvg(AvatarOptions(name = "Ada Lovelace"))
// -> <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="40" ...>

// Explicit avatar id or bare slug (first match in catalog order wins)
renderSvg(AvatarOptions(avatar = "blocks/bright-eyed"))
renderSvg(AvatarOptions(avatar = "wink")) // bloom/wink

// Shapes and size
renderSvg(AvatarOptions(name = "Ada", shape = AvatarShape.SQUIRCLE, size = SvgSize.of(64)))
renderSvg(AvatarOptions(name = "Ada", size = SvgSize.Text("3rem")))

// Palettes and custom colours
renderSvg(AvatarOptions(name = "Ada", colors = AvatarColors.Palette("vivid")))
renderSvg(AvatarOptions(name = "Ada", colors = AvatarColors.Custom(listOf("#abc", "#123456"))))

// Selection without rendering (Tier A)
val resolved = resolveAvatar(AvatarOptions(name = "Ada"))
println("${resolved.id} ${resolved.color} ${resolved.idPrefix}")

// SVG data URI for Image/HTML consumers
val uri = renderDataUri(AvatarOptions(name = "Ada"))
```

Android apps can use the jar or source module directly; the code is JVM 21 bytecode from a
plain Kotlin/JVM project with only `kotlin-stdlib` at runtime and no Android framework
dependencies.

## API

| Kotlin | Mirrors TS | Description |
| --- | --- | --- |
| `AvatarOptions` | `RenderAvatarSvgOptions` | `name`, `variant`, `avatar`, `colors`, `shape`, `square`, `size`, `background`, `title`, `idPrefix`, `motion`, `interactive`, `reaction`, `embedStyles`, `nonce` |
| `resolveAvatar(options)` / `Winkfold.resolve(options)` | `resolveAvatar` | Tier A: resolves seed, pack, avatar, colour, ink, viewBox, `frameHash` and DOM `idPrefix` |
| `renderSvg(options)` / `Winkfold.renderSvg(options)` | `renderAvatarSvg` | Tier B: returns the full SVG string (default size 40, styles embedded) |
| `renderDataUri(options)` | `renderAvatarDataUri` | `data:image/svg+xml;utf8,` + JS-compatible `encodeURIComponent` of the SVG |
| `toSvgDataUri(svg)` | `toSvgDataUri` | Data URI helper for already-rendered SVG |
| `hashSeed(text)` / `Winkfold.hashSeed(text)` | `hashSeed` | FNV-1a over UTF-16 code units, unsigned 32-bit result |
| `PALETTES` / `Winkfold.palettes` | `PALETTES` | The 9 named palettes |
| `Winkfold.catalog` | `ALL_AVATARS` | 183 catalog entries in fixed order (id, pack, slug, name, viewBox, default colours) |
| `AvatarShape`, `AvatarMotion`, `ProfileReaction` | string unions | `auto`/`circle`/`squircle`/`square`, `auto`/`hover`/`always`/`off`, `delight`/`curious`/`sleepy` |
| `AvatarColors.Palette` / `AvatarColors.Custom` | `string \| string[]` | Named palette or custom colour list |
| `SvgSize.Numeric` / `SvgSize.Text` | `number \| string` | Numeric sizes keep the small-stamp behaviour (`size <= 28`) |
| `AvatarTitle.None` / `FromName` / `Text` | `boolean \| string` | `title: false/undefined` → `aria-hidden`, `true` → name, string → custom title |
| `normalizeColor`, `sanitizeCssColor`, `relativeLuminance`, `pickContrastInk`, `pickStampInk`, `tintColor`, `silhouetteInk`, `silhouetteRim`, `solveStampHalftone` | `palettes.ts` | Colour helpers exposed for parity checks |

## Data and regeneration

- `src/main/resources/dev/winkfold/avatar/compiled-art.json` (~694 KB) contains the 183
  `CompiledAvatar` templates, `PROFILES_BASE_RULES` and `PROFILES_REACTION_CSS`. It is loaded
  lazily and cached; the library does not touch the filesystem at runtime.
- `src/test/resources/goldens.json` (~148 KB) holds the 27 conformance vectors generated from
  the TypeScript engine, the catalog snapshot, palettes and one full default render with
  embedded CSS.

When `@winkfold/avatars` is upgraded, regenerate the bundled data from the TypeScript sources:

```bash
cd packages/kotlin
bun scripts/export-compiled-art.mjs
```

## Tests

Requires Java 21. The Gradle wrapper fetches Gradle 8.11.1, Kotlin 2.1.0 and the test
dependencies on first run.

```bash
cd packages/kotlin
./gradlew test
```

The test suite asserts:

- `hashSeed` normative vectors (`""`, `"a"`, `"Ada"`, `"Winkfold"`, `"Ada 🚀 Lovelace"`).
- All Tier A fields for all 27 golden vectors (seed/hash, pack, avatar id/slug/name, catalog
  index, shape, viewBox, colour, ink, backdrop, `frameHash`, `idPrefix`, asset paths).
- Byte-identical svg output for all 27 compact vectors (`motion: off`, `embedStyles: false`,
  `size: input.size ?: 64`).
- Byte-identical `fullDefaultSvg` (default motion and embedded CSS).
- Colour helper examples from the cross-language spec and JS-compatible data URI encoding.

## License

MIT — see [LICENSE](LICENSE). Artwork provenance is described in [NOTICE](NOTICE); both files
are copied verbatim from the main repository and `@winkfold/avatars` package.

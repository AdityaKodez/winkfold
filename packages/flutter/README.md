# winkfold (Flutter / Dart)

Deterministic, animated SVG avatars for Flutter and Dart — a byte-identical port of
[`@winkfold/avatars`](https://www.npmjs.com/package/@winkfold/avatars) **2.7.0**.

- **183 handcrafted avatars** across 9 packs (Doodles, Blocks, Profiles, Bloom, Stamps, Pixels,
  Blots, Bauhaus, Planets), bundled from the same compiled art the TypeScript package renders.
- **Deterministic selection** — the same `name` always resolves to the same avatar, colour, shape
  and stable DOM id as the TypeScript release.
- **Tier A + Tier B parity** — every golden vector in the conformance suite matches
  field-for-field (`seed`, `seedHash`, pack, avatar id, catalog index, shape, viewBox, colour, ink,
  backdrop, `frameHash`, `idPrefix`) and the rendered SVG is **byte-for-byte identical** to the TS
  output, including the CSS-embedded default render.
- **Pure-Dart engine** in `package:winkfold/winkfold.dart` (no Flutter dependency for the core),
  plus a thin Flutter widget in `package:winkfold/winkfold_flutter.dart`.

> **Seasons are not implemented.** `season` is not part of the public API; this port never emits a
> season. For the default (season unset) it is byte-identical to `@winkfold/avatars` 2.7.0.
> Seasons remain a separate follow-up.

## Install

```yaml
dependencies:
  winkfold:
    git:
      url: https://github.com/adityakodez/winkfold.git
      path: packages/flutter
```

## Quick start

```dart
import 'package:winkfold/winkfold_flutter.dart';

// Name -> deterministic avatar
const WinkfoldAvatar(AvatarOptions(name: 'Ada Lovelace', size: 48))

// Explicit avatar id (full id or bare slug)
const WinkfoldAvatar(AvatarOptions(avatar: 'blocks/bright-eyed', shape: 'squircle'))

// Named palette and circle shape
const WinkfoldAvatar(AvatarOptions(
  name: 'Maria',
  colors: 'vivid',
  shape: 'circle',
  size: 64,
))

// Render the SVG string yourself (pure Dart, no Flutter import needed)
import 'package:winkfold/winkfold.dart';

final svg = renderAvatarSvg(AvatarOptions(name: 'Ada', variant: 'doodles', colors: 'sunny'));
final uri = renderAvatarDataUri(AvatarOptions(name: 'Ada')); // data:image/svg+xml;utf8,...
```

## API

| API | Description |
| --- | --- |
| `AvatarOptions` | Options bag: `name`, `variant`, `avatar`, `colors` (`String` palette name or `List<String>`), `shape` (`auto`/`circle`/`squircle`/`square`), `square`, `background`, `size` (`num` or CSS length `String`), `title` (`bool` or `String`), `idPrefix`, `motion` (`auto`/`hover`/`always`/`off`), `interactive`, `reaction` (`delight`/`curious`/`sleepy`), `embedStyles`, `nonce`. |
| `resolveAvatar(options)` | Tier A: returns `ResolvedAvatar` (`id`, `slug`, `pack`, `name`, `seed`, `shape`, `viewBox`, `color`, `inkColor`, `backdropColor`, `frameHash`, `idPrefix`, `item`). |
| `renderAvatarSvg(options)` / `renderSVG(options)` | Tier B: returns the complete SVG string (byte-identical to TS, season unset). |
| `renderAvatarDataUri(options)` / `renderDataURI(options)` | `data:image/svg+xml;utf8,` + percent-encoded SVG, matching JS `encodeURIComponent`. |
| `hashSeed(String)` | FNV-1a over UTF-16 code units (exposed for parity checks). |
| `palettes` / `Palettes` | The nine named palettes, exact arrays. |
| `catalog` / `allAvatars` | The 183 `CompiledAvatar` entries in catalog order. |
| `compiledArt` | Compiled templates, `profilesBaseRules` and `profilesReactionCss`. |
| `buildAvatarSvg(pool, options, [profileReactionCss])` | Lower-level builder returning `BuiltAvatarSvg` (resolved, css, innerMarkup, dataAttributes, titleText). |
| `serializeBuiltSvg(built, [size], [nonce])`, `toSvgDataUri(svg)` | Serialization helpers. |
| `normalizeColor`, `relativeLuminance`, `pickContrastInk`, `pickStampInk`, `tintColor`, `silhouetteInk`, `silhouetteRim`, `solveStampHalftone`, `resolvePalette` | Colour helpers matching `palettes.ts`. |
| `WinkfoldAvatar(options, {width, height, semanticsLabel})` | Flutter widget rendering the SVG via `flutter_svg`; when `interactive: true` it adds a small native hover/press pop. |

## Parity with `@winkfold/avatars` 2.7.0

The Dart port is pinned to the same 2.7.0 catalog snapshot. Existing avatar IDs, name assignments
and original artwork stay unchanged, matching the upstream compatibility promise.

- Every one of the 27 golden vectors from the conformance suite passes both Tier A and Tier B
  (byte-identical SVG for `motion: 'off'`, `embedStyles: false`), plus the `fullDefaultSvg` default
  render with embedded CSS.
- The catalog snapshot is checked against all 183 entries, and every avatar is smoke-rendered in
  all four shapes.
- The `compiled-art.json` dataset ships at `assets/compiled-art.json` (674,143 bytes / ~659 KB) and
  is embedded as a Dart string in `lib/src/compiled_art.g.dart` so both the pure-Dart and Flutter
  APIs load synchronously without asset plumbing. Regenerate both from the TypeScript source with:

  ```bash
  npm --workspace=@winkfold/avatars run build
  cd packages/flutter && bun tool/sync-compiled-art.mjs
  ```

## Motion and the Flutter widget

The renderer embeds the same CSS animations as the TypeScript package (`motion`), which any
CSS-capable SVG viewer can run. `flutter_svg` renders the static artwork and does not execute
embedded CSS animations, so `WinkfoldAvatar` offers a small native `AnimatedScale` hover/press pop
when `interactive: true`; the default/reaction CSS is still present in the SVG string for callers
that render it elsewhere.

## Tests

```bash
flutter pub get
flutter analyze
flutter test
```

## License

MIT — see [LICENSE](./LICENSE). Artwork and data are covered by the same MIT licence; see
[NOTICE](./NOTICE) for provenance. `Copyright (c) 2026 Aditya (adityakodez)`.

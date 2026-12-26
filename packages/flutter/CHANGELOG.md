# Changelog

## 2.7.0

- Initial Flutter/Dart port, pinned to `@winkfold/avatars` 2.7.0.
- Full Tier A resolution (FNV-1a selection, palettes, colour/ink rules, shape, viewBox,
  `frameHash`, `idPrefix`) and Tier B byte-identical SVG rendering for all 183 avatars.
- Pure-Dart engine (`package:winkfold/winkfold.dart`) and a thin `WinkfoldAvatar` Flutter widget
  (`package:winkfold/winkfold_flutter.dart`).
- 27 golden vectors + full default render pass byte-for-byte.
- Seasons are not implemented yet.

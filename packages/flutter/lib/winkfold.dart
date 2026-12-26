/// Deterministic SVG avatars, ported from `@winkfold/avatars` 2.7.0.
///
/// This is the dependency-free core library: hashing, selection, palettes,
/// resolution and the byte-identical SVG renderer. For the Flutter widget,
/// import `package:winkfold/winkfold_flutter.dart` instead.
library;

export 'src/art.dart' show CompiledAvatar, CompiledArtSet, allAvatars, compiledArt;
export 'src/engine.dart'
    show
        AvatarOptions,
        BuiltAvatarSvg,
        ResolvedAvatar,
        buildAvatarCss,
        buildAvatarSvg,
        escapeXml,
        renderSvgFromPool,
        resolveFromPool,
        resolveShape,
        sanitizeCssColor,
        serializeBuiltSvg,
        stripXmlInvalid,
        toSvgDataUri;
export 'src/hash.dart' show fnvOffsetBasis, fnvPrime, hashField, hashSeed;
export 'src/palettes.dart'
    show
        Palettes,
        StampHalftone,
        normalizeColor,
        palettes,
        parseHexRgb,
        pickContrastInk,
        pickStampInk,
        relativeLuminance,
        resolvePalette,
        silhouetteInk,
        silhouetteRim,
        solveStampHalftone,
        tintColor;

import 'src/art.dart';
import 'src/engine.dart';

/// The full compiled catalog in catalog order (`ALL_AVATARS`).
List<CompiledAvatar> get catalog => allAvatars;

/// Resolves the deterministic avatar, colour, shape, viewBox and DOM id for
/// [options] against the full catalog (Tier A).
ResolvedAvatar resolveAvatar([AvatarOptions options = const AvatarOptions()]) =>
    resolveFromPool(allAvatars, options);

/// Renders the byte-identical SVG for [options] against the full catalog
/// (Tier B). Season is not implemented.
String renderAvatarSvg([AvatarOptions options = const AvatarOptions()]) =>
    renderSvgFromPool(allAvatars, options, compiledArt.profilesReactionCss);

/// `renderAvatarSvg` alias matching the cross-language spec.
String renderSVG([AvatarOptions options = const AvatarOptions()]) => renderAvatarSvg(options);

/// Renders the SVG and returns it as a `data:image/svg+xml;utf8,` URI.
String renderAvatarDataUri([AvatarOptions options = const AvatarOptions()]) =>
    toSvgDataUri(renderAvatarSvg(options));

/// `renderAvatarDataUri` alias matching the cross-language spec.
String renderDataURI([AvatarOptions options = const AvatarOptions()]) => renderAvatarDataUri(options);

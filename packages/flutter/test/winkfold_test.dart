import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:winkfold/winkfold.dart' as wf;

Map<String, dynamic> _loadGoldens() {
  final raw = File('test/fixtures/goldens.json').readAsStringSync();
  return jsonDecode(raw) as Map<String, dynamic>;
}

wf.AvatarOptions _optionsFromInput(Map<String, dynamic> input) {
  final colors = input['colors'];
  return wf.AvatarOptions(
    name: input['name'] as String?,
    variant: input['variant'] as String?,
    avatar: input['avatar'] as String?,
    colors: colors is List ? colors.cast<String>() : colors as String?,
    shape: input['shape'] as String?,
    square: input['square'] as bool?,
    background: input['background'] as String?,
    size: input['size'],
    title: input['title'],
    idPrefix: input['idPrefix'] as String?,
  );
}

String _hex32(int value) => '0x${value.toRadixString(16).padLeft(8, '0')}';

void main() {
  final goldens = _loadGoldens();
  final vectors = (goldens['vectors'] as List).cast<Map<String, dynamic>>();
  final catalog = (goldens['catalog'] as List).cast<Map<String, dynamic>>();

  group('hashSeed', () {
    test('matches the normative FNV-1a vectors', () {
      expect(wf.hashSeed(''), 2166136261);
      expect(wf.hashSeed('a'), 3826002220);
      expect(wf.hashSeed('Ada'), 2596513115);
      expect(wf.hashSeed('Winkfold'), 1246817621);
      expect(wf.hashSeed('Ada 🚀 Lovelace'), 3248618455);
    });
  });

  group('palette helpers', () {
    test('matches the TS snapshot of the nine palettes', () {
      final expected = (goldens['palettes'] as Map).cast<String, dynamic>();
      expect(wf.palettes.keys.toList(), expected.keys.toList());
      for (final name in expected.keys) {
        expect(wf.palettes[name], (expected[name] as List).cast<String>());
      }
    });

    test('normalizeColor', () {
      expect(wf.normalizeColor('#abc'), '#AABBCC');
      expect(wf.normalizeColor('#aabbcc'), '#AABBCC');
      expect(wf.normalizeColor('#AABBCC'), '#AABBCC');
      expect(wf.normalizeColor('#12345678'), '#12345678');
      expect(wf.normalizeColor('red'), 'red');
      expect(wf.normalizeColor('  #abc  '), '#AABBCC');
    });

    test('contrast helpers', () {
      expect(wf.pickContrastInk('#FFFFFF'), '#22204F');
      expect(wf.pickContrastInk('#000000'), '#FAF9F5');
      expect(wf.pickStampInk('#334155'), '#FAFAFA');
      expect(wf.pickStampInk('#F7A072'), '#141418');
      expect(wf.tintColor('#123456', 0.5), '#899AAB');
      expect(wf.tintColor('red', 0.82), 'color-mix(in srgb, red 18%, #ffffff)');
      expect(wf.silhouetteInk('#689E44'), '#43652C');
      expect(wf.silhouetteRim('#689E44'), '#356943');
    });

    test('solveStampHalftone worked checks', () {
      final dark = wf.solveStampHalftone('#334155');
      expect(dark.shadeFill, '#FFFFFF');
      expect(dark.peakAlpha, [0.03, 0.05, 0.071]);
      final light = wf.solveStampHalftone('#F7A072');
      expect(light.shadeFill, '#100E18');
      expect(light.peakAlpha, [0.079, 0.127, 0.18]);
    });
  });

  group('golden vectors (${vectors.length})', () {
    for (final vector in vectors) {
      final key = vector['key'] as String;
      final input = (vector['input'] as Map).cast<String, dynamic>();
      final expected = (vector['expected'] as Map).cast<String, dynamic>();

      test('$key — Tier A', () {
        final options = _optionsFromInput(input);
        final resolved = wf.resolveAvatar(options);
        final seedHash = wf.hashSeed(resolved.seed);
        expect(resolved.seed, expected['seed'], reason: 'seed');
        expect(seedHash, expected['seedHash'], reason: 'seedHash');
        expect(_hex32(seedHash), expected['seedHashHex'], reason: 'seedHashHex');
        expect(resolved.pack, expected['pack'], reason: 'pack');
        expect(resolved.id, expected['avatarId'], reason: 'avatarId');
        expect(resolved.slug, expected['slug'], reason: 'slug');
        expect(resolved.name, expected['name'], reason: 'name');
        final catalogIndex = catalog.indexWhere((e) => e['id'] == resolved.id);
        expect(catalogIndex, expected['catalogIndex'], reason: 'catalogIndex');
        expect(resolved.shape, expected['shape'], reason: 'shape');
        expect(resolved.viewBox, expected['viewBox'], reason: 'viewBox');
        expect(resolved.color, expected['color'], reason: 'color');
        expect(resolved.inkColor, expected['inkColor'], reason: 'inkColor');
        expect(resolved.backdropColor, expected['backdropColor'], reason: 'backdropColor');
        expect(resolved.frameHash, expected['frameHash'], reason: 'frameHash');
        expect(_hex32(resolved.frameHash), expected['frameHashHex'], reason: 'frameHashHex');
        expect(resolved.idPrefix, expected['idPrefix'], reason: 'idPrefix');
      });

      test('$key — Tier B SVG byte parity', () {
        final options = _optionsFromInput(input);
        final size = input['size'] ?? 64;
        final svg = wf.renderAvatarSvg(options.copyWith(
          motion: 'off',
          embedStyles: false,
          size: size,
          idPrefix: options.idPrefix,
        ));
        expect(svg, expected['svg']);
      });
    }
  });

  test('fullDefaultSvg — CSS-embedded default render', () {
    final full = (goldens['fullDefaultSvg'] as Map).cast<String, dynamic>();
    final input = (full['input'] as Map).cast<String, dynamic>();
    final options = wf.AvatarOptions(
      name: input['name'] as String?,
      variant: input['variant'] as String?,
      size: input['size'],
    );
    final resolved = wf.resolveAvatar(options);
    expect(resolved.id, full['avatarId']);
    expect(resolved.color, full['color']);
    expect(wf.renderAvatarSvg(options), full['svg']);
  });

  test('catalog snapshot matches all 183 compiled avatars', () {
    expect(wf.catalog.length, (goldens['algorithm'] as Map)['catalogCount']);
    expect(wf.catalog.length, 183);
    expect(catalog.length, 183);
    for (var i = 0; i < catalog.length; i++) {
      final expected = catalog[i];
      final actual = wf.catalog[i];
      expect(actual.id, expected['id'], reason: 'catalog[$i].id');
      expect(actual.pack, expected['pack'], reason: 'catalog[$i].pack');
      expect(actual.slug, expected['slug'], reason: 'catalog[$i].slug');
      expect(actual.name, expected['name'], reason: 'catalog[$i].name');
      expect(actual.viewBox, expected['viewBox'], reason: 'catalog[$i].viewBox');
      expect(actual.defaultBg, expected['defaultBg'], reason: 'catalog[$i].defaultBg');
      expect(actual.defaultInk, expected['defaultInk'], reason: 'catalog[$i].defaultInk');
      expect((expected as Map)['index'], i);
    }
  });

  test('every catalog avatar renders in every shape and with a palette', () {
    for (final av in wf.catalog) {
      for (final shape in ['auto', 'circle', 'squircle', 'square']) {
        final svg = wf.renderAvatarSvg(wf.AvatarOptions(
          avatar: av.id,
          shape: shape,
          size: 64,
        ));
        expect(svg.startsWith('<svg '), isTrue, reason: '${av.id} $shape');
        expect(svg.endsWith('</svg>'), isTrue, reason: '${av.id} $shape');
        expect(svg.contains('data-wf-id="${av.id}"'), isTrue);
      }
      final colored = wf.renderAvatarSvg(wf.AvatarOptions(
        avatar: av.id,
        colors: 'vivid',
        background: '#101010',
        interactive: true,
        motion: 'hover',
      ));
      expect(colored, contains('data-wf-interactive="true"'));
    }
  });

  test('profile reactions embed the profile reaction CSS', () {
    final svg = wf.renderAvatarSvg(const wf.AvatarOptions(
      name: 'Ada',
      avatar: 'profiles/copper-side-part',
      reaction: 'delight',
      size: 64,
    ));
    expect(svg, contains('data-pa-reaction="delight"'));
    expect(svg, contains(wf.compiledArt.profilesReactionCss));
  });

  test('title string, nonce and data URI support', () {
    final svg = wf.renderAvatarSvg(const wf.AvatarOptions(
      name: 'Ada',
      title: 'Avatar <1> & "2"',
      nonce: 'abc',
      size: 32,
    ));
    expect(svg, contains('role="img" aria-label="Avatar &lt;1&gt; &amp; &quot;2&quot;"'));
    expect(svg, contains('<title>Avatar &lt;1&gt; &amp; &quot;2&quot;</title>'));
    expect(svg, contains('<style nonce="abc">'));
    final uri = wf.renderAvatarDataUri(const wf.AvatarOptions(name: 'Ada'));
    expect(uri.startsWith('data:image/svg+xml;utf8,'), isTrue);
    expect(uri, isNot(contains(' ')));
    expect(uri, contains('%3Csvg'));
  });
}

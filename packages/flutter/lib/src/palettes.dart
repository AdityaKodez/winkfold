import 'dart:math' as math;

import 'js.dart';

abstract final class Palettes {
  static const List<String> sunny = ['#F2B562', '#EE774D', '#F4D35E', '#F7A072', '#E88D67', '#E6B89C'];
  static const List<String> vivid = ['#108DFB', '#743FE5', '#00D85A', '#FF6A00', '#FA167F', '#F5B700', '#00C2D1'];
  static const List<String> pastel = ['#FFD6A5', '#CAFFBF', '#9BF6FF', '#BDB2FF', '#FFC6FF', '#FDFFB6', '#FFADAD'];
  static const List<String> editorial = ['#E6CCB2', '#DDB892', '#B08968', '#A3B18A', '#93A8AC', '#D4A373', '#CB997E'];
  static const List<String> ocean = ['#0077B6', '#00B4D8', '#48CAE4', '#90E0EF', '#023E8A', '#2EC4B6'];
  static const List<String> candy = ['#FF5D8F', '#FF97B7', '#A06CD5', '#62B6CB', '#F9C74F', '#F9844A'];
  static const List<String> earth = ['#DDA15E', '#BC6C25', '#606C38', '#A3B18A', '#C9ADA7', '#9A8C98'];
  static const List<String> mono = ['#18181B', '#3F3F46', '#71717A', '#A1A1AA', '#D4D4D8', '#F4F4F5'];
  static const List<String> boring = ['#92A1C6', '#146A7C', '#F0AB3D', '#C271B4', '#C20D90'];
}

const Map<String, List<String>> palettes = {
  'sunny': Palettes.sunny,
  'vivid': Palettes.vivid,
  'pastel': Palettes.pastel,
  'editorial': Palettes.editorial,
  'ocean': Palettes.ocean,
  'candy': Palettes.candy,
  'earth': Palettes.earth,
  'mono': Palettes.mono,
  'boring': Palettes.boring,
};

final List<double> _srgbToLinear = List<double>.generate(256, (i) {
  final s = i / 255;
  return s <= 0.03928 ? s / 12.92 : math.pow((s + 0.055) / 1.055, 2.4).toDouble();
});

final RegExp _upperHex6 = RegExp(r'^#[0-9A-F]{6}$');

int _parseHexInt(String raw) {
  final value = raw.trim();
  final start = value.isNotEmpty && value.codeUnitAt(0) == 35 ? 1 : 0;
  final length = value.length - start;
  if (length != 3 && length != 6) return -1;
  var rgb = 0;
  for (var i = start; i < value.length; i++) {
    final c = value.codeUnitAt(i);
    final digit = c >= 48 && c <= 57
        ? c - 48
        : c >= 65 && c <= 70
            ? c - 55
            : c >= 97 && c <= 102
                ? c - 87
                : -1;
    if (digit < 0) return -1;
    rgb = length == 3 ? ((rgb << 8) | (digit * 17)) : ((rgb << 4) | digit);
  }
  return rgb;
}

String normalizeColor(String raw) {
  final value = raw.trim();
  if (_upperHex6.hasMatch(value)) return value;
  final rgb = _parseHexInt(value);
  return rgb < 0 ? value : '#${rgb.toRadixString(16).padLeft(6, '0').toUpperCase()}';
}

List<int>? parseHexRgb(String color) {
  final rgb = _parseHexInt(color);
  if (rgb < 0) return null;
  return [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
}

double? relativeLuminance(String color) {
  final rgb = _parseHexInt(color);
  if (rgb < 0) return null;
  return 0.2126 * _srgbToLinear[(rgb >> 16) & 255] +
      0.7152 * _srgbToLinear[(rgb >> 8) & 255] +
      0.0722 * _srgbToLinear[rgb & 255];
}

String pickContrastInk(String bgColor, [String darkInk = '#22204F', String lightInk = '#FAF9F5']) {
  final lum = relativeLuminance(bgColor);
  return lum != null && lum < 0.22 ? lightInk : darkInk;
}

final double _stampLumDark = relativeLuminance('#141418') ?? 0.007;
final double _stampLumLight = relativeLuminance('#FAFAFA') ?? 0.956;

double _contrastRatio(double l1, double l2) =>
    (math.max(l1, l2) + 0.05) / (math.min(l1, l2) + 0.05);

String pickStampInk(String bgColor, [String darkInk = '#141418', String lightInk = '#FAFAFA']) {
  final bgLum = relativeLuminance(bgColor);
  if (bgLum == null) return darkInk;
  final crDark = _contrastRatio(bgLum, _stampLumDark);
  final crLight = _contrastRatio(bgLum, _stampLumLight);
  final best = math.max(crDark, crLight);
  if (best >= 4.5) return crLight >= crDark ? lightInk : darkInk;
  final crBlack = _contrastRatio(bgLum, 0);
  final crWhite = _contrastRatio(bgLum, 1);
  return crWhite >= crBlack ? '#FFFFFF' : '#000000';
}

class StampHalftone {
  const StampHalftone(this.shadeFill, this.peakAlpha);
  final String shadeFill;
  final List<double> peakAlpha;
}

StampHalftone solveStampHalftone(String bgColor) {
  final rgb = parseHexRgb(bgColor);
  final bgLum = relativeLuminance(bgColor);
  if (rgb == null || bgLum == null) {
    return const StampHalftone('#100E18', [0.08, 0.14, 0.22]);
  }

  const cross = 0.065;
  const halfBand = 0.025;
  final dist = (bgLum - cross).abs();
  final taper = dist >= halfBand ? 1.0 : dist / halfBand;
  final useLift = bgLum < cross;
  final targetR = useLift ? 255 : 16;
  final targetG = useLift ? 255 : 14;
  final targetB = useLift ? 255 : 24;
  final br = rgb[0], bg = rgb[1], bb = rgb[2];

  double solveAlpha(double targetRatio) {
    final effRatio = 1 + (targetRatio - 1) * taper;
    if (effRatio <= 1.01) return 0;
    var lo = 0.03;
    var hi = 0.78;
    for (var i = 0; i < 10; i++) {
      final mid = (lo + hi) / 2;
      final mr = jsRound(br * (1 - mid) + targetR * mid);
      final mg = jsRound(bg * (1 - mid) + targetG * mid);
      final mb = jsRound(bb * (1 - mid) + targetB * mid);
      final mLum = 0.2126 * _srgbToLinear[mr] +
          0.7152 * _srgbToLinear[mg] +
          0.0722 * _srgbToLinear[mb];
      if (_contrastRatio(bgLum, mLum) < effRatio) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return math.min(1.0, double.parse(((lo + hi) / 2).toStringAsFixed(3)));
  }

  return StampHalftone(
    useLift ? '#FFFFFF' : '#100E18',
    [solveAlpha(1.16), solveAlpha(1.28), solveAlpha(1.42)],
  );
}

String tintColor(String color, [double whiteRatio = 0.82]) {
  final rgb = _parseHexInt(color);
  if (rgb < 0) {
    return 'color-mix(in srgb, $color ${jsRound((1 - whiteRatio) * 100)}%, #ffffff)';
  }
  String mix(int c) =>
      math.max(0, math.min(255, jsRound(c * (1 - whiteRatio) + 255 * whiteRatio)))
          .toRadixString(16)
          .padLeft(2, '0');
  return '#${mix((rgb >> 16) & 255)}${mix((rgb >> 8) & 255)}${mix(rgb & 255)}'.toUpperCase();
}

const Map<String, String> _silhouetteRims = {
  '#FA8815': '#D45113',
  '#C93420': '#942039',
  '#A61040': '#6C1136',
  '#689E44': '#356943',
  '#DD487A': '#A3235B',
  '#4486AB': '#285579',
};

String _shadeRgb(List<int> rgb, double factor) {
  return '#${rgb.map((c) => jsRound(c * factor).toRadixString(16).padLeft(2, '0')).join()}'.toUpperCase();
}

String silhouetteInk(String color) {
  final rgb = parseHexRgb(color);
  if (rgb == null) return '#27233D';
  if ((relativeLuminance(color) ?? 0) < 0.16) return tintColor(color, 0.38);
  return _shadeRgb(rgb, 0.64);
}

String? silhouetteRim(String ink) {
  final original = _silhouetteRims[ink];
  if (original != null) return original;
  final rgb = parseHexRgb(ink);
  if (rgb == null) return null;
  return (relativeLuminance(ink) ?? 0) < 0.02 ? tintColor(ink, 0.2) : _shadeRgb(rgb, 0.64);
}

List<String>? resolvePalette(Object? colors) {
  if (colors == null) return null;
  if (colors is String) {
    if (colors.isEmpty) return null;
    return palettes[colors];
  }
  if (colors is Iterable) {
    final cleaned = colors.map((c) => normalizeColor(c.toString())).where((c) => c.isNotEmpty).toList();
    return cleaned.isEmpty ? null : cleaned;
  }
  return null;
}

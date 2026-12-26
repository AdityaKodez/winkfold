import 'dart:convert';
import 'dart:math' as math;

import 'art.dart';
import 'hash.dart';
import 'js.dart';
import 'palettes.dart';

class AvatarOptions {
  const AvatarOptions({
    this.name,
    this.variant,
    this.avatar,
    this.colors,
    this.shape,
    this.square,
    this.background,
    this.size,
    this.title,
    this.idPrefix,
    this.motion = 'auto',
    this.interactive = false,
    this.reaction,
    this.embedStyles = true,
    this.nonce,
  });

  final String? name;
  final String? variant;
  final String? avatar;
  final Object? colors;
  final String? shape;
  final bool? square;
  final String? background;
  final Object? size;
  final Object? title;
  final String? idPrefix;
  final String motion;
  final bool interactive;
  final String? reaction;
  final bool embedStyles;
  final String? nonce;

  AvatarOptions copyWith({
    String? name,
    String? variant,
    String? avatar,
    Object? colors,
    String? shape,
    bool? square,
    String? background,
    Object? size,
    Object? title,
    String? idPrefix,
    String? motion,
    bool? interactive,
    String? reaction,
    bool? embedStyles,
    String? nonce,
  }) {
    return AvatarOptions(
      name: name ?? this.name,
      variant: variant ?? this.variant,
      avatar: avatar ?? this.avatar,
      colors: colors ?? this.colors,
      shape: shape ?? this.shape,
      square: square ?? this.square,
      background: background ?? this.background,
      size: size ?? this.size,
      title: title ?? this.title,
      idPrefix: idPrefix ?? this.idPrefix,
      motion: motion ?? this.motion,
      interactive: interactive ?? this.interactive,
      reaction: reaction ?? this.reaction,
      embedStyles: embedStyles ?? this.embedStyles,
      nonce: nonce ?? this.nonce,
    );
  }
}

class ResolvedAvatar {
  ResolvedAvatar({
    required this.id,
    required this.slug,
    required this.pack,
    required this.name,
    required this.seed,
    required this.shape,
    required this.viewBox,
    required this.color,
    required this.inkColor,
    required this.backdropColor,
    required this.frameHash,
    required this.idPrefix,
    required this.item,
  });

  final String id;
  final String slug;
  final String pack;
  final String name;
  final String seed;
  final String shape;
  final String viewBox;
  final String color;
  final String? inkColor;
  final String? backdropColor;
  final int frameHash;
  final String idPrefix;
  final CompiledAvatar item;
}

class BuiltAvatarSvg {
  BuiltAvatarSvg({
    required this.resolved,
    required this.viewBox,
    required this.rootClass,
    required this.dataAttributes,
    required this.css,
    required this.innerMarkup,
    required this.titleText,
  });

  final ResolvedAvatar resolved;
  final String viewBox;
  final String? rootClass;
  final Map<String, String> dataAttributes;
  final String css;
  final String innerMarkup;
  final String? titleText;
}

final RegExp _safeColorRe = RegExp(
  r'''^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\([^<>;"']+\)|[a-zA-Z]{3,24})$''',
);
final RegExp _xmlInvalidRe = RegExp('[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]');
final RegExp _xmlEscapeRe = RegExp(r'''[&<>"'\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]''');
const Map<String, String> _xmlEntities = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
final RegExp _idUnsafeRe = RegExp(r'[^a-zA-Z0-9_-]');

String? sanitizeCssColor(String? color) {
  if (color == null || color.isEmpty) return null;
  final n = normalizeColor(color);
  return _safeColorRe.hasMatch(n) ? n : null;
}

String stripXmlInvalid(String value) => value.replaceAll(_xmlInvalidRe, '');

String escapeXml(String value) {
  return value.replaceAllMapped(_xmlEscapeRe, (m) {
    final ch = m[0]!;
    return _xmlEntities[ch] ?? '';
  });
}

String resolveShape(String? shape, bool? square) {
  if (shape != null) return shape;
  if (square == true) return 'square';
  if (square == false) return 'circle';
  return 'auto';
}

bool _isDefaultPack(String pack) => pack == 'doodles' || pack == 'blocks' || pack == 'profiles';
bool _usesTilt(String pack) => pack == 'pixels' || pack == 'blots' || pack == 'bauhaus';

class _PoolIndex {
  _PoolIndex(this.byId, this.byVariant);
  final Map<String, CompiledAvatar> byId;
  final Map<String, List<CompiledAvatar>> byVariant;
}

final Map<List<CompiledAvatar>, _PoolIndex> _poolIndexCache = Map.identity();

_PoolIndex _getPoolIndex(List<CompiledAvatar> pool) {
  final cached = _poolIndexCache[pool];
  if (cached != null) return cached;
  final byId = <String, CompiledAvatar>{};
  final buckets = <String, List<CompiledAvatar>>{};
  final defaults = <CompiledAvatar>[];
  for (final entry in pool) {
    final slug = entry.slug.toLowerCase();
    byId[entry.id.toLowerCase()] = entry;
    byId.putIfAbsent(slug, () => entry);
    buckets.putIfAbsent(entry.pack, () => <CompiledAvatar>[]).add(entry);
    if (_isDefaultPack(entry.pack)) defaults.add(entry);
  }
  final variants = Map<String, List<CompiledAvatar>>.from(buckets);
  variants['all'] = defaults.isNotEmpty ? defaults : pool;
  final index = _PoolIndex(byId, variants);
  _poolIndexCache[pool] = index;
  return index;
}

int _frameHashFor(CompiledAvatar item, String seed, String shape, String color) {
  final face = hashField(hashSeed(item.id), seed);
  return hashField(hashField(face, shape), color);
}

String _baseToken(CompiledAvatar item, String seed, String shape, String color, String? idPrefix) {
  if (idPrefix != null && idPrefix.isNotEmpty) return idPrefix.replaceAll(_idUnsafeRe, '');
  return 'wf-${_frameHashFor(item, seed, shape, color).toRadixString(36)}';
}

ResolvedAvatar resolveFromPool(
  List<CompiledAvatar> pool, [
  AvatarOptions options = const AvatarOptions(),
]) {
  if (pool.isEmpty) throw StateError('Winkfold avatar pool is empty.');
  final index = _getPoolIndex(pool);
  final seed = (options.name?.trim().isNotEmpty ?? false) ? options.name!.trim() : 'Winkfold';
  final shape = resolveShape(options.shape, options.square);

  CompiledAvatar? item;
  final avatar = options.avatar;
  if (avatar != null && avatar.isNotEmpty) {
    final q = avatar.trim().toLowerCase();
    item = index.byId[q];
  }
  if (item == null) {
    final list = index.byVariant[options.variant ?? 'all'] ?? index.byVariant['all']!;
    item = list[hashSeed(seed) % list.length];
  }

  final palette = resolvePalette(options.colors);
  final paletteRaw = palette != null ? palette[hashSeed('$seed::wf-color') % palette.length] : null;
  final paletteColor = sanitizeCssColor(paletteRaw);
  final backdropColor = sanitizeCssColor(options.background);
  final planet = item.pack == 'planets';

  var color = paletteColor ?? item.defaultBg;
  String? inkColor = planet ? paletteColor : item.defaultInk;
  if (item.framedBody != null) {
    if (paletteColor != null) inkColor = silhouetteInk(color);
    if (shape != 'auto' && backdropColor != null) inkColor = backdropColor;
  } else if (item.pack == 'doodles') {
    inkColor = paletteColor != null
        ? pickContrastInk(paletteColor, item.defaultInk ?? '#22204F')
        : (item.defaultInk ?? '#22204F');
  } else if (item.pack == 'blots') {
    color = backdropColor ?? color;
    inkColor = pickContrastInk(color, '#000000', '#FFFFFF');
  } else if (item.pack == 'profiles' && paletteColor != null) {
    final lum = relativeLuminance(paletteColor);
    color = lum != null && lum < 0.16 ? tintColor(paletteColor, 0.42) : paletteColor;
  } else if (item.pack == 'bloom') {
    inkColor = paletteColor != null ? pickContrastInk(paletteColor, item.defaultInk ?? '#22204F') : null;
  } else if (item.pack == 'stamps') {
    inkColor = pickStampInk(color);
  } else if (item.pack == 'pixels') {
    inkColor = paletteColor != null
        ? pickContrastInk(paletteColor, item.defaultInk ?? '#221E28')
        : (item.defaultInk ?? '#221E28');
  }

  final viewBox = shape == 'auto'
      ? item.viewBox
      : item.pack == 'profiles'
          ? '8 8 104 104'
          : item.pack == 'bloom'
              ? '10 10 108 108'
              : item.viewBox;

  final fh = _frameHashFor(item, seed, shape, color);
  final token = _baseToken(item, seed, shape, color, options.idPrefix);

  return ResolvedAvatar(
    id: item.id,
    slug: item.slug,
    pack: item.pack,
    name: item.name,
    seed: seed,
    shape: shape,
    viewBox: viewBox,
    color: color,
    inkColor: inkColor,
    backdropColor: backdropColor,
    frameHash: fh,
    idPrefix: token,
    item: item,
  );
}

const String _centeredParts = '{R} [data-part]{transform-box:fill-box;transform-origin:center}';
const String _popKeyframeBlocks =
    '@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.06,.94)}70%{transform:scale(.98,1.03)}100%{transform:scale(1)}}';
const String _popKeyframeFace =
    '@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.07,.93)}70%{transform:scale(.97,1.03)}100%{transform:scale(1)}}';
const String _stampPressKeyframes =
    '@keyframes wf-st-press-open{0%,49%{opacity:0}50%,100%{opacity:1}}'
    '@keyframes wf-st-press-closed{0%,49%{opacity:1}50%,100%{opacity:0}}'
    '@keyframes wf-st-press-mouth{0%,20%{transform:translateY(0)}21%,57%{transform:translateY(4px)}58%,100%{transform:translateY(0)}}'
    '@keyframes wf-st-press-ink{0%{opacity:.6}22%{opacity:.9}50%{opacity:1}78%{opacity:.78}100%{opacity:.6}}';

String _packBaseRules(String pack) {
  switch (pack) {
    case 'doodles':
    case 'bloom':
    case 'stamps':
      return '{R} [data-part]{transform-box:fill-box}';
    case 'blots':
    case 'pixels':
    case 'bauhaus':
      return _centeredParts;
    case 'planets':
      return '';
    case 'blocks':
      return '{R} .m-el{transform-box:fill-box;transform-origin:center}';
    case 'profiles':
      return compiledArt.profilesBaseRules;
    default:
      return '';
  }
}

String _stampsInteractiveCss(String sel) =>
    '${sel}[data-wf-interactive="true"] [data-part="gaze"]{transform:translate(var(--wf-gx,0px),var(--wf-gy,0px));transition:transform 85ms steps(2,end)}'
    '@media (prefers-reduced-motion:no-preference){'
    '${sel}[data-wf-interactive="true"]:is(:hover,:focus-visible) [data-part="hover-lift"]{transform:translateY(-2px);transition:transform 100ms steps(1,end)}'
    '${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-eyes"]{animation:wf-st-press-open 280ms steps(1,end) both}'
    '${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-lids"]{animation:wf-st-press-closed 280ms steps(1,end) both}'
    '${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-mouth"]{animation:wf-st-press-mouth 280ms steps(1,end) both}'
    '${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="halftone"]{animation:wf-st-press-ink 280ms linear both}}';

String _blocksInteractiveCss(String sel) =>
    '${sel}[data-wf-interactive="true"] .pupil-track{transform:translate(var(--wf-eye-x,0px),var(--wf-eye-y,0px));transition:transform 160ms cubic-bezier(.23,1,.32,1)}'
    '${sel}[data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track{transition:transform 45ms linear}'
    '${sel}[data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track>*{animation-play-state:paused!important}'
    '${sel}[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}';

String _faceInteractiveCss(String sel, [bool tilt = false]) {
  final active = '$sel[data-wf-interactive="true"]${tilt ? ':not([data-wf-motion="off"])' : ''}';
  final rules =
      '$active [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}'
      '$active[data-wf-tracking="true"] [data-part="face"]{transition:transform 55ms linear}'
      '$active[data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}';
  return tilt ? '@media (prefers-reduced-motion:no-preference){$rules}' : rules;
}

String buildAvatarCss(
  CompiledAvatar item,
  String motion,
  bool interactive,
  String? reaction, [
  String? profileReactionCss,
]) {
  final hasReaction = reaction != null && reaction.isNotEmpty;
  final hasProfileCss = profileReactionCss != null && profileReactionCss.isNotEmpty;
  final rootSel = '[data-wf-id="${item.id}"]';
  final parts = <String>[];

  if (motion != 'off' || interactive || hasReaction) {
    parts.add(':where(svg$rootSel):focus{outline:none}');
    final base = '${_packBaseRules(item.pack)}${item.baseRules ?? ''}';
    if (base.isNotEmpty) parts.add(base.replaceAll('{R}', rootSel));
  }

  if (motion == 'always' || motion == 'auto' || motion == 'hover') {
    final hover = motion == 'hover' ? ':is(:hover,:focus-visible,[data-wf-active="true"])' : '';
    final rules =
        '${item.animRules.replaceAll('{S}', '$rootSel[data-wf-motion="$motion"]$hover')}${item.keyframes}';
    parts.add(motion == 'always' ? rules : '@media (prefers-reduced-motion:no-preference){$rules}');
  }

  if (interactive) {
    if (item.pack == 'blocks') {
      parts.add(_blocksInteractiveCss(rootSel) + _popKeyframeBlocks);
    } else if (item.pack == 'doodles' || item.pack == 'bloom') {
      parts.add(_faceInteractiveCss(rootSel) + _popKeyframeFace);
    } else if (item.pack == 'stamps') {
      parts.add(_stampsInteractiveCss(rootSel) + _stampPressKeyframes);
    } else if (_usesTilt(item.pack) && motion != 'off') {
      parts.add(_faceInteractiveCss(rootSel, true) + _popKeyframeBlocks);
    }
  }

  if (item.pack == 'profiles' && (interactive || hasReaction) && hasProfileCss) {
    parts.add(motion == 'always'
        ? profileReactionCss
        : '@media (prefers-reduced-motion:no-preference){$profileReactionCss}');
  }

  return parts.join('');
}

const List<String> _tokens = [
  'BLOB', 'BG', 'SKIN', 'INK', 'RX', 'CLIP', 'CLIP_SHAPE', 'ART_ID',
  'FRAMED_FILL', 'HALFTONE', 'CONTOUR', 'RIM', 'TINT',
];
final RegExp _tokenRe = RegExp(r'__(BLOB|BG|SKIN|INK|RX|CLIP|CLIP_SHAPE|ART_ID|FRAMED_FILL|HALFTONE|CONTOUR|RIM|TINT)__');

String _renderTemplate(String markup, List<String> values) {
  return markup.replaceAllMapped(_tokenRe, (m) {
    final idx = _tokens.indexOf(m[1]!);
    return values[idx];
  });
}

final RegExp _bloomStopRe = RegExp(
  r'stop-color="(#[0-9a-f]{6})"(?: stop-opacity="([\d.]+)")?',
  caseSensitive: false,
);

String _recolorBloomStops(String markup) {
  return markup.replaceAllMapped(_bloomStopRe, (m) {
    final original = m[1]!;
    final opacityRaw = m[2];
    final lightness = relativeLuminance(original) ?? 0.42;
    final opacity = opacityRaw == null ? 1.0 : num.parse(opacityRaw).toDouble();
    final stopOpacity = opacity * (0.12 + 0.35 * (lightness - 0.42).abs());
    final color = lightness >= 0.42 ? '#FFFFFF' : '#000000';
    return 'stop-color="$color" stop-opacity="${jsFixedNum(stopOpacity, 3)}"';
  });
}

final RegExp _headwearRe = RegExp(r'<g data-layer="headwear">[\s\S]*?<\/g>');
final RegExp _hairRe = RegExp(r'<g data-layer="hair">[\s\S]*?<\/g>');

String _bodyTemplate(ResolvedAvatar resolved, bool isBoxFramed) {
  final item = resolved.item;
  final shape = resolved.shape;
  final inkColor = resolved.inkColor;
  if (item.framedBody != null && shape != 'auto') return item.framedBody!;
  if (item.pack == 'bloom' && inkColor != null) return _recolorBloomStops(item.body);
  final framed = item.pack == 'profiles' && shape != 'auto';
  final hair = framed && isBoxFramed && item.framedHair != null && item.framedHair!.isNotEmpty;
  if (hair || (framed && item.hideHeadwearOnFramed)) {
    var body = item.body;
    if (item.hideHeadwearOnFramed) body = body.replaceFirst(_headwearRe, '');
    if (hair) body = body.replaceFirst(_hairRe, '<g data-layer="hair">${item.framedHair}</g>');
    return body;
  }
  return item.body;
}

String _buildStampAutoPath(bool isSmall) {
  const min = 4, max = 124;
  final ch = isSmall ? 4 : 3;
  final r = isSmall ? 7.2 : 6.0;
  final topX = isSmall ? [32, 64, 96] : [28, 52, 76, 100];
  final sideY = isSmall ? [44, 84] : [40, 64, 88];
  var d = 'M${min + ch} $min';
  for (final cx in topX) {
    d += 'L${jsFixedNum(cx - r, 1)} ${min}A${jsNum(r)} ${jsNum(r)} 0 0 0 ${jsFixedNum(cx + r, 1)} $min';
  }
  d += 'L${max - ch} ${min}L$max ${min + ch}';
  for (final cy in sideY) {
    d += 'L$max ${jsFixedNum(cy - r, 1)}A${jsNum(r)} ${jsNum(r)} 0 0 0 $max ${jsFixedNum(cy + r, 1)}';
  }
  d += 'L$max ${max - ch}L${max - ch} $max';
  for (var i = topX.length - 1; i >= 0; i--) {
    final cx = topX[i];
    d += 'L${jsFixedNum(cx + r, 1)} ${max}A${jsNum(r)} ${jsNum(r)} 0 0 0 ${jsFixedNum(cx - r, 1)} $max';
  }
  d += 'L${min + ch} ${max}L${min} ${max - ch}';
  for (var i = sideY.length - 1; i >= 0; i--) {
    final cy = sideY[i];
    d += 'L$min ${jsFixedNum(cy + r, 1)}A${jsNum(r)} ${jsNum(r)} 0 0 0 $min ${jsFixedNum(cy - r, 1)}';
  }
  return '${d}L$min ${min + ch}Z';
}

String _buildStampCirclePath(bool isSmall) {
  const cx = 64, cy = 64, R = 64;
  final rx = isSmall ? 7.8 : 6.4;
  final ry = isSmall ? 10.2 : 6.8;
  final dTheta = 2 * math.asin(rx / (2 * R));
  String pt(double ang) =>
      '${jsFixedNum(cx + R * math.cos(ang), 1)} ${jsFixedNum(cy + R * math.sin(ang), 1)}';
  final angles = [66, 90, 114].map((deg) => deg * math.pi / 180).toList();
  var d = 'M64 0';
  for (final a in angles) {
    d += 'A$R $R 0 0 1 ${pt(a - dTheta)}A${jsNum(rx)} ${jsNum(ry)} 0 0 0 ${pt(a + dTheta)}';
  }
  return '${d}A$R $R 0 0 1 64 0Z';
}

String _squirclePathD(double x, double y, double w, double h) {
  final rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
  String p(double u, double v, double c, double s) =>
      '${jsFixedNum(cx + (u * c - v * s) * rx, 1)} ${jsFixedNum(cy + (u * s + v * c) * ry, 1)}';
  var d = 'M${jsFixedNum(cx, 1)} ${jsFixedNum(y, 1)}';
  for (var i = 0; i < 4; i++) {
    final c = (((i + 1) & 1) * (1 - i)).toDouble();
    final s = ((i & 1) * (2 - i)).toDouble();
    d += 'C${p(0.438, -1, c, s)} ${p(0.682, -1, c, s)} ${p(0.841, -0.841, c, s)}'
        'C${p(1, -0.682, c, s)} ${p(1, -0.438, c, s)} ${p(1, 0, c, s)}';
  }
  return '${d}Z';
}

String _squirclePathEl(double x, double y, double w, double h, [String? fill]) =>
    '<path d="${_squirclePathD(x, y, w, h)}"${(fill != null && fill.isNotEmpty) ? ' fill="$fill"' : ''}/>';

String _buildStampBoxPath(bool isSmall) {
  final bxr = isSmall ? 7.8 : 6.4;
  final byr = isSmall ? 10.2 : 6.8;
  var d = 'M0 0H128V128';
  for (final bx in [88, 64, 40]) {
    d += 'L${jsFixedNum(bx + bxr, 1)} 128A${jsNum(bxr)} ${jsNum(byr)} 0 0 0 ${jsFixedNum(bx - bxr, 1)} 128';
  }
  return '${d}H0V0Z';
}

String _buildStampSquirclePath(bool small) {
  final w = small ? 7.8 : 6.4, h = small ? 10.2 : 6.8;
  String bite(int x, num y1, num y2) => '${jsNum(x + w)} ${jsNum(y1)}A${jsNum(w)} ${jsNum(h)} 0 0 0 ${jsNum(x - w)} ${jsNum(y2)}';
  final o = _squirclePathD(0, 0, 128, 128);
  final right = small ? 'C112.4 123.3 105.4 125.8 ' : 'C112.1 123.5 104.7 126 ';
  final left = small ? 'C22.6 125.8 15.6 123.3 10.2 117.8' : 'C23.3 126 15.9 123.5 10.2 117.8';
  return o.substring(0, 81) +
      right +
      '${bite(88, small ? 127 : 127.2, 127.9)}L${bite(64, 128, 128)}L${bite(40, 127.9, small ? 127 : 127.2)}' +
      left +
      o.substring(132);
}

final Map<String, String> _stampPaths = {
  'auto': _buildStampAutoPath(false),
  'auto24': _buildStampAutoPath(true),
  'circle': _buildStampCirclePath(false),
  'circle24': _buildStampCirclePath(true),
  'squircle': _buildStampSquirclePath(false),
  'squircle24': _buildStampSquirclePath(true),
  'square': _buildStampBoxPath(false),
  'square24': _buildStampBoxPath(true),
};

String _stampRow(double alpha, num y, num r, List<int> xs) {
  if (alpha <= 0) return '';
  var d = '';
  for (final x in xs) {
    final xr = x - r;
    d += 'M${jsNum(xr)} ${jsNum(y)}a${jsNum(r)} ${jsNum(r)} 0 1 0 ${jsNum(2 * r)} 0a${jsNum(r)} ${jsNum(r)} 0 1 0 ${jsNum(-2 * r)} 0';
  }
  return '<path d="$d" opacity="${jsNum(alpha)}"/>';
}

String buildStampHalftone(ResolvedAvatar resolved) {
  final color = resolved.color;
  final shape = resolved.shape;
  final solved = solveStampHalftone(color);
  final peakAlpha = solved.peakAlpha;
  final circle = shape == 'circle';
  final rows =
      _stampRow(peakAlpha[0], 94, 1.5, [94, 104]) +
      _stampRow(peakAlpha[1], 102, 2, circle ? [79, 89, 99] : [79, 89, 99, 109]) +
      _stampRow(peakAlpha[2], 110, 2.5, shape == 'auto' ? [74, 84, 94, 104] : circle ? [94] : [94, 104]);
  return rows.isNotEmpty ? '<g data-part="halftone" fill="${solved.shadeFill}" opacity="0.6">$rows</g>' : '';
}

String _frameElement(String shape, num size, [String? fill]) {
  if (shape == 'squircle') return _squirclePathEl(0, 0, size.toDouble(), size.toDouble(), fill);
  final r = size / 2;
  final frame = shape == 'square'
      ? '<rect width="${jsNum(size)}" height="${jsNum(size)}"'
      : '<circle cx="${jsNum(r)}" cy="${jsNum(r)}" r="${jsNum(r)}"';
  return frame + ((fill != null && fill.isNotEmpty) ? ' fill="$fill"/>' : '/>');
}

String _wrapClip(String id, String shapeEl, String inner) =>
    '<defs><clipPath id="$id">$shapeEl</clipPath></defs><g clip-path="url(#$id)">$inner</g>';

BuiltAvatarSvg buildAvatarSvg(
  List<CompiledAvatar> pool,
  AvatarOptions options, [
  String? profileReactionCss,
  bool embedStyles = true,
]) {
  final resolved = resolveFromPool(pool, options);
  final item = resolved.item;
  final shape = resolved.shape;
  final color = resolved.color;
  final inkColor = resolved.inkColor;
  final backdropColor = resolved.backdropColor;
  final motion = options.motion;
  final interactive = options.interactive;
  final reaction = item.pack == 'profiles' ? options.reaction : null;
  final isBoxFramed = shape == 'squircle' || shape == 'square';

  final baseToken = _baseToken(item, resolved.seed, shape, color, options.idPrefix);
  final uniqueToken = baseToken;
  final frameClipId = '$uniqueToken-frame';

  final blobMarkup = item.pack == 'doodles' && shape == 'auto' && item.blobPath != null
      ? '<path fill="$color" d="${item.blobPath}"/>'
      : '';

  var framedFill = isBoxFramed && item.framedFill != null ? item.framedFill! : '';
  var stampHalftone = '';
  var stampContour = '';
  var rimFill = '';
  var clipShape = item.defaultClip ?? '<circle cx="60" cy="60" r="52"/>';
  if (item.pack == 'planets') {
    clipShape = _frameElement(shape, 100);
  } else if (item.pack == 'profiles' && shape != 'auto') {
    final clipTopY = item.clipTopY;
    if (clipTopY != null) {
      if (isBoxFramed) {
        clipShape = '<rect x="8" y="${jsNum(clipTopY)}" width="104" height="${jsFixedNum(112 - clipTopY, 2)}"/>';
      }
    } else if (shape == 'squircle') {
      clipShape = _squirclePathEl(8, 8, 104, 104);
    } else if (shape == 'square') {
      clipShape = '<rect x="8" y="8" width="104" height="104"/>';
    }
  } else if (item.pack == 'bloom') {
    clipShape = shape == 'circle'
        ? '<circle cx="64" cy="64" r="54"/>'
        : shape == 'squircle'
            ? _squirclePathEl(10, 10, 108, 108)
            : shape == 'square'
                ? '<rect x="10" y="10" width="108" height="108"/>'
                : (item.defaultClip ?? '<circle cx="64" cy="64" r="54"/>');
  } else if (item.pack == 'pixels') {
    final head = item.pixelHead ?? const [24, 32, 112, 112, 80, 88, 56];
    final bx = head[0], by = head[1], bw = head[2], bh = head[3], cx = head[4], cy = head[5], r = head[6];
    framedFill = isBoxFramed
        ? '<rect x="${jsNum(bx)}" y="${jsNum(by + bh - 8)}" width="${jsNum(bw)}" height="8" fill="#000000" fill-opacity="0.14"/>'
        : (item.framedFill ?? '');
    clipShape = shape == 'circle'
        ? '<circle cx="${jsNum(cx)}" cy="${jsNum(cy)}" r="${jsNum(r)}"/>'
        : shape == 'squircle'
            ? _squirclePathEl(bx.toDouble(), by.toDouble(), bw.toDouble(), bh.toDouble())
            : shape == 'square'
                ? '<rect x="${jsNum(bx)}" y="${jsNum(by)}" width="${jsNum(bw)}" height="${jsNum(bh)}"/>'
                : (item.defaultClip ?? '<circle cx="${jsNum(cx)}" cy="${jsNum(cy)}" r="${jsNum(r)}"/>');
  } else if (item.framedBody != null && shape != 'auto') {
    clipShape = shape == 'circle'
        ? '<circle cx="49.4" cy="47.9" r="47.6"/>'
        : shape == 'squircle'
            ? _squirclePathEl(1.8, 0.3, 95.2, 95.2)
            : '<rect x="1.8" y="0.3" width="95.2" height="95.2"/>';
    final rim = silhouetteRim(inkColor ?? '#22204F');
    rimFill = rim != null ? 'fill="$rim"' : 'fill="#000000" opacity="0.36"';
  } else if (item.pack == 'stamps') {
    final sizeOpt = options.size;
    final isStampSmall = sizeOpt is num && sizeOpt <= 28;
    final pathKey = '$shape${isStampSmall ? '24' : ''}';
    clipShape = '<path id="$uniqueToken-s" d="${_stampPaths[pathKey]}"/>';
    if (!isStampSmall) stampHalftone = buildStampHalftone(resolved);
    final bgLum = relativeLuminance(color);
    if (bgLum != null && (bgLum > 0.78 || bgLum < 0.04)) {
      final stroke = inkColor ?? item.defaultInk ?? '#141418';
      stampContour =
          '<use href="#$uniqueToken-s" fill="none" stroke="$stroke" stroke-opacity="0.22" stroke-width="${isStampSmall ? 5 : 2}"/>';
    }
  }

  final body = _renderTemplate(_bodyTemplate(resolved, isBoxFramed), [
    blobMarkup,
    color,
    color,
    inkColor ?? item.defaultInk ?? '#22204F',
    shape == 'auto' ? '26' : '0',
    '$uniqueToken-head',
    clipShape,
    uniqueToken,
    framedFill,
    stampHalftone,
    stampContour,
    rimFill,
    inkColor != null ? 'url(#$uniqueToken-color)' : 'none',
  ]);

  var innerMarkup = body;
  if (item.pack == 'doodles') {
    if (shape == 'auto') {
      if (backdropColor != null) {
        innerMarkup = _frameElement(shape, 100, backdropColor) +
            '<g transform="translate(7 7) scale(0.86)">$body</g>';
      }
    } else {
      final shapeEl = _frameElement(shape, 100);
      innerMarkup = _wrapClip(
        frameClipId,
        shapeEl,
        '<rect x="0" y="0" width="100" height="100" fill="$color"/><g transform="translate(-5 -5) scale(1.1)">$body</g>',
      );
    }
  } else if (item.pack == 'blocks' && (shape == 'circle' || shape == 'squircle')) {
    innerMarkup = _wrapClip(frameClipId, _frameElement(shape, 200), body);
  } else if (item.pack == 'profiles') {
    if (shape == 'auto') {
      if (backdropColor != null) {
        innerMarkup = '<circle cx="60" cy="60" r="56" fill="$backdropColor"/>$body';
      }
    } else {
      final shapeEl = shape == 'circle'
          ? '<circle cx="60" cy="60" r="52"/>'
          : shape == 'squircle'
              ? _squirclePathEl(8, 8, 104, 104)
              : '<rect x="8" y="8" width="104" height="104"/>';
      final fill = backdropColor ?? item.topFill;
      innerMarkup = _wrapClip(
        frameClipId,
        shapeEl,
        '${(fill != null && fill.isNotEmpty) ? '<rect x="8" y="8" width="104" height="104" fill="$fill"/>' : ''}'
        '$body${item.framedOverlay ?? ''}',
      );
    }
  } else if (item.pack == 'bloom' && backdropColor != null) {
    innerMarkup = shape == 'auto'
        ? _frameElement(shape, 128, backdropColor) + body
        : _wrapClip(
            frameClipId,
            clipShape,
            '<rect x="10" y="10" width="108" height="108" fill="$backdropColor"/>$body',
          );
  } else if (item.pack == 'stamps' && backdropColor != null) {
    final stamp = _frameElement('square', 128, backdropColor) + body;
    innerMarkup = shape == 'auto'
        ? stamp
        : _wrapClip(frameClipId, _frameElement(shape, 128), stamp);
  } else if (item.pack == 'blots') {
    innerMarkup = _frameElement(shape, 100, color) + body;
  } else if (item.framedBody != null) {
    if (shape == 'auto') {
      if (backdropColor != null) {
        innerMarkup = _frameElement(shape, 100, backdropColor) +
            '<g transform="translate(10 10) scale(0.8)">$body</g>';
      }
    } else {
      innerMarkup = _wrapClip(frameClipId, _frameElement(shape, 100), body);
    }
  } else if (item.pack == 'pixels' && backdropColor != null) {
    innerMarkup = _frameElement(shape, 160, backdropColor) + body;
  }

  final dataAttributes = <String, String>{
    'data-wf-id': item.id,
    'data-wf-pack': item.pack,
    'data-wf-motion': motion,
    'data-wf-shape': shape,
  };
  if (interactive) dataAttributes['data-wf-interactive'] = 'true';
  if (reaction != null && reaction.isNotEmpty) dataAttributes['data-pa-reaction'] = reaction;

  String? titleText;
  if (options.title is String) {
    final t = stripXmlInvalid(options.title as String).trim();
    titleText = t.isNotEmpty ? t : null;
  } else if (options.title == true) {
    final t = stripXmlInvalid(options.name ?? '').trim();
    titleText = t.isNotEmpty ? t : item.name;
  }

  return BuiltAvatarSvg(
    resolved: resolved,
    viewBox: resolved.viewBox,
    rootClass: item.rootClass,
    dataAttributes: dataAttributes,
    css: embedStyles ? buildAvatarCss(item, motion, interactive, reaction, profileReactionCss) : '',
    innerMarkup: innerMarkup,
    titleText: titleText,
  );
}

String serializeBuiltSvg(BuiltAvatarSvg built, [Object? size = 40, String? nonce]) {
  final sizeAttr = size is num ? jsNum(size) : escapeXml((size ?? 40).toString());
  final title = built.titleText != null && built.titleText!.isNotEmpty ? escapeXml(built.titleText!) : '';
  final titleAttr = title.isNotEmpty ? ' role="img" aria-label="$title"' : ' aria-hidden="true"';
  final classAttr = built.rootClass != null && built.rootClass!.isNotEmpty ? ' class="${built.rootClass}"' : '';
  var dataStr = '';
  built.dataAttributes.forEach((k, v) {
    dataStr += ' $k="${escapeXml(v)}"';
  });
  final titleTag = title.isNotEmpty ? '<title>$title</title>' : '';
  final nonceAttr = nonce != null && nonce.isNotEmpty ? ' nonce="${escapeXml(nonce)}"' : '';
  final styleTag = built.css.isNotEmpty ? '<style$nonceAttr>${built.css}</style>' : '';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="${built.viewBox}" width="$sizeAttr" height="$sizeAttr" fill="none"$titleAttr$classAttr$dataStr>$titleTag$styleTag${built.innerMarkup}</svg>';
}

String renderSvgFromPool(
  List<CompiledAvatar> pool, [
  AvatarOptions options = const AvatarOptions(),
  String? profileReactionCss,
]) {
  return serializeBuiltSvg(
    buildAvatarSvg(pool, options, profileReactionCss, options.embedStyles),
    options.size,
    options.nonce,
  );
}

String toSvgDataUri(String svgMarkup) =>
    'data:image/svg+xml;utf8,${_encodeURIComponent(svgMarkup)}';

String _encodeURIComponent(String value) {
  final bytes = utf8.encode(value);
  final out = StringBuffer();
  for (final b in bytes) {
    final isUnreserved = (b >= 0x41 && b <= 0x5A) ||
        (b >= 0x61 && b <= 0x7A) ||
        (b >= 0x30 && b <= 0x39) ||
        b == 0x2D || b == 0x5F || b == 0x2E || b == 0x21 ||
        b == 0x7E || b == 0x2A || b == 0x27 || b == 0x28 || b == 0x29;
    if (isUnreserved) {
      out.writeCharCode(b);
    } else {
      out.write('%${b.toRadixString(16).padLeft(2, '0').toUpperCase()}');
    }
  }
  return out.toString();
}

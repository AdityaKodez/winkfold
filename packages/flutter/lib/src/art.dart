import 'dart:convert';

import 'compiled_art.g.dart';

class CompiledAvatar {
  CompiledAvatar({
    required this.id,
    required this.slug,
    required this.pack,
    required this.name,
    required this.viewBox,
    required this.defaultBg,
    required this.body,
    this.defaultInk,
    this.blobPath,
    this.defaultClip,
    this.rootClass,
    this.baseRules,
    this.animRules = '',
    this.keyframes = '',
    this.clipTopY,
    this.topFill,
    this.framedBody,
    this.framedFill,
    this.framedOverlay,
    this.framedHair,
    this.hideHeadwearOnFramed = false,
    this.pixelHead,
  });

  factory CompiledAvatar.fromJson(Map<String, dynamic> json) {
    final head = json['pixelHead'];
    return CompiledAvatar(
      id: json['id'] as String,
      slug: json['slug'] as String,
      pack: json['pack'] as String,
      name: json['name'] as String,
      viewBox: json['viewBox'] as String,
      defaultBg: json['defaultBg'] as String,
      defaultInk: json['defaultInk'] as String?,
      blobPath: json['blobPath'] as String?,
      defaultClip: json['defaultClip'] as String?,
      rootClass: json['rootClass'] as String?,
      baseRules: json['baseRules'] as String?,
      animRules: (json['animRules'] as String?) ?? '',
      keyframes: (json['keyframes'] as String?) ?? '',
      clipTopY: json['clipTopY'] as num?,
      topFill: json['topFill'] as String?,
      framedBody: json['framedBody'] as String?,
      framedFill: json['framedFill'] as String?,
      framedOverlay: json['framedOverlay'] as String?,
      framedHair: json['framedHair'] as String?,
      hideHeadwearOnFramed: json['hideHeadwearOnFramed'] == true,
      pixelHead: head is List ? head.map((v) => v as num).toList() : null,
      body: json['body'] as String,
    );
  }

  final String id;
  final String slug;
  final String pack;
  final String name;
  final String viewBox;
  final String defaultBg;
  final String? defaultInk;
  final String? blobPath;
  final String? defaultClip;
  final String? rootClass;
  final String? baseRules;
  final String animRules;
  final String keyframes;
  final num? clipTopY;
  final String? topFill;
  final String? framedBody;
  final String? framedFill;
  final String? framedOverlay;
  final String? framedHair;
  final bool hideHeadwearOnFramed;
  final List<num>? pixelHead;
  final String body;
}

class CompiledArtSet {
  CompiledArtSet({
    required this.source,
    required this.avatars,
    required this.profilesBaseRules,
    required this.profilesReactionCss,
  });

  final String source;
  final List<CompiledAvatar> avatars;
  final String profilesBaseRules;
  final String profilesReactionCss;
}

CompiledArtSet _decodeArt() {
  final json = jsonDecode(compiledArtJson) as Map<String, dynamic>;
  final avatars = (json['avatars'] as List)
      .map((e) => CompiledAvatar.fromJson(e as Map<String, dynamic>))
      .toList(growable: false);
  return CompiledArtSet(
    source: (json['source'] as String?) ?? '',
    avatars: avatars,
    profilesBaseRules: (json['profilesBaseRules'] as String?) ?? '',
    profilesReactionCss: (json['profilesReactionCss'] as String?) ?? '',
  );
}

final CompiledArtSet compiledArt = _decodeArt();

/// The 183 compiled avatars in catalog order (`ALL_AVATARS`).
List<CompiledAvatar> get allAvatars => compiledArt.avatars;

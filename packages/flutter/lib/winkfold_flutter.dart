import 'package:flutter/widgets.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'winkfold.dart';

export 'winkfold.dart';

/// Renders a Winkfold avatar as a Flutter widget.
///
/// The widget draws the same SVG string that [renderAvatarSvg] produces.
/// `flutter_svg` renders the still artwork; CSS motion that is embedded in the
/// markup (via `motion`) is not executed by `flutter_svg`, so this widget
/// offers a small native pop on tap/hover when [interactive] is true and
/// rebuilds on option changes.
class WinkfoldAvatar extends StatefulWidget {
  const WinkfoldAvatar(
    this.options, {
    super.key,
    this.width,
    this.height,
    this.semanticsLabel,
  });

  final AvatarOptions options;
  final double? width;
  final double? height;
  final String? semanticsLabel;

  @override
  State<WinkfoldAvatar> createState() => _WinkfoldAvatarState();
}

class _WinkfoldAvatarState extends State<WinkfoldAvatar> {
  bool _hovered = false;
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final options = widget.options;
    final svg = renderAvatarSvg(options);
    final resolved = resolveAvatar(options);
    final size = widget.width ?? widget.height ?? _sizeOrNull(options.size) ?? 40;
    final w = widget.width ?? size;
    final h = widget.height ?? size;
    final interactive = options.interactive;
    final scale = interactive ? (_pressed ? 0.92 : _hovered ? 1.04 : 1.0) : 1.0;

    Widget image = SvgPicture.string(
      svg,
      width: w,
      height: h,
      semanticsLabel: widget.semanticsLabel ?? widget.options.name ?? resolved.name,
    );

    if (interactive) {
      image = AnimatedScale(
        scale: scale,
        duration: const Duration(milliseconds: 140),
        curve: Curves.easeOut,
        child: image,
      );
      image = MouseRegion(
        cursor: SystemMouseCursors.click,
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() {
          _hovered = false;
          _pressed = false;
        }),
        child: GestureDetector(
          onTapDown: (_) => setState(() => _pressed = true),
          onTapUp: (_) => setState(() => _pressed = false),
          onTapCancel: () => setState(() => _pressed = false),
          child: image,
        ),
      );
    }

    return SizedBox(width: w, height: h, child: image);
  }

  static double? _sizeOrNull(Object? size) {
    if (size is num) return size.toDouble();
    if (size is String) return double.tryParse(size);
    return null;
  }
}

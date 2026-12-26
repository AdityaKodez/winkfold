import 'dart:ui' show PointerDeviceKind;

import 'package:flutter/widgets.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:winkfold/winkfold_flutter.dart';

void main() {
  testWidgets('WinkfoldAvatar renders the deterministic SVG', (tester) async {
    await tester.pumpWidget(
      const Directionality(
        textDirection: TextDirection.ltr,
        child: Center(
          child: WinkfoldAvatar(
            AvatarOptions(
              name: 'Ada',
              variant: 'doodles',
              shape: 'circle',
              size: 64,
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.byType(SvgPicture), findsOneWidget);
    final picture = tester.widget<SvgPicture>(find.byType(SvgPicture));
    const options = AvatarOptions(name: 'Ada', variant: 'doodles', shape: 'circle', size: 64);
    final svg = renderAvatarSvg(options);
    expect(picture.bytesLoader, SvgStringLoader(svg));
    expect(svg, contains('data-wf-id="doodles/beaming"'));
    expect(svg, isNot(contains('data-wf-season')));
  });

  testWidgets('interactive WinkfoldAvatar responds to pointer hover', (tester) async {
    await tester.pumpWidget(
      const Directionality(
        textDirection: TextDirection.ltr,
        child: Center(
          child: WinkfoldAvatar(
            AvatarOptions(
              name: 'Ada',
              avatar: 'blocks/bright-eyed',
              interactive: true,
              motion: 'off',
              size: 48,
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    final gesture = await tester.createGesture(kind: PointerDeviceKind.mouse);
    await gesture.addPointer(location: Offset.zero);
    await gesture.moveTo(tester.getCenter(find.byType(WinkfoldAvatar)));
    await tester.pump(const Duration(milliseconds: 200));
    expect(tester.takeException(), isNull);
    await gesture.removePointer();
  });
}

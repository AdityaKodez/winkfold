import 'package:flutter/widgets.dart';
import 'package:winkfold/winkfold_flutter.dart';

void main() => runApp(const Directionality(
      textDirection: TextDirection.ltr,
      child: WinkfoldExample(),
    ));

class WinkfoldExample extends StatelessWidget {
  const WinkfoldExample({super.key});

  @override
  Widget build(BuildContext context) {
    const names = ['Ada Lovelace', 'Grace Hopper', 'Linus', 'Maria', 'Zoë'];
    return ColoredBox(
      color: const Color(0xFFFAF9F5),
      child: Center(
        child: Wrap(
          spacing: 16,
          runSpacing: 16,
          children: [
            for (final name in names)
              WinkfoldAvatar(
                AvatarOptions(
                  name: name,
                  colors: 'vivid',
                  shape: 'squircle',
                  size: 64,
                  interactive: true,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

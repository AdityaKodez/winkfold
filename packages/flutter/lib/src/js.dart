/// Number formatting helpers matching JavaScript's `String(number)`,
/// `Math.round` and `+(number).toFixed(digits)` behaviour.
String jsNum(num n) {
  if (n is int) return n.toString();
  final d = n.toDouble();
  if (d.isNaN) return 'NaN';
  if (d.isInfinite) return d > 0 ? 'Infinity' : '-Infinity';
  if (d == 0) return '0';
  if (d == d.truncateToDouble() && d.abs() < 1e21) return d.toInt().toString();
  return d.toString();
}

int jsRound(num x) => (x.toDouble() + 0.5).floor();

String jsFixedNum(num n, int digits) => jsNum(double.parse(n.toStringAsFixed(digits)));

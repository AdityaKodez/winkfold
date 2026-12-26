const int fnvOffsetBasis = 2166136261;
const int fnvPrime = 16777619;

int _hashPart(String input, int hash) {
  var h = hash & 0xFFFFFFFF;
  for (final unit in input.codeUnits) {
    h ^= unit;
    h = (h * fnvPrime) & 0xFFFFFFFF;
  }
  return h;
}

/// FNV-1a over UTF-16 code units, matching `hashSeed` in `@winkfold/avatars`.
int hashSeed(String input) => _hashPart(input, fnvOffsetBasis);

/// Continues the FNV-1a hash across colon-separated fields.
int hashField(int hash, String field) {
  final seed = ((hash ^ 0x3A) * fnvPrime) & 0xFFFFFFFF;
  return _hashPart(field, seed);
}

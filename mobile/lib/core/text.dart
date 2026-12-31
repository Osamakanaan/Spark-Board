import 'dart:ui' show TextDirection;

/// Lower case, without Arabic marks, and with the letters people type interchangeably made equal.
String plain(String s) =>
    s.toLowerCase().replaceAll(RegExp('[\u064b-\u0652\u0640]'), '').replaceAll(RegExp('[أإآٱ]'), 'ا').replaceAll('ى', 'ي').replaceAll('ة', 'ه').trim();

/// Every word of [q] is somewhere in [texts].
bool matches(String q, List<String?> texts) {
  final hay = plain(texts.nonNulls.join(' '));
  return plain(q).split(RegExp(r'\s+')).where((w) => w.isNotEmpty).every(hay.contains);
}

/// The direction of the first letter that has one, so English inside Arabic keeps its own order.
TextDirection? directionOf(String s) {
  for (final c in s.runes) {
    if ((c >= 0x0590 && c <= 0x08ff) || (c >= 0xfb1d && c <= 0xfefc)) return TextDirection.rtl;
    if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || (c >= 0xc0 && c <= 0x24f)) return TextDirection.ltr;
  }
  return null;
}

/// Cents as dollars: $20, $20.50, $1,240.
String money(int cents) {
  final whole = (cents ~/ 100).toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+$)'), (_) => ',');
  return cents % 100 == 0 ? '\$$whole' : '\$$whole.${(cents % 100).toString().padLeft(2, '0')}';
}

String fileSize(int bytes) => bytes < 1024
    ? '$bytes B'
    : bytes < 1024 * 1024
    ? '${(bytes / 1024).round()} KB'
    : '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';

/// Keeps a name's own direction inside a sentence of the other one.
String isolate(String s) => '\u2068$s\u2069';

import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/models.dart';
import '../core/native.dart';
import '../core/text.dart';

/// These stay the same in every theme.
const late_ = Color(0xffee3d48);
const soon = Color(0xffe88a00);
const ok = Color(0xff17a067);
const blue = Color(0xff4f7df0);
const violet = Color(0xff8a63f0);

/// The solid colour of a category.
Color solid(Tone t) =>
    const [blue, Color(0xffe2508f), Color(0xff22b07a), Color(0xffff8a2a), violet, Color(0xff1fa7b8), Color(0xffe8b400), Color(0xff8a8a93)][t.index];

/// One side of a theme, light or dark. All of them are in themes.dart, which is written from the web app's colours.
class Pal extends ThemeExtension<Pal> {
  const Pal(this.look, this._c, {this.dark = false, this.flat = false});

  /// The theme's name: 'spark', 'classic', …
  final String look;
  final bool dark;

  /// Plain colours, without grain and washes: Classic, the look Spark Board started with.
  final bool flat;

  /// In the order of ROWS in scripts/themes.ts.
  final List<Color> _c;

  Color get frame => _c[0];
  Color get card => _c[1];
  Color get card2 => _c[2];
  Color get card3 => _c[3];
  Color get line => _c[4];
  Color get line2 => _c[5];
  Color get fg => _c[6];
  Color get fg2 => _c[7];
  Color get muted => _c[8];
  Color get faint => _c[9];

  /// The dark surfaces (the bar, the card with the closest deadline, the account card), and what is written on them.
  Color get side => _c[10];
  Color get side2 => _c[11];
  Color get side3 => _c[12];
  Color get sideFg2 => _c[13];
  Color get sideMuted => _c[14];

  /// The theme's own colour, and what is written on it.
  Color get accent => _c[15];
  Color get onAccent => _c[16];
  Color get accentSoft => _c[17];
  Color get accentInk => _c[18];

  /// The same on the dark surfaces, and on a patch of [fg].
  Color get sideAccent => _c[19];
  Color get sideOnAccent => _c[20];
  Color get fgAccent => _c[21];

  /// The light that lies on the big surfaces, and on the dark ones.
  Color get glow => _c[22];
  Color get sideGlow => _c[23];

  Color get lateSoft => _c[24];
  Color get lateInk => _c[25];
  Color get soonSoft => _c[26];
  Color get soonInk => _c[27];
  Color get okSoft => _c[28];
  Color get okInk => _c[29];

  /// A category's pastel background and the ink on it.
  Color soft(Tone t) => _c[30 + t.index * 2];
  Color ink(Tone t) => _c[31 + t.index * 2];

  /// The bar at the bottom.
  Color get bar => dark ? side2 : side;

  /// The corners of the white cards.
  double get corner => flat ? 18 : 20;

  @override
  Pal copyWith() => this;

  /// A theme changes at once, under a picture of the old one: see Reveal.
  @override
  Pal lerp(Pal? other, double t) => t < .5 ? this : other ?? this;
}

extension Look on BuildContext {
  Pal get pal => Theme.of(this).extension<Pal>()!;
  bool get rtl => Directionality.of(this) == TextDirection.rtl;

  /// The system asks for no movement.
  bool get still => MediaQuery.disableAnimationsOf(this);
}

final _themes = <(Pal, bool), ThemeData>{};

ThemeData themeOf(Pal p, bool ar) => _themes[(p, ar)] ??= _themeOf(p, ar);

ThemeData _themeOf(Pal p, bool ar) {
  return ThemeData(
    useMaterial3: true,
    brightness: p.dark ? Brightness.dark : Brightness.light,
    colorScheme: ColorScheme.fromSeed(
      seedColor: p.accent,
      brightness: p.dark ? Brightness.dark : Brightness.light,
      primary: p.accent,
      onPrimary: p.onAccent,
      surface: p.card,
      onSurface: p.fg,
    ),
    scaffoldBackgroundColor: p.frame,
    canvasColor: p.card,
    splashFactory: NoSplash.splashFactory,
    highlightColor: Colors.transparent,
    fontFamily: ar ? 'Thmanyah' : 'Inter',
    fontFamilyFallback: [ar ? 'Inter' : 'Thmanyah'],
    textSelectionTheme: TextSelectionThemeData(cursorColor: p.accent, selectionColor: p.accent.withValues(alpha: .28), selectionHandleColor: p.accent),
    extensions: [p],
  );
}

/// Clear bars above and below the app, with icons that can be read on it. Before Android 10 the app ends above the
/// lower bar, which then takes the page's colour; before Android 8 the icons on it are always white.
SystemUiOverlayStyle barsOf(Pal p) {
  final icons = p.dark ? Brightness.light : Brightness.dark;
  return SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    systemNavigationBarColor: switch (Native.version) {
      < 26 => Colors.black,
      < 29 => p.frame,
      _ => Colors.transparent,
    },
    systemNavigationBarContrastEnforced: false,
    statusBarIconBrightness: icons,
    systemNavigationBarIconBrightness: icons,
  );
}

/// One text style for everything. Leading is shared above and below the letters, as in a browser.
TextStyle style(BuildContext context, {double size = 15, int w = 400, Color? color, double height = 1.45, bool head = false, bool nums = true}) {
  final ar = context.rtl;
  return TextStyle(
    fontFamily: ar ? 'Thmanyah' : 'Inter',
    fontFamilyFallback: [ar ? 'Inter' : 'Thmanyah'],
    fontSize: size,
    // Headings are a step heavier in Arabic, where 500 looks thin, and tighter in English.
    fontWeight: FontWeight.values[((head && ar ? 600 : w) ~/ 100) - 1],
    letterSpacing: head && !ar ? size * -.025 : 0,
    height: height,
    leadingDistribution: TextLeadingDistribution.even,
    color: color ?? context.pal.fg,
    fontFeatures: nums ? const [FontFeature.tabularFigures()] : null,
    decoration: TextDecoration.none,
  );
}

/// A text in the app's type. [own]: written by people, so it follows its own language's direction but stays on
/// the page's side.
class Txt extends StatelessWidget {
  const Txt(
    this.text, {
    super.key,
    this.size = 15,
    this.w = 400,
    this.color,
    this.height = 1.45,
    this.lines,
    this.head = false,
    this.own = false,
    this.ltr = false,
    this.strike = false,
    this.center = false,
  });

  final String text;
  final double size, height;
  final int w;
  final int? lines;
  final Color? color;
  final bool head, own, ltr, strike, center;

  @override
  Widget build(BuildContext context) {
    var s = style(context, size: size, w: w, color: color, height: height, head: head);
    if (strike) s = s.copyWith(decoration: TextDecoration.lineThrough, decorationColor: context.pal.faint);
    final t = Text(
      text,
      style: s,
      maxLines: lines,
      softWrap: lines != 1,
      overflow: lines == null ? null : TextOverflow.ellipsis,
      textDirection: ltr ? TextDirection.ltr : (own ? directionOf(text) : null),
      textAlign: center
          ? TextAlign.center
          : own
          ? (context.rtl ? TextAlign.right : TextAlign.left)
          : null,
    );
    return head ? Semantics(header: true, child: t) : t;
  }
}

/// The fine grain that lies over the big surfaces, once for the whole app.
abstract final class Grain {
  static ui.ImageShader? shader;

  static Future<void> load() async {
    final data = await rootBundle.load('assets/grain.png');
    final codec = await ui.instantiateImageCodec(data.buffer.asUint8List());
    final image = (await codec.getNextFrame()).image;
    // 160 pixels shown on 107 points, as on the web.
    final k = 107 / image.width;
    shader = ui.ImageShader(image, TileMode.repeated, TileMode.repeated, Matrix4.diagonal3Values(k, k, 1).storage, filterQuality: FilterQuality.medium);
  }
}

/// A soft wash of colour. Radial: an oval of [size] (shares of the box, or points when over 10) around [at], where x
/// runs from the start side to the end side. Without [size]: straight down, from [from] to the bottom.
class Wash {
  const Wash(this.color, this.at, this.size, [this.stop = 1]) : from = 0, down = false, to = null;
  const Wash.down(this.color, {this.from = 0, this.to}) : at = Offset.zero, size = Size.zero, stop = 1, down = true;

  final Color color;
  final Color? to;
  final Offset at;
  final Size size;
  final double stop, from;
  final bool down;

  Paint paint(Size box, bool rtl) {
    if (down) {
      return Paint()
        ..shader = ui.Gradient.linear(Offset(0, box.height * from), Offset(0, box.height), [to == null ? color.withValues(alpha: 0) : color, to ?? color]);
    }
    final x = (rtl ? 1 - at.dx : at.dx) * box.width, y = at.dy * box.height;
    final rx = size.width * box.width, ry = size.height > 10 ? size.height : size.height * box.height;
    final m = Matrix4.identity()
      ..translateByDouble(x, y, 0, 1)
      ..scaleByDouble(rx, ry, 1, 1);
    return Paint()..shader = ui.Gradient.radial(Offset.zero, 1, [color, color.withValues(alpha: 0)], [0, stop], TileMode.clamp, m.storage);
  }
}

/// A big surface: its colour, a very light wash, and grain. In a flat theme only its colour.
class Surface extends StatelessWidget {
  const Surface({super.key, required this.color, this.wash = const [], this.radius = 20, this.grain = true, this.padding, this.child});

  final Color color;
  final List<Wash> wash;
  final double radius;
  final bool grain;
  final EdgeInsetsGeometry? padding;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final flat = context.pal.flat;
    return CustomPaint(
      painter: _SurfacePainter(color, flat ? const [] : wash, radius, grain && !flat, context.rtl),
      child: padding == null ? child : Padding(padding: padding!, child: child),
    );
  }
}

void paintSurface(Canvas canvas, Rect at, Color color, List<Wash> wash, {required double radius, required bool grain, bool rtl = false}) {
  final box = RRect.fromRectAndRadius(Offset.zero & at.size, Radius.circular(radius));
  canvas
    ..save()
    ..translate(at.left, at.top)
    ..drawRRect(box, Paint()..color = color);
  for (final w in wash) {
    canvas.drawRRect(box, w.paint(at.size, rtl));
  }
  if (grain && Grain.shader != null) canvas.drawRRect(box, Paint()..shader = Grain.shader);
  canvas.restore();
}

class _SurfacePainter extends CustomPainter {
  _SurfacePainter(this.color, this.wash, this.radius, this.grain, this.rtl);
  final Color color;
  final List<Wash> wash;
  final double radius;
  final bool grain, rtl;

  @override
  void paint(Canvas canvas, Size size) => paintSurface(canvas, Offset.zero & size, color, wash, radius: radius, grain: grain, rtl: rtl);

  @override
  bool shouldRepaint(_SurfacePainter old) =>
      old.color != color ||
      old.radius != radius ||
      old.grain != grain ||
      old.rtl != rtl ||
      old.wash.length != wash.length ||
      (wash.isNotEmpty && old.wash.first.color != wash.first.color);
}

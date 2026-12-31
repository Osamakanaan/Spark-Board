import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/models.dart';
import '../core/native.dart';
import '../core/text.dart';

/// The colours of the web app (src/styles.css, "tokens"). These stay the same in light and dark.
const accent = Color(0xffff7a1a);
const late_ = Color(0xffee3d48);
const soon = Color(0xffe88a00);
const ok = Color(0xff17a067);
const blue = Color(0xff4f7df0);
const violet = Color(0xff8a63f0);

/// The solid colour of a category.
Color solid(Tone t) =>
    const [blue, Color(0xffe2508f), Color(0xff22b07a), Color(0xffff8a2a), violet, Color(0xff1fa7b8), Color(0xffe8b400), Color(0xff8a8a93)][t.index];

/// The colours that change between light and dark.
class Pal extends ThemeExtension<Pal> {
  const Pal._(this.dark, this._c);

  final bool dark;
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
  Color get side => _c[10];
  Color get side2 => _c[11];
  Color get side3 => _c[12];
  Color get accentSoft => _c[13];
  Color get accentInk => _c[14];
  Color get lateSoft => _c[15];
  Color get lateInk => _c[16];
  Color get soonSoft => _c[17];
  Color get soonInk => _c[18];
  Color get okSoft => _c[19];
  Color get okInk => _c[20];

  /// The bar at the bottom, and its buttons.
  Color get bar => _c[21];
  Color get bar2 => _c[22];

  /// A category's pastel background and the ink on it.
  Color soft(Tone t) => _c[23 + t.index * 2];
  Color ink(Tone t) => _c[24 + t.index * 2];

  // The same on both: the charcoal card is dark either way.
  static const sideFg2 = Color(0xffd9d9de), sideMuted = Color(0xff9b9ba5);

  static const light = Pal._(false, [
    Color(0xfff5f5f6),
    Color(0xffffffff),
    Color(0xfff2f2f4),
    Color(0xffe9e9ed),
    Color(0xffe8e8eb),
    Color(0xffd8d8de), //
    Color(0xff141416),
    Color(0xff3d3d44),
    Color(0xff6e6e78),
    Color(0xffa9a9b3), //
    Color(0xff1c1c1f), Color(0xff28282c), Color(0xff36363c), //
    Color(0xfffff1e6),
    Color(0xffb4500a),
    Color(0xfffdecee),
    Color(0xffb3212c), //
    Color(0xfffff4df),
    Color(0xff90550a),
    Color(0xffe4f6ed),
    Color(0xff0f7247), //
    Color(0xff1c1c1f), Color(0xff28282c), //
    Color(0xffe7efff),
    Color(0xff2e5bc9),
    Color(0xfffde9f2),
    Color(0xffbf2e70),
    Color(0xffe3f6ec),
    Color(0xff167f52), //
    Color(0xfffff0e3),
    Color(0xffc25705),
    Color(0xfff0eaff),
    Color(0xff6842d4),
    Color(0xffe2f5f7),
    Color(0xff127c89), //
    Color(0xfffff6d6), Color(0xff866700), Color(0xffefeff2), Color(0xff56565f),
  ]);

  static const night = Pal._(true, [
    Color(0xff131316),
    Color(0xff1b1b1f),
    Color(0xff232328),
    Color(0xff2c2c32),
    Color(0xff29292f),
    Color(0xff3a3a43), //
    Color(0xfff3f3f5),
    Color(0xffc8c8cf),
    Color(0xff9a9aa5),
    Color(0xff62626d), //
    Color(0xff1b1b1f), Color(0xff26262b), Color(0xff34343b), //
    Color(0xff38220f),
    Color(0xffffae70),
    Color(0xff3a161a),
    Color(0xffff8c94), //
    Color(0xff38290e),
    Color(0xffffc266),
    Color(0xff10301f),
    Color(0xff6fe0a8), //
    Color(0xff26262b), Color(0xff34343b), //
    Color(0xff1b2640),
    Color(0xff93b2ff),
    Color(0xff391a29),
    Color(0xffff92c2),
    Color(0xff132d21),
    Color(0xff72dcab), //
    Color(0xff382313),
    Color(0xffffad6e),
    Color(0xff261e44),
    Color(0xffb9a3ff),
    Color(0xff112f38),
    Color(0xff72d6e2), //
    Color(0xff342b0c), Color(0xfff2cf5b), Color(0xff2b2b31), Color(0xffb4b4bd),
  ]);

  @override
  Pal copyWith() => this;

  @override
  Pal lerp(Pal? other, double t) =>
      other == null || t == 0 ? this : Pal._(t < .5 ? dark : other.dark, [for (var i = 0; i < _c.length; i++) Color.lerp(_c[i], other._c[i], t)!]);
}

extension Look on BuildContext {
  Pal get pal => Theme.of(this).extension<Pal>()!;
  bool get rtl => Directionality.of(this) == TextDirection.rtl;

  /// The system asks for no movement.
  bool get still => MediaQuery.disableAnimationsOf(this);
}

ThemeData themeOf(Pal p, bool ar) {
  final base = ThemeData(
    useMaterial3: true,
    brightness: p.dark ? Brightness.dark : Brightness.light,
    colorScheme: ColorScheme.fromSeed(
      seedColor: accent,
      brightness: p.dark ? Brightness.dark : Brightness.light,
      primary: accent,
      surface: p.card,
      onSurface: p.fg,
    ),
    scaffoldBackgroundColor: p.frame,
    canvasColor: p.card,
    splashFactory: NoSplash.splashFactory,
    highlightColor: Colors.transparent,
    fontFamily: ar ? 'Thmanyah' : 'Inter',
    fontFamilyFallback: [ar ? 'Inter' : 'Thmanyah'],
    textSelectionTheme: TextSelectionThemeData(cursorColor: accent, selectionColor: accent.withValues(alpha: .28), selectionHandleColor: accent),
    extensions: [p],
  );
  return base;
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

/// A big surface: its colour, a very light wash, and grain.
class Surface extends StatelessWidget {
  const Surface({super.key, required this.color, this.wash = const [], this.radius = 20, this.grain = true, this.padding, this.child});

  final Color color;
  final List<Wash> wash;
  final double radius;
  final bool grain;
  final EdgeInsetsGeometry? padding;
  final Widget? child;

  @override
  Widget build(BuildContext context) => CustomPaint(
    painter: _SurfacePainter(color, wash, radius, grain, context.rtl),
    child: padding == null ? child : Padding(padding: padding!, child: child),
  );
}

class _SurfacePainter extends CustomPainter {
  _SurfacePainter(this.color, this.wash, this.radius, this.grain, this.rtl);
  final Color color;
  final List<Wash> wash;
  final double radius;
  final bool grain, rtl;

  @override
  void paint(Canvas canvas, Size size) {
    final box = RRect.fromRectAndRadius(Offset.zero & size, Radius.circular(radius));
    canvas.drawRRect(box, Paint()..color = color);
    for (final w in wash) {
      canvas.drawRRect(box, w.paint(size, rtl));
    }
    if (grain && Grain.shader != null) canvas.drawRRect(box, Paint()..shader = Grain.shader);
  }

  @override
  bool shouldRepaint(_SurfacePainter old) =>
      old.color != color ||
      old.radius != radius ||
      old.rtl != rtl ||
      old.wash.length != wash.length ||
      (wash.isNotEmpty && old.wash.first.color != wash.first.color);
}

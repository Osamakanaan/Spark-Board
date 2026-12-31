import 'package:flutter/material.dart';

import '../core/store.dart';
import 'icons.dart';
import 'motion.dart';
import 'theme.dart';
import 'themes.dart';
import 'widgets.dart';

/// Light, dark, or as the phone is.
class ThemeSeg extends StatelessWidget {
  const ThemeSeg({super.key});
  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t;
    return Seg<ThemeMode>(
      track: true,
      value: store.theme,
      options: [
        (v: ThemeMode.system, label: t.themeAuto, icon: null, n: null),
        (v: ThemeMode.light, label: t.themeLight, icon: null, n: null),
        (v: ThemeMode.dark, label: t.themeDark, icon: null, n: null),
      ],
      onChange: (m) => Reveal.run(context, () => store.setTheme(m)),
    );
  }
}

/// Every theme as a small drawing of the board in its own colours. [strip]: one row that scrolls sideways.
class Looks extends StatefulWidget {
  const Looks({super.key, this.strip = false});
  final bool strip;
  @override
  State<Looks> createState() => _LooksState();
}

class _LooksState extends State<Looks> {
  final _chosen = GlobalKey();

  @override
  void initState() {
    super.initState();
    if (!widget.strip) return;
    // The row opens at the theme in use.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final at = _chosen.currentContext;
      if (at != null) Scrollable.of(at, axis: Axis.horizontal).position.ensureVisible(at.findRenderObject()!, alignment: .5);
    });
  }

  @override
  Widget build(BuildContext context) {
    final dark = context.pal.dark, look = context.pal.look;
    Widget one(Pal p) => _Look(p, key: widget.strip && p.look == look ? _chosen : null, on: p.look == look);
    final all = (dark ? darkThemes : lightThemes).values.map(one).toList();
    if (widget.strip) {
      return SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        clipBehavior: Clip.none,
        child: Row(spacing: 12, children: [for (final x in all) SizedBox(width: 116, child: x)]),
      );
    }
    return Column(
      spacing: 14,
      children: [
        for (var i = 0; i < all.length; i += 4) Row(spacing: 12, children: [for (final x in all.skip(i).take(4)) Expanded(child: x)]),
      ],
    );
  }
}

class _Look extends StatelessWidget {
  const _Look(this.its, {super.key, required this.on});
  final Pal its;
  final bool on;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, name = store.t.look(its.look);
    return Press(
      label: name,
      on: on,
      haptic: !on,
      onTap: () => on ? null : Reveal.run(context, () => store.setLook(its.look)),
      child: Column(
        spacing: 7,
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: on
                      ? [BoxShadow(color: p.accent, spreadRadius: 4), BoxShadow(color: p.card, spreadRadius: 2)]
                      : [BoxShadow(color: p.line2, spreadRadius: 1)],
                ),
                child: AspectRatio(
                  aspectRatio: 200 / 132,
                  child: RepaintBoundary(child: CustomPaint(painter: _Drawing(its, context.rtl))),
                ),
              ),
              if (on)
                PositionedDirectional(
                  end: -6,
                  bottom: -6,
                  child: DecoratedBox(
                    decoration: BoxDecoration(color: p.card, shape: BoxShape.circle),
                    child: Ico(Ph.checkCircleFill, size: 22, color: p.accent),
                  ),
                ),
            ],
          ),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Txt(name, size: 14, w: 500, color: on ? p.fg : p.fg2, lines: 1),
          ),
        ],
      ),
    );
  }
}

/// The board in a few shapes: sidebar, title and button, the dark card, three tiles.
class _Drawing extends CustomPainter {
  _Drawing(this.p, this.rtl);
  final Pal p;
  final bool rtl;

  @override
  void paint(Canvas canvas, Size size) {
    if (rtl) {
      canvas
        ..translate(size.width, 0)
        ..scale(-1, 1);
    }
    final u = (size.width - 12) / 100, tall = size.height - 12;
    void box(double x, double y, double w, double h, Color color, [double r = 99]) =>
        canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(x, y, w, h), Radius.circular(r)), Paint()..color = color);
    void surface(Rect at, Color color, double r, List<Wash> wash) => paintSurface(canvas, at, color, p.flat ? const [] : wash, radius: r, grain: !p.flat);

    surface(Offset.zero & size, p.frame, 14, [Wash(p.glow.withValues(alpha: .12), const Offset(.62, 0), const Size(.7, .6))]);

    final side = Rect.fromLTWH(6, 6, (size.width - 18) * .27, tall);
    surface(side, p.side, 9, [Wash(p.sideGlow.withValues(alpha: .2), const Offset(.5, 0), const Size(1.2, .6))]);
    final x = side.left + 3.4 * u, w = side.width - 6.8 * u;
    canvas
      ..save()
      ..translate(x, side.top + 4.5 * u);
    paintSpark(canvas, 10 * u, p.sideAccent);
    canvas.restore();
    box(x, side.top + 18.5 * u, w, 6.4 * u, p.side3, 2.4 * u);
    for (var i = 0; i < 3; i++) {
      box(x, side.top + (27.9 + i * 5.4) * u, w * .72, 2.4 * u, p.side3);
    }

    final page = Rect.fromLTRB(side.right + 6, 6 + 1.5 * u, size.width - 6, 6 + tall);
    box(page.left, page.top + 1.1 * u, page.width * .38, 4.2 * u, p.fg);
    box(page.right - 15 * u, page.top, 15 * u, 6.4 * u, p.accent, 2.4 * u);

    final hero = Rect.fromLTWH(page.left, page.top + 9.8 * u, page.width, 21 * u);
    surface(hero, p.side, 8, [Wash(p.sideGlow.withValues(alpha: .2), const Offset(.5, 0), const Size(1.2, .6))]);
    box(hero.left + 4 * u, hero.top + 4 * u, (hero.width - 8 * u) * .42, 3 * u, Colors.white);
    box(hero.right - 10 * u, hero.top + 3 * u, 7 * u, 7 * u, p.sideAccent, 2.4 * u);
    final piece = (hero.width - 12.8 * u) / 4;
    for (var i = 0; i < 4; i++) {
      box(hero.left + 4 * u + i * (piece + 1.6 * u), hero.bottom - 6.2 * u, piece, 2.2 * u, i < 2 ? p.sideAccent : p.side3);
    }

    final top = hero.bottom + 3.4 * u, wide = (page.width - 5.2 * u) / 3;
    for (final (i, color) in [p.soonSoft, late_, p.okSoft].indexed) {
      final tile = Rect.fromLTRB(page.left + i * (wide + 2.6 * u), top, page.left + i * (wide + 2.6 * u) + wide, page.bottom);
      final room = wide - 5.2 * u;
      box(tile.left, tile.top, tile.width, tile.height, p.card, 6);
      box(tile.left + 2.6 * u, tile.top + 3 * u, room * .78, 2.4 * u, p.line2);
      box(tile.left + 2.6 * u, tile.bottom - 7.4 * u, room * (i == 1 ? .64 : .5), 4.4 * u, color, 1.6 * u);
    }
  }

  @override
  bool shouldRepaint(_Drawing old) => old.p != p || old.rtl != rtl;
}

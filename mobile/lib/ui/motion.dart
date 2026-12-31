import 'dart:math';

import 'package:flutter/widgets.dart';

import 'theme.dart';

/// The two curves of the web app: one for moving, one for small pops.
const ease = Cubic(.22, .8, .24, 1);
const spring = Cubic(.34, 1.4, .5, 1);

/// Plays once each time a screen opens. Everything that comes in reads the same clock, so it is one movement that has
/// landed within about half a second.
class Entry extends StatefulWidget {
  const Entry({super.key, this.visit = 0, required this.child});

  /// A new number plays it again.
  final Object visit;
  final Widget child;

  static const length = 1000.0;

  static Animation<double> of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<_EntryScope>()?.clock ?? kAlwaysCompleteAnimation;

  @override
  State<Entry> createState() => _EntryState();
}

class _EntryState extends State<Entry> with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: Entry.length.toInt()),
  );

  void _play() => context.still ? _clock.value = 1 : _clock.forward(from: 0);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_clock.isDismissed) _play();
  }

  @override
  void didUpdateWidget(Entry old) {
    super.didUpdateWidget(old);
    if (old.visit != widget.visit) _play();
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _EntryScope(clock: _clock, child: widget.child);
}

class _EntryScope extends InheritedWidget {
  const _EntryScope({required this.clock, required super.child});
  final Animation<double> clock;
  @override
  bool updateShouldNotify(_EntryScope old) => old.clock != clock;
}

/// Draws [build] with how far this part has come: 0 to 1, eased, starting [after] milliseconds and lasting [ms].
class Come extends StatelessWidget {
  const Come({super.key, this.after = 0, this.ms = 420, this.curve = ease, required this.build_, this.child});
  final double after, ms;
  final Curve curve;
  final Widget Function(double t, Widget? child) build_;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final clock = Entry.of(context);
    return AnimatedBuilder(
      animation: clock,
      child: child,
      builder: (_, child) => build_(curve.transform(((clock.value * Entry.length - after) / ms).clamp(0.0, 1.0)), child),
    );
  }
}

/// Comes up a little and fades in, [i] places after the first.
class Rise extends StatelessWidget {
  const Rise(this.i, {super.key, this.after = 0, this.gap = 28, this.ms = 420, this.dy = 10, required this.child});
  final int i;
  final double after, gap, ms, dy;
  final Widget child;

  @override
  Widget build(BuildContext context) => Come(
    after: after + min(i, 14) * gap,
    ms: ms,
    build_: (t, child) => Opacity(
      opacity: t.clamp(0.0, 1.0),
      child: Transform.translate(offset: Offset(0, (1 - t) * dy), child: child),
    ),
    child: child,
  );
}

/// Shakes its child when [bad] turns true.
class Shake extends StatefulWidget {
  const Shake({super.key, required this.bad, required this.child});

  /// Counts up with each refusal; 0 when all is well.
  final int bad;
  final Widget child;
  @override
  State<Shake> createState() => _ShakeState();
}

class _ShakeState extends State<Shake> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 320), value: 1);

  @override
  void didUpdateWidget(Shake old) {
    super.didUpdateWidget(old);
    if (widget.bad > old.bad && !context.still) _c.forward(from: 0);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _c,
    child: widget.child,
    builder: (_, child) => Transform.translate(offset: Offset(sin(_c.value * pi * 4) * 4 * (1 - _c.value), 0), child: child),
  );
}

/// Opens and closes its child's height: for forms and messages that appear inside a page.
class Drop extends StatelessWidget {
  const Drop({super.key, required this.child});

  /// Null: closed.
  final Widget? child;

  @override
  Widget build(BuildContext context) => AnimatedSize(
    duration: context.still ? Duration.zero : const Duration(milliseconds: 240),
    curve: ease,
    alignment: Alignment.topCenter,
    clipBehavior: Clip.none,
    child: child == null
        ? const SizedBox(width: double.infinity)
        : TweenAnimationBuilder(
            key: const ValueKey('open'),
            tween: Tween(begin: context.still ? 1.0 : 0.0, end: 1.0),
            duration: const Duration(milliseconds: 240),
            curve: ease,
            child: child,
            builder: (_, t, child) => Opacity(
              opacity: t.clamp(0.0, 1.0),
              child: Transform.translate(offset: Offset(0, (t - 1) * 8), child: child),
            ),
          ),
  );
}

/// Twelve rays fly out of the point where something got finished.
class Burst extends StatefulWidget {
  const Burst({super.key, required this.child});
  final Widget child;

  static void from(BuildContext button) {
    final box = button.findRenderObject() as RenderBox?;
    if (box == null || button.still) return;
    button.findAncestorStateOfType<_BurstState>()?._fly(box.localToGlobal(box.size.center(Offset.zero)));
  }

  @override
  State<Burst> createState() => _BurstState();
}

class _BurstState extends State<Burst> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 700));
  Offset _at = Offset.zero;

  void _fly(Offset at) {
    _at = at;
    _c.forward(from: 0);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CustomPaint(foregroundPainter: _Rays(_c, () => _at), child: widget.child);
}

class _Rays extends CustomPainter {
  _Rays(this.t, this.at) : super(repaint: t);
  final Animation<double> t;
  final Offset Function() at;

  @override
  void paint(Canvas canvas, Size size) {
    if (t.value == 0 || t.value == 1) return;
    final far = 6 + 40 * ease.transform(t.value);
    final p = Paint()..color = accent.withValues(alpha: t.value < .6 ? 1 : (1 - t.value) / .4);
    canvas.translate(at().dx, at().dy);
    for (var i = 0; i < 12; i++) {
      canvas.save();
      canvas.rotate(i * pi / 6);
      canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromCenter(center: Offset(0, -far), width: 3, height: 5 + 5 * (1 - t.value)), const Radius.circular(2)), p);
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_Rays old) => false;
}

/// The brand mark: twelve rays. [lit]: how many of them are lit, for loading and for pulling to refresh.
class Spark extends StatelessWidget {
  const Spark({super.key, this.size = 34, this.color = accent, this.lit = 12});
  final double size, lit;
  final Color color;

  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _SparkPainter(color, (i) => (lit - i).clamp(.18, 1.0)));
}

/// The mark with its rays lighting up in turn, while something loads.
class Sparkling extends StatefulWidget {
  const Sparkling({super.key, this.size = 52, this.color = accent});
  final double size;
  final Color color;
  @override
  State<Sparkling> createState() => _SparklingState();
}

class _SparklingState extends State<Sparkling> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1100))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _c,
    builder: (_, _) => CustomPaint(
      size: Size.square(widget.size),
      painter: _SparkPainter(widget.color, (i) {
        final p = (_c.value - i / 12) % 1;
        return p < .3 ? .18 + .82 * p / .3 : 1 - .82 * (p - .3) / .7;
      }),
    ),
  );
}

class _SparkPainter extends CustomPainter {
  _SparkPainter(this.color, this.light);
  final Color color;
  final double Function(int i) light;

  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 32;
    canvas.scale(k);
    canvas.translate(16, 16);
    for (var i = 0; i < 12; i++) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(const Rect.fromLTWH(-1.4, -14.5, 2.8, 9), const Radius.circular(1.4)),
        Paint()..color = color.withValues(alpha: light(i)),
      );
      canvas.rotate(pi / 6);
    }
  }

  @override
  bool shouldRepaint(_SparkPainter old) => true;
}

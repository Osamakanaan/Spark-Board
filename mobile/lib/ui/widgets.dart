import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/dates.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/text.dart';
import 'icons.dart';
import 'images.dart';
import 'motion.dart';
import 'theme.dart';

const hGap = SizedBox(width: 8), vGap = SizedBox(height: 8);

class Ico extends StatelessWidget {
  const Ico(this.icon, {super.key, this.size = 20, this.color});
  final IconData icon;
  final double size;
  final Color? color;
  @override
  Widget build(BuildContext context) => Icon(icon, size: size, color: color ?? context.pal.fg);
}

/// Anything that can be tapped: it gives a little under the finger.
class Press extends StatefulWidget {
  const Press({super.key, required this.onTap, required this.child, this.scale = .97, this.label, this.on, this.haptic = false});
  final VoidCallback? onTap;
  final Widget child;
  final double scale;

  /// What a screen reader says, when the child does not say it itself.
  final String? label;

  /// Chosen or not, for choices.
  final bool? on;
  final bool haptic;

  @override
  State<Press> createState() => _PressState();
}

class _PressState extends State<Press> {
  bool _down = false;
  void _set(bool v) => setState(() => _down = v);

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    enabled: widget.onTap != null,
    selected: widget.on,
    label: widget.label,
    container: true,
    excludeSemantics: widget.label != null,
    onTap: widget.label == null ? null : widget.onTap,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: widget.onTap == null ? null : (_) => _set(true),
      onTapUp: widget.onTap == null ? null : (_) => _set(false),
      onTapCancel: widget.onTap == null ? null : () => _set(false),
      onTap: widget.onTap == null
          ? null
          : () {
              if (widget.haptic) HapticFeedback.selectionClick();
              widget.onTap!();
            },
      child: AnimatedScale(
        scale: _down && !context.still ? widget.scale : 1,
        duration: Duration(milliseconds: _down ? 70 : 200),
        curve: ease,
        child: AnimatedOpacity(
          opacity: _down ? .82 : 1,
          duration: Duration(milliseconds: _down ? 50 : 200),
          child: widget.child,
        ),
      ),
    ),
  );
}

enum Kind { plain, accent, dark, red, soft, line, glass }

/// The app's button: 48 high, or 42 when [small].
class Btn extends StatelessWidget {
  const Btn(this.label, {super.key, this.icon, required this.onTap, this.kind = Kind.plain, this.small = false, this.wide = false, this.turn = false});
  final String label;
  final IconData? icon;
  final VoidCallback? onTap;
  final Kind kind;
  final bool small, wide;

  /// Keeps its place while something runs.
  final bool turn;

  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    final (bg, fg) = switch (kind) {
      Kind.plain => (p.card, p.fg),
      Kind.accent => (p.accent, p.onAccent),
      Kind.dark => (p.fg, p.frame),
      Kind.red => (late_, Colors.white),
      Kind.soft => (p.card2, p.fg),
      Kind.line => (p.card.withValues(alpha: 0), p.fg),
      Kind.glass => (const Color(0x33ffffff), Colors.white),
    };
    return Press(
      onTap: onTap,
      child: AnimatedOpacity(
        opacity: onTap == null ? .5 : 1,
        duration: const Duration(milliseconds: 200),
        child: Container(
          height: small ? 42 : 48,
          width: wide ? double.infinity : null,
          padding: EdgeInsets.symmetric(horizontal: small ? 14 : 18),
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(small ? 12 : 14),
            border: kind == Kind.line ? Border.all(color: p.line2) : null,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[Ico(icon!, size: small ? 18 : 20, color: fg), SizedBox(width: small ? 8 : 10)],
              Flexible(
                child: Txt(label, size: small ? 14.5 : 15.5, w: kind == Kind.accent || kind == Kind.red ? 600 : 500, color: fg, lines: 1),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A square button with an icon.
class Sq extends StatelessWidget {
  const Sq(
    this.icon, {
    super.key,
    required this.label,
    required this.onTap,
    this.bg,
    this.fg,
    this.size = 44,
    this.iconSize = 18,
    this.outline = false,
    this.radius = 13,
  });
  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final Color? bg, fg;
  final double size, iconSize, radius;
  final bool outline;

  @override
  Widget build(BuildContext context) => Press(
    label: label,
    onTap: onTap,
    scale: .92,
    child: Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(radius),
        border: outline ? Border.all(color: context.pal.line2) : null,
      ),
      child: Center(
        child: Ico(icon, size: iconSize, color: fg ?? context.pal.fg2),
      ),
    ),
  );
}

// ---------- people ----------

class Avatar extends StatelessWidget {
  const Avatar(this.id, {super.key, this.size = 32, this.ring, this.online = false});
  final String id;
  final double size;

  /// The colour behind it, drawn as a ring where people overlap.
  final Color? ring;
  final bool online;

  @override
  Widget build(BuildContext context) {
    final store = context.store;
    final p = store.person(id);
    if (p == null) return SizedBox(width: size);
    final letter = Center(
      child: Txt(p.name.characters.first, size: size * .4, w: 600, color: Colors.white, height: 1),
    );
    final face = Container(
      width: size,
      height: size,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(shape: BoxShape.circle, color: Color(p.color)),
      child: p.photo == null
          ? letter
          : Image(
              image: ResizeImage(NetImg(store, p.photo!), width: (size * MediaQuery.devicePixelRatioOf(context)).round(), policy: ResizeImagePolicy.fit),
              fit: BoxFit.cover,
              gaplessPlayback: true,
              frameBuilder: (_, child, frame, now) => frame == null && !now ? letter : child,
              errorBuilder: (_, _, _) => letter,
            ),
    );
    final dot = max(12.0, size * .28);
    return Semantics(
      label: p.name,
      image: true,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          boxShadow: ring == null ? null : [BoxShadow(color: ring!, spreadRadius: 2.5)],
        ),
        child: !online
            ? face
            : Stack(
                clipBehavior: Clip.none,
                children: [
                  face,
                  PositionedDirectional(
                    bottom: -1,
                    end: -1,
                    child: Container(
                      width: dot,
                      height: dot,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: const Color(0xff2fc987),
                        border: Border.all(color: context.pal.card, width: 2.5),
                      ),
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}

class Avatars extends StatelessWidget {
  const Avatars(this.ids, {super.key, this.max = 3, this.size = 32, required this.ring, this.moreBg, this.moreFg});
  final List<String> ids;
  final int max;
  final double size;
  final Color ring;
  final Color? moreBg, moreFg;

  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    final list = {...ids}.toList();
    final extra = list.length - max;
    final faces = <Widget>[
      for (final id in extra > 0 ? list.take(max) : list) Avatar(id, size: size, ring: ring),
      if (extra > 0)
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: moreBg ?? p.card3,
            boxShadow: [BoxShadow(color: ring, spreadRadius: 2.5)],
          ),
          child: Center(
            child: Txt('+$extra', size: size * .38, w: 600, color: moreFg ?? p.fg2, height: 1, ltr: true),
          ),
        ),
    ];
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final (i, f) in faces.indexed) i == faces.length - 1 ? f : Align(widthFactor: .72, alignment: AlignmentDirectional.centerStart, child: f),
      ],
    );
  }
}

// ---------- tags, dates, small signs ----------

class Dot extends StatelessWidget {
  const Dot(this.color, {super.key, this.size = 8, this.radius});
  final Color color;
  final double size;

  /// A soft square instead of a circle.
  final double? radius;
  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(radius ?? size)),
  );
}

class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, this.bg, this.fg, this.w = 500, this.icon, this.dot, this.own = false});
  final String text;
  final Color? bg, fg, dot;
  final int w;
  final IconData? icon;
  final bool own;
  @override
  Widget build(BuildContext context) => Container(
    height: 27,
    padding: const EdgeInsets.symmetric(horizontal: 11),
    decoration: BoxDecoration(color: bg ?? context.pal.card2, borderRadius: BorderRadius.circular(99)),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon != null) ...[Ico(icon!, size: 15, color: fg), const SizedBox(width: 6)],
        if (dot != null) ...[Dot(dot!), hGap],
        Flexible(
          child: Txt(text, size: 13, w: w, color: fg ?? context.pal.fg2, lines: 1, own: own),
        ),
      ],
    ),
  );
}

class Tag extends StatelessWidget {
  const Tag(this.categoryId, {super.key});
  final String categoryId;
  @override
  Widget build(BuildContext context) {
    final c = context.store.category(categoryId);
    if (c == null) return const SizedBox();
    return Pill(c.name, bg: context.pal.soft(c.tone), fg: context.pal.ink(c.tone), own: true);
  }
}

/// The quiet version of a category: its dot, then its name or the project's.
class CatDot extends StatelessWidget {
  const CatDot(this.categoryId, {super.key, this.name, this.size = 13});
  final String categoryId;
  final String? name;
  final double size;
  @override
  Widget build(BuildContext context) {
    final c = context.store.category(categoryId);
    if (c == null) return const SizedBox();
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Dot(solid(c.tone)),
        const SizedBox(width: 6),
        Flexible(
          child: Txt(name ?? c.name, size: size, color: context.pal.muted, lines: 1, own: true),
        ),
      ],
    );
  }
}

class ProjectLabel extends StatelessWidget {
  const ProjectLabel(this.name, {super.key, this.size = 13});
  final String name;
  final double size;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Ico(Ph.folderSimple, size: 15, color: context.pal.muted),
      const SizedBox(width: 6),
      Flexible(
        child: Txt(name, size: size, color: context.pal.muted, lines: 1, own: true),
      ),
    ],
  );
}

/// The day, and "3 days late", "today" or "tomorrow" beside it. [short]: only the words, when there are some.
class DateChip extends StatelessWidget {
  const DateChip({
    super.key,
    required this.due,
    required this.done,
    this.doneAt,
    this.masc = false,
    this.short = false,
    this.small = false,
    this.text,
    this.words,
    this.onDark = false,
  });
  DateChip.of(Task x, {super.key, this.short = false, this.small = false})
    : due = x.due,
      done = x.done,
      doneAt = x.doneAt,
      masc = false,
      text = null,
      words = null,
      onDark = false;
  DateChip.project(Project x, {super.key, this.short = false})
    : due = x.due,
      done = x.done,
      doneAt = x.doneAt,
      masc = true,
      small = false,
      text = null,
      words = null,
      onDark = false;

  final String due;
  final bool done, masc, short, small, onDark;
  final int? doneAt;

  /// Other words than the usual ones.
  final String? text, words;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;
    final s = dueState(due, done, store.today);
    final (bg, fg) = onDark
        ? (null, Colors.white)
        : switch (s.kind) {
            Due.late => (late_, Colors.white),
            Due.today => (soon, Colors.white),
            Due.soon => (p.soonSoft, p.soonInk),
            Due.done => (p.okSoft, p.okInk),
            Due.later => (null, p.fg2),
          };
    final said =
        words ??
        switch (s.kind) {
          Due.late => t.dLate(s.days, masc),
          Due.today => t.dToday,
          Due.soon when s.days == 1 => t.dTom,
          _ => '',
        };
    final day = text ?? (done && doneAt != null ? t.shortAt(doneAt!) : t.shortDay(due));
    final icon = onDark
        ? Ph.calendarBlank
        : switch (s.kind) {
            Due.late => Ph.warningCircleFill,
            Due.done => Ph.checkBold,
            _ => Ph.calendarBlank,
          };
    return Container(
      height: small ? 28 : 32,
      padding: EdgeInsetsDirectional.only(start: small ? 8 : 9, end: small ? 9 : 10),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(small ? 9 : 10),
        border: bg == null ? Border.all(color: onDark ? p.side3 : p.line2) : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Ico(icon, size: 16, color: fg),
          const SizedBox(width: 7),
          if (!short || said.isEmpty) Txt(day, size: small ? 13 : 13.5, w: 500, color: fg, lines: 1),
          if (said.isNotEmpty)
            Flexible(
              child: Txt(short ? said : ' · $said', size: small ? 13 : 13.5, w: short ? 500 : 400, color: short ? fg : fg.withValues(alpha: .88), lines: 1),
            ),
        ],
      ),
    );
  }
}

/// How many times a deadline has been moved.
class Moved extends StatelessWidget {
  const Moved(this.n, {super.key, this.height = 26});
  final int n;
  final double height;
  @override
  Widget build(BuildContext context) {
    if (n == 0) return const SizedBox();
    final p = context.pal;
    return Semantics(
      label: context.store.t.moved(n),
      excludeSemantics: true,
      child: Container(
        height: height,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        decoration: BoxDecoration(color: p.lateSoft, borderRadius: BorderRadius.circular(height > 28 ? 10 : 8)),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Ico(Ph.arrowClockwiseBold, size: 14, color: p.lateInk),
            const SizedBox(width: 4),
            Txt('$n', size: 12.5, w: 600, color: p.lateInk),
          ],
        ),
      ),
    );
  }
}

/// Only a high priority speaks up.
class Hot extends StatelessWidget {
  const Hot({super.key, this.size = 17});
  final double size;
  @override
  Widget build(BuildContext context) => Semantics(
    label: '${context.store.t.priority}: ${context.store.t.prio('high')}',
    child: Ico(Ph.flagFill, size: size, color: late_),
  );
}

Color statusColor(Pal p, String s) => switch (s) {
  'todo' || 'on_hold' => p.faint,
  'doing' || 'active' => blue,
  'coming' => violet,
  'review' || 'postponed' => soon,
  _ => ok,
};

class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key});
  final String status;
  @override
  Widget build(BuildContext context) => Pill(context.store.t.projectStatus(status), dot: statusColor(context.pal, status));
}

class LateChip extends StatelessWidget {
  const LateChip(this.n, {super.key});
  final int n;
  @override
  Widget build(BuildContext context) =>
      Pill(context.store.t.lateTasks(n), icon: Ph.warningCircleFill, bg: context.pal.lateSoft, fg: context.pal.lateInk, w: 600);
}

/// Progress in pieces, one per task while they fit: done, then late, then what is left.
class Pieces extends StatelessWidget {
  const Pieces({super.key, required this.done, this.late = 0, required this.total, this.track, this.color, this.after = 140});
  final int done, late, total;
  final Color? track, color;
  final double after;

  @override
  Widget build(BuildContext context) {
    final n = total.clamp(1, 12);
    int part(int x) => total == 0 || x == 0 ? 0 : max(1, (x / total * n).round());
    final on = total > 0 && done >= total ? n : min(part(done), n - 1);
    final red = min(part(late), n - on);
    final rest = track ?? context.pal.card3, done_ = color ?? context.pal.accent;
    return ExcludeSemantics(
      child: Row(
        spacing: 5,
        children: [
          for (var k = 0; k < n; k++)
            Expanded(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: ColoredBox(
                  color: rest,
                  child: SizedBox(
                    height: 8,
                    child: k >= on + red
                        ? null
                        : Come(
                            after: after + k * 32,
                            ms: 350,
                            build_: (t, _) => FractionallySizedBox(
                              alignment: AlignmentDirectional.centerStart,
                              widthFactor: t.clamp(0.0, 1.0),
                              child: DecoratedBox(
                                decoration: BoxDecoration(color: k < on ? done_ : late_, borderRadius: BorderRadius.circular(99)),
                              ),
                            ),
                          ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class Progress extends StatelessWidget {
  const Progress(this.p, {super.key});
  final Project p;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Txt(context.store.t.tasksDone(p.doneCount, p.taskCount), size: 14, color: context.pal.muted),
          Txt('${p.percent}%', size: 14, w: 600, ltr: true),
        ],
      ),
      const SizedBox(height: 9),
      Pieces(done: p.doneCount, late: p.done ? 0 : p.lateCount, total: p.taskCount, color: p.done ? ok : null),
    ],
  );
}

// ---------- boxes ----------

/// A white card on the page.
class Panel extends StatelessWidget {
  const Panel({super.key, required this.children, this.gap = 14, this.padding = const EdgeInsets.symmetric(horizontal: 16, vertical: 18)});
  final List<Widget> children;
  final double gap;
  final EdgeInsets padding;
  @override
  Widget build(BuildContext context) => Container(
    padding: padding,
    decoration: BoxDecoration(color: context.pal.card, borderRadius: BorderRadius.circular(context.pal.corner)),
    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: gap, children: children),
  );
}

class PanelHead extends StatelessWidget {
  const PanelHead(this.title, {super.key, this.n, this.nColor, this.beside, this.end});
  final String title;
  final int? n;
  final Color? nColor;
  final Widget? beside, end;
  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: 44),
    child: Row(
      children: [
        Expanded(
          child: Row(
            children: [
              Flexible(child: Txt(title, size: 21, w: 500, head: true, height: 1.3)),
              if (n != null) ...[hGap, Txt('($n)', size: 21, w: 500, color: nColor ?? context.pal.muted, height: 1.3)],
              if (beside != null) ...[const SizedBox(width: 10), beside!],
            ],
          ),
        ),
        ?end,
      ],
    ),
  );
}

/// A light dashed box: nothing here yet.
class Empty extends StatelessWidget {
  const Empty(this.text, {super.key, this.action, this.big = true});
  final String text;
  final Widget? action;
  final bool big;
  @override
  Widget build(BuildContext context) => CustomPaint(
    painter: _Dashes(context.pal.line2),
    child: Padding(
      padding: big ? const EdgeInsets.symmetric(horizontal: 20, vertical: 56) : const EdgeInsets.symmetric(horizontal: 12, vertical: 26),
      child: Column(
        spacing: 18,
        children: [
          Txt(text, size: big ? 16 : 14.5, color: context.pal.muted, center: true),
          ?action,
        ],
      ),
    ),
  );
}

class _Dashes extends CustomPainter {
  _Dashes(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()..addRRect(RRect.fromRectAndRadius((Offset.zero & size).deflate(.75), const Radius.circular(18)));
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    for (final m in path.computeMetrics()) {
      for (var d = 0.0; d < m.length; d += 9) {
        canvas.drawPath(m.extractPath(d, d + 5), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_Dashes old) => old.color != color;
}

/// Grey blocks while the first answer is on its way.
/// In the place of what could not be loaded: there is no connection, try again.
class Lost extends StatelessWidget {
  const Lost({super.key, required this.again});
  final VoidCallback again;
  @override
  Widget build(BuildContext context) {
    final p = context.pal, t = context.store.t;
    return Container(
      padding: const EdgeInsetsDirectional.fromSTEB(14, 8, 8, 8),
      decoration: BoxDecoration(color: p.card2, borderRadius: BorderRadius.circular(14)),
      child: Row(
        spacing: 10,
        children: [
          Ico(Ph.wifiSlash, color: p.muted),
          Expanded(child: Txt(t.error('offline'), color: p.fg2)),
          Btn(t.retry, small: true, onTap: again),
        ],
      ),
    );
  }
}

class Skeleton extends StatefulWidget {
  const Skeleton({super.key, this.rows = 5, this.height = 58, this.gap = 8});
  final int rows;
  final double height, gap;
  @override
  State<Skeleton> createState() => _SkeletonState();
}

class _SkeletonState extends State<Skeleton> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!context.still && !_c.isAnimating) _c.repeat();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: AnimatedBuilder(
      animation: _c,
      builder: (_, _) => Column(
        spacing: widget.gap,
        children: [
          for (var i = 0; i < widget.rows; i++)
            Opacity(
              opacity: .72 + .28 * cos((_c.value - i * .064) * 2 * pi),
              child: Container(
                height: widget.height,
                decoration: BoxDecoration(color: context.pal.card3, borderRadius: BorderRadius.circular(widget.height > 100 ? 20 : 16)),
              ),
            ),
        ],
      ),
    ),
  );
}

/// Numbers count up once when the screen opens.
class CountUp extends StatelessWidget {
  const CountUp(this.to, {super.key, required this.build_});
  final int to;
  final Widget Function(int n) build_;
  @override
  Widget build(BuildContext context) => Come(ms: 600, curve: Curves.easeOutCubic, build_: (t, _) => build_((to * t).round()));
}

/// A ring around what has just changed.
class Flash extends StatelessWidget {
  const Flash({super.key, required this.id, required this.radius, required this.child});
  final String id;
  final double radius;
  final Widget child;
  @override
  Widget build(BuildContext context) {
    if (context.store.flash != id) return child;
    return TweenAnimationBuilder(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: const Duration(milliseconds: 800),
      child: child,
      builder: (_, t, child) => DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(radius),
          boxShadow: [
            BoxShadow(
              color: context.pal.accent.withValues(alpha: t < .3 ? 1 : 1 - (t - .3) / .7),
              spreadRadius: 3 * min(1, t / .3),
            ),
          ],
        ),
        child: child,
      ),
    );
  }
}

// ---------- choices ----------

typedef Choice<T> = ({T v, String label, IconData? icon, int? n});

/// A few choices side by side; the thumb slides to the chosen one. [track]: sunk into a form. [scroll]: as wide as
/// their words, for a row that scrolls.
class Seg<T> extends StatefulWidget {
  const Seg({super.key, required this.value, required this.options, required this.onChange, this.track = false, this.scroll = false});
  final T value;
  final List<Choice<T>> options;
  final ValueChanged<T> onChange;
  final bool track, scroll;
  @override
  State<Seg<T>> createState() => _SegState<T>();
}

class _SegState<T> extends State<Seg<T>> {
  final _box = GlobalKey();
  final _keys = <Object?, GlobalKey>{};
  Rect? _thumb;
  bool _slide = false;

  /// The thumb lies where the chosen button was laid out.
  void _measure() {
    if (!mounted) return;
    final row = _box.currentContext?.findRenderObject() as RenderBox?;
    final b = _keys[widget.value]?.currentContext?.findRenderObject() as RenderBox?;
    if (row == null || b == null) return;
    final r = b.localToGlobal(Offset.zero, ancestor: row) & b.size;
    if (r == _thumb) return;
    setState(() {
      _slide = _thumb != null;
      _thumb = r;
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    WidgetsBinding.instance.addPostFrameCallback((_) => _measure());
    final h = widget.track ? 40.0 : (widget.scroll ? 44.0 : 46.0);
    final r = BorderRadius.circular(widget.track ? 11 : 14);
    final gap = widget.track ? 0.0 : 6.0, side = widget.scroll ? 15.0 : 8.0, size = widget.track ? 14.5 : 15.5;
    final type = style(context, size: size, w: 500), scale = MediaQuery.textScalerOf(context), dir = Directionality.of(context);

    /// The width at which all of a choice can be read.
    int needs(Choice<T> o) {
      final words = TextPainter(
        text: TextSpan(text: o.label, style: type),
        textDirection: dir,
        textScaler: scale,
      )..layout();
      final w = words.width + side * 2 + (o.icon == null ? 0 : 28) + (o.n == null ? 0 : 8 + 9 * '${o.n}'.length);
      words.dispose();
      return w.ceil();
    }

    Widget button(Choice<T> o) {
      final on = o.v == widget.value;
      final fg = on ? p.frame : (widget.track ? p.muted : p.fg);
      return Press(
        on: on,
        haptic: !on,
        onTap: () => on ? null : widget.onChange(o.v),
        child: Container(
          key: _keys.putIfAbsent(o.v, GlobalKey.new),
          height: h,
          padding: EdgeInsets.symmetric(horizontal: side),
          decoration: BoxDecoration(color: widget.track || on ? null : p.card, borderRadius: r),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            spacing: 8,
            children: [
              if (o.icon != null) Ico(o.icon!, color: fg),
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Txt(o.label, size: size, w: 500, color: fg, lines: 1),
                ),
              ),
              if (o.n != null) Txt('${o.n}', size: 14, w: 500, color: on ? fg.withValues(alpha: .65) : p.muted),
            ],
          ),
        ),
      );
    }

    return Container(
      padding: widget.track ? const EdgeInsets.all(4) : null,
      decoration: widget.track ? BoxDecoration(color: p.card2, borderRadius: BorderRadius.circular(14)) : null,
      child: Stack(
        children: [
          if (_thumb != null)
            AnimatedPositioned.fromRect(
              rect: _thumb!,
              duration: _slide && !context.still ? const Duration(milliseconds: 320) : Duration.zero,
              curve: ease,
              child: DecoratedBox(
                decoration: BoxDecoration(color: p.fg, borderRadius: r),
              ),
            ),
          Row(
            key: _box,
            mainAxisSize: widget.scroll ? MainAxisSize.min : MainAxisSize.max,
            spacing: gap,
            children: [
              for (final o in widget.options)
                // Two or three plain words share the row evenly. Where it is tight, a longer word gets more room.
                widget.scroll ? button(o) : Expanded(flex: o.icon == null && widget.options.length < 4 ? 1 : needs(o), child: button(o)),
            ],
          ),
        ],
      ),
    );
  }
}

class Toggle extends StatelessWidget {
  const Toggle({super.key, required this.on, required this.label, required this.onTap});
  final bool on;
  final String label;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => Semantics(
    toggled: on,
    child: Press(
      label: label,
      haptic: true,
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 250),
        width: 52,
        height: 32,
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(color: on ? context.pal.accent : context.pal.line2, borderRadius: BorderRadius.circular(99)),
        child: AnimatedAlign(
          duration: const Duration(milliseconds: 300),
          curve: spring,
          alignment: on ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
          child: DecoratedBox(
            decoration: BoxDecoration(color: on ? context.pal.onAccent : Colors.white, shape: BoxShape.circle),
            child: const SizedBox.square(dimension: 24),
          ),
        ),
      ),
    ),
  );
}

/// Colours to choose from.
class Swatches<T> extends StatelessWidget {
  const Swatches({super.key, required this.value, required this.colors, required this.onChange});
  final T value;
  final Map<T, Color> colors;
  final ValueChanged<T> onChange;
  @override
  Widget build(BuildContext context) => Wrap(
    spacing: 10,
    runSpacing: 10,
    children: [
      for (final e in colors.entries)
        Press(
          label: '${e.key}',
          on: e.key == value,
          haptic: true,
          onTap: () => onChange(e.key),
          scale: .9,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: e.value,
              borderRadius: BorderRadius.circular(11),
              boxShadow: e.key == value ? [BoxShadow(color: context.pal.fg, spreadRadius: 5), BoxShadow(color: context.pal.card, spreadRadius: 3)] : null,
            ),
          ),
        ),
    ],
  );
}

// ---------- writing ----------

/// A label over a field, with what is wrong under it.
class Field extends StatelessWidget {
  const Field(this.label, {super.key, required this.child, this.error, this.note, this.bad = 0});
  final String label;
  final Widget child;
  final String? error, note;

  /// Counts up with each refusal, to shake the field again.
  final int bad;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Txt(label, w: 500),
      vGap,
      Shake(bad: error == null ? 0 : bad, child: child),
      Drop(
        child: error == null
            ? null
            : Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Txt(error!, size: 14, w: 500, color: context.pal.lateInk),
                ),
              ),
      ),
      if (note != null)
        Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Txt(note!, size: 13, color: context.pal.muted),
        ),
    ],
  );
}

/// A text that follows the direction of what is typed, without a box of its own.
class Writer extends StatefulWidget {
  const Writer({
    super.key,
    required this.controller,
    this.focus,
    this.hint = '',
    this.size = 16,
    this.w = 400,
    this.height = 1.45,
    this.head = false,
    this.color,
    this.max,
    this.lines = 1,
    this.oneLine = true,
    this.secret = false,
    this.ltr = false,
    this.auto = false,
    this.keyboard,
    this.action,
    this.onDone,
    this.onChange,
    this.padding = EdgeInsets.zero,
    this.hints,
    this.only,
  });

  final TextEditingController controller;
  final FocusNode? focus;
  final String hint;
  final double size, height;
  final int w;
  final int? max;

  /// The fewest lines shown; without [oneLine] it grows with the text.
  final int lines;
  final bool head, oneLine, secret, ltr, auto;
  final Color? color;
  final TextInputType? keyboard;
  final TextInputAction? action;
  final ValueChanged<String>? onDone, onChange;
  final EdgeInsets padding;
  final Iterable<String>? hints;
  final RegExp? only;

  @override
  State<Writer> createState() => _WriterState();
}

class _WriterState extends State<Writer> {
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    final s = style(context, size: widget.size, w: widget.w, color: widget.color, height: widget.height, head: widget.head, nums: false);
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) => TextField(
        controller: widget.controller,
        focusNode: widget.focus,
        autofocus: widget.auto,
        // Above the keyboard there is also room for what comes right after the field.
        scrollPadding: const EdgeInsets.fromLTRB(20, 60, 20, 90),
        style: s,
        strutStyle: StrutStyle.fromTextStyle(s, forceStrutHeight: true),
        cursorWidth: 2,
        cursorRadius: const Radius.circular(2),
        textDirection: widget.ltr ? TextDirection.ltr : directionOf(widget.controller.text),
        textAlign: context.rtl ? TextAlign.right : TextAlign.left,
        minLines: widget.secret ? null : widget.lines,
        maxLines: widget.secret || (widget.oneLine && widget.lines == 1 && !widget.head) ? 1 : null,
        obscureText: widget.secret,
        keyboardType: widget.keyboard ?? (widget.oneLine ? TextInputType.text : TextInputType.multiline),
        textInputAction: widget.action ?? (widget.oneLine ? TextInputAction.done : TextInputAction.newline),
        textCapitalization: widget.keyboard == null && !widget.secret ? TextCapitalization.sentences : TextCapitalization.none,
        autocorrect: widget.keyboard == null && !widget.secret,
        enableSuggestions: widget.keyboard == null && !widget.secret,
        autofillHints: widget.hints,
        inputFormatters: [
          if (widget.oneLine) FilteringTextInputFormatter.singleLineFormatter,
          if (widget.max != null) LengthLimitingTextInputFormatter(widget.max),
          if (widget.only != null) FilteringTextInputFormatter.allow(widget.only!),
        ],
        onSubmitted: widget.onDone,
        onChanged: widget.onChange,
        onTapOutside: (_) => FocusManager.instance.primaryFocus?.unfocus(),
        decoration: InputDecoration(
          isCollapsed: true,
          border: InputBorder.none,
          contentPadding: widget.padding,
          hintText: widget.hint,
          hintStyle: s.copyWith(color: p.muted, fontWeight: widget.head ? FontWeight.w500 : FontWeight.w400),
          hintMaxLines: 2,
          hintTextDirection: Directionality.of(context),
        ),
      ),
    );
  }
}

/// The box of a field: a thin line that turns orange, with a soft ring, while someone types in it.
class Boxed extends StatefulWidget {
  const Boxed({
    super.key,
    required this.focus,
    required this.child,
    this.bad = false,
    this.fill,
    this.fillOn,
    this.line = true,
    this.radius = 12,
    this.height,
    this.padding = EdgeInsets.zero,
  });
  final FocusNode focus;
  final Widget child;
  final bool bad, line;
  final Color? fill, fillOn;
  final double radius;
  final double? height;
  final EdgeInsetsGeometry padding;
  @override
  State<Boxed> createState() => _BoxedState();
}

class _BoxedState extends State<Boxed> {
  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.focus,
    builder: (context, _) {
      final p = context.pal, on = widget.focus.hasFocus;
      return GestureDetector(
        onTap: widget.focus.requestFocus,
        behavior: HitTestBehavior.opaque,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          height: widget.height,
          padding: widget.padding,
          decoration: BoxDecoration(
            color: on ? (widget.fillOn ?? p.card) : (widget.fill ?? p.card),
            borderRadius: BorderRadius.circular(widget.radius),
            border: Border.all(
              color: widget.bad
                  ? late_
                  : on
                  ? p.accent
                  : (widget.line ? p.line2 : Colors.transparent),
              width: widget.bad ? 1.5 : 1,
            ),
            boxShadow: [BoxShadow(color: on ? p.accentSoft : p.accentSoft.withValues(alpha: 0), spreadRadius: on ? 3 : 0)],
          ),
          child: widget.child,
        ),
      );
    },
  );
}

/// The usual field: a box with a text in it.
class Input extends StatefulWidget {
  const Input({
    super.key,
    required this.controller,
    this.hint = '',
    this.lines = 1,
    this.max,
    this.secret = false,
    this.ltr = false,
    this.auto = false,
    this.bad = false,
    this.keyboard,
    this.action,
    this.onDone,
    this.hints,
    this.icon,
    this.only,
    this.room = 14,
  });
  final TextEditingController controller;
  final String hint;
  final int lines;
  final int? max;
  final bool secret, ltr, auto, bad;

  /// What is kept free at the end, for a button.
  final double room;
  final TextInputType? keyboard;
  final TextInputAction? action;
  final ValueChanged<String>? onDone;
  final Iterable<String>? hints;
  final IconData? icon;
  final RegExp? only;
  @override
  State<Input> createState() => _InputState();
}

class _InputState extends State<Input> {
  final _focus = FocusNode();

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Boxed(
    focus: _focus,
    bad: widget.bad,
    padding: EdgeInsetsDirectional.only(start: widget.icon == null ? 14 : 12, end: widget.room),
    child: Directionality(
      textDirection: widget.icon != null ? TextDirection.ltr : Directionality.of(context),
      child: Row(
        children: [
          if (widget.icon != null) ...[Ico(widget.icon!, size: 17, color: context.pal.muted), const SizedBox(width: 6)],
          Expanded(
            child: Writer(
              controller: widget.controller,
              focus: _focus,
              hint: widget.hint,
              lines: widget.lines,
              oneLine: widget.lines == 1,
              max: widget.max,
              secret: widget.secret,
              ltr: widget.ltr,
              auto: widget.auto,
              keyboard: widget.keyboard,
              action: widget.action,
              onDone: widget.onDone,
              hints: widget.hints,
              only: widget.only,
              padding: const EdgeInsets.symmetric(vertical: 12),
            ),
          ),
        ],
      ),
    ),
  );
}

/// Text that looks like the page and saves itself when you leave it.
class EditText extends StatefulWidget {
  const EditText({
    super.key,
    required this.value,
    required this.onSave,
    this.hint = '',
    this.needed = false,
    this.max,
    required this.size,
    this.head = false,
    this.color,
    this.height = 1.45,
    this.w = 400,
  });
  final String value, hint;
  final ValueChanged<String> onSave;
  final bool needed, head;
  final int? max;
  final double size, height;
  final int w;
  final Color? color;
  @override
  State<EditText> createState() => _EditTextState();
}

class _EditTextState extends State<EditText> {
  late final _text = TextEditingController(text: widget.value);
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _focus.addListener(() {
      if (!_focus.hasFocus) _save();
    });
  }

  void _save() {
    final v = _text.text.trim();
    if (widget.needed && v.isEmpty) {
      _text.text = widget.value;
    } else if (v != widget.value) {
      widget.onSave(v);
    }
  }

  @override
  void didUpdateWidget(EditText old) {
    super.didUpdateWidget(old);
    if (old.value != widget.value && !_focus.hasFocus) _text.text = widget.value;
  }

  @override
  void dispose() {
    _text.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Boxed(
    focus: _focus,
    line: false,
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
    child: Writer(
      controller: _text,
      focus: _focus,
      hint: widget.hint,
      size: widget.size,
      w: widget.w,
      head: widget.head,
      color: widget.color,
      height: widget.height,
      max: widget.max,
      // A title may run over two lines but has no line breaks of its own.
      oneLine: widget.head,
      onDone: widget.head ? (_) => _focus.unfocus() : null,
    ),
  );
}

/// The soft box where a new task or project gets its name and its details.
class BigInput extends StatefulWidget {
  const BigInput({
    super.key,
    required this.title,
    required this.text,
    required this.titleHint,
    required this.textHint,
    this.error,
    this.bad = 0,
    this.max = 200,
  });
  final TextEditingController title, text;
  final String titleHint, textHint;
  final String? error;
  final int bad, max;
  @override
  State<BigInput> createState() => _BigInputState();
}

class _BigInputState extends State<BigInput> {
  final _node = FocusNode(), _a = FocusNode(), _b = FocusNode();

  @override
  void dispose() {
    _node.dispose();
    _a.dispose();
    _b.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Shake(
      bad: widget.error == null ? 0 : widget.bad,
      child: Focus(
        focusNode: _node,
        skipTraversal: true,
        canRequestFocus: false,
        child: Boxed(
          focus: _node,
          bad: widget.error != null,
          fill: p.card2,
          line: false,
          radius: 16,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Writer(
                controller: widget.title,
                focus: _a,
                auto: true,
                hint: widget.titleHint,
                size: 22,
                w: 500,
                head: true,
                height: 1.35,
                max: widget.max,
                action: TextInputAction.next,
                onDone: (_) => _b.requestFocus(),
              ),
              Drop(
                child: widget.error == null
                    ? null
                    : Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: Txt(widget.error!, size: 14, w: 500, color: p.lateInk),
                      ),
              ),
              const SizedBox(height: 4),
              Writer(controller: widget.text, focus: _b, hint: widget.textHint, color: p.fg2, height: 1.5, oneLine: false, max: 5000),
            ],
          ),
        ),
      ),
    );
  }
}

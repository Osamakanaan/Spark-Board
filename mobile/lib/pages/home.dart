import 'dart:math';

import 'package:flutter/material.dart';

import '../core/dates.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/page.dart';
import '../ui/tasks.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'task.dart';
import 'task_new.dart';

/// The overview: what is due, what is late, and how the week went.
class HomePage extends StatefulWidget {
  const HomePage({super.key});
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  String? _picked;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t, today = store.today;
    final open = store.tasks.where((x) => !x.done).toList()..sort(byDue);
    final late = open.where((x) => x.due.compareTo(today) < 0).toList();
    final days = [for (var k = 0; k < 7; k++) addDays(today, k)];
    final week = open.where((x) => days.contains(x.due)).toList();
    final next = open.where((x) => x.due.compareTo(today) >= 0).take(5).toList();
    final focus =
        (store.projects.where((x) => x.status == 'active' && x.due.compareTo(today) >= 0).toList()..sort((a, b) => a.due.compareTo(b.due))).firstOrNull;
    // Opens on the first day that has something in it.
    final day = days.contains(_picked) ? _picked! : days.firstWhere((d) => week.any((x) => x.due == d), orElse: () => today);

    Widget tile(int i, String show, IconData icon, Color color, Color bg, Color fg, String label, {bool loud = false}) {
      final n = store.tasks.where((x) => tiles[show]!(x, today)).length;
      return Expanded(
        child: Rise(
          i,
          child: Press(
            onTap: () => store.go(Spot(Place.tasks, show: show)),
            child: Tile(icon: icon, tint: color, bg: bg, fg: fg, label: label, n: n, unit: t.taskWord(n), loud: loud && n > 0),
          ),
        ),
      );
    }

    return PageBody(
      'home',
      gap: 12,
      children: [
        Rise(
          0,
          child: Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Txt(t.welcome(store.me.firstName), size: 30, w: 500, head: true, height: 1.3, lines: 1),
                      const SizedBox(height: 2),
                      Txt(t.long(fromDay(today)), size: 14.5, color: p.muted),
                      if (store.loaded) Txt(late.isEmpty ? t.subWeek(week.length) : t.subLate(late.length), size: 14.5, color: p.muted),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                const HeadTools(),
              ],
            ),
          ),
        ),
        if (!store.loaded)
          const Skeleton(rows: 4, height: 150, gap: 12)
        else ...[
          if (focus != null) Rise(1, child: _Focus(focus)),
          Row(
            spacing: 12,
            children: [
              tile(2, 'today', Ph.calendarCheckFill, solid(Tone.blue), p.soft(Tone.blue), p.ink(Tone.blue), t.kToday),
              tile(3, 'doing', Ph.lightningFill, solid(Tone.violet), p.soft(Tone.violet), p.ink(Tone.violet), t.kDoing),
            ],
          ),
          Row(
            spacing: 12,
            children: [
              tile(4, 'late', Ph.clockFill, solid(Tone.orange), p.soft(Tone.orange), p.ink(Tone.orange), t.kLate, loud: true),
              tile(5, 'done', Ph.sealCheckFill, solid(Tone.green), p.soft(Tone.green), p.ink(Tone.green), t.kDone),
            ],
          ),
          Rise(
            6,
            child: Panel(
              children: [
                PanelHead(t.thisWeek, end: _Go(t.calendar, () => store.go(const Spot(Place.tasks, cal: true)))),
                _Days(days: days, week: week, day: day, onPick: (d) => setState(() => _picked = d)),
                _DayTasks(
                  key: ValueKey(day),
                  tasks: week.where((x) => x.due == day).toList(),
                  day: day,
                  // Rows of another day are there at once; only the first ones come in.
                  swap: _picked != null,
                ),
              ],
            ),
          ),
          Rise(7, child: const _Chart()),
          Rise(
            8,
            child: Panel(
              children: [
                PanelHead(
                  late.isEmpty ? t.nextList : t.lateList,
                  n: late.isEmpty ? null : late.length,
                  nColor: late_,
                  beside: late.isEmpty ? Pill(t.noLate, icon: Ph.sealCheckFill, bg: p.okSoft, fg: p.okInk) : null,
                  end: _Go(t.showAll, () => store.go(late.isEmpty ? const Spot(Place.tasks) : const Spot(Place.tasks, show: 'late'))),
                ),
                if (late.isEmpty && next.isEmpty) Txt(t.noOpen, color: p.muted) else Rows(late.isEmpty ? next : late, limit: 5, after: 260),
              ],
            ),
          ),
          Rise(9, child: _Split(open, late)),
        ],
      ],
    );
  }
}

class _Go extends StatelessWidget {
  const _Go(this.label, this.onTap);
  final String label;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Sq(Ph.arrowUpRight, label: label, onTap: onTap, outline: true, iconSize: 20);
}

/// A number with its icon. [loud]: solid red.
class Tile extends StatelessWidget {
  const Tile({
    super.key,
    required this.icon,
    required this.tint,
    required this.bg,
    required this.fg,
    required this.label,
    required this.n,
    required this.unit,
    this.loud = false,
    this.big = 34,
    this.under = false,
    this.text,
  });
  final IconData icon;
  final Color tint, bg, fg;
  final String label, unit;
  final int n;
  final bool loud;
  final double big;

  /// The unit on its own line under the number.
  final bool under;
  final String Function(int n)? text;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, narrow = MediaQuery.sizeOf(context).width < 380;
    final number = CountUp(
      n,
      build_: (k) => Txt(text?.call(k) ?? '$k', size: big, w: 500, height: 1.15, color: loud ? Colors.white : null, ltr: true, lines: 1),
    );
    final word = Txt(unit, size: 14.5, color: loud ? const Color(0xffffe1e3) : p.muted, lines: 1);
    return Surface(
      color: loud ? late_ : p.card,
      wash: loud
          ? [
              Wash(Color.lerp(const Color(0xffff9a5c), late_, .74)!, const Offset(1, 0), const Size(1.3, 1.5), .7),
              const Wash.down(Color(0x00780014), to: Color(0x29780014)),
            ]
          : [Wash(tint.withValues(alpha: .17), const Offset(1, 1), const Size(1.2, 1.3), .7)],
      padding: EdgeInsets.symmetric(horizontal: narrow ? 13 : 16, vertical: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            spacing: narrow ? 7 : 9,
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(color: loud ? const Color(0x38ffffff) : bg, shape: BoxShape.circle),
                child: Center(child: Ico(icon, size: 19, color: loud ? Colors.white : fg)),
              ),
              Expanded(child: Txt(label, size: 14.5, height: 1.3, w: 500, color: loud ? Colors.white : null, lines: 2)),
            ],
          ),
          const SizedBox(height: 14),
          if (under) ...[
            number,
            const SizedBox(height: 2),
            word,
          ] else
            Row(
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              spacing: 7,
              children: [
                number,
                Flexible(child: word),
              ],
            ),
        ],
      ),
    );
  }
}

/// The dark card: the project whose deadline is closest, and what is next in it.
class _Focus extends StatelessWidget {
  const _Focus(this.project);
  final Project project;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t, today = store.today;
    final left = daysBetween(today, project.due);
    final next = (store.tasks.where((x) => x.projectId == project.id && !x.done).toList()..sort(byDue)).take(2).toList();
    return Press(
      scale: .985,
      onTap: () => store.go(Spot(Place.project, project: project.id)),
      child: Surface(
        color: p.side,
        wash: [Wash(p.sideGlow.withValues(alpha: .2), const Offset(1, 0), const Size(.95, 1.2), .72)],
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 14,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 12,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Txt(t.focus, size: 14, color: p.sideMuted),
                      const SizedBox(height: 4),
                      Txt(project.name, size: 23, w: 500, head: true, height: 1.35, own: true, color: Colors.white),
                    ],
                  ),
                ),
                Container(
                  constraints: const BoxConstraints(minWidth: 82),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                  decoration: BoxDecoration(color: p.side2, borderRadius: BorderRadius.circular(16)),
                  child: Column(
                    children: [
                      CountUp(left, build_: (n) => Txt('$n', size: 32, w: 600, height: 1.1, color: p.sideAccent)),
                      Txt(t.leftWord(left), size: 12.5, color: p.sideFg2, lines: 1),
                    ],
                  ),
                ),
              ],
            ),
            if (next.isEmpty)
              Txt(project.taskCount > 0 ? t.focusDone : t.focusNone, color: p.sideFg2)
            else
              Column(
                spacing: 6,
                children: [
                  for (final x in next)
                    Press(
                      onTap: () => openTask(context, x.id),
                      child: Container(
                        height: 44,
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        decoration: BoxDecoration(color: p.side2, borderRadius: BorderRadius.circular(12)),
                        child: Row(
                          spacing: 9,
                          children: [
                            Dot(solid(store.toneOf(x)), size: 9),
                            Expanded(child: Txt(x.title, size: 14.5, color: Colors.white, lines: 1, own: true)),
                            _when(p, store, x),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            Column(
              spacing: 9,
              children: [
                Pieces(done: project.doneCount, late: project.lateCount, total: project.taskCount, track: p.side3, color: p.sideAccent),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Txt(t.tasksDone(project.doneCount, project.taskCount), size: 14, color: p.sideMuted),
                    Txt('${project.percent}%', size: 14, w: 600, color: Colors.white, ltr: true),
                  ],
                ),
              ],
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Avatars([...project.leadIds, ...project.memberIds], max: 4, ring: p.side, moreBg: p.side3, moreFg: Colors.white),
                DateChip(due: project.due, done: false, masc: true, onDark: true, text: t.mid(fromDay(project.due)), words: ''),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _when(Pal p, Store store, Task x) {
    final t = store.t, s = dueState(x.due, false, store.today);
    final (text, color) = switch (s.kind) {
      Due.late => (t.dLate(s.days), const Color(0xffff8189)),
      Due.today => (t.dToday, const Color(0xffffb84d)),
      _ => (s.days == 1 ? t.dTom : t.shortDay(x.due), p.sideMuted),
    };
    return Txt(text, size: 13, color: color, lines: 1);
  }
}

/// The next seven days as pills, with a dot for each task.
class _Days extends StatelessWidget {
  const _Days({required this.days, required this.week, required this.day, required this.onPick});
  final List<String> days;
  final List<Task> week;
  final String day;
  final ValueChanged<String> onPick;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;
    return Row(
      spacing: 5,
      children: [
        for (final (k, d) in days.indexed)
          Expanded(
            child: Come(
              after: 140 + k * 24,
              ms: 360,
              build_: (v, child) => Opacity(
                opacity: v.clamp(0.0, 1.0),
                child: Transform.translate(offset: Offset(0, -14 * (1 - v)), child: child),
              ),
              child: Builder(
                builder: (_) {
                  final on = d == day, date = fromDay(d), list = week.where((x) => x.due == d).toList();
                  return Press(
                    label: '${t.long(date)}: ${list.length}',
                    on: on,
                    haptic: true,
                    onTap: () => onPick(d),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      curve: ease,
                      padding: const EdgeInsets.only(top: 10, bottom: 9),
                      decoration: BoxDecoration(color: on ? p.fg : p.card2, borderRadius: BorderRadius.circular(99)),
                      child: Column(
                        children: [
                          Txt('${date.day}', size: 18, w: 500, height: 1.3, color: on ? p.frame : null),
                          Txt(t.weekdayShort(date), size: 11.5, color: on ? p.frame.withValues(alpha: .7) : p.muted, lines: 1),
                          const SizedBox(height: 5),
                          SizedBox(
                            height: 7,
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              spacing: 3,
                              children: [
                                for (final x in list.take(3))
                                  Come(
                                    after: 340 + k * 24,
                                    ms: 260,
                                    curve: spring,
                                    build_: (v, child) => Transform.scale(scale: v, child: child),
                                    child: Dot(solid(store.toneOf(x)), size: 7),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
      ],
    );
  }
}

class _DayTasks extends StatelessWidget {
  const _DayTasks({super.key, required this.tasks, required this.day, required this.swap});
  final List<Task> tasks;
  final String day;
  final bool swap;
  @override
  Widget build(BuildContext context) {
    final t = context.store.t;
    final body = tasks.isEmpty
        ? Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 12,
            children: [
              Txt(t.nothingDay, color: context.pal.muted),
              Btn(
                t.addHere,
                icon: Ph.plusBold,
                kind: Kind.soft,
                small: true,
                onTap: () => openNewTask(context, NewTask(due: day)),
              ),
            ],
          )
        : Rows(tasks, limit: 4, after: swap ? 0 : 220);
    return swap ? Entry(child: body) : body;
  }
}

/// What got finished on each of the last seven days.
class _Chart extends StatelessWidget {
  const _Chart();

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;
    final series = [
      for (var k = 0; k < 7; k++)
        (
          d: addDays(store.today, k - 6),
          n: store.tasks.where((x) => x.doneAt != null && toDay(DateTime.fromMillisecondsSinceEpoch(x.doneAt!)) == addDays(store.today, k - 6)).length,
        ),
    ];
    // One task a day should not look like a record day.
    final most = series.fold(3, (m, x) => max(m, x.n)), sum = series.fold(0, (m, x) => m + x.n);
    return Panel(
      children: [
        PanelHead(
          t.completion,
          end: Row(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            spacing: 6,
            children: [
              Txt('$sum', size: 21, w: 500),
              Txt(t.in7, size: 14.5, color: p.muted),
            ],
          ),
        ),
        SizedBox(
          height: 170,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 8,
            children: [
              for (final (k, x) in series.indexed)
                Expanded(
                  child: Semantics(
                    label: '${t.long(fromDay(x.d))}: ${x.n}',
                    excludeSemantics: true,
                    child: Column(
                      children: [
                        Txt('${x.n}', size: 14, w: 500, color: k == 6 ? null : p.muted),
                        const SizedBox(height: 6),
                        Expanded(
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(12),
                            child: ColoredBox(
                              color: p.card2,
                              child: Align(
                                alignment: Alignment.bottomCenter,
                                child: x.n == 0
                                    ? null
                                    : Come(
                                        after: 200 + k * 24,
                                        ms: 400,
                                        build_: (v, _) => FractionallySizedBox(
                                          heightFactor: (x.n / most * v).clamp(0.0, 1.0),
                                          widthFactor: 1,
                                          child: DecoratedBox(
                                            decoration: BoxDecoration(color: k == 6 ? p.accent : p.faint, borderRadius: BorderRadius.circular(12)),
                                          ),
                                        ),
                                      ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 6),
                        Txt(t.weekdayShort(fromDay(x.d)), size: 11.5, color: k == 6 ? null : p.muted, w: k == 6 ? 500 : 400, lines: 1),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// One bar cut into shares, each growing from its start.
class ShareBar extends StatelessWidget {
  const ShareBar(this.shares, {super.key});
  final List<({int n, Color color})> shares;
  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: SizedBox(
      height: 14,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 5,
        children: [
          for (final (k, x) in shares.indexed)
            Expanded(
              flex: max(1, x.n),
              child: Come(
                after: 200 + k * 36,
                ms: 450,
                build_: (v, _) => FractionallySizedBox(
                  alignment: AlignmentDirectional.centerStart,
                  widthFactor: v.clamp(0.0, 1.0),
                  child: DecoratedBox(
                    decoration: BoxDecoration(color: x.color, borderRadius: BorderRadius.circular(5)),
                  ),
                ),
              ),
            ),
        ],
      ),
    ),
  );
}

/// The open work of each category.
class _Split extends StatelessWidget {
  const _Split(this.open, this.late);
  final List<Task> open, late;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;
    final split = [
      for (final c in store.categories) (c: c, n: open.where((x) => x.categoryId == c.id).length, late: late.where((x) => x.categoryId == c.id).length),
    ].where((x) => x.n > 0).toList()..sort((a, b) => b.n - a.n);
    return Panel(
      children: [
        PanelHead(t.split),
        if (split.isEmpty)
          Txt(t.noOpen, color: p.muted)
        else ...[
          ShareBar([for (final x in split) (n: x.n, color: solid(x.c.tone))]),
          Column(
            children: [
              for (final x in split)
                Press(
                  onTap: () => store.go(Spot(Place.tasks, cat: x.c.id)),
                  child: SizedBox(
                    height: 46,
                    child: Row(
                      spacing: 11,
                      children: [
                        Dot(solid(x.c.tone), size: 12, radius: 4),
                        Expanded(child: Txt(x.c.name, size: 15.5, lines: 1, own: true)),
                        if (x.late > 0) Pill(t.nLate(x.late), bg: p.lateSoft, fg: p.lateInk),
                        Txt('${x.n}', size: 16, w: 600),
                        SizedBox(
                          width: 38,
                          child: Align(
                            alignment: AlignmentDirectional.centerEnd,
                            child: Txt('${(x.n / open.length * 100).round()}%', size: 13.5, color: p.muted, ltr: true),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ],
      ],
    );
  }
}

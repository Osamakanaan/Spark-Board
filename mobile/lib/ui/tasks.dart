import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/dates.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../pages/task.dart';
import '../pages/task_new.dart';
import 'icons.dart';
import 'motion.dart';
import 'theme.dart';
import 'widgets.dart';

int byDue(Task a, Task b) {
  final d = a.due.compareTo(b.due);
  return d != 0 ? d : b.rank - a.rank;
}

int _byDone(Task a, Task b) => (b.doneAt ?? 0) - (a.doneAt ?? 0);

int Function(Task, Task) sorter(String sort) => switch (sort) {
  'prio' => (a, b) => b.rank != a.rank ? b.rank - a.rank : byDue(a, b),
  'new' => (a, b) => b.createdAt - a.createdAt,
  _ => byDue,
};

/// What the filters let through.
class Filters {
  const Filters({this.cat, this.who, this.project, this.sort = 'due'});
  final String? cat, who;

  /// A project's id, or '-' for tasks without one.
  final String? project;
  final String sort;

  int get count => [cat, who, project].nonNulls.length;

  List<Task> on(List<Task> tasks) => [
    for (final x in tasks)
      if ((cat == null || x.categoryId == cat) &&
          (who == null || x.everyone.contains(who)) &&
          (project == null || (project == '-' ? x.projectId == null : x.projectId == project)))
        x,
  ];
}

/// The circle that finishes a task without opening it.
class Tick extends StatelessWidget {
  const Tick(this.task, {super.key});
  final Task task;
  @override
  Widget build(BuildContext context) {
    final t = context.store.t, on = task.done;
    return Press(
      label: '${on ? t.reopen : t.markDone}: ${task.title}',
      haptic: true,
      scale: .88,
      onTap: () => setStatus(context, task, on ? 'doing' : 'done'),
      child: SizedBox.square(
        dimension: 44,
        child: Center(
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            curve: ease,
            width: 24,
            height: 24,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: on ? ok : ok.withValues(alpha: 0),
              border: Border.all(color: on ? ok : context.pal.faint, width: 2),
            ),
            child: on ? const Center(child: Ico(Ph.checkBold, size: 13, color: Colors.white)) : null,
          ),
        ),
      ),
    );
  }
}

/// One task as a row. [flat]: on the page itself, so the row is white.
class TaskRow extends StatelessWidget {
  const TaskRow(this.task, {super.key, this.flat = false, this.hideProject = false});
  final Task task;
  final bool flat, hideProject;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store;
    final bg = flat ? p.card : p.card2;
    final project = hideProject ? null : store.project(task.projectId);
    return Flash(
      id: task.id,
      radius: 16,
      child: Press(
        scale: .985,
        onTap: () => openTask(context, task.id),
        child: Container(
          decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(16)),
          // The circle has a 44-point target around its 24 points.
          padding: const EdgeInsetsDirectional.only(start: 3, end: 13),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(padding: const EdgeInsets.only(top: 2), child: Tick(task)),
              const SizedBox(width: 1),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Txt(task.title, size: 16, w: 500, height: 1.5, lines: 2, own: true, color: task.done ? p.muted : null, strike: task.done),
                      const SizedBox(height: 7),
                      SizedBox(
                        height: 28,
                        child: Row(
                          children: [
                            Expanded(
                              child: Row(
                                spacing: 9,
                                children: [
                                  DateChip.of(task, short: true, small: true),
                                  Flexible(child: CatDot(task.categoryId, name: project?.name)),
                                  if (task.high) const Hot(size: 15),
                                  if (task.moveCount > 0) Moved(task.moveCount, height: 22),
                                ],
                              ),
                            ),
                            const SizedBox(width: 9),
                            Avatars(task.everyone, max: 2, size: 26, ring: bg),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Rows under each other; past [limit] the rest waits behind a button.
class Rows extends StatefulWidget {
  const Rows(this.tasks, {super.key, this.limit, this.flat = false, this.hideProject = false, this.after = 160});
  final List<Task> tasks;
  final int? limit;
  final bool flat, hideProject;
  final double after;
  @override
  State<Rows> createState() => _RowsState();
}

class _RowsState extends State<Rows> {
  bool _all = false;
  @override
  Widget build(BuildContext context) {
    final shown = widget.limit == null || _all ? widget.tasks : widget.tasks.take(widget.limit!).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        for (final (i, x) in shown.indexed)
          Rise(
            min(i, 9),
            key: ValueKey(x.id),
            after: widget.after,
            gap: 22,
            ms: 320,
            child: TaskRow(x, flat: widget.flat, hideProject: widget.hideProject),
          ),
        if (shown.length < widget.tasks.length) More(widget.tasks.length - shown.length, onTap: () => setState(() => _all = true)),
      ],
    );
  }
}

class More extends StatelessWidget {
  const More(this.n, {super.key, required this.onTap});
  final int n;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Press(
    onTap: onTap,
    child: SizedBox(
      height: 44,
      child: Center(child: Txt(context.store.t.showMore(n), size: 14.5, w: 500, color: context.pal.muted)),
    ),
  );
}

const _doneShown = 6;

/// The list: late, today, tomorrow, this week, later, done.
List<Widget> taskList(BuildContext context, List<Task> tasks, {required String sort, bool hideProject = false, int first = 2}) {
  final store = context.store, t = store.t, p = context.pal;
  final groups = <String, List<Task>>{};
  for (final x in tasks) {
    final s = dueState(x.due, x.done, store.today);
    (groups[s.kind == Due.soon ? (s.days == 1 ? 'tomorrow' : 'week') : s.kind.name] ??= []).add(x);
  }
  final names = {'late': t.kLate, 'today': t.dToday, 'tomorrow': t.gTomorrow, 'week': t.thisWeek, 'later': t.gLater, 'done': t.gDone};
  var i = first;
  return [
    for (final MapEntry(key: key, value: name) in names.entries)
      if (groups[key] case final list?)
        Rise(
          i++,
          key: ValueKey(key),
          child: Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Row(
                    spacing: 6,
                    children: [
                      Flexible(child: Txt(name, size: 19, w: 500, head: true, color: key == 'late' ? late_ : null)),
                      Txt('(${list.length})', size: 19, w: 500, color: p.muted),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                Rows(
                  list..sort(key == 'done' ? _byDone : sorter(sort)),
                  flat: true,
                  hideProject: hideProject,
                  limit: key == 'done' ? _doneShown : null,
                  after: i * 28.0,
                ),
              ],
            ),
          ),
        ),
  ];
}

class NoTasks extends StatelessWidget {
  const NoTasks({super.key, this.onClear, this.defaults = const NewTask()});

  /// Not null when it is the filters that leave nothing.
  final VoidCallback? onClear;
  final NewTask defaults;
  @override
  Widget build(BuildContext context) {
    final t = context.store.t;
    return Rise(
      2,
      child: Empty(
        onClear == null ? t.noTasks : t.noMatch,
        action: onClear == null
            ? Btn(t.newTask, icon: Ph.plusBold, kind: Kind.accent, small: true, onTap: () => openNewTask(context, defaults))
            : Btn(t.clearFilters, small: true, onTap: onClear),
      ),
    );
  }
}

// ---------- board ----------

/// The four steps side by side. Hold a card to carry it to another one.
class Board extends StatefulWidget {
  const Board({super.key, required this.tasks, required this.sort, this.side = 16, this.defaults = const NewTask(), this.hideProject = false, this.first = 2});
  final List<Task> tasks;
  final String sort;

  /// How far the page keeps from the edge of the screen; the board itself runs to it.
  final double side;
  final NewTask defaults;
  final bool hideProject;
  final int first;
  @override
  State<Board> createState() => _BoardState();
}

class _BoardState extends State<Board> {
  final _scroll = ScrollController();
  final _row = GlobalKey();
  bool _allDone = false;
  String? _held;
  int? _over;
  double _width = 300;
  Timer? _edge;

  @override
  void dispose() {
    _edge?.cancel();
    _scroll.dispose();
    super.dispose();
  }

  /// Which column is under the finger, and a turn to the next one when it waits at the edge.
  void _drag(Offset at) {
    final box = _row.currentContext!.findRenderObject()! as RenderBox;
    final x = box.globalToLocal(at).dx;
    final n = ((context.rtl ? box.size.width - x : x) / _width).floor().clamp(0, 3);
    if (n != _over) {
      HapticFeedback.selectionClick();
      setState(() => _over = n);
    }
    final w = MediaQuery.sizeOf(context).width;
    final side = at.dx < 44 ? -1 : (at.dx > w - 44 ? 1 : 0);
    if (side == 0) {
      _edge?.cancel();
      _edge = null;
    } else {
      _edge ??= Timer.periodic(const Duration(milliseconds: 520), (_) => _turn(context.rtl ? -side : side, at));
    }
  }

  void _turn(int by, Offset at) {
    final to = ((_scroll.offset / _width).round() + by) * _width;
    _scroll.animateTo(to.clamp(0, _scroll.position.maxScrollExtent), duration: const Duration(milliseconds: 320), curve: ease).then((_) {
      if (_held != null) _drag(at);
    });
  }

  void _drop(Task task) {
    _edge?.cancel();
    _edge = null;
    final to = _over == null ? null : taskStatuses[_over!];
    setState(() => _held = _over = null);
    if (to != null) setStatus(context, task, to);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.store.t, p = context.pal;
    _width = min(MediaQuery.sizeOf(context).width * .86, 340);
    final columns = <Widget>[];
    for (final (c, status) in taskStatuses.indexed) {
      final items = widget.tasks.where((x) => x.status == status).toList()..sort(status == 'done' ? _byDone : sorter(widget.sort));
      final shown = status == 'done' && !_allDone ? items.take(_doneShown).toList() : items;
      final over = _held != null && _over == c;
      columns.add(
        AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: _width,
          padding: const EdgeInsets.all(6),
          decoration: BoxDecoration(
            color: over ? p.accentSoft : p.accentSoft.withValues(alpha: 0),
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: over ? p.accent : (_held != null ? p.line2 : Colors.transparent), width: 1.5),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Rise(
                widget.first + c,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(8, 2, 8, 8),
                  child: SizedBox(
                    height: 44,
                    child: Row(
                      children: [
                        Txt(t.status(status), size: 22, w: 500, head: true),
                        hGap,
                        Txt('(${items.length})', size: 22, w: 500, color: p.muted),
                        const Spacer(),
                        if (status != 'done')
                          Sq(
                            Ph.plusBold,
                            label: '${t.newTask}: ${t.status(status)}',
                            outline: true,
                            radius: 99,
                            size: 40,
                            iconSize: 16,
                            fg: p.muted,
                            onTap: () => openNewTask(context, widget.defaults.but(status: status)),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
              for (final (k, x) in shown.indexed)
                Padding(
                  key: ValueKey(x.id),
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Rise(widget.first + c + k + 1, child: _held == null || _held == x.id ? _card(x) : IgnorePointer(child: _card(x))),
                ),
              if (items.isEmpty) Rise(widget.first + c + 1, child: Empty(_held == null ? t.empty : t.dropHere, big: false)),
              if (shown.length < items.length) More(items.length - shown.length, onTap: () => setState(() => _allDone = true)),
            ],
          ),
        ),
      );
    }
    return SingleChildScrollView(
      controller: _scroll,
      scrollDirection: Axis.horizontal,
      physics: _Snap(_width, parent: const ClampingScrollPhysics()),
      padding: EdgeInsets.symmetric(horizontal: widget.side - 6),
      child: IntrinsicHeight(
        child: Row(key: _row, crossAxisAlignment: CrossAxisAlignment.stretch, children: columns),
      ),
    );
  }

  Widget _card(Task x) {
    final card = TaskCard(x, hideProject: widget.hideProject);
    return LongPressDraggable<String>(
      data: x.id,
      delay: const Duration(milliseconds: 260),
      maxSimultaneousDrags: 1,
      onDragStarted: () {
        HapticFeedback.mediumImpact();
        setState(() {
          _held = x.id;
          _over = taskStatuses.indexOf(x.status);
        });
      },
      onDragUpdate: (d) => _drag(d.globalPosition),
      onDragEnd: (_) => _drop(x),
      feedback: _Held(width: _width - 12, child: card),
      childWhenDragging: Opacity(opacity: .35, child: card),
      child: card,
    );
  }
}

/// The card in the hand: a little tilted, with a shadow under it.
class _Held extends StatelessWidget {
  const _Held({required this.width, required this.child});
  final double width;
  final Widget child;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder(
    tween: Tween(begin: 0.0, end: 1.0),
    duration: const Duration(milliseconds: 180),
    curve: ease,
    child: SizedBox(width: width, child: child),
    builder: (context, t, child) => Transform.rotate(
      angle: .03 * t * (context.rtl ? -1 : 1),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          boxShadow: [BoxShadow(color: Color.fromRGBO(20, 20, 30, .2 * t), offset: const Offset(0, 14), blurRadius: 30)],
        ),
        child: child,
      ),
    ),
  );
}

/// Stops at the start of a column.
class _Snap extends ScrollPhysics {
  const _Snap(this.width, {super.parent});
  final double width;

  @override
  _Snap applyTo(ScrollPhysics? ancestor) => _Snap(width, parent: buildParent(ancestor));

  @override
  Simulation? createBallisticSimulation(ScrollMetrics position, double velocity) {
    if (position.outOfRange) return super.createBallisticSimulation(position, velocity);
    var page = position.pixels / width;
    page = velocity.abs() < 200 ? page.roundToDouble() : (velocity > 0 ? page.ceilToDouble() : page.floorToDouble());
    final to = (page * width).clamp(position.minScrollExtent, position.maxScrollExtent);
    if ((to - position.pixels).abs() < .5) return null;
    return ScrollSpringSimulation(
      SpringDescription.withDampingRatio(mass: .5, stiffness: 120, ratio: 1.05),
      position.pixels,
      to,
      velocity,
      tolerance: toleranceFor(position),
    );
  }

  @override
  bool get allowImplicitScrolling => false;
}

class TaskCard extends StatelessWidget {
  const TaskCard(this.task, {super.key, this.hideProject = false});
  final Task task;
  final bool hideProject;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store;
    final project = hideProject ? null : store.project(task.projectId);
    Widget count(IconData icon, String n, String label) => Semantics(
      label: '$label: $n',
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: 5,
        children: [
          Ico(icon, size: 17, color: p.muted),
          Txt(n, size: 13.5, color: p.muted, ltr: true),
        ],
      ),
    );
    return Flash(
      id: task.id,
      radius: 18,
      child: Press(
        scale: .985,
        onTap: () => openTask(context, task.id),
        child: Container(
          decoration: BoxDecoration(color: p.card, borderRadius: BorderRadius.circular(18)),
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Txt(task.title, size: 18, w: 500, height: 1.36, own: true, color: task.done ? p.muted : null),
              if (task.description.isNotEmpty) ...[
                const SizedBox(height: 8),
                Txt(task.description, size: 14.5, height: 1.5, color: p.fg2, lines: 2, own: true),
              ],
              const SizedBox(height: 9),
              Wrap(spacing: 12, runSpacing: 4, children: [CatDot(task.categoryId), if (project != null) ProjectLabel(project.name)]),
              const SizedBox(height: 12),
              Row(
                spacing: 6,
                children: [
                  Flexible(child: DateChip.of(task)),
                  if (task.moveCount > 0) Moved(task.moveCount, height: 32),
                ],
              ),
              Container(height: 1, color: p.line, margin: const EdgeInsets.only(top: 14, bottom: 12)),
              Row(
                spacing: 12,
                children: [
                  Avatars(task.everyone, ring: p.card),
                  const Spacer(),
                  if (task.high) const Hot(),
                  if (task.commentCount > 0) count(Ph.chatCircleDots, '${task.commentCount}', store.t.activity),
                  if (task.checkTotal > 0) count(Ph.checkSquare, '${task.checkDone}/${task.checkTotal}', store.t.checklist),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------- calendar ----------

/// The month with a dot for each task, and what is on the chosen day under it.
class CalendarView extends StatefulWidget {
  const CalendarView({super.key, required this.tasks, this.projects = const [], this.defaults = const NewTask(), this.hideProject = false, this.first = 2});
  final List<Task> tasks;
  final List<Project> projects;
  final NewTask defaults;
  final bool hideProject;
  final int first;
  @override
  State<CalendarView> createState() => _CalendarViewState();
}

class _CalendarViewState extends State<CalendarView> {
  late String _day = context.storeNow.today;
  late DateTime _month = fromDay(_day).copyWith(day: 1);
  int _turns = 0;

  void _go(int n) => setState(() => _month = DateTime(_month.year, _month.month + n));

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t, p = context.pal, today = store.today;
    List<Task> on(String d) => widget.tasks.where((x) => x.due == d).toList()..sort((a, b) => a.done != b.done ? (a.done ? 1 : -1) : byDue(a, b));
    List<Project> ending(String d) => widget.projects.where((x) => x.due == d && !x.done).toList();
    final cells = t.monthCells(_month);
    final tasks = on(_day), projects = ending(_day);

    Widget cell(DateTime d) {
      final day = toDay(d), list = on(day), chosen = day == _day;
      final fg = chosen
          ? p.frame
          : d.month != _month.month
          ? p.faint
          : p.fg;
      return Expanded(
        child: Press(
          label: '${t.long(d)}: ${list.length}',
          on: chosen,
          haptic: true,
          scale: .92,
          onTap: () => setState(() {
            _day = day;
            _turns++;
          }),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            height: 50,
            margin: const EdgeInsets.all(2),
            decoration: BoxDecoration(color: chosen ? p.fg : p.fg.withValues(alpha: 0), borderRadius: BorderRadius.circular(14)),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              spacing: 5,
              children: [
                Txt('${d.day}', size: 16, height: 1.1, w: day == today ? 600 : 500, color: day == today && !chosen ? p.accent : fg),
                SizedBox(
                  height: 6,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    spacing: 3,
                    children: [
                      if (ending(day).isNotEmpty) Dot(fg, size: 6, radius: 2),
                      for (final x in list.take(3)) Dot(tiles['late']!(x, today) ? late_ : solid(store.toneOf(x)), size: 6),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        Rise(
          widget.first,
          child: GestureDetector(
            onHorizontalDragEnd: (d) {
              final v = d.primaryVelocity ?? 0;
              if (v.abs() > 250) _go((v < 0) == !context.rtl ? 1 : -1);
            },
            child: Panel(
              children: [
                Row(
                  children: [
                    Expanded(child: Txt(t.month(_month), size: 19, w: 500, head: true, lines: 1)),
                    if (toDay(_month).substring(0, 7) != today.substring(0, 7) || _day != today) ...[
                      Btn(
                        t.dToday,
                        kind: Kind.line,
                        small: true,
                        onTap: () => setState(() {
                          _day = today;
                          _month = fromDay(today).copyWith(day: 1);
                          _turns++;
                        }),
                      ),
                      hGap,
                    ],
                    Sq(Ph.caretLeftBold, label: t.prev, onTap: () => _go(-1), outline: true),
                    hGap,
                    Sq(Ph.caretRightBold, label: t.next, onTap: () => _go(1), outline: true),
                  ],
                ),
                Column(
                  children: [
                    Row(
                      children: [for (final w in t.week) Expanded(child: Txt(w, size: 12, color: p.muted, center: true, lines: 1))],
                    ),
                    const SizedBox(height: 4),
                    for (var i = 0; i < cells.length; i += 7) Row(children: [for (final d in cells.skip(i).take(7)) cell(d)]),
                  ],
                ),
              ],
            ),
          ),
        ),
        Rise(
          widget.first + 1,
          child: Panel(
            children: [
              PanelHead(
                t.long(fromDay(_day)),
                end: _day.compareTo(today) < 0
                    ? null
                    : Sq(
                        Ph.plusBold,
                        label: t.addHere,
                        outline: true,
                        onTap: () => openNewTask(context, widget.defaults.but(due: _day)),
                      ),
              ),
              for (final x in projects) _ProjectDue(x),
              if (tasks.isNotEmpty)
                Entry(
                  key: ValueKey('$_day$_turns'),
                  child: Rows(tasks, hideProject: widget.hideProject, after: 0),
                )
              else if (projects.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Txt(t.nothingDay, color: p.muted),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// A project's deadline: the dark one among the tasks.
class _ProjectDue extends StatelessWidget {
  const _ProjectDue(this.project);
  final Project project;
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Press(
      onTap: () => context.storeNow.go(Spot(Place.project, project: project.id)),
      child: Container(
        height: 44,
        padding: const EdgeInsets.symmetric(horizontal: 13),
        decoration: BoxDecoration(color: p.dark ? p.fg : p.side, borderRadius: BorderRadius.circular(12)),
        child: Row(
          spacing: 9,
          children: [
            Ico(Ph.flagBannerFill, size: 17, color: p.dark ? p.fgAccent : p.sideAccent),
            Expanded(child: Txt(project.name, size: 14.5, w: 500, color: p.dark ? p.frame : Colors.white, lines: 1, own: true)),
          ],
        ),
      ),
    );
  }
}

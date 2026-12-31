import 'package:flutter/material.dart';

import '../core/store.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/page.dart';
import '../ui/pickers.dart';
import '../ui/sheet.dart';
import '../ui/tasks.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'task_new.dart';

/// All tasks, or those of a category, a person or one of the overview's numbers: as a list, a board or a calendar.
class TasksPage extends StatefulWidget {
  const TasksPage({super.key});
  @override
  State<TasksPage> createState() => _TasksPageState();
}

class _TasksPageState extends State<TasksPage> {
  String? _project;
  String _sort = 'due';

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t, spot = store.last(Place.tasks);
    final mode = spot.cal ? 'cal' : (spot.show != null ? 'list' : store.mode);
    final category = store.category(spot.cat), person = store.person(spot.who);
    final f = Filters(cat: spot.cat, who: spot.who, project: _project, sort: _sort);
    final test = tiles[spot.show];
    final tasks = f.on(test == null ? store.tasks : store.tasks.where((x) => test(x, store.today)).toList());
    final fresh = NewTask(category: category?.id, who: person?.id);

    void clear() {
      setState(() => _project = null);
      store.narrow(Spot(Place.tasks, cal: spot.cal));
    }

    final (Widget? lead, String title) = switch (spot.show) {
      'today' => (null, t.kToday),
      'doing' => (null, t.kDoing),
      'late' => (null, t.kLate),
      'done' => (null, t.kDone),
      _ when category != null => (Dot(solid(category.tone), size: 18, radius: 6), category.name),
      _ when person != null => (Avatar(person.id, size: 36), person.id == store.me.id ? t.mine : person.name),
      _ => (null, spot.cal ? t.calendar : t.board),
    };

    return PageBody(
      'tasks-$mode-${spot.cat}-${spot.who}-${spot.show}',
      children: [
        PageHead(
          title,
          lead: lead,
          beside: !spot.narrowed
              ? null
              : [
                  if (category != null && store.me.admin) ...[
                    Sq(
                      Ph.pencilSimple,
                      label: t.editCat,
                      bg: context.pal.card,
                      iconSize: 20,
                      onTap: () => openSheet<void>(context, (_) => CategorySheet(category)),
                    ),
                    hGap,
                  ],
                  Sq(Ph.xBold, label: t.clearFilters, bg: context.pal.card, onTap: clear),
                ],
        ),
        Rise(
          1,
          child: ViewBar(
            mode: mode,
            onMode: (m) {
              if (m != 'cal') store.setMode(m);
              store.narrow(Spot(Place.tasks, cat: spot.cat, who: spot.who, show: m == 'list' ? spot.show : null, cal: m == 'cal'));
            },
            filters: f,
            onFilters: (n) {
              setState(() {
                _project = n.project;
                _sort = n.sort;
              });
              if (n.cat != spot.cat || n.who != spot.who) store.narrow(Spot(Place.tasks, cat: n.cat, who: n.who, show: spot.show, cal: spot.cal));
            },
          ),
        ),
        if (!store.loaded)
          const Skeleton(rows: 6, height: 86)
        else if (mode == 'cal')
          CalendarView(
            tasks: tasks,
            projects: spot.narrowed
                ? const []
                : [
                    for (final x in store.projects)
                      if (_project == null || x.id == _project) x,
                  ],
            defaults: fresh,
          )
        else if (tasks.isEmpty)
          NoTasks(onClear: f.count > 0 || spot.show != null ? clear : null, defaults: fresh)
        else if (mode == 'board')
          Bleed((side) => Board(tasks: tasks, sort: _sort, side: side, defaults: fresh))
        else
          ...taskList(context, tasks, sort: _sort),
      ],
    );
  }
}

/// List, board or calendar, and the button with the filters behind it.
class ViewBar extends StatelessWidget {
  const ViewBar({super.key, required this.mode, required this.onMode, required this.filters, required this.onFilters, this.project = true, this.filter = true});
  final String mode;
  final ValueChanged<String> onMode;
  final Filters filters;
  final ValueChanged<Filters> onFilters;

  /// Whether tasks of several projects are shown, and whether there is enough to filter.
  final bool project, filter;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, t = context.store.t, n = filters.count;
    return Row(
      spacing: 8,
      children: [
        Expanded(
          child: Seg<String>(
            value: mode,
            onChange: onMode,
            options: [
              (v: 'list', label: t.list, icon: Ph.listChecks, n: null),
              (v: 'board', label: t.boardV, icon: Ph.kanban, n: null),
              (v: 'cal', label: t.calV, icon: Ph.calendarBlank, n: null),
            ],
          ),
        ),
        if (filter)
          Stack(
            clipBehavior: Clip.none,
            children: [
              Sq(
                Ph.slidersHorizontal,
                label: t.options,
                size: 46,
                radius: 14,
                iconSize: 20,
                bg: n > 0 ? p.fg : p.card,
                fg: n > 0 ? p.frame : p.fg2,
                onTap: () => openSheet<void>(context, (_) => _FilterSheet(filters, onFilters, project: project, sort: mode != 'cal')),
              ),
              if (n > 0)
                PositionedDirectional(
                  top: -5,
                  end: -5,
                  child: IgnorePointer(
                    child: Container(
                      width: 20,
                      height: 20,
                      decoration: const BoxDecoration(color: accent, shape: BoxShape.circle),
                      child: Center(child: Txt('$n', size: 12, w: 600, height: 1, color: Colors.white)),
                    ),
                  ),
                ),
            ],
          ),
      ],
    );
  }
}

class _FilterSheet extends StatefulWidget {
  const _FilterSheet(this.start, this.onChange, {required this.project, required this.sort});
  final Filters start;
  final ValueChanged<Filters> onChange;
  final bool project, sort;
  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late Filters _f = widget.start;

  void _set({String? cat, String? who, String? project, String? sort}) {
    // '*' stands for all of them.
    String? pick(String? v, String? old) => v == null ? old : (v == '*' ? null : v);
    setState(() => _f = Filters(cat: pick(cat, _f.cat), who: pick(who, _f.who), project: pick(project, _f.project), sort: sort ?? _f.sort));
    widget.onChange(_f);
  }

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t, me = store.me.id;
    return Sheet(
      title: t.options,
      gap: 16,
      footer: _f.count == 0
          ? null
          : Btn(
              t.clearFilters,
              kind: Kind.soft,
              wide: true,
              onTap: () => _set(cat: '*', who: '*', project: '*'),
            ),
      children: [
        Field(
          t.assignee,
          child: Dropdown(
            label: t.assignee,
            icon: _f.who == null ? Ph.user : null,
            value: _f.who ?? '*',
            options: [
              Opt('*', t.everyone),
              Opt(me, t.mine, who: me),
              for (final p in store.people)
                if (p.id != me && (p.active || p.id == _f.who)) Opt(p.id, p.name, who: p.id),
            ],
            onChange: (v) => _set(who: v),
          ),
        ),
        Field(
          t.category,
          child: Dropdown(
            label: t.category,
            icon: _f.cat == null ? Ph.funnelSimple : null,
            value: _f.cat ?? '*',
            options: [
              Opt('*', t.allCats),
              for (final c in store.categories)
                if (c.active || c.id == _f.cat) Opt(c.id, c.name, color: solid(c.tone)),
            ],
            onChange: (v) => _set(cat: v),
          ),
        ),
        if (widget.project)
          Field(
            t.project,
            child: Dropdown(
              label: t.project,
              icon: Ph.folderSimple,
              value: _f.project ?? '*',
              options: [
                Opt('*', t.allProjects),
                Opt('-', t.noProject),
                for (final p in store.projects)
                  if (!p.done || p.id == _f.project) Opt(p.id, p.name),
              ],
              onChange: (v) => _set(project: v),
            ),
          ),
        if (widget.sort)
          Field(
            t.sortBy,
            child: Dropdown(
              label: t.sortBy,
              icon: Ph.sortAscending,
              value: _f.sort,
              options: [Opt('due', t.sDue), Opt('prio', t.sPrio), Opt('new', t.sNew)],
              onChange: (v) => _set(sort: v),
            ),
          ),
      ],
    );
  }
}

import 'package:flutter/material.dart' hide Step;

import '../core/api.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../ui/due.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/page.dart';
import '../ui/pickers.dart';
import '../ui/tasks.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'task.dart';
import 'task_new.dart';
import 'tasks.dart';

const _order = ['active', 'coming', 'postponed', 'on_hold', 'done'];

class ProjectsPage extends StatefulWidget {
  const ProjectsPage({super.key});
  @override
  State<ProjectsPage> createState() => _ProjectsPageState();
}

class _ProjectsPageState extends State<ProjectsPage> {
  String _status = 'all';
  int _turns = 0;

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t;
    final list = store.projects.where((p) => _status == 'all' || p.status == _status).toList()
      ..sort((a, b) {
        final s = _order.indexOf(a.status) - _order.indexOf(b.status);
        return s != 0 ? s : (a.done ? (b.doneAt ?? 0) - (a.doneAt ?? 0) : a.due.compareTo(b.due));
      });
    int count(String s) => store.projects.where((p) => p.status == s).length;
    return PageBody(
      'projects',
      gap: 12,
      children: [
        PageHead(t.projects, action: (label: t.newProject, run: () => openNewProject(context))),
        if (store.projects.isNotEmpty)
          Bleed(
            (side) => Rise(
              1,
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: EdgeInsets.symmetric(horizontal: side),
                child: Seg<String>(
                  scroll: true,
                  value: _status,
                  onChange: (v) => setState(() {
                    _status = v;
                    _turns++;
                  }),
                  options: [
                    (v: 'all', label: t.all, icon: null, n: store.projects.length),
                    for (final s in projectStatuses)
                      if (count(s) > 0 || s == _status) (v: s, label: t.projectStatus(s), icon: null, n: count(s)),
                  ],
                ),
              ),
            ),
          ),
        if (!store.loaded)
          const Skeleton(rows: 3, height: 220, gap: 12)
        else if (list.isEmpty)
          Rise(
            2,
            child: Empty(
              store.projects.isEmpty ? t.noProjects : t.noProjectsHere,
              action: Btn(t.newProject, icon: Ph.plusBold, kind: Kind.accent, small: true, onTap: () => openNewProject(context)),
            ),
          )
        else
          Entry(
            key: ValueKey('$_status$_turns'),
            child: Column(
              spacing: 12,
              children: [for (final (k, p) in list.indexed) Rise(_turns == 0 ? k + 2 : k, key: ValueKey(p.id), child: _ProjectCard(p))],
            ),
          ),
      ],
    );
  }
}

class _ProjectCard extends StatelessWidget {
  const _ProjectCard(this.project);
  final Project project;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, x = project;
    return Press(
      scale: .985,
      onTap: () => store.go(Spot(Place.project, project: x.id)),
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(color: p.card, borderRadius: BorderRadius.circular(20)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              spacing: 6,
              children: [
                StatusChip(x.status),
                const Spacer(),
                if (x.moveCount > 0) Moved(x.moveCount, height: 32),
                // A small phone has room for "2 days late" alone.
                DateChip.project(x, short: MediaQuery.sizeOf(context).width < 380),
              ],
            ),
            const SizedBox(height: 14),
            Txt(x.name, size: 22, w: 500, head: true, height: 1.35, own: true, color: x.done ? p.muted : null),
            if (x.description.isNotEmpty) ...[const SizedBox(height: 5), Txt(x.description, height: 1.5, color: p.muted, lines: 2, own: true)],
            const SizedBox(height: 16),
            Progress(x),
            const SizedBox(height: 16),
            Row(
              spacing: 10,
              children: [
                Avatars([...x.leadIds, ...x.memberIds], max: 4, ring: p.card),
                Expanded(
                  child: Txt(
                    x.leadIds.map((id) => store.person(id)?.name).nonNulls.join(store.t.ar ? '، ' : ', '),
                    size: 14,
                    color: p.muted,
                    lines: 1,
                    own: true,
                  ),
                ),
                if (!x.done && x.lateCount > 0) LateChip(x.lateCount),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class ProjectPage extends StatefulWidget {
  const ProjectPage(this.id, {super.key});
  final String id;
  @override
  State<ProjectPage> createState() => _ProjectPageState();
}

class _ProjectPageState extends State<ProjectPage> {
  late final Store _store = context.storeNow;

  /// With its log of moves, once the server has answered.
  Project? _full;
  bool _moving = false, _cal = false;

  /// Why the server's answer is missing.
  String? _failed;
  Filters _f = const Filters();
  int _turns = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await _store.api('/projects/${widget.id}?today=${_store.today}');
      if (mounted) setState(() => _full = Project(r['project']));
    } catch (e) {
      if (mounted) setState(() => _failed = codeOf(e));
    }
  }

  void _apply(Json project) {
    if (mounted) setState(() => _full = Project(project));
    _store.putProject(Project(project));
  }

  Future<void> _patch(Json body) async {
    final r = await _store.attempt(() => _store.api('/projects/${widget.id}?today=${_store.today}', method: 'PATCH', body: body));
    if (r != null) _apply(r['project']);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;
    // The list has the newest counts; the answer for this project adds the log.
    final x = store.project(widget.id) ?? _full;
    final head = Rise(
      0,
      child: SizedBox(
        height: 46,
        child: Row(
          children: [
            Expanded(
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: Press(
                  onTap: store.back,
                  child: SizedBox(
                    height: 46,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      spacing: 9,
                      children: [
                        Ico(Ph.arrowLeft, size: 20, color: p.fg2),
                        Txt(t.projects, size: 16, w: 500, color: p.fg2),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            const HeadTools(),
          ],
        ),
      ),
    );
    if (x == null) return PageBody('project', children: [head, _failed != null ? Empty(t.error(_failed!)) : const Skeleton(rows: 6)]);

    final all = store.tasks.where((k) => k.projectId == x.id).toList(), tasks = _f.on(all);
    final used = all.map((k) => k.categoryId).toSet();
    final mode = _cal ? 'cal' : store.mode;
    final fresh = NewTask(project: x.id);

    return PageBody(
      'project-${x.id}',
      children: [
        head,
        Rise(
          1,
          child: Panel(
            gap: 16,
            children: [
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  StatusChip(x.status),
                  for (final c in store.categories)
                    if (used.isEmpty ? x.categoryIds.contains(c.id) : used.contains(c.id)) Tag(c.id),
                  if (x.moveCount > 0) Moved(x.moveCount, height: 27),
                ],
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Out(
                    child: EditText(value: x.name, onSave: (v) => _patch({'name': v}), needed: true, max: 120, size: 27, w: 500, head: true, height: 1.32),
                  ),
                  const SizedBox(height: 4),
                  Out(
                    child: EditText(
                      value: x.description,
                      onSave: (v) => _patch({'description': v}),
                      hint: t.tDescPh,
                      max: 5000,
                      size: 16,
                      color: p.fg2,
                      height: 1.55,
                    ),
                  ),
                ],
              ),
              Progress(x),
              Row(
                spacing: 12,
                children: [
                  Expanded(
                    child: _Labelled(t.lead, PeoplePicker(label: t.lead, value: x.leadIds, onChange: (ids) => _patch({'leadIds': ids}))),
                  ),
                  Expanded(
                    child: _Labelled(
                      t.statusL,
                      Dropdown(label: t.statusL, value: x.status, options: statusOpts(context), onChange: (v) => _patch({'status': v})),
                    ),
                  ),
                ],
              ),
              if (x.memberIds.isNotEmpty)
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Txt(t.people, size: 14, color: p.muted),
                    Avatars(x.memberIds, max: 5, size: 36, ring: p.card),
                  ],
                ),
            ],
          ),
        ),
        Rise(
          2,
          child: Panel(
            gap: 16,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  DueBlock(
                    due: x.due,
                    done: x.done,
                    masc: true,
                    onMove: () => setState(() => _moving = !_moving),
                    warnings: [if (!x.done && x.lateCount > 0) t.lateTasks(x.lateCount)],
                  ),
                  Drop(
                    child: !_moving
                        ? null
                        : Padding(
                            padding: const EdgeInsets.only(top: 12),
                            child: MoveForm(
                              path: '/projects/${x.id}/move-deadline?today=${store.today}',
                              due: x.due,
                              onCancel: () => setState(() => _moving = false),
                              onDone: (r) {
                                _moving = false;
                                _apply(r['project']);
                              },
                            ),
                          ),
                  ),
                ],
              ),
              Txt(t.pLog, size: 18, w: 500, head: true),
              if (_full == null && _failed == 'offline')
                Lost(
                  again: () {
                    setState(() => _failed = null);
                    _load();
                  },
                )
              else
                Log(createdAt: x.createdAt, createdBy: x.leadId, moves: _full?.moves ?? const [], doneAt: x.doneAt, project: true),
            ],
          ),
        ),
        Rise(
          3,
          child: Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Row(
              children: [
                Expanded(child: Txt(t.pTasks, size: 23, w: 500, head: true)),
                Sq(Ph.plusBold, label: t.newTask, bg: accent, fg: Colors.white, onTap: () => openNewTask(context, fresh)),
              ],
            ),
          ),
        ),
        Rise(
          4,
          child: ViewBar(
            mode: mode,
            onMode: (m) {
              setState(() {
                _cal = m == 'cal';
                _turns++;
              });
              if (m != 'cal') store.setMode(m);
            },
            filters: _f,
            onFilters: (f) => setState(() => _f = f),
            project: false,
            filter: all.length > 5,
          ),
        ),
        if (mode == 'cal')
          Entry(
            key: ValueKey('cal$_turns'),
            child: CalendarView(tasks: tasks, projects: [x], defaults: fresh, hideProject: true, first: _turns == 0 ? 5 : 0),
          )
        else if (tasks.isEmpty)
          NoTasks(
            onClear: _f.count > 0 && all.isNotEmpty ? () => setState(() => _f = Filters(sort: _f.sort)) : null,
            defaults: fresh,
          )
        else if (mode == 'board')
          Bleed(
            (side) => Entry(
              key: ValueKey('board$_turns'),
              child: Board(tasks: tasks, sort: _f.sort, side: side, defaults: fresh, hideProject: true, first: _turns == 0 ? 5 : 0),
            ),
          )
        else
          ...taskList(context, tasks, sort: _f.sort, hideProject: true, first: 5),
      ],
    );
  }
}

class _Labelled extends StatelessWidget {
  const _Labelled(this.label, this.child);
  final String label;
  final Widget child;
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: 7,
    children: [
      Txt(label, size: 14, color: context.pal.muted),
      child,
    ],
  );
}

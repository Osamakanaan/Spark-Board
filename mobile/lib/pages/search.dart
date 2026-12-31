import 'package:flutter/material.dart';

import '../core/store.dart';
import '../core/text.dart';
import '../ui/icons.dart';
import '../ui/sheet.dart';
import '../ui/tasks.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'task.dart';
import 'task_new.dart';

Future<void> openSearch(BuildContext context) => openSheet<void>(context, (_) => _Search(context));

typedef _Hit = ({Widget icon, String label, String? sub, Widget? end, VoidCallback run});

/// Finds anything by name, or jumps to a page.
class _Search extends StatefulWidget {
  const _Search(this.page);

  /// Where a found task or a form opens from, once the search is gone.
  final BuildContext page;
  @override
  State<_Search> createState() => _SearchState();
}

class _SearchState extends State<_Search> {
  final _q = TextEditingController();

  @override
  void dispose() {
    _q.dispose();
    super.dispose();
  }

  void _run(_Hit h) {
    Navigator.of(context).pop();
    h.run();
  }

  List<({String label, List<_Hit> hits})> _groups(Store store, String q) {
    final t = store.t, p = context.pal, page = widget.page;
    Widget sign(IconData icon, [Color? color]) => Ico(icon, color: color ?? p.fg2);
    _Hit place(IconData icon, String label, Spot to) =>
        (icon: sign(icon), label: label, sub: null, end: null, run: () => store.go(to, root: to.place != Place.account));
    final pages = [
      place(Ph.houseFill, t.overview, const Spot(Place.overview)),
      place(Ph.squaresFourFill, t.board, const Spot(Place.tasks)),
      place(Ph.folderSimpleFill, t.projects, const Spot(Place.projects)),
      place(Ph.calendarDotsFill, t.calendar, const Spot(Place.tasks, cal: true)),
      place(Ph.usersThreeFill, t.team, const Spot(Place.team)),
      place(Ph.walletFill, t.billing, const Spot(Place.billing)),
      place(Ph.userCircleFill, t.account, const Spot(Place.account)),
    ];
    final make = <_Hit>[
      (icon: sign(Ph.plusBold), label: t.newTask, sub: null, end: null, run: () => openNewTask(page)),
      (icon: sign(Ph.plusBold), label: t.newProject, sub: null, end: null, run: () => openNewProject(page)),
    ];
    if (q.trim().isEmpty) return [(label: t.findDo, hits: make), (label: t.findGo, hits: pages)];

    final tasks = store.tasks.where((x) => matches(q, [x.title, store.project(x.projectId)?.name])).toList()
      ..sort((a, b) => a.done != b.done ? (a.done ? 1 : -1) : byDue(a, b));
    return [
      (
        label: t.board,
        hits: [
          for (final x in tasks.take(8))
            (
              icon: Dot(solid(store.toneOf(x)), size: 12, radius: 4),
              label: x.title,
              sub: store.project(x.projectId)?.name ?? store.category(x.categoryId)?.name,
              end: DateChip.of(x, short: true, small: true),
              run: () => openTask(page, x.id),
            ),
        ],
      ),
      (
        label: t.projects,
        hits: [
          for (final x in store.projects.where((x) => matches(q, [x.name])).take(5))
            (
              icon: sign(Ph.folderSimpleFill, statusColor(p, x.status)),
              label: x.name,
              sub: t.tasksDone(x.doneCount, x.taskCount),
              end: DateChip.project(x, short: true),
              run: () => store.go(Spot(Place.project, project: x.id)),
            ),
        ],
      ),
      (
        label: t.team,
        hits: [
          for (final x in store.people.where((x) => x.active && matches(q, [x.name, x.email])).take(4))
            (icon: Avatar(x.id, size: 30), label: x.name, sub: t.roleOf(x.admin), end: null, run: () => store.go(Spot(Place.tasks, who: x.id))),
        ],
      ),
      (label: t.findGo, hits: [...pages, ...make].where((h) => matches(q, [h.label])).toList()),
    ].where((g) => g.hits.isNotEmpty).toList();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;
    return ListenableBuilder(
      listenable: _q,
      builder: (context, _) {
        final groups = _groups(store, _q.text);
        return Sheet(
          full: true,
          gap: 14,
          padding: const EdgeInsets.fromLTRB(10, 6, 10, 20),
          head: Row(
            spacing: 11,
            children: [
              Ico(Ph.magnifyingGlass, size: 22, color: p.muted),
              Expanded(
                child: Writer(
                  controller: _q,
                  auto: true,
                  hint: t.findPh,
                  size: 18,
                  action: TextInputAction.go,
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  onDone: (_) => groups.isEmpty || _q.text.trim().isEmpty ? null : _run(groups.first.hits.first),
                ),
              ),
            ],
          ),
          children: [
            if (groups.isEmpty)
              Padding(
                padding: const EdgeInsets.all(12),
                child: Txt(t.findNone, color: p.muted),
              ),
            for (final g in groups)
              Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(10, 0, 10, 4),
                    child: Txt(g.label, size: 13.5, w: 500, color: p.muted),
                  ),
                  for (final h in g.hits)
                    Press(
                      scale: .985,
                      onTap: () => _run(h),
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 52),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                          child: Row(
                            children: [
                              SizedBox(width: 30, child: Center(child: h.icon)),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Txt(h.label, size: 15.5, w: 500, lines: 1, own: true),
                                    if (h.sub != null) Txt(h.sub!, size: 13, color: p.muted, lines: 1, own: true),
                                  ],
                                ),
                              ),
                              if (h.end != null) ...[const SizedBox(width: 10), h.end!],
                            ],
                          ),
                        ),
                      ),
                    ),
                ],
              ),
          ],
        );
      },
    );
  }
}

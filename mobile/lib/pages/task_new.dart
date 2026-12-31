import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/pickers.dart';
import '../ui/sheet.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'task.dart';

/// What a new task starts with: a task begun from a category, a person, a project or a day belongs there.
class NewTask {
  const NewTask({this.project, this.category, this.who, this.due, this.status = 'todo'});
  final String? project, category, who, due;
  final String status;

  NewTask but({String? due, String? status}) => NewTask(project: project, category: category, who: who, due: due ?? this.due, status: status ?? this.status);
}

Future<void> openNewTask(BuildContext context, [NewTask from = const NewTask()]) => openSheet<void>(context, (_) => NewTaskSheet(from));
Future<void> openNewProject(BuildContext context) => openSheet<void>(context, (_) => const NewProjectSheet());

/// Two fields beside each other, or under each other where there is no room.
class Pairs extends StatelessWidget {
  const Pairs(this.children, {super.key});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (_, box) {
      final two = box.maxWidth >= 300;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 16,
        children: [
          if (!two)
            ...children
          else
            for (var i = 0; i < children.length; i += 2)
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 12,
                children: [
                  Expanded(child: children[i]),
                  Expanded(child: i + 1 < children.length ? children[i + 1] : const SizedBox()),
                ],
              ),
        ],
      );
    },
  );
}

class NewTaskSheet extends StatefulWidget {
  const NewTaskSheet(this.from, {super.key});
  final NewTask from;
  @override
  State<NewTaskSheet> createState() => _NewTaskSheetState();
}

class _NewTaskSheetState extends State<NewTaskSheet> {
  final _title = TextEditingController(), _text = TextEditingController();
  late final Store _store = context.storeNow;
  late String _project = widget.from.project ?? '-';
  late String? _category = widget.from.category ?? _store.categories.where((c) => c.active).firstOrNull?.id;
  late List<String> _people = [widget.from.who ?? _store.me.id];
  late String? _due = widget.from.due;
  String _priority = 'normal';
  bool _noTitle = false, _noDue = false, _busy = false;
  int _tries = 0;

  @override
  void dispose() {
    _title.dispose();
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final title = _title.text.trim();
    setState(() {
      _noTitle = title.isEmpty;
      _noDue = _due == null;
      _tries++;
      _busy = !_noTitle && !_noDue;
    });
    if (!_busy) return;
    try {
      final r = await _store.api(
        '/tasks',
        body: {
          'title': title,
          'description': _text.text.trim(),
          'projectId': _project == '-' ? null : _project,
          'categoryId': _category,
          'assigneeIds': _people,
          'priority': _priority,
          'due': _due,
          'status': widget.from.status,
        },
      );
      final task = Task(r['task']);
      if (mounted) Navigator.of(context).pop();
      _store
        ..putTask(task)
        ..light(task.id)
        ..say(_store.t.tCreated);
    } catch (e) {
      final code = codeOf(e);
      final due = code == 'due_required' || code == 'due_in_past';
      if (!due) _store.say(_store.t.error(code));
      if (mounted) {
        setState(() {
          _busy = false;
          _noDue = due;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.store.t;
    return Sheet(
      title: t.newTask,
      busy: _busy,
      footer: Btn(t.create, icon: Ph.plusBold, kind: Kind.accent, wide: true, onTap: _busy ? null : _send),
      children: [
        BigInput(title: _title, text: _text, titleHint: t.tTitlePh, textHint: t.tDescPh, error: _noTitle ? t.errTitle : null, bad: _tries),
        Field(
          t.tDue,
          error: _noDue ? t.tDueReq : null,
          bad: _tries,
          child: DayChips(
            value: _due,
            onChange: (d) => setState(() {
              _due = d;
              _noDue = false;
            }),
          ),
        ),
        Pairs([
          Field(
            t.assignee,
            child: PeoplePicker(label: t.assignee, value: _people, onChange: (v) => setState(() => _people = v)),
          ),
          Field(
            t.project,
            child: Dropdown(label: t.project, value: _project, options: projectOpts(_store), onChange: (v) => setState(() => _project = v)),
          ),
          Field(
            t.category,
            child: Dropdown(label: t.category, value: _category ?? '', options: categoryOpts(_store), onChange: (v) => setState(() => _category = v)),
          ),
          Field(
            t.priority,
            child: Dropdown(label: t.priority, value: _priority, options: priorityOpts(context.pal, t), onChange: (v) => setState(() => _priority = v)),
          ),
        ]),
      ],
    );
  }
}

class NewProjectSheet extends StatefulWidget {
  const NewProjectSheet({super.key});
  @override
  State<NewProjectSheet> createState() => _NewProjectSheetState();
}

class _NewProjectSheetState extends State<NewProjectSheet> {
  final _name = TextEditingController(), _text = TextEditingController();
  late final Store _store = context.storeNow;
  late List<String> _leads = [_store.me.id];
  String _status = 'active';
  String? _due;
  bool _noName = false, _noDue = false, _busy = false;
  int _tries = 0;

  @override
  void dispose() {
    _name.dispose();
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final name = _name.text.trim();
    setState(() {
      _noName = name.isEmpty;
      _noDue = _due == null;
      _tries++;
      _busy = !_noName && !_noDue;
    });
    if (!_busy) return;
    try {
      final r = await _store.api(
        '/projects?today=${_store.today}',
        body: {'name': name, 'description': _text.text.trim(), 'leadIds': _leads, 'status': _status, 'due': _due},
      );
      final project = Project(r['project']);
      if (mounted) Navigator.of(context).pop();
      _store
        ..putProject(project)
        ..say(_store.t.tPCreated)
        ..go(Spot(Place.project, project: project.id));
    } catch (e) {
      final code = codeOf(e);
      final due = code == 'due_required' || code == 'due_in_past';
      if (!due) _store.say(_store.t.error(code));
      if (mounted) {
        setState(() {
          _busy = false;
          _noDue = due;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.store.t;
    return Sheet(
      title: t.newProject,
      busy: _busy,
      footer: Btn(t.create, icon: Ph.plusBold, kind: Kind.accent, wide: true, onTap: _busy ? null : _send),
      children: [
        BigInput(title: _name, text: _text, titleHint: t.pNamePh, textHint: t.tDescPh, error: _noName ? t.errTitle : null, bad: _tries, max: 120),
        Field(
          t.tDue,
          error: _noDue ? t.pDueReq : null,
          bad: _tries,
          child: DayChips(
            value: _due,
            onChange: (d) => setState(() {
              _due = d;
              _noDue = false;
            }),
          ),
        ),
        Pairs([
          Field(
            t.lead,
            child: PeoplePicker(label: t.lead, value: _leads, onChange: (v) => setState(() => _leads = v)),
          ),
          Field(
            t.statusL,
            child: Dropdown(label: t.statusL, value: _status, options: statusOpts(context), onChange: (v) => setState(() => _status = v)),
          ),
        ]),
      ],
    );
  }
}

List<Opt<String>> statusOpts(BuildContext context) => [
  for (final s in projectStatuses) Opt(s, context.store.t.projectStatus(s), color: statusColor(context.pal, s)),
];

/// Adds, renames, recolours or deletes a category.
class CategorySheet extends StatefulWidget {
  const CategorySheet(this.category, {super.key});

  /// Null: a new one.
  final Category? category;
  @override
  State<CategorySheet> createState() => _CategorySheetState();
}

class _CategorySheetState extends State<CategorySheet> {
  late final _name = TextEditingController(text: widget.category?.name);
  late Tone _tone = widget.category?.tone ?? Tone.violet;
  bool _sure = false, _busy = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function(Store store) work) async {
    final store = context.storeNow;
    setState(() => _busy = true);
    await store.attempt(() async {
      await work(store);
      if (mounted) Navigator.of(context).pop();
    });
    if (mounted) setState(() => _busy = false);
  }

  void _save() => _run((store) async {
    final c = widget.category, body = {'name': _name.text.trim(), 'tone': _tone.name};
    final r = await store.api(c == null ? '/categories' : '/categories/${c.id}', method: c == null ? 'POST' : 'PATCH', body: body);
    final now = Category(r['category']);
    store
      ..putCategory(now)
      ..say(c == null ? store.t.tCat : store.t.tSaved);
    if (c == null) store.go(Spot(Place.tasks, cat: now.id));
  });

  void _delete() => _run((store) async {
    final id = widget.category!.id;
    final r = await store.api('/categories/$id', method: 'DELETE');
    if (store.spot.cat == id) store.narrow(const Spot(Place.tasks));
    store
      ..dropCategory(id, r['reassignedTo'])
      ..say(store.t.tCatDeleted);
  });

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t, p = context.pal, c = widget.category;
    final target = store.categories.where((x) => x.active && x.id != c?.id).firstOrNull;
    final used = c == null ? 0 : store.tasks.where((x) => x.categoryId == c.id).length;
    return Sheet(
      title: c == null ? t.addCat : t.editCat,
      busy: _busy,
      footer: ListenableBuilder(
        listenable: _name,
        builder: (_, _) => Row(
          spacing: 10,
          children: [
            if (_sure) ...[
              Expanded(
                child: Btn(t.confirmDel, icon: Ph.trash, kind: Kind.red, wide: true, onTap: _busy ? null : _delete),
              ),
              Btn(t.cancel, kind: Kind.soft, onTap: () => setState(() => _sure = false)),
            ] else ...[
              Expanded(
                child: Btn(
                  c == null ? t.add : t.save,
                  icon: c == null ? Ph.plusBold : null,
                  kind: Kind.accent,
                  wide: true,
                  onTap: _busy || _name.text.trim().isEmpty ? null : _save,
                ),
              ),
              if (c != null && target != null) Btn(t.del, icon: Ph.trash, kind: Kind.soft, onTap: () => setState(() => _sure = true)),
            ],
          ],
        ),
      ),
      children: [
        Field(
          t.catName,
          child: Input(controller: _name, hint: t.catNamePh, max: 60, auto: c == null),
        ),
        Field(
          t.color,
          child: Swatches<Tone>(value: _tone, colors: {for (final x in Tone.values) x: solid(x)}, onChange: (x) => setState(() => _tone = x)),
        ),
        Drop(
          child: _sure && target != null
              ? Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(color: p.lateSoft, borderRadius: BorderRadius.circular(14)),
                  child: Txt(t.deleteCatWarn(used, target.name), color: p.lateInk, height: 1.5),
                )
              : null,
        ),
      ],
    );
  }
}

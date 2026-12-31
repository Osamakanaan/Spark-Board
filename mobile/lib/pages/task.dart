import 'package:flutter/material.dart' hide Step;
import 'package:flutter/rendering.dart' show OverflowBoxFit;

import '../core/api.dart';
import '../core/dates.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/text.dart';
import '../ui/due.dart';
import '../ui/files.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/pickers.dart';
import '../ui/sheet.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';

/// Moves a task to another step. Done asks for a note first; every other step can be undone.
void setStatus(BuildContext context, Task task, String status) {
  if (task.status == status) return;
  if (status == 'done') {
    openSheet<void>(context, (_) => FinishSheet(task));
  } else {
    context.storeNow.setStatus(task, status, undoTo: task.status);
  }
}

String? _open;

/// The task that is open now.
String? get openedTask => _open;

/// Opens a task over the page. A task that is open already stays as it is.
Future<void> openTask(BuildContext context, String id) async {
  if (_open == id) return;
  _open = id;
  await openSheet<void>(context, (_) => TaskSheet(id));
  if (_open == id) _open = null;
}

class TaskSheet extends StatefulWidget {
  const TaskSheet(this.id, {super.key});
  final String id;
  @override
  State<TaskSheet> createState() => _TaskSheetState();
}

class _TaskSheetState extends State<TaskSheet> {
  late final Store _store = context.storeNow;
  final _comment = TextEditingController(), _step = TextEditingController();
  final _writing = FocusNode(), _stepping = FocusNode(), _end = GlobalKey();

  /// The task with everything in it, once the server has answered.
  late Task? _full = _store.opened[widget.id];

  /// There was no connection to ask for it.
  bool _lost = false;
  bool _moving = false, _sending = false;

  @override
  void initState() {
    super.initState();
    _load();
    _store.addListener(_follow);
    _stepping.addListener(() {
      if (!_stepping.hasFocus) _addStep();
    });
  }

  @override
  void dispose() {
    if (_open == widget.id) _open = null;
    if (_full != null && _store.stage == Stage.ready) _store.opened[widget.id] = _full!;
    _store.removeListener(_follow);
    for (final x in [_comment, _step]) {
      x.dispose();
    }
    _writing.dispose();
    _stepping.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final r = await _store.api('/tasks/${widget.id}');
      if (mounted) setState(() => _full = Task(r['task']));
    } catch (e) {
      if (!mounted) return;
      final code = codeOf(e);
      if (code == 'offline' && (_full ?? _store.task(widget.id)) != null) {
        // What is known stays readable.
        setState(() => _lost = true);
      } else if (_full == null || code == 'not_found') {
        _store.say(_store.t.error(code));
        Navigator.of(context).maybePop();
      }
    }
  }

  void _again() {
    setState(() => _lost = false);
    _load();
  }

  /// The task was changed from outside this sheet (finished, or a colleague wrote something): ask for its new insides.
  void _follow() {
    final row = _store.task(widget.id), full = _full;
    if (_lost) return _again();
    if (row == null || full == null) return;
    if (row.status != full.status) {
      setState(() => _full = full.but({'status': row.status, 'doneAt': row.doneAt}));
      if (_store.moving.contains(row.id)) return;
    } else if (row.moveCount == full.moveCount &&
        row.commentCount == full.commentCount &&
        row.checkDone == full.checkDone &&
        row.checkTotal == full.checkTotal) {
      return;
    }
    _load();
  }

  void _apply(Task next) {
    if (mounted) setState(() => _full = next);
    _store.putTask(next);
  }

  Future<bool> _call(String path, {String? method, Object? body}) async {
    final r = await _store.attempt(() => _store.api(path, method: method, body: body));
    if (r == null) return false;
    _apply(Task(r['task']));
    return true;
  }

  void _patch(Json body) => _call('/tasks/${widget.id}', method: 'PATCH', body: body);

  void _addStep() {
    final v = _step.text.trim();
    if (v.isEmpty) return;
    _step.clear();
    _call('/tasks/${widget.id}/checklist', body: {'text': v}).then((ok) {
      if (!ok && mounted && _step.text.isEmpty) _step.text = v;
    });
  }

  /// Ticked right away; the server's answer replaces it, and without one the tick goes back.
  Future<void> _tick(Step c) async {
    void mark(bool done) => setState(
      () => _full = _full!.but({
        'checklist': [
          for (final y in _full!.steps) y.id == c.id ? {...y as Json, 'done': done} : y,
        ],
      }),
    );
    mark(!c.done);
    final ok = await _call('/checklist/${c.id}', method: 'PATCH', body: {'done': !c.done});
    if (!ok && mounted) mark(c.done);
  }

  Future<void> _send() async {
    final v = _comment.text.trim();
    if (v.isEmpty || _sending) return;
    setState(() => _sending = true);
    final ok = await _call('/tasks/${widget.id}/comments', body: {'body': v});
    if (!mounted) return;
    setState(() => _sending = false);
    if (!ok) return;
    _comment.clear();
    _writing.unfocus();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final at = _end.currentContext;
      if (at != null) Scrollable.ensureVisible(at, alignment: 1, duration: const Duration(milliseconds: 260), curve: ease);
    });
  }

  Future<void> _delete(Attachment a) async {
    final r = await _store.attempt(() => _store.api('/attachments/${a.id}', method: 'DELETE'));
    final full = _full;
    if (r == null || full == null) return;
    _apply(
      full.but({
        'attachments': [
          for (final x in full.attachments)
            if (x.id != a.id) x,
        ],
      }),
    );
  }

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t, p = context.pal;
    final more = _full;
    final x = more ?? store.task(widget.id);
    if (x == null) return const Sheet(full: true, children: [Skeleton()]);
    final project = store.project(x.projectId);
    final steps = more?.steps ?? const <Step>[];
    final stepsDone = steps.where((c) => c.done).length;

    Widget row(String label, Widget child) => Row(
      children: [
        SizedBox(width: 92, child: Txt(label, color: p.muted, lines: 1)),
        Expanded(child: child),
      ],
    );

    return Sheet(
      full: true,
      head: Row(
        spacing: 8,
        children: [
          Flexible(child: Tag(x.categoryId)),
          if (project != null)
            Flexible(
              child: Press(
                onTap: () {
                  Navigator.of(context).pop();
                  store.go(Spot(Place.project, project: project.id));
                },
                child: Padding(padding: const EdgeInsets.symmetric(vertical: 10), child: ProjectLabel(project.name, size: 14)),
              ),
            ),
          Moved(x.moveCount),
        ],
      ),
      footer: ListenableBuilder(
        listenable: _comment,
        builder: (context, _) {
          final typed = _comment.text.trim().isNotEmpty;
          return Row(
            spacing: 10,
            children: [
              Expanded(
                child: Boxed(
                  focus: _writing,
                  line: false,
                  fill: p.card2,
                  radius: 14,
                  padding: EdgeInsetsDirectional.only(start: 14, end: typed ? 5 : 14),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 46, maxHeight: 132),
                    child: Row(
                      spacing: 6,
                      children: [
                        Expanded(
                          child: Writer(
                            controller: _comment,
                            focus: _writing,
                            hint: t.comment,
                            oneLine: false,
                            max: 2000,
                            padding: const EdgeInsets.symmetric(vertical: 11),
                          ),
                        ),
                        if (typed) Sq(Ph.arrowUpBold, label: t.send, size: 38, radius: 11, bg: p.accent, fg: p.onAccent, onTap: _sending ? null : _send),
                      ],
                    ),
                  ),
                ),
              ),
              if (!typed)
                x.done
                    ? Btn(t.reopen, kind: Kind.line, onTap: () => setStatus(context, x, 'doing'))
                    : Btn(t.markDone, icon: Ph.checkBold, kind: Kind.dark, onTap: () => setStatus(context, x, 'done')),
            ],
          );
        },
      ),
      children: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // The text lines up with the page, and its box shows around it while it is edited.
            Out(
              child: EditText(value: x.title, onSave: (v) => _patch({'title': v}), needed: true, max: 200, size: 26, w: 500, head: true, height: 1.32),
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
            if (more != null) ...[
              if (more.attachments.any((a) => !a.forDone)) ...[
                const SizedBox(height: 12),
                Files(more.attachments.where((a) => !a.forDone).toList(), onDelete: _delete),
              ],
              const SizedBox(height: 12),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: Uploader(
                  taskId: x.id,
                  onDone: (a) => _apply(
                    _full!.but({
                      'attachments': [..._full!.attachments, a],
                    }),
                  ),
                ),
              ),
            ],
          ],
        ),
        if (_lost) Lost(again: _again),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            DueBlock(
              due: x.due,
              done: x.done,
              onMove: () => setState(() => _moving = !_moving),
              warnings: [if (project != null && project.due.compareTo(x.due) < 0 && !x.done) t.afterProject(t.shortDay(project.due))],
            ),
            Drop(
              child: !_moving
                  ? null
                  : Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: MoveForm(
                        path: '/tasks/${x.id}/move-deadline',
                        due: x.due,
                        onCancel: () => setState(() => _moving = false),
                        onDone: (r) {
                          _moving = false;
                          _apply(Task(r['task']));
                          store.light(x.id);
                        },
                      ),
                    ),
            ),
          ],
        ),
        Seg<String>(
          track: true,
          value: x.status,
          options: [for (final s in taskStatuses) (v: s, label: t.status(s), icon: null, n: null)],
          onChange: (s) => setStatus(context, x, s),
        ),
        Column(
          spacing: 8,
          children: [
            row(t.assignee, PeoplePicker(label: t.assignee, value: x.assigneeIds, onChange: (ids) => _patch({'assigneeIds': ids}))),
            row(t.priority, Dropdown(label: t.priority, value: x.priority, options: priorityOpts(p, t), onChange: (v) => _patch({'priority': v}))),
            row(
              t.project,
              Dropdown(
                label: t.project,
                value: x.projectId ?? '-',
                options: projectOpts(store, keep: x.projectId),
                onChange: (v) => _patch({'projectId': v == '-' ? null : v}),
              ),
            ),
            row(
              t.category,
              Dropdown(
                label: t.category,
                value: x.categoryId,
                options: categoryOpts(store, keep: x.categoryId),
                onChange: (v) => _patch({'categoryId': v}),
              ),
            ),
          ],
        ),
        if (more != null || !_lost) ...[
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                spacing: 8,
                children: [
                  Txt(t.checklist, size: 18, w: 500, head: true),
                  if (steps.isNotEmpty) Txt('$stepsDone/${steps.length}', size: 15, color: p.muted, ltr: true),
                ],
              ),
              if (steps.isNotEmpty) ...[
                const SizedBox(height: 8),
                ClipRRect(
                  borderRadius: BorderRadius.circular(99),
                  child: ColoredBox(
                    color: p.card3,
                    child: SizedBox(
                      height: 6,
                      child: AnimatedFractionallySizedBox(
                        duration: const Duration(milliseconds: 300),
                        curve: ease,
                        alignment: AlignmentDirectional.centerStart,
                        widthFactor: stepsDone / steps.length,
                        child: const DecoratedBox(
                          decoration: BoxDecoration(color: ok, borderRadius: BorderRadius.all(Radius.circular(99))),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 4),
              for (final c in steps)
                _StepRow(
                  c,
                  key: ValueKey(c.id),
                  onTick: () => _tick(c),
                  onDelete: () => _call('/checklist/${c.id}', method: 'DELETE'),
                ),
              Row(
                spacing: 11,
                children: [
                  Container(
                    width: 23,
                    height: 23,
                    decoration: BoxDecoration(borderRadius: BorderRadius.circular(7), color: p.card2),
                    child: Center(child: Ico(Ph.plusBold, size: 12, color: p.muted)),
                  ),
                  Expanded(
                    child: Writer(
                      controller: _step,
                      focus: _stepping,
                      hint: t.addStep,
                      max: 300,
                      size: 15.5,
                      padding: const EdgeInsets.symmetric(vertical: 11),
                      onDone: (_) {
                        _addStep();
                        _stepping.requestFocus();
                      },
                    ),
                  ),
                ],
              ),
            ],
          ),
          Column(
            key: _end,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 12,
            children: [
              Txt(t.activity, size: 18, w: 500, head: true),
              if (more == null)
                const Skeleton(rows: 2)
              else
                Log(
                  createdAt: more.createdAt,
                  createdBy: more.createdBy,
                  moves: more.moves,
                  comments: more.comments,
                  doneAt: more.doneAt,
                  doneNote: more.doneNote,
                  doneFiles: more.attachments.where((a) => a.forDone).toList(),
                  onDelete: _delete,
                ),
            ],
          ),
        ],
      ],
    );
  }
}

List<Opt<String>> projectOpts(Store store, {String? keep}) => [
  Opt('-', store.t.noProject),
  for (final p in store.projects)
    if (!p.done || p.id == keep) Opt(p.id, p.name),
];

List<Opt<String>> categoryOpts(Store store, {String? keep}) => [
  for (final c in store.categories)
    if (c.active || c.id == keep) Opt(c.id, c.name, color: solid(c.tone)),
];

/// Lets a field's box reach a little outside the column, so its text lines up with everything else.
class Out extends StatelessWidget {
  const Out({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (_, box) => OverflowBox(maxWidth: box.maxWidth + 22, minWidth: box.maxWidth + 22, fit: OverflowBoxFit.deferToChild, child: child),
  );
}

class _StepRow extends StatelessWidget {
  const _StepRow(this.step, {super.key, required this.onTick, required this.onDelete});
  final Step step;
  final VoidCallback onTick, onDelete;
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Press(
            haptic: true,
            on: step.done,
            scale: .99,
            onTap: onTick,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 11,
                children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    width: 23,
                    height: 23,
                    decoration: BoxDecoration(
                      color: step.done ? ok : ok.withValues(alpha: 0),
                      borderRadius: BorderRadius.circular(7),
                      border: Border.all(color: step.done ? ok : p.faint, width: 2),
                    ),
                    child: step.done ? const Center(child: Ico(Ph.checkBold, size: 13, color: Colors.white)) : null,
                  ),
                  Expanded(
                    child: Txt(step.text, size: 15.5, height: 1.5, own: true, color: step.done ? p.muted : null, strike: step.done),
                  ),
                ],
              ),
            ),
          ),
        ),
        Sq(Ph.trash, label: '${context.store.t.del}: ${step.text}', onTap: onDelete, fg: p.faint, iconSize: 17),
      ],
    );
  }
}

/// Sends files to a task, one after the other.
class Uploader extends StatefulWidget {
  const Uploader({super.key, required this.taskId, required this.onDone});
  final String taskId;
  final ValueChanged<Attachment> onDone;
  @override
  State<Uploader> createState() => _UploaderState();
}

class _UploaderState extends State<Uploader> {
  bool _busy = false;

  Future<void> _pick(BuildContext button) async {
    final store = context.storeNow;
    final files = await pickFiles(button);
    if (files.isEmpty || !mounted) return;
    setState(() => _busy = true);
    for (final f in files) {
      if (f.size > maxFile) {
        store.say(store.t.error('file_too_large'));
        continue;
      }
      final r = await store.attempt(() => store.api.upload('/tasks/${widget.taskId}/attachments', f.path, name: f.name, fields: {'kind': 'description'}));
      if (r == null || !mounted) break;
      widget.onDone(Attachment(r['attachment']));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) => Builder(
    builder: (button) => Btn(
      _busy ? context.store.t.uploading : context.store.t.attachFiles,
      icon: Ph.paperclip,
      kind: Kind.soft,
      small: true,
      onTap: _busy ? null : () => _pick(button),
    ),
  );
}

/// Finishing a task: a note and files if there is something to hand over, one tap if there is not.
class FinishSheet extends StatefulWidget {
  const FinishSheet(this.task, {super.key});
  final Task task;
  @override
  State<FinishSheet> createState() => _FinishSheetState();
}

class _FinishSheetState extends State<FinishSheet> {
  final _note = TextEditingController(), _button = GlobalKey();
  List<Picked> _files = const [];
  bool _busy = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _pick(BuildContext button) async {
    final store = context.storeNow;
    final picked = await pickFiles(button);
    if (!mounted) return;
    final fit = picked.where((f) => f.size <= maxFile).toList();
    if (fit.length < picked.length) store.say(store.t.error('file_too_large'));
    setState(() => _files = [..._files, ...fit]);
  }

  Future<void> _send() async {
    final store = context.storeNow, id = widget.task.id, note = _note.text.trim();
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _busy = true);
    final done = await store.attempt(() async {
      // A file that got through is not sent again if a later one fails.
      while (_files.isNotEmpty) {
        await store.api.upload('/tasks/$id/attachments', _files.first.path, name: _files.first.name, fields: {'kind': 'done'});
        if (mounted) setState(() => _files = _files.sublist(1));
      }
      return store.api('/tasks/$id', method: 'PATCH', body: {'status': 'done', if (note.isNotEmpty) 'doneNote': note});
    });
    if (!mounted) return;
    setState(() => _busy = false);
    if (done == null) return;
    final button = _button.currentContext;
    if (button != null && button.mounted) Burst.from(button);
    Navigator.of(context).pop();
    store
      ..putTask(Task(done['task']))
      ..light(id)
      ..say(store.t.tDone);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.store.t, p = context.pal;
    return Sheet(
      title: t.completeTask,
      busy: _busy,
      gap: 16,
      footer: Btn(
        key: _button,
        _busy && _files.isNotEmpty ? t.uploading : t.markDone,
        icon: Ph.checkBold,
        kind: Kind.accent,
        wide: true,
        onTap: _busy ? null : _send,
      ),
      children: [
        Txt(widget.task.title, size: 17, w: 500, color: p.fg2, own: true),
        Field(
          t.doneNote,
          child: Input(controller: _note, hint: t.doneNotePh, lines: 3, max: 4000),
        ),
        if (_files.isNotEmpty)
          Column(
            spacing: 8,
            children: [
              for (final f in _files)
                FileLine(name: f.name, note: fileSize(f.size), onDelete: _busy ? null : () => setState(() => _files = [..._files]..remove(f))),
            ],
          ),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: Builder(
            builder: (button) => Btn(t.attachFiles, icon: Ph.paperclip, kind: Kind.soft, small: true, onTap: _busy ? null : () => _pick(button)),
          ),
        ),
      ],
    );
  }
}

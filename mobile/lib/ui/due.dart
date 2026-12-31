import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/dates.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/text.dart';
import 'files.dart';
import 'icons.dart';
import 'motion.dart';
import 'pickers.dart';
import 'theme.dart';
import 'widgets.dart';

/// The deadline as a coloured block: how long is left, the day, and the button that moves it.
class DueBlock extends StatelessWidget {
  const DueBlock({super.key, required this.due, required this.done, this.masc = false, required this.onMove, this.warnings = const []});
  final String due;
  final bool done, masc;
  final VoidCallback onMove;
  final List<String> warnings;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;
    final s = dueState(due, done, store.today);
    final text = switch (s.kind) {
      Due.done => t.bDone(masc),
      Due.late => t.dLate(s.days, masc),
      Due.today => t.bToday,
      _ => s.days == 1 ? t.bTom : t.bIn(s.days),
    };
    final loud = s.kind == Due.late || s.kind == Due.today;
    final (bg, fg) = switch (s.kind) {
      Due.late => (late_, Colors.white),
      Due.today => (soon, Colors.white),
      Due.soon => (p.soonSoft, p.soonInk),
      Due.done => (p.okSoft, p.okInk),
      Due.later => (p.card2, p.fg),
    };
    final quiet = fg.withValues(alpha: loud ? .92 : .82);
    return Surface(
      color: bg,
      wash: switch (s.kind) {
        Due.late => [
          Wash(Color.lerp(const Color(0xffff9a5c), late_, .84)!, const Offset(1, 0), const Size(1.1, 1.7), .72),
          const Wash.down(Color(0x0078000f), to: Color(0x29780014)),
        ],
        Due.today => [Wash(Color.lerp(const Color(0xffd24a00), soon, .62)!, const Offset(1, 1), const Size(1.1, 1.7), .78)],
        Due.soon => [Wash(soon.withValues(alpha: .18), const Offset(1, 0), const Size(1.1, 1.7), .72)],
        Due.done => [Wash(ok.withValues(alpha: .18), const Offset(1, 0), const Size(1.1, 1.7), .72)],
        Due.later => const [],
      },
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Txt(t.deadline, size: 14, color: quiet),
                    Txt(text, size: 26, w: 500, head: true, height: 1.35, color: fg),
                    Txt(t.full(fromDay(due)), color: quiet),
                  ],
                ),
              ),
              if (!done) ...[
                hGap,
                Press(
                  onTap: onMove,
                  child: Container(
                    height: 42,
                    padding: const EdgeInsets.symmetric(horizontal: 13),
                    decoration: BoxDecoration(color: loud ? const Color(0x33ffffff) : p.card, borderRadius: BorderRadius.circular(12)),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      spacing: 8,
                      children: [
                        Ico(Ph.arrowClockwiseBold, size: 16, color: loud ? Colors.white : p.fg),
                        Txt(t.move, size: 14.5, w: 500, color: loud ? Colors.white : p.fg, lines: 1),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
          for (final w in warnings)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Ico(Ph.warningCircleFill, size: 17, color: fg),
                  ),
                  hGap,
                  Expanded(child: Txt(w, size: 14.5, w: 500, color: fg)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// Asks for a later date and a reason; the server logs the move.
class MoveForm extends StatefulWidget {
  const MoveForm({super.key, required this.path, required this.due, required this.onDone, required this.onCancel});
  final String path, due;
  final ValueChanged<Json> onDone;
  final VoidCallback onCancel;
  @override
  State<MoveForm> createState() => _MoveFormState();
}

class _MoveFormState extends State<MoveForm> {
  final _reason = TextEditingController();
  late final String _min = addDays(widget.due.compareTo(context.storeNow.today) > 0 ? widget.due : context.storeNow.today, 1);
  late String _date = _min;
  bool _badDate = false, _badReason = false, _busy = false;
  int _tries = 0;

  @override
  void initState() {
    super.initState();
    // The keyboard is coming: keep the form above it.
    WidgetsBinding.instance.addPostFrameCallback((_) => Future<void>.delayed(const Duration(milliseconds: 350), _show));
  }

  void _show() {
    if (mounted) Scrollable.ensureVisible(context, alignment: .1, duration: const Duration(milliseconds: 260), curve: ease);
  }

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final store = context.storeNow, reason = _reason.text.trim();
    setState(() {
      _badDate = _date.compareTo(widget.due) <= 0;
      _badReason = reason.isEmpty;
      _tries++;
      _busy = !_badDate && !_badReason;
    });
    if (!_busy) return;
    try {
      final r = await store.api(widget.path, body: {'to': _date, 'reason': reason});
      store.say(store.t.tMoved);
      widget.onDone(r);
    } catch (e) {
      final code = codeOf(e);
      if (!mounted) return;
      setState(() {
        _busy = false;
        _badDate = code == 'date_not_later';
        _badReason = code == 'reason_required';
      });
      if (!_badDate && !_badReason) store.say(store.t.error(code));
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, t = context.store.t;
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(color: p.lateSoft, borderRadius: BorderRadius.circular(20)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 14,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Txt(t.moveT, size: 17, w: 600),
              Txt(t.moveN, size: 14, color: p.lateInk),
            ],
          ),
          Field(
            t.newDate,
            error: _badDate ? t.errDate : null,
            bad: _tries,
            child: DateField(label: t.newDate, value: _date, min: _min, bad: _badDate, onChange: (d) => setState(() => _date = d)),
          ),
          Field(
            t.reason,
            error: _badReason ? t.errReason : null,
            bad: _tries,
            child: Input(controller: _reason, hint: t.reasonPh, lines: 2, max: 500, auto: true, bad: _badReason),
          ),
          Row(
            spacing: 8,
            children: [
              Btn(t.move, kind: Kind.red, small: true, onTap: _busy ? null : _send),
              Btn(t.cancel, small: true, onTap: widget.onCancel),
            ],
          ),
        ],
      ),
    );
  }
}

/// Everything that happened, oldest first: started, every deadline move with its reason, comments, finished.
class Log extends StatelessWidget {
  const Log({
    super.key,
    required this.createdAt,
    required this.createdBy,
    required this.moves,
    this.comments = const [],
    this.doneAt,
    this.doneNote,
    this.doneFiles = const [],
    this.onDelete,
    this.project = false,
  });
  final int createdAt;
  final String createdBy;
  final List<Move> moves;
  final List<Comment> comments;
  final int? doneAt;
  final String? doneNote;
  final List<Attachment> doneFiles;
  final void Function(Attachment)? onDelete;
  final bool project;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;

    Widget line(String who, String text, int at) => Text.rich(
      TextSpan(
        children: [
          TextSpan(
            text: isolate(store.person(who)?.name ?? ''),
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
          if (text.isNotEmpty)
            TextSpan(
              text: ' $text',
              style: TextStyle(color: p.fg2),
            ),
          // The day stays in one piece at the end of a line.
          TextSpan(
            text: '  ${t.shortAt(at).replaceAll(' ', '\u00a0')}',
            style: TextStyle(color: p.muted, fontSize: 13),
          ),
        ],
      ),
      style: style(context, size: 14.5, height: 1.5),
    );
    Widget bubble(String text, Color bg, Color fg) => Container(
      margin: const EdgeInsets.only(top: 6),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
      child: Txt(text, own: true, height: 1.5, color: fg),
    );
    Widget sign(IconData icon, Color bg, Color fg) => Container(
      width: 32,
      height: 32,
      decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
      child: Center(child: Ico(icon, size: 15, color: fg)),
    );

    final rows = <({int at, String key, Widget mark, List<Widget> body})>[
      (at: createdAt, key: 'c', mark: Avatar(createdBy), body: [line(createdBy, t.hCreated(project), createdAt)]),
      for (final (i, m) in moves.indexed)
        (
          at: m.at,
          key: 'm$i',
          mark: sign(Ph.arrowClockwiseBold, p.lateSoft, p.lateInk),
          body: [line(m.userId, t.hMoved(t.shortDay(m.from), t.shortDay(m.to)), m.at), bubble(m.reason, p.lateSoft, p.lateInk)],
        ),
      for (final (i, c) in comments.indexed) (at: c.at, key: 't$i', mark: Avatar(c.userId), body: [line(c.userId, '', c.at), bubble(c.body, p.card2, p.fg)]),
      if (doneAt != null || doneNote != null || doneFiles.isNotEmpty)
        (
          at: doneAt ?? DateTime.now().millisecondsSinceEpoch,
          key: 'd',
          mark: sign(Ph.checkBold, ok, Colors.white),
          body: [
            Text.rich(
              TextSpan(
                children: [
                  TextSpan(
                    text: doneAt != null ? t.hDone(project) : t.doneNote,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  if (doneAt != null)
                    TextSpan(
                      text: '  ${t.shortAt(doneAt!)}',
                      style: TextStyle(color: p.muted, fontSize: 13),
                    ),
                ],
              ),
              style: style(context, size: 14.5, height: 1.5),
            ),
            if (doneNote != null) bubble(doneNote!, p.okSoft, p.okInk),
            if (doneFiles.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Files(doneFiles, onDelete: onDelete),
              ),
          ],
        ),
    ];
    // A stable order for things of the same moment.
    final order = [for (final (i, r) in rows.indexed) (i, r)]..sort((a, b) => a.$2.at != b.$2.at ? a.$2.at.compareTo(b.$2.at) : a.$1 - b.$1);
    return Column(
      children: [
        for (final (k, (_, r)) in order.indexed)
          IntrinsicHeight(
            key: ValueKey(r.key),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 12,
              children: [
                Column(
                  children: [
                    r.mark,
                    if (k < order.length - 1)
                      Expanded(
                        child: Container(width: 2, margin: const EdgeInsets.symmetric(vertical: 4), color: p.line),
                      ),
                  ],
                ),
                Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(top: 5, bottom: k < order.length - 1 ? 18 : 0),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: r.body),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

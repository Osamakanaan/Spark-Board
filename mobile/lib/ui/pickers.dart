import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/dates.dart';
import '../core/store.dart';
import '../core/strings.dart';
import 'icons.dart';
import 'motion.dart';
import 'sheet.dart';
import 'theme.dart';
import 'widgets.dart';

/// One line of a menu, with a colour, a face or an icon in front.
class Opt<T> {
  const Opt(this.v, this.label, {this.color, this.who, this.icon, this.iconColor, this.risk = false});
  final T v;
  final String label;
  final Color? color, iconColor;
  final String? who;
  final IconData? icon;
  final bool risk;

  Widget? mark(BuildContext context, double face) => color != null
      ? Dot(color!, size: 12, radius: 4)
      : who != null
      ? Avatar(who!, size: face)
      : icon != null
      ? Ico(icon!, size: 18, color: iconColor ?? (risk ? context.pal.lateInk : context.pal.muted))
      : null;
}

class OptRow extends StatelessWidget {
  const OptRow(this.o, {super.key, this.on, required this.onTap});
  final Opt o;
  final bool? on;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Press(
    on: on,
    haptic: true,
    onTap: onTap,
    scale: .985,
    child: Container(
      height: 46,
      padding: const EdgeInsets.symmetric(horizontal: 11),
      decoration: BoxDecoration(color: on == true ? context.pal.card2 : null, borderRadius: BorderRadius.circular(11)),
      child: Row(
        spacing: 10,
        children: [
          ?o.mark(context, 28),
          Expanded(child: Txt(o.label, lines: 1, own: true, color: o.risk ? context.pal.lateInk : null)),
          if (on != null)
            Opacity(
              opacity: on! ? 1 : 0,
              child: Ico(Ph.checkBold, size: 18, color: context.pal.accent),
            ),
        ],
      ),
    ),
  );
}

/// Opens a menu beside [context] and answers what was picked.
Future<T?> pickFrom<T>(BuildContext context, List<Opt<T>> options, {T? value, bool marks = true}) => openPop<T>(
  context,
  (context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [for (final o in options) OptRow(o, on: marks ? o.v == value : null, onTap: () => Navigator.of(context).pop(o.v))],
  ),
);

/// The box that shows what is chosen and opens the menu.
class PickBox extends StatelessWidget {
  const PickBox({super.key, required this.label, this.mark, required this.text, required this.onTap, this.bad = false});
  final String label, text;
  final Widget? mark;
  final void Function(BuildContext) onTap;
  final bool bad;
  @override
  Widget build(BuildContext context) => Press(
    label: '$label: $text',
    onTap: () => onTap(context),
    scale: .985,
    child: Container(
      height: 46,
      padding: const EdgeInsets.symmetric(horizontal: 13),
      decoration: BoxDecoration(
        color: context.pal.card,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: bad ? late_ : context.pal.line2, width: bad ? 1.5 : 1),
      ),
      child: Row(
        children: [
          if (mark != null) ...[mark!, const SizedBox(width: 9)],
          Expanded(child: Txt(text, lines: 1, own: true)),
          const SizedBox(width: 6),
          Ico(Ph.caretDownBold, size: 14, color: context.pal.muted),
        ],
      ),
    ),
  );
}

class Dropdown<T> extends StatelessWidget {
  const Dropdown({super.key, required this.label, required this.value, required this.options, required this.onChange, this.icon});
  final String label;
  final T value;
  final List<Opt<T>> options;
  final ValueChanged<T> onChange;

  /// Shown instead of the chosen line's own mark.
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final now = options.where((o) => o.v == value).firstOrNull;
    return PickBox(
      label: label,
      text: now?.label ?? context.store.t.choose,
      mark: icon != null ? Ico(icon!, size: 19, color: context.pal.muted) : now?.mark(context, 26),
      onTap: (context) async {
        final v = await pickFrom<T>(context, options, value: value);
        if (v != null && v != value) onChange(v);
      },
    );
  }
}

/// Several people. The menu stays open while choosing, and one person always stays chosen.
class PeoplePicker extends StatelessWidget {
  const PeoplePicker({super.key, required this.label, required this.value, required this.onChange});
  final String label;
  final List<String> value;
  final ValueChanged<List<String>> onChange;

  @override
  Widget build(BuildContext context) {
    final store = context.store;
    final names = value.map((id) => store.person(id)?.name).nonNulls.join(store.t.ar ? '، ' : ', ');
    return PickBox(
      label: label,
      text: names.isEmpty ? store.t.choose : names,
      mark: value.isEmpty ? null : Avatars(value, size: 26, ring: context.pal.card),
      onTap: (context) async {
        var now = [...value];
        final people = store.people.where((p) => p.active || value.contains(p.id)).toList();
        await openPop<void>(
          context,
          (_) => StatefulBuilder(
            builder: (context, set) => Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final p in people)
                  OptRow(
                    Opt(p.id, p.name, who: p.id),
                    on: now.contains(p.id),
                    onTap: () => set(() {
                      if (!now.contains(p.id)) {
                        now = [...now, p.id];
                      } else if (now.length > 1) {
                        now = now.where((x) => x != p.id).toList();
                      }
                    }),
                  ),
              ],
            ),
          ),
        );
        // Sent once, when the menu closes.
        if (now.join() != value.join()) onChange(now);
      },
    );
  }
}

List<Opt<String>> priorityOpts(Pal p, S t) => [
  Opt('high', t.prio('high'), icon: Ph.flagFill, iconColor: late_),
  Opt('normal', t.prio('normal'), icon: Ph.flagFill, iconColor: soon),
  Opt('low', t.prio('low'), icon: Ph.flag, iconColor: p.faint),
];

/// The month, to pick one day.
class MonthGrid extends StatefulWidget {
  const MonthGrid({super.key, this.value, this.min, required this.onPick});
  final String? value, min;
  final ValueChanged<String> onPick;
  @override
  State<MonthGrid> createState() => _MonthGridState();
}

class _MonthGridState extends State<MonthGrid> {
  late DateTime _month = fromDay(widget.value ?? widget.min ?? context.storeNow.today).copyWith(day: 1);
  void _go(int n) => setState(() => _month = DateTime(_month.year, _month.month + n));

  @override
  Widget build(BuildContext context) {
    final p = context.pal, t = context.store.t, today = context.store.today;
    final cells = t.monthCells(_month);
    return SizedBox(
      width: 294,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              const SizedBox(width: 6),
              Expanded(child: Txt(t.month(_month), size: 16, w: 600)),
              Sq(Ph.caretLeftBold, label: t.prev, onTap: () => _go(-1), size: 40, iconSize: 16),
              Sq(Ph.caretRightBold, label: t.next, onTap: () => _go(1), size: 40, iconSize: 16),
            ],
          ),
          const SizedBox(height: 4),
          Row(
            children: [for (final w in t.week) Expanded(child: Txt(w, size: 12, color: p.muted, center: true, lines: 1))],
          ),
          const SizedBox(height: 4),
          for (var i = 0; i < cells.length; i += 7)
            Row(
              children: [
                for (final d in cells.skip(i).take(7))
                  Expanded(
                    child: Builder(
                      builder: (context) {
                        final day = toDay(d), on = day == widget.value, off = widget.min != null && day.compareTo(widget.min!) < 0;
                        return Press(
                          label: t.long(d),
                          on: on,
                          haptic: true,
                          onTap: off ? null : () => widget.onPick(day),
                          scale: .9,
                          child: Container(
                            height: 40,
                            margin: const EdgeInsets.all(1),
                            decoration: BoxDecoration(
                              color: on ? p.accent : null,
                              borderRadius: BorderRadius.circular(11),
                              border: day == today && !on ? Border.all(color: p.line2, width: 1.5) : null,
                            ),
                            child: Center(
                              child: Txt(
                                '${d.day}',
                                size: 14.5,
                                w: on || day == today ? 600 : 400,
                                color: on
                                    ? p.onAccent
                                    : off
                                    ? p.fg.withValues(alpha: .3)
                                    : d.month != _month.month
                                    ? p.faint
                                    : p.fg,
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
              ],
            ),
        ],
      ),
    );
  }
}

/// Opens the month beside [context], with the usual days under it.
Future<String?> pickDay(BuildContext context, {String? value, String? min, bool quick = true}) {
  final store = context.storeNow;
  final days = quick ? quickDays(store.t, store.today).where((q) => min == null || q.day.compareTo(min) >= 0).toList() : const [];
  return openPop<String>(context, padding: const EdgeInsets.all(12), (context) {
    final p = context.pal;
    void pick(String d) => Navigator.of(context).pop(d);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MonthGrid(value: value, min: min, onPick: pick),
        if (days.isNotEmpty) ...[
          Container(height: 1, color: p.line, margin: const EdgeInsets.symmetric(vertical: 10)),
          SizedBox(
            width: 294,
            child: Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final q in days)
                  Press(
                    haptic: true,
                    onTap: () => pick(q.day),
                    child: Container(
                      height: 36,
                      padding: const EdgeInsets.symmetric(horizontal: 13),
                      decoration: BoxDecoration(
                        border: Border.all(color: p.line2),
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [Txt(q.label, size: 13.5, color: p.fg2)],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ],
    );
  });
}

/// A field that opens the month.
class DateField extends StatelessWidget {
  const DateField({super.key, required this.label, required this.value, this.min, required this.onChange, this.bad = false, this.short = false});
  final String label;
  final String? value, min;
  final ValueChanged<String> onChange;

  /// [short]: without the weekday, for half the width.
  final bool bad, short;
  @override
  Widget build(BuildContext context) {
    final t = context.store.t;
    return PickBox(
      label: label,
      bad: bad,
      text: value == null ? t.pick : (short ? t.mid : t.picked)(fromDay(value!)),
      mark: Ico(Ph.calendarBlank, color: context.pal.fg2),
      onTap: (context) async {
        final d = await pickDay(context, value: value, min: min);
        if (d != null) onChange(d);
      },
    );
  }
}

/// A deadline in one tap: the usual days as buttons, any other day from the month.
class DayChips extends StatelessWidget {
  const DayChips({super.key, required this.value, required this.onChange});
  final String? value;
  final ValueChanged<String> onChange;

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t;
    final quick = quickDays(t, store.today);
    final other = value != null && quick.every((q) => q.day != value) ? value : null;
    final chips = [
      for (final q in quick) _DayChip(q.label, t.shortDay(q.day), on: q.day == value, onTap: (_) => onChange(q.day)),
      _DayChip(
        other == null ? t.otherDate : t.shortDay(other),
        null,
        on: other != null,
        onTap: (context) async {
          final d = await pickDay(context, value: value, min: store.today, quick: false);
          if (d != null) onChange(d);
        },
      ),
    ];
    return Column(
      spacing: 7,
      children: [
        for (var i = 0; i < chips.length; i += 3)
          Row(spacing: 7, children: [for (var k = i; k < i + 3; k++) Expanded(child: k < chips.length ? chips[k] : const SizedBox())]),
      ],
    );
  }
}

class _DayChip extends StatelessWidget {
  const _DayChip(this.label, this.day, {required this.on, required this.onTap});
  final String label;
  final String? day;
  final bool on;
  final void Function(BuildContext) onTap;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, fg = on ? p.frame : p.fg;
    return Press(
      on: on,
      onTap: () {
        HapticFeedback.selectionClick();
        onTap(context);
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        curve: ease,
        height: 60,
        padding: EdgeInsets.symmetric(horizontal: MediaQuery.sizeOf(context).width < 380 ? 9 : 12),
        decoration: BoxDecoration(
          color: on ? p.fg : p.card,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: on ? p.fg : p.line2),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Txt(label, w: 500, color: fg, lines: 1),
            if (day != null)
              Txt(day!, size: 13, color: on ? fg.withValues(alpha: .7) : p.muted, lines: 1)
            else
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Ico(Ph.calendarBlank, size: 16, color: on ? fg.withValues(alpha: .7) : p.muted),
              ),
          ],
        ),
      ),
    );
  }
}

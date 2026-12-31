import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/dates.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/text.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/page.dart';
import '../ui/pickers.dart';
import '../ui/sheet.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'home.dart';
import 'task_new.dart';

/// What the team subscribes to, who pays for it, and when it renews.
class BillingPage extends StatefulWidget {
  const BillingPage({super.key});
  @override
  State<BillingPage> createState() => _BillingPageState();
}

class _BillingPageState extends State<BillingPage> {
  late final Store _store = context.storeNow;

  /// 'busy' while a payment is sent, 'done' while its tick is shown.
  final _paying = <String, String>{};

  @override
  void initState() {
    super.initState();
    _store.loadBilling();
  }

  List<Subscription> get _subs => [for (final x in _store.billing!['subscriptions']) Subscription(x)];
  List<Payment> get _payments => [for (final x in _store.billing!['payments']) Payment(x)];

  void _put({Subscription? sub, Payment? paid, String? unpaid}) {
    final subs = _subs, at = sub == null ? -1 : subs.indexWhere((x) => x.id == sub.id);
    if (sub != null) at < 0 ? subs.add(sub) : subs[at] = sub;
    _store.billing = {
      'subscriptions': subs,
      'payments': [
        ?paid,
        for (final x in _payments)
          if (x.id != unpaid) x,
      ],
    };
    _store.changed();
  }

  Future<void> _undo(Payment p) async {
    final r = await _store.attempt(() => _store.api('/billing/payments/${p.id}', method: 'DELETE'));
    if (r == null) return;
    _put(sub: r['subscription'] == null ? null : Subscription(r['subscription']), unpaid: p.id);
    _store.say(_store.t.tUndone);
  }

  Future<void> _pay(Subscription x) async {
    if (_paying.containsKey(x.id)) return;
    setState(() => _paying[x.id] = 'busy');
    final r = await _store.attempt(() => _store.api('/billing/subscriptions/${x.id}/pay?today=${_store.today}', body: const {}));
    if (r == null) {
      if (mounted) setState(() => _paying.remove(x.id));
      return;
    }
    final paid = Payment(r['payment']);
    if (mounted) setState(() => _paying[x.id] = 'done');
    _store.say(_store.t.tPaid(x.name), action: _store.t.undo, run: () => _undo(paid));
    // The row moves to its next renewal only after the tick has been seen.
    await Future<void>.delayed(const Duration(milliseconds: 1100));
    _paying.remove(x.id);
    _put(sub: Subscription(r['subscription']), paid: paid);
  }

  void _edit(Subscription? x) => openSheet<void>(context, (_) => _SubSheet(x, onSaved: (s) => _put(sub: s)));

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t, today = store.today;
    final head = PageHead(t.billing, action: (label: t.newSub, run: () => _edit(null)));
    if (store.billing == null) return PageBody('billing', gap: 12, children: [head, const Skeleton(rows: 4, height: 130, gap: 12)]);

    final subs = _subs, payments = _payments;
    final live = subs.where((x) => x.active).toList()..sort((a, b) => a.renewsOn.compareTo(b.renewsOn));
    final off = subs.where((x) => !x.active).toList();
    int sum(Iterable<int> cents) => cents.fold(0, (a, b) => a + b);
    final month = sum(live.map((x) => x.monthlyCents));
    final near = live.where((x) => daysBetween(today, x.renewsOn) <= 7).toList();
    final paid = payments.where((x) => x.paidOn.substring(0, 7) == today.substring(0, 7));
    final payers = [
      for (final x in store.people)
        (p: x, n: live.where((s) => s.payerId == x.id).length, sum: sum(live.where((s) => s.payerId == x.id).map((s) => s.monthlyCents))),
    ].where((x) => x.n > 0).toList()..sort((a, b) => b.sum - a.sum);

    Widget tile(int i, IconData icon, Color tint, Color bg, Color fg, String label, int cents, String unit, {bool big = false}) => Rise(
      i,
      child: Tile(
        icon: icon,
        tint: tint,
        bg: bg,
        fg: fg,
        label: label,
        n: cents,
        unit: unit,
        big: big ? 34 : 28,
        under: !big,
        text: (n) => money(n == cents ? n : (n / 100).round() * 100),
      ),
    );

    Widget row(Subscription x) => Padding(
      key: ValueKey(x.id),
      padding: const EdgeInsets.only(bottom: 8),
      child: _SubRow(x, state: _paying[x.id], onOpen: () => _edit(x), onPay: () => _pay(x)),
    );

    return PageBody(
      'billing',
      gap: 12,
      children: [
        head,
        Rise(1, child: Txt(t.billingSub(live.length, near.length), color: p.muted)),
        tile(2, Ph.walletFill, accent, p.accentSoft, p.accentInk, t.perMonth, month, t.perMo, big: true),
        Row(
          spacing: 12,
          children: [
            Expanded(child: tile(3, Ph.calendarBlankFill, soon, p.soonSoft, p.soonInk, t.dueWeek, sum(near.map((x) => x.cents)), t.subsN(near.length))),
            Expanded(child: tile(4, Ph.receiptFill, ok, p.okSoft, p.okInk, t.paidMonth, sum(paid.map((x) => x.cents)), t.month(fromDay(today)))),
          ],
        ),
        Rise(
          5,
          child: Panel(
            children: [
              PanelHead(t.subs, n: live.length),
              if (subs.isEmpty)
                Empty(t.noSubs, big: false)
              else
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final x in live) row(x),
                    if (off.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(4, 8, 4, 8),
                        child: Txt(t.stopped, size: 14.5, w: 500, color: p.muted),
                      ),
                    for (final x in off) Opacity(key: ValueKey(x.id), opacity: .6, child: row(x)),
                  ],
                ),
            ],
          ),
        ),
        Rise(
          6,
          child: Panel(
            children: [
              PanelHead(t.whoPays),
              if (payers.isEmpty)
                Txt(t.nobodyPays, color: p.muted)
              else ...[
                ShareBar([for (final x in payers) (n: x.sum, color: Color(x.p.color))]),
                Column(
                  children: [
                    for (final x in payers)
                      _Line(
                        lead: Avatar(x.p.id, size: 38),
                        title: x.p.name,
                        note: Row(
                          spacing: 7,
                          children: [
                            Dot(Color(x.p.color)),
                            Flexible(child: Txt(t.subsN(x.n), size: 13, color: p.muted, lines: 1)),
                          ],
                        ),
                        amount: money(x.sum),
                        under: t.share((x.sum / (month == 0 ? 1 : month) * 100).round()),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
        Rise(
          7,
          child: Panel(
            children: [
              PanelHead(t.recentPays),
              if (payments.isEmpty)
                Txt(t.noPays, color: p.muted)
              else
                Column(
                  children: [
                    for (final x in payments.take(6))
                      Builder(
                        key: ValueKey(x.id),
                        builder: (_) {
                          final sub = subs.where((s) => s.id == x.subscriptionId).firstOrNull;
                          return _Line(
                            lead: Dot(sub == null ? p.faint : solid(sub.tone), size: 12, radius: 4),
                            title: sub?.name ?? '',
                            note: Txt('${isolate(store.person(x.payerId)?.name ?? '')} · ${t.shortDay(x.paidOn)}', size: 13, color: p.muted, lines: 1),
                            amount: money(x.cents),
                            end: x.createdBy == store.me.id || store.me.admin
                                ? Sq(Ph.arrowCounterClockwiseBold, label: '${t.undo}: ${sub?.name}', fg: p.muted, iconSize: 17, onTap: () => _undo(x))
                                : null,
                          );
                        },
                      ),
                  ],
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.lead, required this.title, required this.note, required this.amount, this.under, this.end});
  final Widget lead, note;
  final String title, amount;
  final String? under;
  final Widget? end;
  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: 60),
    child: Row(
      children: [
        lead,
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Txt(title, w: 500, lines: 1, own: true), note]),
        ),
        const SizedBox(width: 10),
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Txt(amount, size: 16, w: 600, ltr: true),
            if (under != null) Txt(under!, size: 13, color: context.pal.muted),
          ],
        ),
        ?end,
      ],
    ),
  );
}

class _SubRow extends StatelessWidget {
  const _SubRow(this.sub, {required this.state, required this.onOpen, required this.onPay});
  final Subscription sub;
  final String? state;
  final VoidCallback onOpen, onPay;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t, x = sub;
    final s = dueState(x.renewsOn, false, store.today);
    return Press(
      scale: .985,
      onTap: onOpen,
      child: Container(
        padding: const EdgeInsetsDirectional.fromSTEB(14, 14, 12, 12),
        decoration: BoxDecoration(color: p.card2, borderRadius: BorderRadius.circular(16)),
        child: Column(
          spacing: 10,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(padding: const EdgeInsets.only(top: 6), child: Dot(solid(x.tone), size: 12, radius: 4)),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Txt(x.name, size: 16, w: 500, lines: 1, own: true),
                      if (x.note.isNotEmpty) Txt(x.note, size: 13.5, color: p.muted, lines: 1, own: true),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      spacing: 5,
                      children: [
                        Txt(money(x.cents), size: 16.5, w: 600, ltr: true),
                        Txt(x.yearly ? t.perYr : t.perMo, size: 13, color: p.muted),
                      ],
                    ),
                    if (x.yearly) Txt(t.yearlyEq(money(x.monthlyCents)), size: 13, color: p.muted),
                  ],
                ),
              ],
            ),
            Row(
              children: [
                Avatar(x.payerId, size: 28),
                const SizedBox(width: 9),
                Expanded(child: Txt(store.person(x.payerId)?.name ?? '', size: 14, color: p.fg2, lines: 1, own: true)),
                const SizedBox(width: 9),
                if (!x.active)
                  Pill(t.stopped, dot: p.faint, bg: p.card)
                else ...[
                  DateChip(due: x.renewsOn, done: false, masc: true, words: s.kind == Due.soon ? t.renewsIn(s.days) : null),
                  const SizedBox(width: 9),
                  Press(
                    label: '${t.markPaid}: ${x.name}',
                    haptic: true,
                    scale: .9,
                    onTap: state == null ? onPay : null,
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: 46,
                      height: 44,
                      decoration: BoxDecoration(color: state == 'done' ? ok : p.card, borderRadius: BorderRadius.circular(12)),
                      child: Center(
                        child: AnimatedSwitcher(
                          duration: const Duration(milliseconds: 200),
                          switchInCurve: spring,
                          transitionBuilder: (child, a) => ScaleTransition(scale: a, child: child),
                          child: state == 'done'
                              ? const Ico(Ph.checkBold, key: ValueKey('done'), color: Colors.white)
                              : AnimatedOpacity(
                                  key: const ValueKey('pay'),
                                  opacity: state == 'busy' ? .4 : 1,
                                  duration: const Duration(milliseconds: 150),
                                  child: Ico(Ph.calendarCheck, color: p.fg2),
                                ),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _SubSheet extends StatefulWidget {
  const _SubSheet(this.sub, {required this.onSaved});
  final Subscription? sub;
  final ValueChanged<Subscription> onSaved;
  @override
  State<_SubSheet> createState() => _SubSheetState();
}

class _SubSheetState extends State<_SubSheet> {
  late final Store _store = context.storeNow;
  late final Subscription? _sub = widget.sub;
  late final _name = TextEditingController(text: _sub?.name), _note = TextEditingController(text: _sub?.note);
  late final _amount = TextEditingController(
    text: _sub == null ? '' : (_sub.cents % 100 == 0 ? '${_sub.cents ~/ 100}' : (_sub.cents / 100).toStringAsFixed(2)),
  );
  late String _cycle = _sub?.yearly == true ? 'yearly' : 'monthly', _payer = _sub?.payerId ?? _store.me.id;
  late String? _renews = _sub?.renewsOn;
  late Tone _tone = _sub?.tone ?? Tone.orange;
  bool _noName = false, _noAmount = false, _noDate = false, _busy = false;
  int _tries = 0;

  @override
  void dispose() {
    _name.dispose();
    _note.dispose();
    _amount.dispose();
    super.dispose();
  }

  Future<void> _send(Json body, String said) async {
    setState(() => _busy = true);
    try {
      final r = await _store.api(
        _sub == null ? '/billing/subscriptions' : '/billing/subscriptions/${_sub.id}',
        method: _sub == null ? 'POST' : 'PATCH',
        body: body,
      );
      widget.onSaved(Subscription(r['subscription']));
      _store.say(said);
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      final code = codeOf(e);
      if (code != 'amount_required') _store.say(_store.t.error(code));
      if (mounted) {
        setState(() {
          _noAmount = code == 'amount_required';
          _tries++;
        });
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  void _save() {
    final amount = double.tryParse(_amount.text.replaceAll(',', '.')) ?? 0, t = _store.t;
    setState(() {
      _noName = _name.text.trim().isEmpty;
      _noAmount = amount <= 0;
      _noDate = _renews == null;
      _tries++;
    });
    if (_noName || _noAmount || _noDate) return;
    _send({
      'name': _name.text.trim(),
      'amount': amount,
      'cycle': _cycle,
      'renewsOn': _renews,
      'payerId': _payer,
      'tone': _tone.name,
      'note': _note.text.trim(),
    }, _sub == null ? t.tSubAdded : t.tSaved);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.store.t, sub = _sub;
    return Sheet(
      title: sub == null ? t.newSub : t.editSub,
      busy: _busy,
      footer: Row(
        spacing: 10,
        children: [
          Expanded(
            child: Btn(sub == null ? t.create : t.save, icon: sub == null ? Ph.plusBold : null, kind: Kind.accent, wide: true, onTap: _busy ? null : _save),
          ),
          if (sub != null)
            Btn(
              sub.active ? t.stopSub : t.resumeSub,
              icon: sub.active ? Ph.pauseFill : Ph.playFill,
              kind: Kind.soft,
              onTap: _busy ? null : () => _send({'active': !sub.active}, sub.active ? t.tStopped : t.tSaved),
            ),
        ],
      ),
      children: [
        Field(
          t.service,
          error: _noName ? t.errName : null,
          bad: _tries,
          child: Input(controller: _name, hint: t.servicePh, max: 80, auto: sub == null, bad: _noName, action: TextInputAction.next),
        ),
        Pairs([
          Field(
            t.amount,
            error: _noAmount ? t.errAmount : null,
            bad: _tries,
            child: Input(
              controller: _amount,
              icon: Ph.currencyDollarBold,
              ltr: true,
              hint: '0.00',
              bad: _noAmount,
              only: RegExp(r'[\d.,]'),
              keyboard: const TextInputType.numberWithOptions(decimal: true),
            ),
          ),
          Field(
            t.cycle,
            child: Seg<String>(
              track: true,
              value: _cycle,
              options: [(v: 'monthly', label: t.monthly, icon: null, n: null), (v: 'yearly', label: t.yearly, icon: null, n: null)],
              onChange: (v) => setState(() => _cycle = v),
            ),
          ),
          Field(
            t.renewsOn,
            error: _noDate ? t.errRenew : null,
            bad: _tries,
            child: DateField(
              label: t.renewsOn,
              value: _renews,
              min: sub == null ? _store.today : null,
              bad: _noDate,
              short: true,
              onChange: (d) => setState(() {
                _renews = d;
                _noDate = false;
              }),
            ),
          ),
          Field(
            t.payer,
            child: Dropdown(
              label: t.payer,
              value: _payer,
              options: [
                for (final x in _store.people)
                  if (x.active || x.id == sub?.payerId) Opt(x.id, x.name, who: x.id),
              ],
              onChange: (v) => setState(() => _payer = v),
            ),
          ),
        ]),
        Field(
          t.color,
          child: Swatches<Tone>(value: _tone, colors: {for (final x in Tone.values) x: solid(x)}, onChange: (x) => setState(() => _tone = x)),
        ),
        Field(
          t.note,
          child: Input(controller: _note, hint: t.notePh, max: 500),
        ),
      ],
    );
  }
}

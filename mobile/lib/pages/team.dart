import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/dates.dart';
import '../core/models.dart';
import '../core/store.dart';
import '../core/text.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/page.dart';
import '../ui/photo.dart';
import '../ui/pickers.dart';
import '../ui/sheet.dart';
import '../ui/tasks.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';

const _colors = ['#ff7a1a', '#4f7df0', '#e2508f', '#22b07a', '#8a63f0', '#1fa7b8', '#e8b400', '#5b5b66'];

class TeamPage extends StatefulWidget {
  const TeamPage({super.key});
  @override
  State<TeamPage> createState() => _TeamPageState();
}

class _TeamPageState extends State<TeamPage> {
  /// "Active now" and "5m ago" move on by themselves.
  late final Timer _clock = Timer.periodic(const Duration(minutes: 1), (_) => setState(() {}));

  @override
  void initState() {
    super.initState();
    _clock.isActive;
    if (context.storeNow.me.admin) context.storeNow.loadPeople();
  }

  @override
  void dispose() {
    _clock.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t;
    final people = [...store.people.where((p) => p.active), ...store.people.where((p) => !p.active)];
    return PageBody(
      'team',
      gap: 12,
      children: [
        PageHead(t.team, action: store.me.admin ? (label: t.addPerson, run: () => openSheet<void>(context, (_) => const _AddPerson())) : null),
        if (people.isEmpty) const Skeleton(rows: 3, height: 230, gap: 12),
        for (final (k, p) in people.indexed) Rise(k + 1, key: ValueKey(p.id), child: _PersonCard(p)),
      ],
    );
  }
}

/// One person: who they are, how much is on them, and what is next.
class _PersonCard extends StatelessWidget {
  const _PersonCard(this.person);
  final Person person;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t, x = person, today = store.today, now = DateTime.now();
    final all = store.tasks.where((k) => k.everyone.contains(x.id)).toList();
    final open = all.where((k) => !k.done).toList()..sort(byDue);
    final late = open.where((k) => k.due.compareTo(today) < 0).length;
    final done = all.where((k) => tiles['done']!(k, today)).length;
    final next = open.where((k) => k.due.compareTo(today) >= 0).firstOrNull ?? open.firstOrNull;
    final online = x.seenAt != null && now.difference(DateTime.fromMillisecondsSinceEpoch(x.seenAt!)) < seenOnline;

    Widget number(int n, String label, [Color? color]) => Expanded(
      child: Column(
        children: [
          Txt('$n', size: 25, w: 500, height: 1.25, color: color),
          Txt(label, size: 13, color: color ?? p.muted, center: true, height: 1.3),
        ],
      ),
    );

    return Opacity(
      opacity: x.active ? 1 : .6,
      child: Press(
        scale: .985,
        onTap: () => store.go(Spot(Place.tasks, who: x.id)),
        child: Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(color: p.card, borderRadius: BorderRadius.circular(20)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                spacing: 14,
                children: [
                  Avatar(x.id, size: 64, online: online),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 6,
                      children: [
                        Txt(x.name, size: 20, w: 500, head: true, height: 1.3, own: true),
                        Wrap(
                          spacing: 6,
                          runSpacing: 6,
                          children: [
                            if (x.id == store.me.id) Pill(t.you, bg: p.accentSoft, fg: p.accentInk),
                            Pill(t.roleOf(x.admin)),
                            if (!x.active) Pill(t.off),
                          ],
                        ),
                      ],
                    ),
                  ),
                  if (store.me.admin || x.id == store.me.id) _PersonMenu(x),
                ],
              ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 13),
                decoration: BoxDecoration(color: p.card2, borderRadius: BorderRadius.circular(16)),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [number(open.length, t.wOpen), number(late, t.wLate, late > 0 ? late_ : null), number(done, t.wDone)],
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                height: 32,
                child: next == null || !x.active
                    ? Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: Txt(t.freeNow, color: p.muted),
                      )
                    : Row(
                        spacing: 10,
                        children: [
                          Expanded(child: Txt(next.title, w: 500, lines: 1, own: true)),
                          DateChip(due: next.due, done: false, short: true),
                        ],
                      ),
              ),
              const SizedBox(height: 10),
              Txt(x.seenKnown ? t.lastSeen(x.seenAt, now) : isolate(x.email), size: 13.5, color: p.muted, lines: 1),
            ],
          ),
        ),
      ),
    );
  }
}

class _PersonMenu extends StatelessWidget {
  const _PersonMenu(this.person);
  final Person person;

  @override
  Widget build(BuildContext context) {
    final store = context.storeNow, t = store.t, x = person;
    final manage = store.me.admin && x.id != store.me.id;
    Future<void> change(Json body) async {
      final r = await store.attempt(() => store.api('/people/${x.id}', method: 'PATCH', body: body));
      if (r == null) return;
      store
        ..putPerson(Person(r['person']))
        ..say(t.tSaved);
    }

    return Builder(
      builder: (button) => Sq(
        Ph.dotsThreeBold,
        label: '${t.personMenu}: ${x.name}',
        fg: context.pal.muted,
        iconSize: 24,
        onTap: () async {
          final what = await pickFrom<String>(button, marks: false, [
            Opt('photo', x.photo == null ? t.uploadPhoto : t.changePhoto, icon: Ph.camera),
            if (x.photo != null) Opt('nophoto', t.removePhoto, icon: Ph.trash),
            if (manage) Opt('role', x.admin ? t.makeMember : t.makeAdmin, icon: Ph.shieldCheck),
            if (manage) Opt('active', x.active ? t.turnOff : t.turnOn, icon: Ph.power, risk: x.active),
          ]);
          switch (what) {
            case 'photo' when button.mounted:
              await pickPhoto(button, x.id);
            case 'nophoto':
              await removePhoto(store, x.id);
            case 'role':
              await change({'role': x.admin ? 'member' : 'admin'});
            case 'active':
              await change({'active': !x.active});
          }
        },
      ),
    );
  }
}

class _AddPerson extends StatefulWidget {
  const _AddPerson();
  @override
  State<_AddPerson> createState() => _AddPersonState();
}

class _AddPersonState extends State<_AddPerson> {
  final _name = TextEditingController(), _email = TextEditingController(), _password = TextEditingController();
  String _role = 'member', _color = _colors[1];
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final store = context.storeNow;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final r = await store.api(
        '/people',
        body: {'name': _name.text.trim(), 'email': _email.text.trim(), 'password': _password.text, 'role': _role, 'color': _color, 'lang': store.t.lang},
      );
      store
        ..putPerson(Person(r['person']))
        ..say(store.t.tSaved);
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      if (mounted) setState(() => _error = store.t.error(codeOf(e)));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.store.t, p = context.pal;
    return Sheet(
      title: t.addPerson,
      busy: _busy,
      footer: ListenableBuilder(
        listenable: Listenable.merge([_name, _email, _password]),
        builder: (_, _) => Btn(
          t.add,
          icon: Ph.plusBold,
          kind: Kind.accent,
          wide: true,
          onTap: _busy || _name.text.trim().isEmpty || _email.text.trim().isEmpty || _password.text.isEmpty ? null : _send,
        ),
      ),
      children: [
        Field(
          t.name,
          child: Input(controller: _name, max: 80, auto: true, action: TextInputAction.next),
        ),
        Field(
          t.email,
          child: Input(controller: _email, ltr: true, keyboard: TextInputType.emailAddress, action: TextInputAction.next),
        ),
        Field(
          t.startPw,
          note: t.startPwNote,
          child: Input(controller: _password, ltr: true, keyboard: TextInputType.visiblePassword),
        ),
        Field(
          t.role,
          child: Seg<String>(
            track: true,
            value: _role,
            options: [(v: 'member', label: t.roleOf(false), icon: null, n: null), (v: 'admin', label: t.roleOf(true), icon: null, n: null)],
            onChange: (v) => setState(() => _role = v),
          ),
        ),
        Field(
          t.color,
          child: Swatches<String>(
            value: _color,
            colors: {for (final c in _colors) c: Color(int.parse('ff${c.substring(1)}', radix: 16))},
            onChange: (c) => setState(() => _color = c),
          ),
        ),
        Drop(child: _error == null ? null : Txt(_error!, w: 500, color: p.lateInk)),
      ],
    );
  }
}

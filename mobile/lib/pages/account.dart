import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/store.dart';
import '../core/text.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/page.dart';
import '../ui/photo.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';

const appVersion = String.fromEnvironment('VERSION', defaultValue: '1.0.0');

class LangSeg extends StatelessWidget {
  const LangSeg({super.key});
  @override
  Widget build(BuildContext context) => Seg<String>(
    track: true,
    value: context.store.t.lang,
    options: const [(v: 'ar', label: 'عربي', icon: null, n: null), (v: 'en', label: 'English', icon: null, n: null)],
    onChange: context.storeNow.setLang,
  );
}

class ThemeSeg extends StatelessWidget {
  const ThemeSeg({super.key});
  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t;
    return Seg<ThemeMode>(
      track: true,
      value: store.theme,
      options: [
        (v: ThemeMode.system, label: t.themeAuto, icon: null, n: null),
        (v: ThemeMode.light, label: t.themeLight, icon: null, n: null),
        (v: ThemeMode.dark, label: t.themeDark, icon: null, n: null),
      ],
      onChange: store.setTheme,
    );
  }
}

class AccountPage extends StatefulWidget {
  const AccountPage({super.key});
  @override
  State<AccountPage> createState() => _AccountPageState();
}

class _AccountPageState extends State<AccountPage> {
  bool _sending = false;

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t, me = store.me;
    return PageBody(
      'account',
      children: [
        PageHead(t.account),
        Rise(
          1,
          child: Surface(
            color: p.side,
            wash: [Wash(accent.withValues(alpha: .26), const Offset(.5, 0), const Size(1.1, .9), .78)],
            padding: const EdgeInsets.fromLTRB(18, 20, 18, 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 16,
              children: [
                Row(
                  spacing: 16,
                  children: [
                    Avatar(me.id, size: 96),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: 4,
                        children: [
                          Txt(me.name, size: 24, w: 500, head: true, height: 1.3, own: true, color: Colors.white),
                          Txt(isolate(me.email), size: 14, color: Pal.sideMuted),
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Pill(t.roleOf(me.admin), bg: p.side3, fg: Colors.white),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                Row(
                  spacing: 8,
                  children: [
                    Builder(
                      builder: (button) => Press(
                        onTap: _sending ? null : () => pickPhoto(button, me.id, onBusy: (b) => mounted ? setState(() => _sending = b) : null),
                        child: Container(
                          height: 44,
                          padding: const EdgeInsets.symmetric(horizontal: 15),
                          decoration: BoxDecoration(color: p.side2, borderRadius: BorderRadius.circular(12)),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            spacing: 9,
                            children: [
                              const Ico(Ph.camera, size: 19, color: Colors.white),
                              Txt(_sending ? t.uploading : (me.photo == null ? t.uploadPhoto : t.changePhoto), size: 14.5, w: 500, color: Colors.white),
                            ],
                          ),
                        ),
                      ),
                    ),
                    if (me.photo != null)
                      Sq(Ph.trash, label: t.removePhoto, bg: p.side2, fg: Pal.sideFg2, radius: 12, onTap: _sending ? null : () => removePhoto(store, me.id)),
                  ],
                ),
              ],
            ),
          ),
        ),
        Rise(
          2,
          child: Panel(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            gap: 0,
            children: [
              _Setting(t.language, wide: const LangSeg()),
              const _Rule(),
              _Setting(t.theme, wide: const ThemeSeg()),
              const _Notifications(),
              const _Rule(),
              const _Password(),
            ],
          ),
        ),
        Rise(
          3,
          child: Row(
            children: [
              Btn(t.signOut, icon: Ph.signOut, onTap: store.signOut),
              const Spacer(),
              Txt('${t.version} $appVersion', size: 13, color: p.muted),
            ],
          ),
        ),
      ],
    );
  }
}

class _Rule extends StatelessWidget {
  const _Rule();
  @override
  Widget build(BuildContext context) => Container(height: 1, color: context.pal.line);
}

class _Setting extends StatelessWidget {
  const _Setting(this.label, {this.note, this.end, this.wide});
  final String label;
  final String? note;

  /// Beside the label, or on its own line under it.
  final Widget? end, wide;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 10,
      children: [
        Row(
          spacing: 12,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 2,
                children: [
                  Txt(label, size: 16.5, w: 500),
                  if (note != null) Txt(note!, size: 14, color: context.pal.muted),
                ],
              ),
            ),
            ?end,
          ],
        ),
        ?wide,
      ],
    ),
  );
}

class _Notifications extends StatefulWidget {
  const _Notifications();
  @override
  State<_Notifications> createState() => _NotificationsState();
}

class _NotificationsState extends State<_Notifications> {
  late final Store _store = context.storeNow;
  bool _busy = false;

  Future<void> _run(Future<void> Function() job) async {
    setState(() => _busy = true);
    await job();
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _test() async {
    final r = await _store.attempt(() => _store.api('/push/test', body: const {}));
    if (r != null) _store.say(_store.t.notifTestSent);
  }

  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t, on = store.push == 'on';
    if (store.push == null || store.push == 'none') return const SizedBox();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const _Rule(),
        _Setting(
          t.notifications,
          note: t.notifDesc,
          end: Toggle(on: on, label: t.notifications, onTap: _busy ? null : () => _run(() => store.setPush(!on))),
          wide: !on
              ? null
              : Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Btn(t.testNotif, kind: Kind.soft, small: true, onTap: _busy ? null : () => _run(_test)),
                ),
        ),
      ],
    );
  }
}

class _Password extends StatefulWidget {
  const _Password();
  @override
  State<_Password> createState() => _PasswordState();
}

class _PasswordState extends State<_Password> {
  final _now = TextEditingController(), _next = TextEditingController();
  bool _open = false, _busy = false;
  String? _error;
  int _tries = 0;

  @override
  void dispose() {
    _now.dispose();
    _next.dispose();
    super.dispose();
  }

  void _close() => setState(() {
    _open = false;
    _error = null;
    _now.clear();
    _next.clear();
  });

  Future<void> _send() async {
    final store = context.storeNow;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await store.api('/me', method: 'PATCH', body: {'currentPassword': _now.text, 'newPassword': _next.text});
      store.say(store.t.tSaved);
      if (mounted) _close();
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = store.t.error(codeOf(e));
          _tries++;
        });
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.store.t;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Setting(
          t.password,
          end: _open ? null : Btn(t.changePw, kind: Kind.soft, small: true, onTap: () => setState(() => _open = true)),
        ),
        Drop(
          child: !_open
              ? null
              : Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: 14,
                    children: [
                      Field(
                        t.curPw,
                        child: Input(
                          controller: _now,
                          secret: true,
                          ltr: true,
                          auto: true,
                          keyboard: TextInputType.visiblePassword,
                          action: TextInputAction.next,
                        ),
                      ),
                      Field(
                        t.newPw,
                        error: _error,
                        bad: _tries,
                        child: Input(controller: _next, secret: true, ltr: true, bad: _error != null, keyboard: TextInputType.visiblePassword),
                      ),
                      ListenableBuilder(
                        listenable: Listenable.merge([_now, _next]),
                        builder: (_, _) => Row(
                          spacing: 8,
                          children: [
                            Btn(t.changePw, kind: Kind.dark, small: true, onTap: _busy || _now.text.isEmpty || _next.text.isEmpty ? null : _send),
                            Btn(t.cancel, kind: Kind.soft, small: true, onTap: _close),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
        ),
      ],
    );
  }
}

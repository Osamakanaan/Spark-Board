import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api.dart';
import '../core/dates.dart';
import '../core/store.dart';
import '../ui/icons.dart';
import '../ui/motion.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});
  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _email = TextEditingController(), _password = TextEditingController();
  String? _error;
  int _tries = 0;
  bool _busy = false, _shown = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final store = context.storeNow;
    if (_busy || _email.text.trim().isEmpty || _password.text.isEmpty) return;
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await store.signIn(_email.text.trim(), _password.text);
      TextInput.finishAutofillContext();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = store.t.error(codeOf(e));
        _tries++;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t, view = MediaQuery.paddingOf(context);
    return ColoredBox(
      color: p.frame,
      child: Entry(
        visit: t.lang,
        // What scrolls ends at the keyboard, so the field being filled in stays above it.
        child: Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(10, view.top + 10, 10, view.bottom + 20),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 480),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Rise(
                      0,
                      child: Surface(
                        color: p.side,
                        radius: 22,
                        wash: [Wash(p.sideGlow.withValues(alpha: .34), const Offset(1, 1), const Size(1.2, .8), .74)],
                        padding: const EdgeInsets.all(22),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              spacing: 12,
                              children: [
                                Spark(color: p.sideAccent),
                                Txt(t.brand, size: 22, w: 600, head: true, color: Colors.white),
                              ],
                            ),
                            const SizedBox(height: 26),
                            ExcludeSemantics(
                              child: Row(
                                spacing: 6,
                                children: [
                                  for (var k = 0; k < 7; k++)
                                    Expanded(
                                      child: Come(
                                        after: 120 + k * 32,
                                        ms: 400,
                                        build_: (v, child) => Opacity(
                                          opacity: v.clamp(0.0, 1.0),
                                          child: Transform.translate(offset: Offset(0, -14 * (1 - v)), child: child),
                                        ),
                                        child: Container(
                                          height: 46,
                                          decoration: BoxDecoration(color: k == 0 ? p.sideAccent : p.side2, borderRadius: BorderRadius.circular(99)),
                                          child: Center(
                                            child: Txt('${fromDay(addDays(store.today, k)).day}', size: 18, w: 500, color: k == 0 ? p.sideOnAccent : p.sideFg2),
                                          ),
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 26),
                            Txt(t.signInLine, size: 27, w: 500, head: true, height: 1.35, color: Colors.white),
                          ],
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(12, 28, 12, 0),
                      child: AutofillGroup(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          spacing: 18,
                          children: [
                            Rise(
                              2,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Txt(t.signIn, size: 30, w: 500, head: true, height: 1.3),
                                  Txt(t.signInSub, color: p.muted),
                                ],
                              ),
                            ),
                            Rise(
                              3,
                              child: Field(
                                t.email,
                                child: Input(
                                  controller: _email,
                                  ltr: true,
                                  keyboard: TextInputType.emailAddress,
                                  action: TextInputAction.next,
                                  hints: const [AutofillHints.username, AutofillHints.email],
                                  onDone: (_) => FocusScope.of(context).nextFocus(),
                                ),
                              ),
                            ),
                            Rise(
                              4,
                              child: Field(
                                t.password,
                                error: _error,
                                bad: _tries,
                                child: Stack(
                                  alignment: AlignmentDirectional.centerEnd,
                                  children: [
                                    Input(
                                      controller: _password,
                                      ltr: true,
                                      secret: !_shown,
                                      bad: _error != null,
                                      room: 48,
                                      keyboard: TextInputType.visiblePassword,
                                      action: TextInputAction.done,
                                      hints: const [AutofillHints.password],
                                      onDone: (_) => _send(),
                                    ),
                                    Sq(
                                      _shown ? Ph.eyeSlash : Ph.eye,
                                      label: t.showPw,
                                      fg: p.muted,
                                      iconSize: 20,
                                      size: 46,
                                      onTap: () => setState(() => _shown = !_shown),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            Rise(
                              5,
                              child: Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: ListenableBuilder(
                                  listenable: Listenable.merge([_email, _password]),
                                  builder: (_, _) => Press(
                                    onTap: _busy ? null : _send,
                                    child: Container(
                                      height: 52,
                                      decoration: BoxDecoration(color: p.accent, borderRadius: BorderRadius.circular(14)),
                                      child: Center(
                                        child: _busy ? Sparkling(size: 26, color: p.onAccent) : Txt(t.signIn, size: 16, w: 600, color: p.onAccent),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            Rise(
                              6,
                              child: Center(
                                child: Press(
                                  onTap: () => store.setLang(t.ar ? 'en' : 'ar'),
                                  child: SizedBox(
                                    height: 44,
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(horizontal: 18),
                                      child: Center(widthFactor: 1, child: Txt(t.ar ? 'English' : 'عربي', w: 500, color: p.muted)),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The first load after signing in, or after the app was opened with nothing saved.
class OpeningPage extends StatelessWidget {
  const OpeningPage({super.key});
  @override
  Widget build(BuildContext context) {
    final store = context.store, t = store.t;
    return ColoredBox(
      color: context.pal.frame,
      child: Center(
        child: !store.stuck
            ? const Sparkling()
            : Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  spacing: 18,
                  children: [
                    Ico(Ph.wifiSlash, size: 34, color: context.pal.muted),
                    Txt(t.error('offline'), size: 17, w: 500),
                    Btn(t.retry, icon: Ph.arrowClockwiseBold, kind: Kind.accent, onTap: store.again),
                    Btn(t.signOut, onTap: store.signOut),
                  ],
                ),
              ),
      ),
    );
  }
}

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'core/native.dart';
import 'core/store.dart';
import 'pages/login.dart';
import 'pages/task.dart';
import 'ui/motion.dart';
import 'ui/shell.dart';
import 'ui/theme.dart';
import 'ui/themes.dart';

class App extends StatelessWidget {
  const App(this.store, {super.key});
  final Store store;

  @override
  Widget build(BuildContext context) => StoreScope(
    store: store,
    child: Builder(
      builder: (context) {
        final store = context.store, ar = store.t.ar;
        return MaterialApp(
          title: store.t.brand,
          debugShowCheckedModeBanner: false,
          locale: Locale(store.t.lang),
          supportedLocales: const [Locale('ar'), Locale('en')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          theme: themeOf(lightThemes[store.look] ?? lightThemes.values.first, ar),
          darkTheme: themeOf(darkThemes[store.look] ?? darkThemes.values.first, ar),
          themeMode: store.theme,
          themeAnimationDuration: Duration.zero,
          builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(
            value: barsOf(context.pal),
            // The phone's own text size counts, up to what the layout can hold.
            child: MediaQuery.withClampedTextScaling(
              minScaleFactor: .9,
              maxScaleFactor: 1.25,
              child: Reveal(
                child: Burst(
                  child: Material(
                    type: MaterialType.transparency,
                    child: Stack(
                      children: [
                        Positioned.fill(child: child!),
                        const Toaster(),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
          home: const _Root(),
        );
      },
    ),
  );
}

class _Root extends StatefulWidget {
  const _Root();
  @override
  State<_Root> createState() => _RootState();
}

class _RootState extends State<_Root> with WidgetsBindingObserver {
  late final Store _store = context.storeNow;

  /// A notification that was tapped before there was anything to show.
  String? _link;
  Stage? _stage;

  /// At midnight "today" becomes another day, also while the app is open.
  late final Timer _clock;

  @override
  void initState() {
    super.initState();
    _clock = Timer.periodic(const Duration(minutes: 1), (_) => _store.newDay());
    WidgetsBinding.instance.addObserver(this);
    _store.addListener(_follow);
    Native.listen(link: _go, changed: _store.refresh);
    Native.firstLink().then((x) => x == null ? null : _go(x)).ignore();
  }

  @override
  void dispose() {
    _clock.cancel();
    WidgetsBinding.instance.removeObserver(this);
    _store.removeListener(_follow);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _store.wake();
  }

  void _follow() {
    if (_store.stage == _stage) return;
    _stage = _store.stage;
    // Nothing stays open over the sign-in page.
    if (_stage == Stage.signedOut && mounted) Navigator.of(context).popUntil((r) => r.isFirst);
    final link = _link;
    if (_stage == Stage.ready && link != null) WidgetsBinding.instance.addPostFrameCallback((_) => _go(link));
  }

  /// '/tasks?task=…' or '/projects/…', as the server writes it in a notification.
  void _go(String link) {
    if (_store.stage != Stage.ready) {
      _link = link;
      return;
    }
    _link = null;
    if (!mounted) return;
    final to = Uri.parse(link), task = to.queryParameters['task'];
    if (task != null && task == openedTask) {
      _store.refresh();
      return;
    }
    Navigator.of(context).popUntil((r) => r.isFirst);
    if (to.pathSegments case ['projects', final id]) {
      _store.go(Spot(Place.project, project: id), root: true);
    } else if (task != null) {
      _store.go(const Spot(Place.tasks), root: true);
      openTask(context, task);
    }
    // Something has just changed, or there would be no notification.
    _store.refresh();
  }

  @override
  Widget build(BuildContext context) => switch (context.store.stage) {
    Stage.starting => const OpeningPage(),
    Stage.signedOut => const LoginPage(),
    Stage.ready => const Shell(),
  };
}

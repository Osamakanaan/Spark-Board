import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:spark_board/core/store.dart';
import 'package:spark_board/core/strings.dart';
import 'package:spark_board/pages/task.dart';
import 'package:spark_board/pages/task_new.dart';
import 'package:spark_board/ui/page.dart';

import '../test/support.dart';

/// Pictures of every screen, to look at: flutter test tool/shots_test.dart, with OUT, LANGS (ar,en), THEMES (light,dark),
/// LOOKS (spark,classic,…), SIZE (390x844) and ONLY (names) from the environment.
void main() {
  final env = Platform.environment;
  final out = env['OUT'] ?? '/tmp/app-shots', only = env['ONLY']?.split(',');
  final langs = (env['LANGS'] ?? 'ar').split(','), themes = (env['THEMES'] ?? 'light').split(','), looks = (env['LOOKS'] ?? 'spark').split(',');
  final [w, h] = (env['SIZE'] ?? '390x844').split('x').map(double.parse).toList();
  setUpAll(loadFonts);

  final pages = <String, Spot>{
    'home': const Spot(Place.overview),
    'tasks': const Spot(Place.tasks),
    'cal': const Spot(Place.tasks, cal: true),
    'cat': const Spot(Place.tasks, cat: 'c-dev'),
    'projects': const Spot(Place.projects),
    'project': const Spot(Place.project, project: 'p-brand'),
    'team': const Spot(Place.team),
    'billing': const Spot(Place.billing),
    'account': const Spot(Place.account),
  };

  for (final (lang, theme, look) in [
    for (final l in langs)
      for (final t in themes)
        for (final k in looks) (l, t, k),
  ]) {
    final mode = theme == 'dark' ? ThemeMode.dark : ThemeMode.light;
    String name(String n) => '$out/$lang-$theme-$look-$n.png';
    void run(String n, Future<void> Function(WidgetTester) body) {
      if (only != null && !only.contains(n)) return;
      testWidgets('$n $lang $theme $look', (tester) async {
        await pretty(tester);
        await body(tester);
        await tester.pumpWidget(const SizedBox());
        plain();
      });
    }

    run('login', (tester) async {
      await openApp(tester, FakeBoard(), lang: lang, theme: mode, look: look, signedIn: false, size: Size(w, h));
      await shot(tester, name('login'));
    });
    for (final MapEntry(key: n, value: spot) in pages.entries) {
      run(n, (tester) async {
        final store = await openApp(tester, FakeBoard(), lang: lang, theme: mode, look: look, size: Size(w, h));
        store.go(spot);
        await settle(tester);
        await shot(tester, name(n));
        final list = find.byType(ListView).first;
        for (var k = 2; k < 5; k++) {
          final at = tester.state<ScrollableState>(find.descendant(of: list, matching: find.byType(Scrollable)).first).position;
          if (at.pixels >= at.maxScrollExtent - 4) break;
          at.jumpTo((at.pixels + 640).clamp(0, at.maxScrollExtent));
          await settle(tester);
          await shot(tester, name('$n-$k'));
        }
      });
    }
    run('board', (tester) async {
      final store = await openApp(tester, FakeBoard(), lang: lang, theme: mode, look: look, size: Size(w, h));
      store.setMode('board');
      store.go(const Spot(Place.tasks));
      await settle(tester);
      await shot(tester, name('board'));
    });
    run('task', (tester) async {
      final board = FakeBoard();
      await openApp(tester, board, lang: lang, theme: mode, look: look, size: Size(w, h));
      final full = (board.data['taskDetails'] as Map).values.cast<Map>().toList()
        ..sort(
          (a, b) => ((b['checklist'] as List).length + (b['comments'] as List).length * 2 + (b['moves'] as List).length * 3).compareTo(
            (a['checklist'] as List).length + (a['comments'] as List).length * 2 + (a['moves'] as List).length * 3,
          ),
        );
      openTask(tester.element(find.byType(HeadTools).first), full.first['id']);
      await settle(tester);
      await shot(tester, name('task'));
      await tester.drag(find.byType(SingleChildScrollView).last, const Offset(0, -700));
      await settle(tester);
      await shot(tester, name('task-2'));
    });
    run('new', (tester) async {
      await openApp(tester, FakeBoard(), lang: lang, theme: mode, look: look, size: Size(w, h));
      openNewTask(tester.element(find.byType(HeadTools).first));
      await settle(tester);
      await shot(tester, name('new'));
    });

    /// From the first screen: goes somewhere, presses these one after the other, and takes a picture after the last.
    void after(String n, Spot spot, List<String> Function(S t) labels, {Future<void> Function(WidgetTester tester, S t)? then, String? mode_}) =>
        run(n, (tester) async {
          final store = await openApp(tester, FakeBoard(), lang: lang, theme: mode, look: look, size: Size(w, h));
          if (mode_ != null) store.setMode(mode_);
          store.go(spot);
          await settle(tester);
          for (final x in labels(store.t)) {
            await press(tester, x);
          }
          if (then != null) await then(tester, store.t);
          await shot(tester, name(n));
        });
    after('more', const Spot(Place.overview), (t) => [t.more]);
    after('search', const Spot(Place.overview), (t) => [t.find]);
    after(
      'search-2',
      const Spot(Place.overview),
      (t) => [t.find],
      then: (tester, t) async {
        await tester.enterText(find.byType(EditableText).last, lang == 'ar' ? 'تص' : 'de');
        await settle(tester);
      },
    );
    after('filter', const Spot(Place.tasks), (t) => [t.options]);
    after('filter-2', const Spot(Place.tasks), (t) => [t.options, t.allCats]);
    after('category', const Spot(Place.overview), (t) => [t.more, t.addCat]);
    after('person', const Spot(Place.team), (t) => [t.addPerson]);
    after('sub', const Spot(Place.billing), (t) => [t.newSub]);
    after('new-project', const Spot(Place.projects), (t) => [t.newProject]);
    after('new-month', const Spot(Place.tasks), (t) => [t.newTask, t.otherDate]);
    after('sub-month', const Spot(Place.billing), (t) => [t.newSub, t.pick]);
    run('finish', (tester) async {
      final store = await openApp(tester, FakeBoard(), lang: lang, theme: mode, look: look, size: Size(w, h));
      final open = store.tasks.firstWhere((x) => !x.done);
      setStatus(tester.element(find.byType(HeadTools).first), open, 'done');
      await settle(tester);
      await shot(tester, name('finish'));
    });
    run('move', (tester) async {
      final store = await openApp(tester, FakeBoard(), lang: lang, theme: mode, look: look, size: Size(w, h));
      openTask(tester.element(find.byType(HeadTools).first), store.tasks.firstWhere((x) => !x.done).id);
      await settle(tester);
      await press(tester, store.t.move);
      await shot(tester, name('move'));
    });
  }
}

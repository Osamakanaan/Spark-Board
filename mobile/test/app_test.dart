import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:spark_board/app.dart';
import 'package:spark_board/core/api.dart';
import 'package:spark_board/core/dates.dart';
import 'package:spark_board/core/disk.dart';
import 'package:spark_board/core/store.dart';
import 'package:spark_board/core/strings.dart';
import 'package:spark_board/pages/home.dart';
import 'package:spark_board/pages/login.dart';
import 'package:spark_board/pages/projects.dart';
import 'package:spark_board/pages/task.dart';
import 'package:spark_board/ui/due.dart';
import 'package:spark_board/ui/motion.dart';
import 'package:spark_board/ui/page.dart';
import 'package:spark_board/ui/shell.dart';
import 'package:spark_board/ui/theme.dart';
import 'package:spark_board/ui/themes.dart';
import 'package:spark_board/ui/widgets.dart';

import 'support.dart';

/// What people do on the board every day, through the screens.
void main() {
  setUpAll(loadFonts);
  final today = toDay(DateTime.now());

  Future<void> type(WidgetTester tester, String text, {int at = 0}) async {
    await tester.enterText(find.byType(EditableText).hitTestable().at(at), text);
    await tester.pump();
  }

  for (final lang in ['ar', 'en']) {
    testWidgets('signing in: a wrong password is said, the right one opens the board ($lang)', (tester) async {
      final store = await openApp(tester, FakeBoard(), lang: lang, signedIn: false);
      await type(tester, 'someone@board.test');
      await type(tester, 'wrong', at: 1);
      await press(tester, store.t.signIn);
      expect(find.text(store.t.error('invalid_login')), findsOneWidget);
      expect(find.byType(LoginPage), findsOneWidget);

      await type(tester, 'right', at: 1);
      await press(tester, store.t.signIn);
      expect(find.byType(HomePage), findsOneWidget);
      expect(store.tasks, isNotEmpty);
    });

    testWidgets('every page opens from the bar, and back leads to the first one ($lang)', (tester) async {
      final store = await openApp(tester, FakeBoard(), lang: lang), t = store.t;
      await press(tester, t.board);
      expect(store.spot.place, Place.tasks);
      await press(tester, t.projects);
      await tester.tap(find.text(store.projects.first.name).hitTestable().first);
      await settle(tester);
      expect(find.byType(ProjectPage), findsOneWidget);
      await press(tester, t.more);
      await press(tester, t.billing);
      expect(store.spot.place, Place.billing);
      await tester.binding.handlePopRoute();
      await settle(tester);
      expect(store.spot.place, Place.overview);
    });
  }

  testWidgets('the field being filled in stays above the keyboard', (tester) async {
    const keyboard = 300.0;
    Future<void> typeIn(Finder field) async {
      await Scrollable.ensureVisible(tester.element(field), alignment: .5);
      await settle(tester);
      await tester.tap(field);
      tester.view.viewInsets = const FakeViewPadding(bottom: keyboard * 2);
      await settle(tester);
      expect(tester.getRect(field).bottom, lessThan(640 - keyboard));
      tester.view.viewInsets = FakeViewPadding.zero;
      await settle(tester);
    }

    final store = await openApp(tester, FakeBoard(), signedIn: false, size: const Size(360, 640));
    await typeIn(find.byType(EditableText).last);
    await tester.runAsync(() => store.signIn('someone@board.test', 'right'));
    await settle(tester);
    store.go(const Spot(Place.account));
    await settle(tester);
    await tester.scrollUntilVisible(find.text(store.t.changePw), 200, scrollable: find.byType(Scrollable).first);
    await settle(tester);
    await press(tester, store.t.changePw);
    await typeIn(find.byType(EditableText).last);
  });

  testWidgets('finishing a task asks what was done, and sends it', (tester) async {
    final board = FakeBoard(), store = await openApp(tester, board), task = store.tasks.firstWhere((x) => !x.done);
    setStatus(tester.element(find.byType(HeadTools).first), task, 'done');
    await settle(tester);
    expect(board.sent.where((x) => x.$1.contains('/tasks')), isEmpty);
    await type(tester, 'سُلّم للعميل');
    await press(tester, store.t.markDone);
    expect(board.sent.last.$1, 'PATCH /tasks/${task.id}');
    expect(board.sent.last.$2, {'status': 'done', 'doneNote': 'سُلّم للعميل'});
    expect(find.byType(FinishSheet), findsNothing);
    expect(store.tasks.firstWhere((x) => x.id == task.id).done, isTrue);
  });

  testWidgets('a deadline moves only with a reason, and only to a later day', (tester) async {
    final board = FakeBoard(), store = await openApp(tester, board), task = store.tasks.firstWhere((x) => !x.done && x.due.compareTo(today) < 0);
    openTask(tester.element(find.byType(HeadTools).first), task.id);
    await settle(tester);
    final before = board.sent.length;
    await press(tester, store.t.move);
    await press(tester, store.t.move);
    expect(find.text(store.t.errReason), findsOneWidget);
    expect(board.sent.length, before);

    await type(tester, 'بانتظار رد العميل');
    await press(tester, store.t.move);
    final (path, body) = board.sent.last;
    expect(path, 'POST /tasks/${task.id}/move-deadline');
    expect(body['reason'], 'بانتظار رد العميل');
    expect((body['to'] as String).compareTo(today) > 0, isTrue);
    expect(store.tasks.firstWhere((x) => x.id == task.id).due, body['to']);
  });

  testWidgets('a new task needs a title and a deadline', (tester) async {
    final board = FakeBoard(), store = await openApp(tester, board, lang: 'en'), t = store.t, before = board.sent.length;
    await press(tester, t.newTask);
    await press(tester, t.create);
    expect(find.text(t.errTitle), findsOneWidget);
    expect(find.text(t.tDueReq), findsOneWidget);
    expect(board.sent.length, before);

    await type(tester, 'Write the offer');
    await press(tester, t.dTom);
    await press(tester, t.create);
    final (path, body) = board.sent.last;
    expect(path, 'POST /tasks');
    expect(body['title'], 'Write the offer');
    expect(body['due'], addDays(today, 1));
    expect(body['assigneeIds'], [store.me.id]);
    expect(store.tasks.any((x) => x.title == 'Write the offer'), isTrue);
  });

  testWidgets('a comment is sent and shown', (tester) async {
    final board = FakeBoard(), store = await openApp(tester, board, lang: 'en'), task = store.tasks.firstWhere((x) => !x.done);
    openTask(tester.element(find.byType(HeadTools).first), task.id);
    await settle(tester);
    await tester.enterText(find.byWidgetPredicate((w) => w is EditableText).hitTestable().last, 'Looks good');
    await settle(tester);
    await press(tester, store.t.send);
    expect(board.sent.last.$1, 'POST /tasks/${task.id}/comments');
    expect(board.sent.last.$2, {'body': 'Looks good'});
    expect(find.text('Looks good'), findsOneWidget);
  });

  testWidgets('without a connection the last known board is there, and changes say why they fail', (tester) async {
    final dir = Directory.systemTemp.createTempSync('spark');
    addTearDown(() => dir.deleteSync(recursive: true));
    final board = FakeBoard();
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('spark/native'), (_) async => null);

    final first = Store(Api(client: board.client, base: 'http://board.test'), Disk(dir))..start();
    await tester.runAsync(() async {
      await first.signIn('someone@board.test', 'right');
      await Future<void>.delayed(const Duration(seconds: 1));
    });
    first.dispose();

    board.offline = true;
    final store = Store(Api(client: board.client, base: 'http://board.test'), Disk(dir))..start();
    addTearDown(store.dispose);
    await tester.pumpWidget(App(store));
    await settle(tester);
    expect(find.byType(Shell), findsOneWidget);
    expect(store.tasks, isNotEmpty);

    final task = store.tasks.firstWhere((x) => x.status == 'todo');
    setStatus(tester.element(find.byType(HeadTools).first), task, 'doing');
    await settle(tester);
    final said = find.descendant(of: find.byType(Toaster), matching: find.text(store.t.error('offline')));
    double shown() => tester.widget<AnimatedOpacity>(find.descendant(of: find.byType(Toaster), matching: find.byType(AnimatedOpacity)).first).opacity;
    expect(said, findsOneWidget);
    expect(store.tasks.firstWhere((x) => x.id == task.id).status, 'todo');

    // The same words again, after they had gone.
    await tester.pump(const Duration(seconds: 3));
    await settle(tester);
    expect(shown(), 0);
    setStatus(tester.element(find.byType(HeadTools).first), task, 'doing');
    await tester.pump(const Duration(milliseconds: 100));
    await tester.pump(const Duration(milliseconds: 300));
    expect(shown(), 1);
    await settle(tester);

    // A task opens with what is known of it, and gets the rest once the connection is back.
    openTask(tester.element(find.byType(HeadTools).first), task.id);
    await settle(tester);
    expect(find.byType(TaskSheet), findsOneWidget);
    expect(find.byType(Log), findsNothing);
    board.offline = false;
    await press(tester, store.t.retry);
    expect(find.byType(Lost), findsNothing);
    expect(find.byType(Log), findsOneWidget);
  });

  testWidgets('a step that could not be saved does not stay ticked', (tester) async {
    final board = FakeBoard(), store = await openApp(tester, board);
    final id = store.tasks.firstWhere((x) => !x.done && x.checkDone < x.checkTotal).id;
    final step = (board.task(id)['checklist'] as List).firstWhere((c) => c['done'] == false)['text'] as String;
    openTask(tester.element(find.byType(HeadTools).first), id);
    await settle(tester);
    bool ticked() => tester.widget<Press>(find.ancestor(of: find.text(step), matching: find.byType(Press)).first).on!;
    await tester.ensureVisible(find.text(step));
    await settle(tester);

    board.offline = true;
    await tester.tap(find.text(step));
    await settle(tester);
    expect(find.text(store.t.error('offline')), findsWidgets);
    expect(ticked(), isFalse);
  });

  testWidgets('no word of the app is cut off on a small phone', (tester) async {
    for (final lang in ['ar', 'en']) {
      final store = await openApp(tester, FakeBoard(), lang: lang, size: const Size(360, 720)), t = store.t;
      final own = {
        for (final x in store.tasks) x.title,
        for (final x in store.projects) x.name,
        for (final x in store.people) x.name,
        for (final x in store.categories) x.name,
      };
      List<String> cut() => [
        for (final x in find.byType(RichText).evaluate())
          if ((x.renderObject! as RenderParagraph).didExceedMaxLines && !own.contains((x.widget as RichText).text.toPlainText()))
            (x.widget as RichText).text.toPlainText(),
      ];
      for (final spot in Place.values.where((x) => x != Place.project)) {
        store.go(Spot(spot));
        await settle(tester);
        expect(cut(), isEmpty, reason: '$lang ${spot.name}');
      }
      for (final open in [() => press(tester, t.newTask), () => press(tester, t.more)]) {
        await open();
        expect(cut(), isEmpty, reason: '$lang, a sheet');
        await tester.binding.handlePopRoute();
        await settle(tester);
      }
      await tester.pumpWidget(const SizedBox());
    }
  });

  testWidgets('a tapped notification opens what it is about', (tester) async {
    final store = await openApp(tester, FakeBoard()), task = store.tasks.first;
    Future<void> tapped(String link) async {
      await tester.binding.defaultBinaryMessenger.handlePlatformMessage(
        'spark/native',
        const StandardMethodCodec().encodeMethodCall(MethodCall('link', link)),
        (_) {},
      );
      await settle(tester);
    }

    await tapped('/tasks?task=${task.id}');
    expect(find.byType(TaskSheet), findsOneWidget);
    await tapped('/tasks?task=${task.id}');
    expect(find.byType(TaskSheet), findsOneWidget);
    await tapped('/projects/${store.projects.first.id}');
    expect(find.byType(TaskSheet), findsNothing);
    expect(find.byType(ProjectPage), findsOneWidget);
  });

  testWidgets('a theme is picked on the account page, and is there again the next time', (tester) async {
    final dir = Directory.systemTemp.createTempSync('spark');
    addTearDown(() => dir.deleteSync(recursive: true));
    final board = FakeBoard();
    final store = await openApp(tester, board, lang: 'en', keep: dir), t = store.t;
    Pal shown() => tester.element(find.byType(HeadTools).first).pal;
    CustomPainter? before() => tester.widget<CustomPaint>(find.descendant(of: find.byType(Reveal), matching: find.byType(CustomPaint)).first).foregroundPainter;
    expect(shown().look, 'spark');
    store.go(const Spot(Place.account));
    await settle(tester);

    await tester.tap(find.text(t.look('sea')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    // The new one opens over a picture of the old one, which is then thrown away.
    expect(shown().look, 'sea');
    expect(before(), isNotNull);
    await settle(tester);
    expect(before(), isNull);

    await press(tester, t.themeDark);
    expect((shown().look, shown().dark), ('sea', true));

    final next = Store(Api(client: board.client, base: 'http://board.test'), Disk(dir))..start();
    addTearDown(next.dispose);
    expect((next.look, next.theme), ('sea', ThemeMode.dark));
    // A theme that a later version took away.
    next.look = 'gone';
    await tester.pumpWidget(App(next, key: UniqueKey()));
    await settle(tester);
    expect(shown().look, 'spark');
  });

  test('every theme has a light and a dark side, and a name of its own in both languages', () {
    expect(darkThemes.keys, lightThemes.keys);
    for (final MapEntry(:key, :value) in {...lightThemes}.entries) {
      expect((value.look, value.dark, darkThemes[key]!.look, darkThemes[key]!.dark), (key, false, key, true));
      expect(value.flat, key == 'classic');
    }
    for (final t in [S.arabic, S.en]) {
      expect({for (final x in lightThemes.keys) t.look(x)}, hasLength(lightThemes.length));
    }
  });
}

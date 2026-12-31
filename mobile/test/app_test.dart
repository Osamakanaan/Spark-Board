import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:spark_board/app.dart';
import 'package:spark_board/core/api.dart';
import 'package:spark_board/core/dates.dart';
import 'package:spark_board/core/disk.dart';
import 'package:spark_board/core/store.dart';
import 'package:spark_board/pages/home.dart';
import 'package:spark_board/pages/login.dart';
import 'package:spark_board/pages/projects.dart';
import 'package:spark_board/pages/task.dart';
import 'package:spark_board/ui/page.dart';
import 'package:spark_board/ui/shell.dart';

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
    expect(find.text(store.t.error('offline')), findsOneWidget);
    expect(store.tasks.firstWhere((x) => x.id == task.id).status, 'todo');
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
}

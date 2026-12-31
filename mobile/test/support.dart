import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:spark_board/app.dart';
import 'package:spark_board/core/api.dart';
import 'package:spark_board/core/dates.dart';
import 'package:spark_board/core/disk.dart';
import 'package:spark_board/core/models.dart';
import 'package:spark_board/core/store.dart';
import 'package:spark_board/ui/theme.dart';
import 'package:spark_board/ui/widgets.dart';

/// The board's API with sample data (data.json, taken from the real one), moved so that its "today" is today.
class FakeBoard {
  FakeBoard() {
    final raw = File('test/data.json').readAsStringSync();
    final base = (jsonDecode(raw) as Json)['base'] as String;
    final shift = daysBetween(base, toDay(DateTime.now()));
    final text = raw
        .replaceAllMapped(RegExp(r'"(\d{4}-\d\d-\d\d)"'), (m) => '"${addDays(m[1]!, shift)}"')
        .replaceAllMapped(RegExp(r'\b1[78]\d{11}\b'), (m) => '${int.parse(m[0]!) + shift * 86400000}');
    data = jsonDecode(text) as Json;
  }

  late final Json data;

  /// Every request that changed something: 'PATCH /tasks/t1' and what was sent.
  final sent = <(String, Json)>[];
  bool offline = false;

  late final client = MockClient((req) async {
    if (offline) throw const SocketException('offline');
    final path = req.url.path.replaceFirst('/api', '');
    final body = req.headers['content-type']?.contains('json') == true ? jsonDecode(req.body) as Json : <String, dynamic>{};
    if (req.method != 'GET') sent.add(('${req.method} $path', body));
    final (code, answer) = _answer(req.method, path, body);
    return http.Response(
      jsonEncode(answer),
      code,
      headers: {'content-type': 'application/json; charset=utf-8', if (path == '/auth/login' && code == 200) 'set-cookie': 'sb_session=test; Path=/; HttpOnly'},
    );
  });

  Json task(String id) => data['taskDetails'][id];

  void _put(Json task) {
    data['taskDetails'][task['id']] = task;
    final list = data['tasks'] as List, at = list.indexWhere((x) => x['id'] == task['id']);
    at < 0 ? list.add(Task(task).row) : list[at] = Task(task).row;
  }

  (int, Object) _answer(String method, String path, Json body) {
    final now = DateTime.now().millisecondsSinceEpoch;
    switch ((method, path.substring(1).split('/'))) {
      case ('POST', ['auth', 'login']):
        return body['password'] == 'right' ? (200, {'me': data['boot']['me']}) : (401, {'error': 'invalid_login'});
      case ('GET', ['bootstrap']):
        return (200, data['boot']);
      case ('GET', ['tasks']):
        return (200, {'tasks': data['tasks']});
      case ('GET', ['projects']):
        return (200, {'projects': data['projects']});
      case ('GET', ['billing']):
        return (200, data['billing']);
      case ('GET', ['tasks', final id]) when data['taskDetails'][id] != null:
        return (200, {'task': task(id)});
      case ('GET', ['projects', final id]) when data['projectDetails'][id] != null:
        return (200, {'project': data['projectDetails'][id]});
      case ('POST', ['tasks']):
        final t = {
          ...task((data['tasks'] as List).first['id']),
          ...body,
          'id': 'new',
          'assigneeId': body['assigneeIds'][0],
          'createdAt': now,
          'doneAt': null,
          for (final k in ['checklist', 'comments', 'moves', 'attachments', 'memberIds']) k: [],
          for (final k in ['moveCount', 'commentCount', 'checkDone', 'checkTotal']) k: 0,
        };
        _put(t);
        return (201, {'task': t});
      case ('PATCH', ['tasks', final id]):
        _put({...task(id), ...body, if (body['status'] != null) 'doneAt': body['status'] == 'done' ? now : null});
        return (200, {'task': task(id)});
      case ('POST', ['tasks', final id, 'move-deadline']):
        final t = task(id);
        _put({
          ...t,
          'due': body['to'],
          'moveCount': t['moveCount'] + 1,
          'moves': [
            ...t['moves'],
            {'id': 'm$now', 'fromDate': t['due'], 'toDate': body['to'], 'reason': body['reason'], 'userId': data['boot']['me']['id'], 'createdAt': now},
          ],
        });
        return (200, {'task': task(id)});
      case ('POST', ['tasks', final id, 'comments']):
        final t = task(id);
        _put({
          ...t,
          'commentCount': t['commentCount'] + 1,
          'comments': [
            ...t['comments'],
            {'id': 'c$now', 'userId': data['boot']['me']['id'], 'body': body['body'], 'createdAt': now},
          ],
        });
        return (200, {'task': task(id)});
      case ('PATCH', ['me']):
        return (200, {'me': data['boot']['me']});
      default:
        return (404, {'error': 'not_found'});
    }
  }
}

/// The app's own letters and icons instead of the grey boxes tests are drawn with.
Future<void> loadFonts() async {
  Future<void> load(String family, List<String> files) async {
    final loader = FontLoader(family);
    for (final f in files) {
      loader.addFont(Future.value(ByteData.sublistView(File('assets/fonts/$f').readAsBytesSync())));
    }
    await loader.load();
  }

  await load('Inter', ['InterTight-Regular.ttf', 'InterTight-Medium.ttf', 'InterTight-SemiBold.ttf']);
  await load('Thmanyah', ['ThmanyahSans-Regular.ttf', 'ThmanyahSans-Medium.ttf', 'ThmanyahSans-Bold.ttf']);
  await load('Ph', ['Phosphor.ttf']);
  await load('PhBold', ['Phosphor-Bold.ttf']);
  await load('PhFill', ['Phosphor-Fill.ttf']);
}

/// The app on a phone, signed in, with everything loaded.
Future<Store> openApp(
  WidgetTester tester,
  FakeBoard board, {
  String lang = 'ar',
  ThemeMode theme = ThemeMode.light,
  String look = 'spark',
  bool signedIn = true,
  Directory? keep,
  Size size = const Size(390, 844),
}) async {
  tester.view
    ..devicePixelRatio = 2
    ..physicalSize = size * 2
    ..padding = const FakeViewPadding(top: 72, bottom: 48)
    ..viewPadding = const FakeViewPadding(top: 72, bottom: 48);
  addTearDown(tester.view.reset);
  tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
    const MethodChannel('spark/native'),
    (call) async => call.method == 'pushState' ? 'off' : null,
  );
  (board.data['boot']['me'] as Json)['lang'] = lang;
  final store = Store(Api(client: board.client, base: 'http://board.test'), Disk(keep));
  addTearDown(store.dispose);
  store.start();
  store
    ..setLang(lang)
    ..setTheme(theme)
    ..setLook(look);
  if (signedIn) await store.signIn('someone@board.test', 'right');
  await tester.pumpWidget(App(store));
  await tester.pump(const Duration(milliseconds: 50));
  await settle(tester);
  return store;
}

/// Lets what is moving land. Not pumpAndSettle: the brand mark may turn for as long as something loads.
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 24; i++) {
    await tester.pump(const Duration(milliseconds: 60));
  }
}

/// Taps the button that says this, on its face or to a screen reader.
Future<void> press(WidgetTester tester, String label, {int at = 0}) async {
  final named = find.byWidgetPredicate((w) => w is Press && w.label == label), written = find.descendant(of: find.byType(Press), matching: find.text(label));
  final hit = tester.any(named.hitTestable()) ? named.hitTestable() : written.hitTestable();
  await tester.tap(hit.at(at));
  await settle(tester);
}

/// Saves what is on the screen as a picture.
Future<void> shot(WidgetTester tester, String path) async {
  final view = tester.binding.renderViews.first;
  await tester.runAsync(() async {
    final layer = view.debugLayer! as OffsetLayer;
    final image = await layer.toImage(Offset.zero & (view.size * tester.view.devicePixelRatio));
    final png = await image.toByteData(format: ui.ImageByteFormat.png);
    File(path)
      ..createSync(recursive: true)
      ..writeAsBytesSync(png!.buffer.asUint8List());
  });
}

/// Grain and soft shadows, which tests leave out by default. Call [plain] before the test ends.
Future<void> pretty(WidgetTester tester) async {
  debugDisableShadows = false;
  if (Grain.shader == null) await tester.runAsync(Grain.load);
}

void plain() => debugDisableShadows = true;

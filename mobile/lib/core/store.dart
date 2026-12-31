import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';

import 'api.dart';
import 'dates.dart';
import 'disk.dart';
import 'models.dart';
import 'native.dart';
import 'strings.dart';

enum Stage { starting, signedOut, ready }

enum Place { overview, tasks, projects, project, team, billing, account }

/// One screen, and what it is narrowed to: the app's version of an address.
class Spot {
  const Spot(this.place, {this.project, this.cat, this.who, this.show, this.cal = false});
  final Place place;
  final String? project;

  /// For the task list: a category, a person, one of the overview's numbers, the calendar.
  final String? cat, who, show;
  final bool cal;

  bool get narrowed => cat != null || who != null || show != null;
}

/// A message at the bottom of the screen. Each one is its own, so the same words show again the next time.
class Toast {
  Toast(this.text, {this.action, this.run});
  final String text;
  final String? action;
  final VoidCallback? run;
}

/// What the overview's tiles count, and what the task list shows behind them.
final Map<String, bool Function(Task x, String today)> tiles = {
  'today': (x, today) => !x.done && x.due == today,
  'doing': (x, _) => x.status == 'doing' || x.status == 'review',
  'late': (x, today) => !x.done && x.due.compareTo(today) < 0,
  'done': (x, today) => x.done && (x.doneAt ?? 0) >= fromDay(addDays(today, -30)).millisecondsSinceEpoch,
};

/// Everything the app knows, and the only thing that talks to the server.
class Store extends ChangeNotifier {
  Store(this.api, this.disk, {this.cache}) {
    api.onSignedOut = () {
      if (stage == Stage.signedOut) return;
      say(t.error('unauthorized'));
      _forget();
    };
  }

  final Api api;
  final Disk disk;

  /// Where downloaded photos and files are kept. Null in tests.
  final Directory? cache;

  Stage stage = Stage.starting;

  /// The first load failed and there is nothing saved to show.
  bool stuck = false;

  Me? _me;
  Me get me => _me!;
  List<Person> people = const [];
  List<Category> categories = const [];
  List<Task> tasks = const [];
  List<Project> projects = const [];
  Json? billing;
  bool loaded = false;

  /// The tasks that were opened, with everything in them: opening one again shows it at once.
  final opened = <String, Task>{};

  String _lang = 'ar';
  ThemeMode theme = ThemeMode.system;

  /// The theme's name: 'spark', 'classic', …
  String look = 'spark';
  String today = toDay(DateTime.now());
  S get t => S.of(_me?.lang ?? _lang);

  Person? person(String? id) => people.where((p) => p.id == id).firstOrNull;
  Category? category(String? id) => categories.where((c) => c.id == id).firstOrNull;
  Project? project(String? id) => id == null ? null : projects.where((p) => p.id == id).firstOrNull;
  Task? task(String id) => tasks.where((x) => x.id == id).firstOrNull;
  Tone toneOf(Task x) => category(x.categoryId)?.tone ?? Tone.grey;

  // ---------- opening, signing in and out ----------

  /// Shows what was saved last time at once, then asks the server.
  void start() {
    final s = disk.read('session');
    _lang = s?['lang'] == 'en' ? 'en' : 'ar';
    theme = ThemeMode.values.asNameMap()[s?['theme']] ?? ThemeMode.system;
    look = s?['look'] ?? look;
    mode = s?['mode'] == 'board' ? 'board' : 'list';
    _wantsPush = s?['push'];
    api.cookie = s?['cookie'];
    if (api.cookie == null) {
      stage = Stage.signedOut;
      return;
    }
    final c = disk.read('data');
    if (c != null) {
      try {
        _take(c, c, c);
        billing = c['billing'];
        loaded = true;
        stage = Stage.ready;
      } catch (_) {
        // Saved by an older version of the app: start clean.
        disk.remove('data');
      }
    }
    refresh();
  }

  void _saveSession() => disk.write('session', {
    'base': api.base,
    'agent': Api.agent,
    'cookie': ?api.cookie,
    'lang': t.lang,
    'theme': theme.name,
    'look': look,
    'mode': mode,
    'push': ?_wantsPush,
  });

  void _take(Json boot, Json a, Json b) {
    _me = Me(boot['me']);
    people = [for (final x in boot['people']) Person(x)];
    categories = [for (final x in boot['categories']) Category(x)];
    tasks = [for (final x in a['tasks']) Task(x)];
    projects = [for (final x in b['projects']) Project(x)];
  }

  DateTime? _freshAt;

  /// Asks for everything again. False when the server could not be reached.
  Future<bool> refresh() async {
    newDay();
    try {
      final [boot, a, b] = await Future.wait([api('/bootstrap'), api('/tasks'), api('/projects?today=$today')]);
      _take(boot, a, b);
      _freshAt = DateTime.now();
      loaded = true;
      stuck = false;
      stage = Stage.ready;
      _saveSession();
      changed();
      if (push == null) _startPush().ignore();
      return true;
    } catch (e) {
      if (stage == Stage.signedOut) return false;
      if (stage == Stage.starting) {
        stuck = true;
        notifyListeners();
      }
      return false;
    }
  }

  /// Tries the first load once more.
  void again() {
    stuck = false;
    notifyListeners();
    refresh();
  }

  /// Coming back to the app after a while.
  void wake() {
    newDay();
    if (push != null) _askPush().ignore();
    final at = _freshAt;
    if (stage == Stage.ready && (at == null || DateTime.now().difference(at) > const Duration(seconds: 45))) refresh();
  }

  void newDay() {
    final now = toDay(DateTime.now());
    if (now == today) return;
    today = now;
    notifyListeners();
  }

  Future<void> signIn(String email, String password) async {
    final r = await api('/auth/login', body: {'email': email, 'password': password});
    _me = Me(r['me']);
    _saveSession();
    stage = Stage.starting;
    stuck = false;
    notifyListeners();
    await refresh();
  }

  Future<void> signOut() async {
    try {
      final endpoint = await Native.pushOff();
      if (endpoint != null) await api('/push/subscribe', method: 'DELETE', body: {'endpoint': endpoint});
    } catch (_) {}
    api('/auth/logout', body: const {}).ignore();
    _forget();
  }

  void _forget() {
    _lang = t.lang;
    _me = null;
    api.cookie = null;
    people = const [];
    categories = const [];
    tasks = const [];
    projects = const [];
    billing = null;
    loaded = false;
    opened.clear();
    push = null;
    trail = [const Spot(Place.overview)];
    stage = Stage.signedOut;
    disk.remove('data');
    _saveSession();
    notifyListeners();
  }

  /// Something changed: draw it, and save it for the next time the app opens.
  void changed() {
    notifyListeners();
    disk.writeSoon('data', () => {'me': _me, 'people': people, 'categories': categories, 'tasks': tasks, 'projects': projects, 'billing': ?billing});
  }

  // ---------- notifications ----------

  /// 'on', 'off', 'denied', or 'none' when this phone can't have them. Null until the phone has answered.
  String? push;

  /// What was last chosen on this phone; null when nobody was asked yet.
  bool? _wantsPush;

  /// They can also be turned off in the phone's own settings.
  Future<void> _askPush() async {
    final now = await Native.pushState();
    if (now == push || stage == Stage.signedOut) return;
    push = now;
    notifyListeners();
  }

  /// Once the board is open: the first time, Android asks. After signing in again they come back by themselves.
  Future<void> _startPush() async {
    await _askPush();
    if (push == 'off' && _wantsPush != false) await setPush(true, quietly: true);
  }

  Future<void> setPush(bool on, {bool quietly = false}) async {
    try {
      if (on) {
        final key = (await api('/push/key'))['publicKey'] as String?;
        final r = key == null ? 'failed' : await Native.pushOn(key);
        if (r != 'failed') _wantsPush = r == 'on';
        push = r == 'failed' ? 'off' : r;
        if (!quietly) say(r == 'on' ? t.notifOn : (r == 'denied' ? t.notifDenied : t.notifFailed));
      } else {
        _wantsPush = false;
        final endpoint = await Native.pushOff();
        push = 'off';
        if (endpoint != null) await api('/push/subscribe', method: 'DELETE', body: {'endpoint': endpoint});
        say(t.notifOff);
      }
    } catch (e) {
      if (!quietly) say(t.error(codeOf(e)));
    }
    _saveSession();
    notifyListeners();
  }

  // ---------- moving around ----------

  List<Spot> trail = [const Spot(Place.overview)];
  Spot get spot => trail.last;

  /// The last address of each screen, so it keeps what it shows while another one is in front.
  Spot last(Place p) => trail.lastWhere((x) => x.place == p, orElse: () => _seen[p] ?? Spot(p));
  final _seen = <Place, Spot>{};

  /// Counts up when a screen opens, so its parts can come in.
  final visits = <Place, int>{};

  /// List or board, as the person left it.
  String mode = 'list';
  void setMode(String m) {
    mode = m;
    _saveSession();
    notifyListeners();
  }

  /// [root]: from the bar at the bottom, so going back leads to the overview.
  void go(Spot to, {bool root = false}) {
    if (root) trail = [const Spot(Place.overview)];
    if (to.place == Place.overview) {
      trail = [to];
    } else if (trail.last.place == to.place && to.project == trail.last.project) {
      trail[trail.length - 1] = to;
    } else {
      trail.add(to);
    }
    _open(to);
  }

  /// Changes what the open screen is narrowed to, without a new step.
  void narrow(Spot to) {
    trail[trail.length - 1] = to;
    _open(to);
  }

  void back() {
    if (trail.length < 2) return;
    trail.removeLast();
    _open(spot);
  }

  void _open(Spot s) {
    _seen[s.place] = s;
    visits[s.place] = (visits[s.place] ?? 0) + 1;
    notifyListeners();
  }

  // ---------- telling the person ----------

  final toast = ValueNotifier<Toast?>(null);
  void say(String text, {String? action, VoidCallback? run}) => toast.value = Toast(text, action: action, run: run);

  /// Runs something that may fail, and says why if it does.
  Future<T?> attempt<T>(Future<T> Function() run) async {
    try {
      return await run();
    } catch (e) {
      final code = codeOf(e);
      if (code != 'unauthorized') say(t.error(code));
      return null;
    }
  }

  /// The task that has just changed: a ring lights up around it for a moment.
  String? flash;
  Timer? _flashing;
  void light(String id) {
    flash = id;
    notifyListeners();
    _flashing?.cancel();
    _flashing = Timer(const Duration(milliseconds: 900), () {
      flash = null;
      notifyListeners();
    });
  }

  // ---------- tasks and projects ----------

  /// Puts a task the server answered with into the list, new or changed.
  void putTask(Task task) {
    showTask(task);
    api('/projects?today=$today').then((b) {
      projects = [for (final x in b['projects']) Project(x)];
      changed();
    }).ignore();
  }

  /// Shows a change at once, before the server has answered.
  void showTask(Task task) {
    final row = task.row;
    final at = tasks.indexWhere((x) => x.id == row.id);
    tasks = [...tasks];
    at < 0 ? tasks.add(row) : tasks[at] = row;
    changed();
  }

  void putProject(Project p) {
    final at = projects.indexWhere((x) => x.id == p.id);
    projects = [...projects];
    at < 0 ? projects.add(p) : projects[at] = p;
    changed();
  }

  /// Moves a task to another step at once, and offers to undo it.
  /// Tasks shown with a new status that the server has not confirmed yet.
  final moving = <String>{};

  Future<void> setStatus(Task task, String status, {String? undoTo}) async {
    moving.add(task.id);
    showTask(task.but({'status': status, 'doneAt': status == 'done' ? DateTime.now().millisecondsSinceEpoch : null}));
    try {
      final r = await api('/tasks/${task.id}', method: 'PATCH', body: {'status': status});
      final now = Task(r['task']);
      moving.remove(task.id);
      putTask(now);
      light(task.id);
      say(t.tStatus(t.status(status)), action: undoTo == null ? null : t.undo, run: undoTo == null ? null : () => setStatus(now, undoTo));
    } catch (e) {
      moving.remove(task.id);
      showTask(task);
      say(t.error(codeOf(e)));
    }
  }

  // ---------- people, categories, settings ----------

  void putPerson(Person p) {
    final at = people.indexWhere((x) => x.id == p.id);
    people = [...people];
    at < 0 ? people.add(p) : people[at] = p;
    people.sort((a, b) => a.name.compareTo(b.name));
    changed();
  }

  void setPhoto(String id, String? url) {
    if (id == me.id) _me = Me({..._me as Json, 'photoUrl': url});
    final p = person(id);
    if (p != null) putPerson(Person({...p as Json, 'photoUrl': url}));
  }

  void putCategory(Category c) {
    final at = categories.indexWhere((x) => x.id == c.id);
    categories = [...categories];
    at < 0 ? categories.add(c) : categories[at] = c;
    changed();
  }

  void dropCategory(String id, String? movedTo) {
    categories = categories.where((c) => c.id != id).toList();
    if (movedTo != null) {
      tasks = [
        for (final x in tasks) x.categoryId == id ? x.but({'categoryId': movedTo}) : x,
      ];
    }
    changed();
  }

  void setLang(String lang) {
    _lang = lang;
    if (_me != null) {
      _me = Me({..._me as Json, 'lang': lang});
      api('/me', method: 'PATCH', body: {'lang': lang}).ignore();
      changed();
    }
    _saveSession();
    notifyListeners();
  }

  void setTheme(ThemeMode m) {
    theme = m;
    Native.night(m.name).ignore();
    _saveSession();
    notifyListeners();
  }

  void setLook(String name) {
    look = name;
    _saveSession();
    notifyListeners();
  }

  Future<void> loadBilling() async {
    final r = await attempt(() => api('/billing'));
    billing = r ?? billing ?? {'subscriptions': [], 'payments': []};
    changed();
  }

  /// Admins see who is around, so the list is asked for again when the team page opens.
  Future<void> loadPeople() async {
    try {
      final r = await api('/bootstrap');
      people = [for (final x in r['people']) Person(x)];
      changed();
    } catch (_) {}
  }
}

/// Hands the store down the tree; whoever reads it is drawn again when something changes.
class StoreScope extends InheritedNotifier<Store> {
  const StoreScope({super.key, required Store store, required super.child}) : super(notifier: store);
}

extension StoreOf on BuildContext {
  Store get store => dependOnInheritedWidgetOfExactType<StoreScope>()!.notifier!;

  /// For taps: reads without being drawn again.
  Store get storeNow => getInheritedWidgetOfExactType<StoreScope>()!.notifier!;
}

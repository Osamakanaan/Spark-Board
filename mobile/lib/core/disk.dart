import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'models.dart';

/// Small JSON files in the app's own folder: who is signed in, and the last data seen, so the app opens at once.
class Disk {
  Disk(this.dir);

  /// Null in tests: nothing is kept.
  final Directory? dir;
  final _due = <String, Timer>{};

  File? _file(String name) => dir == null ? null : File('${dir!.path}/$name.json');

  Json? read(String name) {
    try {
      final json = jsonDecode(_file(name)!.readAsStringSync());
      return json is Json ? json : null;
    } catch (_) {
      return null;
    }
  }

  void write(String name, Json value) {
    final file = _file(name);
    if (file == null) return;
    // Written beside the old one first, so a phone that dies halfway never leaves half a file.
    File('${file.path}.new')
      ..writeAsStringSync(jsonEncode(value), flush: true)
      ..renameSync(file.path);
  }

  /// For data that changes often: once, a little after the last change.
  void writeSoon(String name, Json Function() value) {
    if (dir == null) return;
    _due[name]?.cancel();
    _due[name] = Timer(const Duration(milliseconds: 600), () => write(name, value()));
  }

  void remove(String name) {
    _due.remove(name)?.cancel();
    final file = _file(name);
    if (file != null && file.existsSync()) file.deleteSync();
  }
}

import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';

/// The few things only Android can do; the other side is MainActivity.kt.
abstract final class Native {
  static const _channel = MethodChannel('spark/native');

  /// Android's version, as its API level: 26 is Android 8, 29 is Android 10.
  static int version = 36;

  /// The app's own folders: one that stays, one that Android may empty.
  static Future<({Directory files, Directory cache})> start() async {
    final r = (await _channel.invokeMapMethod<String, Object>('start'))!;
    version = r['version'] as int;
    return (files: Directory(r['files'] as String), cache: Directory(r['cache'] as String));
  }

  /// Opens a file in another app. False when no app can.
  static Future<bool> open(String path, String type) async => await _channel.invokeMethod<bool>('open', {'path': path, 'type': type}) ?? false;

  /// The look chosen in the app ('system', 'light', 'dark'), for the screen Android shows while the app opens.
  static Future<void> night(String mode) => _channel.invokeMethod<void>('night', mode);

  /// Where the notification that started the app leads ('/tasks?task=…').
  static Future<String?> firstLink() => _channel.invokeMethod<String>('link');

  /// [link]: a notification was tapped. [changed]: one came while the app is open.
  static void listen({required void Function(String) link, required void Function() changed}) {
    _channel.setMethodCallHandler((call) async {
      if (call.method == 'link') link(call.arguments as String);
      if (call.method == 'changed') changed();
      if (call.method == 'push' && _push?.isCompleted == false) _push!.complete(call.arguments as String);
    });
  }

  /// 'on', 'off', 'denied', or 'none' when this phone can't have them.
  static Future<String> pushState() async => await _channel.invokeMethod<String>('pushState') ?? 'off';

  static Completer<String>? _push;

  /// Asks for permission and subscribes. Answers 'on', 'denied' or 'failed'.
  static Future<String> pushOn(String key) async {
    final done = _push = Completer<String>();
    await _channel.invokeMethod<void>('pushOn', {'key': key});
    return done.future.timeout(const Duration(seconds: 40), onTimeout: () => 'failed');
  }

  /// Answers the address that was subscribed, so the server can forget it.
  static Future<String?> pushOff() => _channel.invokeMethod<String>('pushOff');
}

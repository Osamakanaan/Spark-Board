import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'app.dart';
import 'core/api.dart';
import 'core/disk.dart';
import 'core/native.dart';
import 'core/store.dart';
import 'ui/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  final (folders, _) = await (Native.folders(), Grain.load()).wait;
  final store = Store(Api(), Disk(folders.files), cache: folders.cache)..start();
  runApp(App(store));
}

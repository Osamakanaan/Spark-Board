import 'package:flutter/widgets.dart';

import '../core/store.dart';
import 'files.dart';

/// Picks and sends someone's photo: up to 5 MB, as JPG, PNG, WebP or GIF.
Future<bool> pickPhoto(BuildContext button, String id, {void Function(bool busy)? onBusy}) async {
  final store = button.storeNow;
  final file = (await pickFiles(button, imagesOnly: true)).firstOrNull;
  if (file == null) return false;
  if (file.size > 5 * 1024 * 1024) {
    store.say(store.t.error('file_too_large'));
    return false;
  }
  onBusy?.call(true);
  final r = await store.attempt(() => store.api.upload('/users/$id/photo', file.path, name: file.name, method: 'PUT'));
  onBusy?.call(false);
  if (r == null) return false;
  store
    ..setPhoto(id, r['photoUrl'])
    ..say(store.t.tPhotoSaved);
  return true;
}

Future<void> removePhoto(Store store, String id) async {
  final r = await store.attempt(() => store.api('/users/$id/photo', method: 'DELETE'));
  if (r == null) return;
  store
    ..setPhoto(id, r['photoUrl'])
    ..say(store.t.tPhotoRemoved);
}

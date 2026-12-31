import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../core/store.dart';

/// A file from the board, kept on the phone after the first time. Its address changes when the picture does, so a kept
/// copy is never out of date.
Future<Uint8List> fetchFile(Store store, String url) async {
  final file = keptFile(store, url);
  if (file != null && await file.exists()) return file.readAsBytes();
  final bytes = Uint8List.fromList(await store.api.bytes(url));
  if (file != null) {
    await file.parent.create(recursive: true);
    final part = File('${file.path}.${DateTime.now().microsecondsSinceEpoch}');
    await part.writeAsBytes(bytes);
    await part.rename(file.path);
  }
  return bytes;
}

File? keptFile(Store store, String url) =>
    store.cache == null ? null : File('${store.cache!.path}/board/${url.split('/').skip(3).join('_').replaceAll(RegExp(r'[^\w.-]'), '_')}');

class NetImg extends ImageProvider<NetImg> {
  const NetImg(this.store, this.url);
  final Store store;
  final String url;

  @override
  Future<NetImg> obtainKey(ImageConfiguration configuration) => SynchronousFuture(this);

  @override
  ImageStreamCompleter loadImage(NetImg key, ImageDecoderCallback decode) => MultiFrameImageStreamCompleter(codec: _load(decode), scale: 1, debugLabel: url);

  Future<ui.Codec> _load(ImageDecoderCallback decode) async {
    try {
      return await decode(await ui.ImmutableBuffer.fromUint8List(await fetchFile(store, url)));
    } catch (_) {
      // Tried again the next time it is shown, instead of remembering the failure.
      PaintingBinding.instance.imageCache.evict(this);
      rethrow;
    }
  }

  @override
  bool operator ==(Object other) => other is NetImg && other.url == url;
  @override
  int get hashCode => url.hashCode;
}

import 'dart:io';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';

import '../core/api.dart';
import '../core/models.dart';
import '../core/native.dart';
import '../core/store.dart';
import '../core/text.dart';
import 'icons.dart';
import 'images.dart';
import 'motion.dart';
import 'pickers.dart';
import 'theme.dart';
import 'themes.dart';
import 'widgets.dart';

const maxFile = 25 * 1024 * 1024;

/// A file chosen on the phone and not sent yet.
typedef Picked = ({String path, String name, int size});

/// Asks where from (camera, gallery, files) and answers what was chosen.
Future<List<Picked>> pickFiles(BuildContext context, {bool imagesOnly = false}) async {
  final store = context.storeNow, t = store.t;
  final from = await pickFrom<String>(context, marks: false, [
    Opt('camera', t.takePhoto, icon: Ph.camera),
    Opt('gallery', t.fromGallery, icon: Ph.image),
    if (!imagesOnly) Opt('file', t.aFile, icon: Ph.file),
  ]);
  if (from == null) return const [];
  try {
    final files = switch (from) {
      'camera' => [?await ImagePicker().pickImage(source: ImageSource.camera, maxWidth: 2400, maxHeight: 2400, imageQuality: 88)],
      'gallery' when imagesOnly => [?await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 1600, maxHeight: 1600, imageQuality: 90)],
      'gallery' => await ImagePicker().pickMultiImage(),
      _ => await openFiles(),
    };
    return [for (final f in files) (path: f.path, name: f.name.isEmpty ? f.path.split('/').last : f.name, size: await f.length())];
  } catch (_) {
    store.say(t.error('server_error'));
    return const [];
  }
}

/// The attachments of a task: pictures as squares, the rest as lines.
class Files extends StatefulWidget {
  const Files(this.files, {super.key, this.onDelete});
  final List<Attachment> files;
  final void Function(Attachment)? onDelete;
  @override
  State<Files> createState() => _FilesState();
}

class _FilesState extends State<Files> {
  String? _opening;

  bool _mine(Attachment a) {
    final me = context.store.me;
    return widget.onDelete != null && (me.admin || a.uploadedBy == me.id);
  }

  Future<void> _open(Attachment a) async {
    if (_opening != null) return;
    setState(() => _opening = a.id);
    await openElsewhere(context.storeNow, a);
    if (mounted) setState(() => _opening = null);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, t = context.store.t;
    final images = widget.files.where((a) => a.isImage).toList(), rest = widget.files.where((a) => !a.isImage).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        if (images.isNotEmpty)
          LayoutBuilder(
            builder: (context, box) {
              final n = box.maxWidth > 460 ? 5 : 3;
              final w = (box.maxWidth - (n - 1) * 8) / n;
              return Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final (i, a) in images.indexed)
                    SizedBox.square(
                      dimension: w,
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          Press(
                            label: a.name,
                            onTap: () => showImages(context, images, i),
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(14),
                              child: ColoredBox(
                                color: p.card3,
                                child: Hero(
                                  tag: a.id,
                                  child: Image(
                                    image: ResizeImage(
                                      NetImg(context.storeNow, a.url),
                                      width: (w * 1.6 * MediaQuery.devicePixelRatioOf(context)).round(),
                                      policy: ResizeImagePolicy.fit,
                                    ),
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, _, _) => Center(child: Ico(Ph.image, color: p.muted)),
                                  ),
                                ),
                              ),
                            ),
                          ),
                          if (_mine(a))
                            PositionedDirectional(
                              top: 0,
                              end: 0,
                              child: Press(
                                label: '${t.removeAttachment}: ${a.name}',
                                onTap: () => widget.onDelete!(a),
                                child: Padding(
                                  padding: const EdgeInsets.all(6),
                                  child: Container(
                                    width: 32,
                                    height: 32,
                                    decoration: BoxDecoration(color: const Color(0xb3141416), borderRadius: BorderRadius.circular(10)),
                                    child: const Center(child: Ico(Ph.trash, size: 16, color: Colors.white)),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                ],
              );
            },
          ),
        for (final a in rest)
          FileLine(
            name: a.name,
            note: _opening == a.id ? t.opening : fileSize(a.size),
            onTap: () => _open(a),
            onDelete: _mine(a) ? () => widget.onDelete!(a) : null,
          ),
      ],
    );
  }
}

class FileLine extends StatelessWidget {
  const FileLine({super.key, required this.name, required this.note, this.onTap, this.onDelete});
  final String name, note;
  final VoidCallback? onTap, onDelete;
  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    return Container(
      height: 48,
      decoration: BoxDecoration(color: p.card2, borderRadius: BorderRadius.circular(13)),
      child: Row(
        children: [
          Expanded(
            child: Press(
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 13),
                child: Row(
                  spacing: 10,
                  children: [
                    Ico(Ph.file, color: p.muted),
                    Expanded(child: Txt(name, w: 500, lines: 1, own: true)),
                    Txt(note, size: 13, color: p.muted, lines: 1),
                  ],
                ),
              ),
            ),
          ),
          if (onDelete != null) Sq(Ph.trash, label: '${context.store.t.removeAttachment}: $name', onTap: onDelete, fg: p.muted),
        ],
      ),
    );
  }
}

/// Fetches a file and hands it to whichever app on the phone opens that kind.
Future<void> openElsewhere(Store store, Attachment a) async {
  await store.attempt(() async {
    await fetchFile(store, a.url);
    final kept = keptFile(store, a.url);
    if (kept == null) return;
    // Under its own name, which the other app shows.
    final dir = Directory('${kept.parent.path}/open')..createSync(recursive: true);
    final file = await kept.copy('${dir.path}/${a.name.replaceAll(RegExp(r'[/\\\x00]'), '_')}');
    final type = a.type.contains('/') && a.type != 'application/octet-stream' ? a.type : (lookupMimeType(a.name) ?? 'application/octet-stream');
    if (!await Native.open(file.path, type)) store.say(store.t.noApp);
  });
}

/// Pictures over the whole screen: swipe between them, pinch or tap twice to look closer.
Future<void> showImages(BuildContext context, List<Attachment> images, int at) => Navigator.of(context, rootNavigator: true).push(
  PageRouteBuilder<void>(
    opaque: false,
    barrierColor: Colors.black,
    transitionDuration: const Duration(milliseconds: 240),
    reverseTransitionDuration: const Duration(milliseconds: 200),
    pageBuilder: (_, _, _) => _Viewer(images, at),
    transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: a, child: child),
  ),
);

class _Viewer extends StatefulWidget {
  const _Viewer(this.images, this.at);
  final List<Attachment> images;
  final int at;
  @override
  State<_Viewer> createState() => _ViewerState();
}

class _ViewerState extends State<_Viewer> {
  late final _pages = PageController(initialPage: widget.at);
  late int _at = widget.at;
  bool _zoomed = false;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final store = context.store, a = widget.images[_at];
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: barsOf(darkThemes.values.first).copyWith(systemNavigationBarColor: Colors.black),
      child: Material(
        type: MaterialType.transparency,
        child: Stack(
          children: [
            PageView.builder(
              controller: _pages,
              physics: _zoomed ? const NeverScrollableScrollPhysics() : null,
              itemCount: widget.images.length,
              onPageChanged: (i) => setState(() => _at = i),
              itemBuilder: (_, i) => _Zoom(
                onZoom: (z) => setState(() => _zoomed = z),
                onAway: () => Navigator.of(context).maybePop(),
                child: Hero(
                  tag: widget.images[i].id,
                  child: Image(
                    image: ResizeImage(NetImg(store, widget.images[i].url), width: 2400, policy: ResizeImagePolicy.fit),
                    fit: BoxFit.contain,
                    frameBuilder: (_, child, frame, now) => frame == null && !now ? const Center(child: Sparkling(size: 44)) : child,
                    errorBuilder: (_, e, _) => Center(child: Txt(e is ApiError ? store.t.error(e.code) : store.t.noPicture, color: Colors.white)),
                  ),
                ),
              ),
            ),
            PositionedDirectional(
              top: MediaQuery.paddingOf(context).top + 8,
              start: 12,
              end: 12,
              child: Row(
                spacing: 8,
                children: [
                  Sq(Ph.xBold, label: store.t.close, bg: const Color(0x8028282c), fg: Colors.white, onTap: () => Navigator.of(context).pop()),
                  Expanded(child: Txt(a.name, color: Colors.white, lines: 1, own: true, w: 500)),
                  Sq(
                    Ph.arrowSquareOut,
                    label: store.t.openWith,
                    bg: const Color(0x8028282c),
                    fg: Colors.white,
                    iconSize: 20,
                    onTap: () => openElsewhere(store, a),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Zoom extends StatefulWidget {
  const _Zoom({required this.child, required this.onZoom, required this.onAway});
  final Widget child;
  final ValueChanged<bool> onZoom;
  final VoidCallback onAway;
  @override
  State<_Zoom> createState() => _ZoomState();
}

class _ZoomState extends State<_Zoom> with SingleTickerProviderStateMixin {
  final _view = TransformationController();
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 220));
  Matrix4Tween? _tween;
  Offset _tap = Offset.zero;
  bool _in = false;

  @override
  void initState() {
    super.initState();
    _c.addListener(() => _view.value = _tween!.transform(ease.transform(_c.value)));
  }

  void _tell() {
    final now = _view.value.getMaxScaleOnAxis() > 1.02;
    if (now != _in) widget.onZoom(_in = now);
  }

  void _twice() {
    final to = _in
        ? Matrix4.identity()
        : (Matrix4.identity()
            ..translateByDouble(-_tap.dx * 1.5, -_tap.dy * 1.5, 0, 1)
            ..scaleByDouble(2.5, 2.5, 1, 1));
    _tween = Matrix4Tween(begin: _view.value, end: to);
    _c.forward(from: 0).then((_) => _tell());
  }

  @override
  void dispose() {
    _c.dispose();
    _view.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => GestureDetector(
    onDoubleTapDown: (d) => _tap = d.localPosition,
    onDoubleTap: _twice,
    // A pull down or up puts the picture away.
    onVerticalDragEnd: _in ? null : (d) => (d.primaryVelocity ?? 0).abs() > 500 ? widget.onAway() : null,
    child: InteractiveViewer(
      transformationController: _view,
      maxScale: 6,
      panEnabled: _in,
      onInteractionEnd: (_) => _tell(),
      child: Center(child: widget.child),
    ),
  );
}

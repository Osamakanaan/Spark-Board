import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import '../core/store.dart';
import 'icons.dart';
import 'motion.dart';
import 'theme.dart';
import 'widgets.dart';

/// Opens a sheet from the bottom. Back, a tap beside it or a pull down closes it.
Future<T?> openSheet<T>(BuildContext context, WidgetBuilder builder) => Navigator.of(context, rootNavigator: true).push(_SheetRoute<T>(builder));

class _SheetRoute<T> extends PopupRoute<T> {
  _SheetRoute(this.builder);
  final WidgetBuilder builder;

  @override
  Color get barrierColor => const Color(0x6b0a0a0e);
  @override
  bool get barrierDismissible => true;
  @override
  String? get barrierLabel => 'close';
  @override
  Duration get transitionDuration => const Duration(milliseconds: 320);
  @override
  Duration get reverseTransitionDuration => const Duration(milliseconds: 220);

  @override
  Widget buildPage(BuildContext context, Animation<double> animation, Animation<double> secondary) => builder(context);

  @override
  Widget buildTransitions(BuildContext context, Animation<double> animation, Animation<double> secondary, Widget child) {
    if (context.still) return child;
    final a = CurvedAnimation(parent: animation, curve: ease, reverseCurve: const Cubic(.5, 0, .8, .4).flipped);
    return SlideTransition(
      position: Tween(begin: const Offset(0, 1), end: Offset.zero).animate(a),
      child: child,
    );
  }
}

/// What is in a sheet: a title row that can be pulled down, the content, and buttons that stay above the keyboard.
class Sheet extends StatefulWidget {
  const Sheet({
    super.key,
    this.title,
    this.head,
    this.full = false,
    this.footer,
    this.busy = false,
    this.gap = 20,
    this.padding = const EdgeInsets.fromLTRB(18, 8, 18, 22),
    required this.children,
  });
  final String? title;

  /// Replaces the title.
  final Widget? head;

  /// As tall as the screen allows, from the start.
  final bool full;
  final Widget? footer;

  /// Something is being sent: it cannot be closed now.
  final bool busy;
  final double gap;
  final EdgeInsets padding;
  final List<Widget> children;

  @override
  State<Sheet> createState() => _SheetState();
}

class _SheetState extends State<Sheet> with SingleTickerProviderStateMixin {
  /// How far it has been pulled down, in points.
  late final _pull = AnimationController.unbounded(vsync: this);

  @override
  void dispose() {
    _pull.dispose();
    super.dispose();
  }

  void _close() {
    if (!widget.busy) Navigator.of(context).maybePop();
  }

  void _move(double dy) => _pull.value = max(0, _pull.value + dy);

  void _end(double speed) {
    if (_pull.value <= 0) return;
    if (!widget.busy && (_pull.value > 110 || (speed > 650 && _pull.value > 16))) {
      Navigator.of(context).pop();
    } else {
      _pull.animateTo(0, duration: const Duration(milliseconds: 240), curve: ease);
    }
  }

  bool _onScroll(ScrollNotification n) {
    if (n.depth != 0 || n.metrics.axis != Axis.vertical) return false;
    // Pulling down from the top of the content moves the whole sheet, and pushing back up brings it back first.
    if (n is OverscrollNotification && n.dragDetails != null && n.overscroll < 0) _move(-n.overscroll);
    if (n is ScrollUpdateNotification && _pull.value > 0 && (n.scrollDelta ?? 0) > 0 && n.dragDetails != null) _move(-n.scrollDelta!);
    if (n is ScrollEndNotification) _end(n.dragDetails?.primaryVelocity ?? 0);
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal;
    final view = MediaQuery.of(context);
    final keyboard = view.viewInsets.bottom, bottom = keyboard > 0 ? 0.0 : view.padding.bottom;
    final room = view.size.height - view.padding.top - 28 - keyboard;
    final body = NotificationListener<ScrollNotification>(
      onNotification: _onScroll,
      child: ScrollConfiguration(
        behavior: const _NoGlow(),
        child: SingleChildScrollView(
          physics: const ClampingScrollPhysics(parent: AlwaysScrollableScrollPhysics()),
          padding: widget.padding + EdgeInsets.only(bottom: widget.footer == null ? bottom : 0),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: widget.gap, children: widget.children),
        ),
      ),
    );
    return PopScope(
      canPop: !widget.busy,
      child: AnimatedBuilder(
        animation: _pull,
        builder: (_, child) => Transform.translate(offset: Offset(0, _pull.value), child: child),
        child: Align(
          alignment: Alignment.bottomCenter,
          child: Padding(
            padding: EdgeInsets.only(bottom: keyboard),
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: 640, maxHeight: room, minHeight: widget.full ? room : 0),
              child: Material(
                color: p.card,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  mainAxisSize: widget.full ? MainAxisSize.max : MainAxisSize.min,
                  children: [
                    GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      onVerticalDragUpdate: (d) => _move(d.delta.dy),
                      onVerticalDragEnd: (d) => _end(d.primaryVelocity ?? 0),
                      child: Column(
                        children: [
                          const SizedBox(height: 8),
                          Container(
                            width: 40,
                            height: 4,
                            decoration: BoxDecoration(color: p.line2, borderRadius: BorderRadius.circular(2)),
                          ),
                          Padding(
                            padding: const EdgeInsetsDirectional.fromSTEB(18, 8, 12, 10),
                            child: Row(
                              children: [
                                Expanded(child: widget.head ?? Txt(widget.title ?? '', size: 21, w: 500, head: true, height: 1.3)),
                                hGap,
                                Sq(Ph.xBold, label: context.store.t.close, onTap: _close, fg: p.muted, size: 42, iconSize: 20),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (widget.full) Expanded(child: body) else Flexible(child: body),
                    if (widget.footer != null)
                      Container(
                        padding: EdgeInsets.fromLTRB(18, 12, 18, 12 + bottom),
                        decoration: BoxDecoration(
                          border: Border(top: BorderSide(color: p.line)),
                        ),
                        child: widget.footer,
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NoGlow extends MaterialScrollBehavior {
  const _NoGlow();
  @override
  Widget buildOverscrollIndicator(BuildContext context, Widget child, ScrollableDetails details) => child;
}

/// A small box beside the button that opened it: a menu or the month. [context] is the button's.
Future<T?> openPop<T>(BuildContext context, WidgetBuilder builder, {EdgeInsets padding = const EdgeInsets.all(6), double minWidth = 200}) async {
  final nav = Navigator.of(context, rootNavigator: true);
  // The keyboard goes first, or everything would move under the open box.
  if (MediaQuery.viewInsetsOf(context).bottom > 0) {
    FocusManager.instance.primaryFocus?.unfocus();
    for (var i = 0; i < 12 && context.mounted && View.of(context).viewInsets.bottom > 0; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 40));
    }
    if (!context.mounted) return null;
  }
  final box = context.findRenderObject()! as RenderBox;
  final rect = box.localToGlobal(Offset.zero) & box.size;
  return nav.push(_PopRoute<T>(rect, builder, padding, minWidth, Directionality.of(context)));
}

class _PopRoute<T> extends PopupRoute<T> {
  _PopRoute(this.rect, this.builder, this.padding, this.minWidth, this.direction);
  final Rect rect;
  final WidgetBuilder builder;
  final EdgeInsets padding;
  final double minWidth;
  final TextDirection direction;

  @override
  Color? get barrierColor => null;
  @override
  bool get barrierDismissible => true;
  @override
  String? get barrierLabel => 'close';
  @override
  Duration get transitionDuration => const Duration(milliseconds: 160);
  @override
  Duration get reverseTransitionDuration => const Duration(milliseconds: 110);

  @override
  Widget buildPage(BuildContext context, Animation<double> animation, Animation<double> secondary) {
    final p = context.pal, view = MediaQuery.of(context);
    return CustomSingleChildLayout(
      delegate: _PopLayout(rect, direction, view.padding),
      child: AnimatedBuilder(
        animation: animation,
        builder: (context, child) {
          final t = context.still ? 1.0 : ease.transform(animation.value);
          return Opacity(
            opacity: t.clamp(0.0, 1.0),
            child: Transform.translate(
              offset: Offset(0, -6 * (1 - t)),
              child: Transform.scale(scale: .97 + .03 * t, alignment: Alignment.topCenter, child: child),
            ),
          );
        },
        child: ConstrainedBox(
          constraints: BoxConstraints(minWidth: max(minWidth, min(rect.width, 320)), maxWidth: 320, maxHeight: 420),
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: p.card,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: p.line),
              boxShadow: [BoxShadow(color: Color(p.dark ? 0x80000000 : 0x2414141c), offset: const Offset(0, 16), blurRadius: 40)],
            ),
            child: Material(
              type: MaterialType.transparency,
              child: SingleChildScrollView(
                padding: padding,
                child: IntrinsicWidth(child: builder(context)),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Under the button and lined up with its start; above it, or with its end, where there is no room.
class _PopLayout extends SingleChildLayoutDelegate {
  _PopLayout(this.rect, this.direction, this.safe);
  final Rect rect;
  final TextDirection direction;
  final EdgeInsets safe;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints c) => c.loosen().deflate(EdgeInsets.fromLTRB(12, 12 + safe.top, 12, 12 + safe.bottom));

  @override
  Offset getPositionForChild(Size size, Size child) {
    var x = direction == TextDirection.rtl ? rect.right - child.width : rect.left;
    if (x + child.width > size.width - 12) x = rect.right - child.width;
    if (x < 12) x = rect.left;
    x = x.clamp(12, max(12, size.width - child.width - 12));
    final top = 12 + safe.top, bottom = size.height - safe.bottom - 12;
    var y = rect.bottom + 6;
    if (y + child.height > bottom) y = rect.top - child.height - 6 >= top ? rect.top - child.height - 6 : max(top, bottom - child.height);
    return Offset(x, y);
  }

  @override
  bool shouldRelayout(_PopLayout old) => old.rect != rect;
}

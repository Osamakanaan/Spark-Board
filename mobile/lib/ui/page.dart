import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/store.dart';
import '../pages/search.dart';
import 'icons.dart';
import 'motion.dart';
import 'theme.dart';
import 'widgets.dart';

/// A screen: parts under each other that scroll together, with a pull at the top to load again. Each part keeps clear of
/// the sides of the screen, except a [Bleed].
class PageBody extends StatefulWidget {
  const PageBody(this.name, {super.key, required this.children, this.gap = 14});

  /// Where it was scrolled to is remembered under this name.
  final String name;
  final List<Widget> children;
  final double gap;
  @override
  State<PageBody> createState() => _PageBodyState();
}

class _PageBodyState extends State<PageBody> {
  final _scroll = ScrollController();

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final view = MediaQuery.paddingOf(context), p = context.pal;
    final side = max(16.0, (MediaQuery.sizeOf(context).width - 640) / 2);
    // The page ends at the keyboard, so what is typed stays above it. Under an open sheet it stays as it is.
    final keyboard = (ModalRoute.isCurrentOf(context) ?? true) ? MediaQuery.viewInsetsOf(context).bottom : 0.0;
    return Stack(
      children: [
        PullToRefresh(
          onRefresh: context.storeNow.refresh,
          child: Padding(
            padding: EdgeInsets.only(bottom: keyboard),
            child: ListView.separated(
              key: PageStorageKey(widget.name),
              controller: _scroll,
              padding: EdgeInsets.only(top: view.top + 14, bottom: view.bottom + 100),
              physics: const AlwaysScrollableScrollPhysics(parent: ClampingScrollPhysics()),
              itemCount: widget.children.length,
              separatorBuilder: (_, _) => SizedBox(height: widget.gap),
              itemBuilder: (_, i) => switch (widget.children[i]) {
                final Bleed b => b.make(side),
                final part => Padding(
                  padding: EdgeInsets.symmetric(horizontal: side),
                  child: part,
                ),
              },
            ),
          ),
        ),
        // The clock stays readable over what scrolls under it.
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: view.top + 12,
          child: IgnorePointer(
            child: AnimatedBuilder(
              animation: _scroll,
              builder: (_, child) => Opacity(opacity: _scroll.hasClients ? (_scroll.offset / 28).clamp(0.0, 1.0) : 0, child: child),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [p.frame.withValues(alpha: .96), p.frame.withValues(alpha: .9), p.frame.withValues(alpha: 0)],
                    stops: const [0, .6, 1],
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// A part that runs to both edges of the screen, such as a row that scrolls sideways. It is told how wide the sides are.
class Bleed extends StatelessWidget {
  const Bleed(this.make, {super.key});
  final Widget Function(double side) make;
  @override
  Widget build(BuildContext context) => make(0);
}

/// Pulling down lights the rays of the mark one by one; let go when they are all lit to load again.
class PullToRefresh extends StatefulWidget {
  const PullToRefresh({super.key, required this.onRefresh, required this.child});
  final Future<bool> Function() onRefresh;
  final Widget child;
  @override
  State<PullToRefresh> createState() => _PullToRefreshState();
}

class _PullToRefreshState extends State<PullToRefresh> with SingleTickerProviderStateMixin {
  static const _far = 72.0;
  late final _pull = AnimationController.unbounded(vsync: this);
  bool _loading = false, _ready = false;

  @override
  void dispose() {
    _pull.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final store = context.storeNow;
    setState(() => _loading = true);
    _pull.animateTo(_far * .8, duration: const Duration(milliseconds: 180), curve: ease);
    final ok = await widget.onRefresh();
    if (!ok && store.stage == Stage.ready) store.say(store.t.error('offline'));
    if (!mounted) return;
    setState(() => _loading = _ready = false);
    _pull.animateTo(0, duration: const Duration(milliseconds: 240), curve: ease);
  }

  void _move(double by) {
    // Harder to pull the further it goes.
    _pull.value = (_pull.value + by * (by > 0 ? .5 : 1)).clamp(0, _far * 1.35);
    final ready = _pull.value >= _far;
    if (ready && !_ready) HapticFeedback.lightImpact();
    _ready = ready;
  }

  bool _onScroll(ScrollNotification n) {
    if (_loading || n.depth != 0 || n.metrics.axis != Axis.vertical) return false;
    if (n is OverscrollNotification && n.overscroll < 0 && n.dragDetails != null) _move(-n.overscroll);
    if (n is ScrollUpdateNotification && _pull.value > 0 && (n.scrollDelta ?? 0) > 0) _move(-n.scrollDelta!);
    if (n is ScrollEndNotification && _pull.value > 0) {
      _ready ? _load() : _pull.animateTo(0, duration: const Duration(milliseconds: 240), curve: ease);
    }
    return false;
  }

  @override
  Widget build(BuildContext context) => NotificationListener<OverscrollIndicatorNotification>(
    // The mark takes the place of Android's stretch at the top.
    onNotification: (n) {
      if (n.leading) n.disallowIndicator();
      return false;
    },
    child: NotificationListener<ScrollNotification>(
      onNotification: _onScroll,
      child: Stack(
        children: [
          AnimatedBuilder(
            animation: _pull,
            child: widget.child,
            builder: (_, child) => Transform.translate(offset: Offset(0, _pull.value), child: child),
          ),
          AnimatedBuilder(
            animation: _pull,
            builder: (context, _) => _pull.value < 1
                ? const SizedBox()
                : Positioned(
                    top: MediaQuery.paddingOf(context).top + _pull.value / 2 - 12,
                    left: 0,
                    right: 0,
                    child: Center(
                      child: Opacity(
                        opacity: min(1, _pull.value / 24),
                        child: _loading ? const Sparkling(size: 30) : Spark(size: 30, lit: _pull.value / _far * 12),
                      ),
                    ),
                  ),
          ),
        ],
      ),
    ),
  );
}

/// The top of a screen: its name, then its buttons, or search and your own picture.
class PageHead extends StatelessWidget {
  const PageHead(this.title, {super.key, this.lead, this.action, this.beside});
  final String title;

  /// A colour or a face in front of the name.
  final Widget? lead;
  final ({String label, VoidCallback run})? action;
  final List<Widget>? beside;

  @override
  Widget build(BuildContext context) => Rise(
    0,
    child: SizedBox(
      height: 46,
      child: Row(
        children: [
          if (lead != null) ...[lead!, const SizedBox(width: 12)],
          Expanded(child: Txt(title, size: 28, w: 500, head: true, height: 1.35, lines: 1, own: true)),
          const SizedBox(width: 10),
          if (action != null) ...[
            Sq(Ph.plusBold, label: action!.label, onTap: action!.run, bg: context.pal.accent, fg: context.pal.onAccent),
            const SizedBox(width: 10),
          ],
          if (beside != null) ...beside! else const HeadTools(),
        ],
      ),
    ),
  );
}

class HeadTools extends StatelessWidget {
  const HeadTools({super.key});

  @override
  Widget build(BuildContext context) {
    final store = context.store;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Sq(Ph.magnifyingGlass, label: store.t.find, onTap: () => openSearch(context), bg: context.pal.card),
        const SizedBox(width: 10),
        Press(label: store.t.account, scale: .92, onTap: () => store.go(const Spot(Place.account)), child: Avatar(store.me.id, size: 44)),
      ],
    );
  }
}

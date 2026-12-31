import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import '../core/models.dart';
import '../core/store.dart';
import '../pages/account.dart';
import '../pages/billing.dart';
import '../pages/home.dart';
import '../pages/projects.dart';
import '../pages/task_new.dart';
import '../pages/tasks.dart';
import '../pages/team.dart';
import 'icons.dart';
import 'looks.dart';
import 'motion.dart';
import 'sheet.dart';
import 'theme.dart';
import 'widgets.dart';

/// The open screen on the grainy page, with the bar at the bottom.
class Shell extends StatelessWidget {
  const Shell({super.key});

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, spot = store.spot;
    return PopScope(
      canPop: store.trail.length < 2,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) store.back();
      },
      child: Stack(
        children: [
          Positioned.fill(
            child: RepaintBoundary(
              child: Surface(
                color: p.frame,
                radius: 0,
                wash: [Wash(p.glow.withValues(alpha: .09), const Offset(.6, 0), Size(.64, 190 + MediaQuery.paddingOf(context).top))],
              ),
            ),
          ),
          Positioned.fill(
            child: KeyedSubtree(
              key: ValueKey('${spot.place}${spot.project}'),
              child: Entry(
                visit: store.visits[spot.place] ?? 0,
                child: switch (spot.place) {
                  Place.overview => const HomePage(),
                  Place.tasks => const TasksPage(),
                  Place.projects => const ProjectsPage(),
                  Place.project => ProjectPage(spot.project!),
                  Place.team => const TeamPage(),
                  Place.billing => const BillingPage(),
                  Place.account => const AccountPage(),
                },
              ),
            ),
          ),
          const _Bar(),
        ],
      ),
    );
  }
}

/// The floating pill: the open page is the white one with its name.
class _Bar extends StatelessWidget {
  const _Bar();

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t, spot = store.spot;
    final inset = MediaQuery.paddingOf(context).bottom, typing = MediaQuery.viewInsetsOf(context).bottom > 80;
    final narrow = MediaQuery.sizeOf(context).width < 380;
    final late = store.tasks.any((x) => !x.done && x.due.compareTo(store.today) < 0);

    Widget item(IconData icon, String label, bool on, VoidCallback onTap, {bool dot = false}) {
      const ink = Color(0xff17171a);
      return Press(
        label: label,
        on: on,
        haptic: true,
        scale: .94,
        onTap: onTap,
        child: AnimatedContainer(
          duration: context.still ? Duration.zero : const Duration(milliseconds: 260),
          curve: ease,
          height: 50,
          constraints: BoxConstraints(minWidth: narrow ? 46 : 50),
          padding: EdgeInsets.symmetric(horizontal: on ? (narrow ? 14 : 17) : (narrow ? 12 : 14)),
          decoration: BoxDecoration(color: on ? Colors.white : Colors.white.withValues(alpha: 0), borderRadius: BorderRadius.circular(99)),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Stack(
                clipBehavior: Clip.none,
                children: [
                  Ico(icon, size: 22, color: on ? ink : Color.lerp(p.sideFg2, p.sideMuted, .5)),
                  if (dot && !on)
                    PositionedDirectional(
                      top: -3,
                      end: -4,
                      child: Container(
                        width: 9,
                        height: 9,
                        decoration: BoxDecoration(
                          color: late_,
                          shape: BoxShape.circle,
                          border: Border.all(color: p.bar, width: 1.5),
                        ),
                      ),
                    ),
                ],
              ),
              AnimatedSize(
                duration: context.still ? Duration.zero : const Duration(milliseconds: 260),
                curve: ease,
                alignment: AlignmentDirectional.centerStart,
                child: on
                    ? Padding(
                        padding: const EdgeInsetsDirectional.only(start: 9),
                        child: Txt(label, w: 600, color: ink, lines: 1),
                      )
                    : const SizedBox(height: 22),
              ),
            ],
          ),
        ),
      );
    }

    return AnimatedPositioned(
      duration: const Duration(milliseconds: 220),
      curve: ease,
      left: 0,
      right: 0,
      // Out of the way while someone types.
      bottom: typing ? -90 : 14 + inset,
      child: Center(
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(99),
            boxShadow: const [BoxShadow(color: Color(0x47000000), offset: Offset(0, 12), blurRadius: 30)],
          ),
          child: Surface(
            color: p.bar,
            radius: 99,
            wash: const [Wash.down(Color(0x0dffffff))],
            padding: const EdgeInsets.all(6),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              spacing: 4,
              children: [
                item(Ph.houseFill, t.overview, spot.place == Place.overview, () => store.go(const Spot(Place.overview)), dot: late),
                item(Ph.squaresFourFill, t.board, spot.place == Place.tasks, () => store.go(const Spot(Place.tasks), root: true)),
                item(
                  Ph.folderSimpleFill,
                  t.projects,
                  spot.place == Place.projects || spot.place == Place.project,
                  () => store.go(const Spot(Place.projects), root: true),
                ),
                item(
                  Ph.listBold,
                  t.more,
                  const [Place.team, Place.billing, Place.account].contains(spot.place),
                  () => openSheet<void>(context, (_) => const _MoreSheet()),
                ),
                Press(
                  label: t.newTask,
                  haptic: true,
                  scale: .9,
                  onTap: () => openNewTask(context, NewTask(category: spot.cat, who: spot.who, project: spot.project)),
                  child: Container(
                    width: 50,
                    height: 50,
                    decoration: BoxDecoration(color: p.sideAccent, shape: BoxShape.circle),
                    child: Center(child: Ico(Ph.plusBold, size: 22, color: p.sideOnAccent)),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Everything that does not fit in the bar.
class _MoreSheet extends StatelessWidget {
  const _MoreSheet();

  @override
  Widget build(BuildContext context) {
    final p = context.pal, store = context.store, t = store.t;
    if (store.stage != Stage.ready) return const SizedBox();
    void go(Spot to) {
      Navigator.of(context).pop();
      store.go(to, root: true);
    }

    Widget place(IconData icon, String label, Spot to, Color bg, Color fg) => Expanded(
      child: Press(
        onTap: () => go(to),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 14),
          decoration: BoxDecoration(color: p.card2, borderRadius: BorderRadius.circular(18)),
          child: Column(
            spacing: 9,
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(15)),
                child: Center(child: Ico(icon, size: 23, color: fg)),
              ),
              Txt(label, size: 14.5, w: 500, lines: 1),
            ],
          ),
        ),
      ),
    );

    Widget chip(Widget mark, String label, VoidCallback onTap) => Press(
      onTap: onTap,
      child: Container(
        height: 42,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(
          border: Border.all(color: p.line2),
          borderRadius: BorderRadius.circular(99),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: 9,
          children: [
            mark,
            Flexible(child: Txt(label, size: 14.5, lines: 1, own: true)),
          ],
        ),
      ),
    );

    return Sheet(
      head: Press(
        onTap: () => go(const Spot(Place.account)),
        child: Row(
          spacing: 12,
          children: [
            Avatar(store.me.id, size: 46),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Txt(store.me.name, size: 17, w: 600, lines: 1, own: true),
                  Txt(t.account, size: 14, color: p.muted),
                ],
              ),
            ),
          ],
        ),
      ),
      children: [
        Row(
          spacing: 10,
          children: [
            place(Ph.calendarDotsFill, t.calendar, const Spot(Place.tasks, cal: true), p.soft(Tone.blue), p.ink(Tone.blue)),
            place(Ph.walletFill, t.billing, const Spot(Place.billing), p.accentSoft, p.accentInk),
            place(Ph.usersThreeFill, t.team, const Spot(Place.team), p.soft(Tone.violet), p.ink(Tone.violet)),
          ],
        ),
        Field(
          t.cats,
          child: Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final c in store.categories)
                if (c.active) chip(Dot(solid(c.tone), size: 11, radius: 4), c.name, () => go(Spot(Place.tasks, cat: c.id))),
              chip(Ico(Ph.plusBold, size: 14, color: p.muted), t.addCat, () {
                final nav = Navigator.of(context);
                nav.pop();
                openSheet<void>(nav.context, (_) => const CategorySheet(null));
              }),
            ],
          ),
        ),
        Field(
          t.theme,
          child: const Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 14, children: [Looks(strip: true), ThemeSeg()]),
        ),
        Field(t.language, child: const LangSeg()),
        Btn(t.signOut, icon: Ph.signOut, kind: Kind.soft, wide: true, onTap: store.signOut),
      ],
    );
  }
}

/// The dark line at the bottom that says what has just happened, above everything else.
class Toaster extends StatefulWidget {
  const Toaster({super.key});
  @override
  State<Toaster> createState() => _ToasterState();
}

class _ToasterState extends State<Toaster> {
  late final Store _store = context.storeNow;
  Toast? _said;
  bool _on = false;
  Timer? _away;

  @override
  void initState() {
    super.initState();
    _store.toast.addListener(_say);
  }

  @override
  void dispose() {
    _store.toast.removeListener(_say);
    _away?.cancel();
    super.dispose();
  }

  void _say() {
    final said = _store.toast.value;
    if (said == null) return;
    // Often called while something else is being drawn.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      setState(() {
        _said = said;
        _on = true;
      });
      _away?.cancel();
      _away = Timer(Duration(milliseconds: said.action == null ? 2600 : 5000), _hide);
    });
    WidgetsBinding.instance.scheduleFrame();
  }

  void _hide() {
    _away?.cancel();
    if (mounted) setState(() => _on = false);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.pal, said = _said, view = MediaQuery.of(context);
    final keyboard = view.viewInsets.bottom;
    final up = keyboard > 0 ? keyboard + 14 : 88 + view.padding.bottom;
    return Positioned(
      left: 16,
      right: 16,
      bottom: up,
      child: IgnorePointer(
        ignoring: !_on,
        child: AnimatedSlide(
          offset: _on || context.still ? Offset.zero : const Offset(0, .6),
          duration: const Duration(milliseconds: 260),
          curve: _on ? spring : ease,
          child: AnimatedOpacity(
            opacity: _on ? 1 : 0,
            duration: const Duration(milliseconds: 180),
            child: said == null
                ? const SizedBox()
                : Center(
                    child: Semantics(
                      liveRegion: true,
                      child: Dismissible(
                        key: ObjectKey(said),
                        direction: DismissDirection.down,
                        onDismissed: (_) => setState(() {
                          _said = null;
                          _on = false;
                        }),
                        child: Container(
                          constraints: BoxConstraints(minHeight: 52, maxWidth: min(480, view.size.width - 32)),
                          padding: EdgeInsetsDirectional.only(start: 16, end: said.action == null ? 18 : 7),
                          decoration: BoxDecoration(
                            color: p.dark ? p.side3 : p.side,
                            borderRadius: BorderRadius.circular(17),
                            boxShadow: const [BoxShadow(color: Color(0x40000000), offset: Offset(0, 14), blurRadius: 34)],
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Ico(Ph.sealCheckFill, size: 21, color: p.sideAccent),
                              const SizedBox(width: 10),
                              Flexible(
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(vertical: 12),
                                  child: Txt(said.text, w: 500, color: Colors.white),
                                ),
                              ),
                              if (said.action != null) ...[
                                const SizedBox(width: 12),
                                Press(
                                  onTap: () {
                                    _hide();
                                    said.run?.call();
                                  },
                                  child: Container(
                                    height: 40,
                                    padding: const EdgeInsets.symmetric(horizontal: 14),
                                    decoration: BoxDecoration(color: const Color(0x24ffffff), borderRadius: BorderRadius.circular(12)),
                                    child: Center(widthFactor: 1, child: Txt(said.action!, size: 14.5, w: 600, color: Colors.white)),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}

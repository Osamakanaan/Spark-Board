# CLAUDE.md

Spark Board: the SparkLight team's project and task board. See README.md for features and commands.

## Rules

- **Deadlines are required** on projects and tasks. A deadline never changes through a plain PATCH (answers `reason_required`); it moves only through `POST /:id/move-deadline`, which needs a later date and a reason and writes `deadline_moves`.
- Deadlines are calendar days stored as `YYYY-MM-DD` text (`shared/dates.ts`). The client sends `?today=` so "late" uses the viewer's own day.
- **Default deny**: `worker/index.ts` registers `/health` and `/auth` before `requireSession`; everything else, including unknown routes, answers 401. Add new routes after the guard. `sameOriginWrites` guards all writes.
- Categories and people are turned off, never deleted. Turning a person off deletes their sessions.
- D1 allows at most 100 bound values per query: insert rows one at a time or in small chunks.
- `db/schema.ts` is the source of truth; after editing it run `npm run db:generate`. Tests load every migration into an in-memory D1 (`worker/test/harness.ts`).

## Frontend

- Design approved by Osama (v4 mockup): flat colours, one thin scrollbar style, roomy charcoal sidebar, custom dropdowns and date picker (never native `<select>` or `<input type=date>`), Phosphor icons, meaningful motion. Colours live in `src/themes.css`, everything else in `src/styles.css`. Refine this look, don't replace it: he turned down a full redesign (commit `ac12416`).
- **Themes:** eight (`LOOKS` in `src/lib/theme.ts`), each with a light and a dark side, chosen per device; light, dark or auto is a separate choice. Spark is the default. Classic is the first look, flat and without grain: Osama asked to keep it, so leave it as it is. Red, amber, green and the category colours are the same everywhere. A new or changed colour goes in `src/themes.css`, then `npm run themes` writes the app's copy (`mobile/lib/ui/themes.dart`); `src/themes.test.ts` checks both and the contrast. A new theme also needs a name in `src/i18n.ts` and `mobile/lib/core/strings.dart`.
- **Accent:** what is written on `--accent` is `--on-accent`, never `#fff` (Ink's accent is white in the dark). Dark surfaces (sidebar, focus card, account card, phone nav) set `--accent` to the theme's `--side-accent` themselves; add a new one to that rule at the top of `src/styles.css`.
- **Grain:** the big surfaces (frame, sidebar, focus card, tiles, deadline block, account card, sign-in panel, phone nav) carry a very light grainy wash: `background-image:var(--grain),var(--wash)` in the "light and grain" block of `src/styles.css`. Osama asked for it to stay very light. Small parts (buttons, fields, tags, chips, task cards) stay flat. Give such a surface its colour with `background-color`; the `background` shorthand wipes the grain.
- **Motion is light and quick:** a view lands within about half a second (`rise` .42s, 28ms apart), panels .28-.34s, menus .16s. Nothing decorative loops except the brand mark, and `prefers-reduced-motion` turns it all off.
- Shared parts: `src/components/ui.tsx` (avatars, tags, `DateChip`), `Shell.tsx` (sidebar, page head, phone nav), `TaskHead.tsx` (tabs, filters), `Sheet.tsx` (drawer on desktop, swipe-down sheet on phones), `Pickers.tsx`, `Search.tsx` (Ctrl K).
- Widths: 1240px and under the board scrolls sideways inside its own box, 1180px the sidebar becomes an icon rail, 920px one column, 767px phone (`useIsPhone` in `src/lib/hooks.ts`; render one layout, never both).
- Hover styles only apply where a mouse exists (`postcss.config.js` wraps every `:hover`).
- `--sb` holds the browser's scrollbar width (`src/main.tsx`), so scrolling boxes stay lined up with what is around them.
- Copy lives in `src/i18n.ts`; `en` is typed against `ar`, so a missing string fails typecheck. Counted words go through its plural helpers (Arabic has one, two, few, many). Use logical CSS properties (`inset-inline-start`, `margin-inline-*`) so RTL works.
- Phone first: check every screen at about 390px wide with no sideways scroll.

## Android app (`mobile/`)

- Flutter, no packages for state or routing: one `Store` (`lib/core/store.dart`), the same API and session cookie as the web app. How to run, check and build it: `mobile/README.md`.
- It follows the web app's phone look. A change to a colour, size, text or rule on one side belongs on the other too: tokens in `lib/ui/theme.dart`, texts in `lib/core/strings.dart`.
- The API must keep answering app versions that are already installed: add fields, don't rename or remove them.
- The repo is public: never commit `android/key.properties` or a `.jks` file. Every APK needs that same key and a higher number after the `+` in `pubspec.yaml`.
- `dart format` uses the width in `analysis_options.yaml`.

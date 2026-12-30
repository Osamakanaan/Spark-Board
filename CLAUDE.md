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

- **Osama's taste:** flat colours, no gradients or glows, one thin scrollbar style, a roomy dark sidebar, custom dropdowns and date picker (never native `<select>` or `<input type=date>`), Phosphor icons, motion that explains a change, no letter avatars. The fonts (Inter Tight, Thmanyah Sans) and the orange are his call.
- **Time is a fuse** (`src/components/Fuse.tsx`): one tick is one day, the 12-ray spark is today. The same spark is the logo, the progress dial, the avatar without a photo, the loading mark and the burst when a task is finished. Draw time and progress with these, not with new charts or bars.
- **Colour means time:** red is late, orange is today and the main action, green is done. Everything else is ink, white and warm greys. A category is a small square beside its name. Text on orange is dark.
- Tokens and components live in `src/styles.css` (plain CSS, no Tailwind). `:hover` rules reach only devices with a real pointer (`postcss.config.js` wraps them). Rows adapt to the width of their own list with container queries.
- Three layouts: full sidebar from 1181px, icon rail from 768px, and phones below that with a bottom bar and bottom sheets (`useIsPhone`: render one layout, never both).
- Copy lives in `src/i18n.ts`; `en` is typed against `ar`, so a missing string fails typecheck. Arabic counts go through `arN`. Use logical CSS properties (`inset-inline-start`, `margin-inline-*`) so RTL works, and `dir="auto"` or `<bdi>` around text people typed.
- Weeks start on Saturday in Arabic and on Monday in English (`weekStart` in `src/lib/format.ts`).
- Phone first: check every screen at about 390px wide with no sideways scroll.

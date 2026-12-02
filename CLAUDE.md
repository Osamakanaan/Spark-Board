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

- Design approved by Osama (v4 mockup): flat colours, no gradients, one thin scrollbar style, roomy charcoal sidebar, custom dropdowns and date picker (never native `<select>` or `<input type=date>`), Phosphor icons, meaningful motion. Tokens and components live in `src/styles.css`.
- Copy lives in `src/i18n.ts`; `en` is typed against `ar`, so a missing string fails typecheck. Use logical CSS properties (`inset-inline-start`, `margin-inline-*`) so RTL works.
- Phone first: check every screen at about 390px wide with no sideways scroll.

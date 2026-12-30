# Spark Board

The SparkLight team's project board. Every project and every task has a deadline; moving one needs a reason and is logged for the team to see.

- **Projects**: a deadline, leads and members, progress and their own board, all on one time scale.
- **Tasks**: required deadline, status (To do, In progress, Review, Done), priority, people, checklist, files, comments, deadline history.
- **Views**: Today (late work first, then the next two weeks), board with drag and drop, list grouped by deadline, calendar.
- **Categories**: anyone adds one; only an admin edits or deletes one (its tasks move to another).
- **Team**: email and password sign-in; an admin adds people and can turn an account off.
- **Billing**: subscriptions, who pays, logged payments.
- Search from anywhere with Ctrl K; N starts a new task.
- Arabic (right to left) and English, light and dark, phone first.

Every deadline is drawn as a fuse: one tick is one day, and the spark is today.

Stack: React + Vite, a Cloudflare Worker with Hono, D1 with Drizzle. One Worker serves the app and `/api`.

## Run it locally

```sh
npm install
npx vite build        # wrangler dev serves dist/, so build once
npm run db:reset      # local D1: migrations + demo data
npm run dev:api       # API on :8787
npm run dev           # app on :5173
```

Demo sign-in: `osama@sparklight.test` / `spark-dev-2026` (also `lina@`, `omar@`, `sara@`, `kareem@`).

## Check

```sh
npm run check         # typecheck + tests (the API tests run against the real migrations)
```

## Deploy

Every push to `main` runs the checks and, if they pass, migrates the production D1 and deploys the Worker (`.github/workflows/deploy.yml`). It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (Workers Scripts and D1 edit) and `CLOUDFLARE_ACCOUNT_ID`.

First admin on an empty database:

```sh
npm run user:create -- "Osama" you@example.com "a long password" admin > user.sql
npx wrangler d1 execute DB --remote --file user.sql
```

Add everyone else from the Team page.

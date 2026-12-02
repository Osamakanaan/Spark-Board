# Spark Board

The SparkLight team's project board. Every project and every task has a deadline; moving one needs a reason and is logged for the team to see.

- **Projects**: a deadline, a lead, a category, progress and their own board.
- **Tasks**: required deadline, status (To Do, In Progress, Review, Complete), priority, assignee and helpers, checklist, comments, deadline history.
- **Views**: overview (late work first), board with drag and drop, list grouped by deadline, calendar.
- **Categories**: anyone adds one; only an admin turns one off (never deleted).
- **Team**: email and password sign-in; an admin adds people and can turn an account off.
- Arabic (right to left) and English, light and dark, phone first.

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

Cloudflare Workers Builds deploys every push to `main`: build `npx vite build`, deploy `npx wrangler d1 migrations apply DB --remote && npx wrangler deploy`. GitHub Actions only runs the checks.

First admin on an empty database:

```sh
npm run user:create -- "Osama" you@example.com "a long password" admin > user.sql
npx wrangler d1 execute DB --remote --file user.sql
```

Add everyone else from the Team page.

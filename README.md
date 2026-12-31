# Spark Board

The SparkLight team's project board. Every project and every task has a deadline; moving one needs a reason and is logged for the team to see.

- **Projects**: a deadline, leads, a state, progress and their own board.
- **Tasks**: required deadline, status (To Do, In Progress, Review, Complete), priority, assignees, checklist, comments, files, deadline history.
- **Views**: overview (late work first), board with drag and drop, list grouped by deadline, calendar.
- **Quick search**: Ctrl K (or the search button on a phone) finds tasks, projects, people and actions.
- **Categories**: anyone adds one; only an admin turns one off (never deleted).
- **Billing**: subscriptions, who pays, and a log of payments.
- **Team**: email and password sign-in; an admin adds people and can turn an account off.
- **Account**: photo, language, theme, notifications and password.
- Arabic (right to left) and English, eight themes in light and dark (Classic is the first look), phone first.

Stack: React + Vite, a Cloudflare Worker with Hono, D1 with Drizzle. One Worker serves the app and `/api`.

The Android app is in [mobile/](mobile/README.md): Flutter, the same API and accounts.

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
npm run themes        # after changing src/themes.css: writes the colours for the Android app
```

## Deploy

`npm run deploy` from a computer signed in to Cloudflare: it builds, migrates the production D1 and deploys the Worker. This is how the live version has been deployed so far.

`.github/workflows/deploy.yml` does the same on every push to `main` once GitHub Actions can run. It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (Workers Scripts and D1 edit) and `CLOUDFLARE_ACCOUNT_ID`.

First admin on an empty database:

```sh
npm run user:create -- "Osama" you@example.com "a long password" admin > user.sql
npx wrangler d1 execute DB --remote --file user.sql
```

Add everyone else from the Team page.

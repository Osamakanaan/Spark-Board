// Recreate the local D1: wipe it, apply every migration, then seed demo data.
// Stop `npm run dev:api` first. Never touches the remote database.
import { execSync } from 'node:child_process'
import fs from 'node:fs'

fs.rmSync('.wrangler/state/v3/d1', { recursive: true, force: true })
fs.rmSync('.wrangler/state/v3/r2', { recursive: true, force: true })
const run = (cmd) => execSync(cmd, { stdio: 'inherit' })
run('npx wrangler d1 migrations apply DB --local')
run('npx vite-node scripts/seed-dev.ts')

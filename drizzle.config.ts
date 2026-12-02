import { defineConfig } from 'drizzle-kit'

/** `npm run db:generate` turns changes in db/schema.ts into a new migration. */
export default defineConfig({ dialect: 'sqlite', schema: './db/schema.ts', out: './db/migrations' })

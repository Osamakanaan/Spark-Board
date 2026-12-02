/**
 * Prints the SQL that adds a person, for the first admin on a fresh database:
 *   npm run user:create -- "Osama" osama@example.com "a long password" admin > user.sql
 *   npx wrangler d1 execute DB --remote --file user.sql
 * After that, add everyone else from the Team page.
 */
import { hashPassword, MIN_PASSWORD } from '../worker/password'

const [name, email, password, role = 'member'] = process.argv.slice(2)
if (!name || !email?.includes('@') || !password || !['admin', 'member'].includes(role)) {
  console.error('Usage: npm run user:create -- <name> <email> <password> [admin|member]')
  process.exit(1)
}
if (password.length < MIN_PASSWORD) {
  console.error(`Password needs at least ${MIN_PASSWORD} characters.`)
  process.exit(1)
}
const q = (s: string) => `'${s.replace(/'/g, "''")}'`
const hash = await hashPassword(password)
console.log(
  `INSERT INTO users (id, email, name, password_hash, role) VALUES (${q(crypto.randomUUID())}, ${q(email.toLowerCase())}, ${q(name)}, ${q(hash)}, ${q(role)});`,
)

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { createPool } from '../db.js'

// Applies the database schema and migrations using the same DB_* variables as the app.
//   Fresh database (no profiles table): schema.sql (already contains 0009 + 0011), then 0010.
//   Existing database:                  0009 -> 0010 -> 0011, each once.
// Applied steps are recorded in schema_migrations, so reruns are no-ops.

const srcDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const read = (...parts) => readFile(path.join(srcDir, ...parts), 'utf8')

const MIGRATIONS = [
  '0009_payment_proofs_and_offers',
  '0010_customer_answers',
  '0011_security_hardening',
]

// schema.sql targets a database named "digitalbox"; here the database comes from DB_NAME.
const stripDatabaseStatements = (sql) =>
  sql.replace(/^\s*(CREATE\s+DATABASE|USE)\b[^;]*;\s*$/gim, '')

const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']
const missing = required.filter((name) => !process.env[name])
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}`)

const pool = createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  multipleStatements: true,
})

const conn = await pool.getConnection()
try {
  const [[lock]] = await conn.query('SELECT GET_LOCK(?, 60) AS got', ['digitalbox_migrate'])
  if (lock.got !== 1) throw new Error('Could not acquire migration lock.')

  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(100) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)
  const [rows] = await conn.query('SELECT name FROM schema_migrations')
  const applied = new Set(rows.map((r) => r.name))
  const record = (name) => conn.query('INSERT IGNORE INTO schema_migrations (name) VALUES (?)', [name])

  const [profiles] = await conn.query("SHOW TABLES LIKE 'profiles'")
  const fresh = profiles.length === 0

  if (fresh) {
    console.log('Fresh database: applying schema.sql')
    await conn.query(stripDatabaseStatements(await read('schema.sql')))
    await record('schema')
    // schema.sql already includes the changes of 0009 and 0011.
    await record(MIGRATIONS[0])
    await record(MIGRATIONS[2])
  }

  for (const name of MIGRATIONS) {
    if (applied.has(name) || (fresh && name !== MIGRATIONS[1])) continue
    const [[done]] = await conn.query('SELECT COUNT(*) AS n FROM schema_migrations WHERE name = ?', [name])
    if (done.n) continue
    console.log(`Applying ${name}`)
    await conn.query(await read('migrations', `${name}.sql`))
    await record(name)
  }
  console.log('Migrations up to date.')
  await conn.query('SELECT RELEASE_LOCK(?)', ['digitalbox_migrate'])
} finally {
  conn.release()
  await pool.end()
}

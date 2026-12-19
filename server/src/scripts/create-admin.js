import dotenv from 'dotenv'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { getPool } from '../db.js'
import { validateServerConfig } from '../config.js'

dotenv.config()

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD
const displayName = process.env.ADMIN_DISPLAY_NAME?.trim() || null

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('ADMIN_EMAIL wajib diisi dengan alamat email yang valid.')
}
if (!password || password.length < 12) {
  throw new Error('ADMIN_PASSWORD wajib diisi dan minimal 12 karakter.')
}
validateServerConfig()

const pool = getPool()
try {
  const [result] = await pool.execute(
    `INSERT INTO profiles (id, email, password_hash, display_name, role, is_active)
     VALUES (?, ?, ?, ?, 'admin', TRUE)`,
    [uuidv4(), email, await bcrypt.hash(password, 12), displayName]
  )
  if (result.affectedRows !== 1) throw new Error('Akun admin tidak berhasil dibuat.')
  console.log(`Akun admin ${email} berhasil dibuat. Kata sandi tidak ditampilkan.`)
} finally {
  await pool.end()
}

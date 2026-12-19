import { Router } from 'express'
import { query } from '../db.js'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'
import { authenticateToken } from '../middleware/auth.js'
import { getJwtSecret } from '../config.js'

const router = Router()

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '12h'

// Public: admin login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ error: 'Email dan kata sandi wajib diisi' })
    }

    const rows = await query(
      `SELECT id, email, password_hash, display_name, role, is_active FROM profiles WHERE email = ? LIMIT 1`,
      [email.trim().toLowerCase()]
    )

    if (!rows.length) {
      return res.status(401).json({ error: 'Email atau kata sandi salah' })
    }

    const user = rows[0]
    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) {
      return res.status(401).json({ error: 'Email atau kata sandi salah' })
    }

    if (!user.is_active) {
      return res.status(401).json({ error: 'Akun ini tidak aktif' })
    }

    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Akun ini tidak memiliki akses admin' })
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRES_IN }
    )

    res.json({
      data: {
        user: { id: user.id, name: user.display_name || user.email, email: user.email, role: user.role },
        session: token,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Login gagal' })
  }
})

// Public: get current user (requires auth)
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const rows = await query(
      `SELECT id, email, display_name, role FROM profiles WHERE id = ? LIMIT 1`,
      [req.user.id]
    )
    if (!rows.length) {
      return res.status(404).json({ error: 'User tidak ditemukan' })
    }
    const user = rows[0]
    res.json({
      data: { id: user.id, name: user.display_name || user.email, email: user.email, role: user.role },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Gagal memuat data user' })
  }
})

// Public: logout (client-side token invalidation, endpoint for completeness)
router.post('/logout', authenticateToken, async (req, res) => {
  res.json({ data: { ok: true } })
})

export default router

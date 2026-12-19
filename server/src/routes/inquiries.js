import { Router } from 'express'
import { query } from '../db.js'
import { v4 as uuidv4 } from 'uuid'
import { authenticateToken, requireAdmin } from '../middleware/auth.js'

const router = Router()

const INQUIRY_STATUSES = ['new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost']

// Admin: list inquiries
router.get('/inquiries', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const rows = await query(
      `SELECT i.id, i.reference_code, i.product_id, i.plan_id, i.contact_name,
              i.business_name, i.email, i.phone, i.message, i.status,
              i.assigned_to, i.created_at, i.updated_at
       FROM inquiries i
       ORDER BY i.created_at DESC`
    )
    const inquiries = rows.map((row) => ({
      id: row.id,
      referenceCode: row.reference_code,
      productId: row.product_id,
      planId: row.plan_id,
      contactName: row.contact_name,
      businessName: row.business_name,
      email: row.email,
      phone: row.phone,
      message: row.message,
      status: INQUIRY_STATUSES.includes(row.status) ? row.status : 'new',
      assignedTo: row.assigned_to,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }))
    res.json({ data: inquiries })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Daftar permintaan belum dapat dimuat' })
  }
})

// Admin: list inquiry events
router.get('/inquiries/:id/events', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const rows = await query(
      `SELECT id, inquiry_id, actor_id, old_status, new_status, note, created_at
       FROM inquiry_events
       WHERE inquiry_id = ?
       ORDER BY created_at ASC`,
      [req.params.id]
    )
    const events = rows.map((row) => ({
      id: row.id,
      inquiryId: row.inquiry_id,
      actorId: row.actor_id,
      oldStatus: INQUIRY_STATUSES.includes(row.old_status) ? row.old_status : null,
      newStatus: INQUIRY_STATUSES.includes(row.new_status) ? row.new_status : 'new',
      note: row.note,
      createdAt: row.created_at,
    }))
    res.json({ data: events })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Riwayat permintaan belum dapat dimuat' })
  }
})

// Admin: update inquiry (status, note, assignment)
router.patch('/inquiries/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const { status, note, assigned_to } = req.body

    const hasStatus = status !== undefined
    const hasNote = note !== undefined
    const hasAssignment = assigned_to !== undefined

    if (!hasStatus && !hasNote && !hasAssignment) {
      return res.status(400).json({ error: 'Tidak ada perubahan yang dipilih' })
    }

    const updates = []
    const params = []

    if (hasStatus) {
      updates.push('status = ?')
      params.push(INQUIRY_STATUSES.includes(status) ? status : 'new')
    }
    if (hasNote) {
      updates.push('note = ?') // placeholder; inquiries table doesn't have note column, handled via events
    }
    if (hasAssignment) {
      updates.push('assigned_to = ?')
      params.push(assigned_to || null)
    }

    if (updates.length > 0) {
      params.push(id)
      await query(`UPDATE inquiries SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, params)
    }

    // Record event
    const eventId = uuidv4()
    await query(
      `INSERT INTO inquiry_events (id, inquiry_id, actor_id, old_status, new_status, note)
       VALUES (?, ?, ?, NULL, ?, ?)`,
      [eventId, id, req.user?.id || null, hasStatus ? status : null, note?.trim() || null]
    )

    res.json({ data: { id } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Perubahan permintaan belum bisa disimpan' })
  }
})

export default router

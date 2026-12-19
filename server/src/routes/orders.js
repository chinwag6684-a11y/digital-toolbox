import { Router } from 'express'
import { query } from '../db.js'
import { v4 as uuidv4 } from 'uuid'
import { createHash, randomBytes } from 'node:crypto'
import { authenticateToken, requireAdmin } from '../middleware/auth.js'
import multer from 'multer'
import fs from 'fs'
import { createStorageAdapter, R2Storage } from '../storage/adapter.js'

const router = Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      return cb(new Error('Tipe file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.'), false)
    }
    cb(null, true)
  },
})

const storageAdapter = createStorageAdapter()

function hashOrderAccessToken(token) {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

function getOrderAccessTokenHash(req) {
  const token = req.get('X-Order-Access-Token')?.trim()
  return token ? hashOrderAccessToken(token) : null
}

// Public: payment instructions
router.get('/payment-instructions', async (req, res) => {
  try {
    const rows = await query(
      `SELECT method, account_label AS accountLabel, account_detail AS accountDetail,
              instructions, is_active AS isActive, updated_at AS updatedAt
       FROM payment_instructions
       WHERE is_active = TRUE
       ORDER BY method ASC`
    )
    res.json({ data: rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Instruksi pembayaran belum dapat dimuat' })
  }
})

// Public: create order (ebook or generic)
router.post('/orders', async (req, res) => {
  try {
    const {
      productId, paymentMethod, customerName, customerEmail, customerWhatsapp,
      website, kind, designId, quantity, optionIds, answers, recipient, totalAmount,
    } = req.body

    const orderId = uuidv4()
    const orderCode = `DBX-${Date.now().toString(36).toUpperCase()}`
    const accessToken = randomBytes(32).toString('base64url')
    const accessTokenHash = hashOrderAccessToken(accessToken)
    const total = Number(totalAmount) || 0

    const isConsultation = total === 0

    await query(
      `INSERT INTO orders (id, order_code, access_token_hash, product_id, payment_method,
                customer_name, customer_email, customer_whatsapp, website, kind,
                design_id, quantity, total_amount, offer_status,
                payment_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP)`,
      [orderId, orderCode, accessTokenHash, productId, paymentMethod,
       customerName, customerEmail, customerWhatsapp, website || null,
       kind || 'product', designId || null, quantity || null, total,
       isConsultation ? 'pending' : 'approved',
    ])

    // Simpan jawaban formulir pelanggan (answers) sebagai intake snapshot di order_details
    const answersJson = answers && typeof answers === 'object' ? JSON.stringify(answers) : JSON.stringify({})
    const estimateJson = recipient && typeof recipient === 'object' ? JSON.stringify(recipient) : null
    await query(
      `INSERT INTO order_details (id, order_id, intake_snapshot, estimate_snapshot, work_config,
                created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [uuidv4(), orderId, answersJson, estimateJson, JSON.stringify({})]
    )

    res.json({
      data: {
        order: { id: orderId, orderCode, productId, paymentMethod, totalAmount: total, offerStatus: isConsultation ? 'pending' : 'approved' },
        accessToken,
        isConsultation,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Order belum dapat dibuat' })
  }
})

// Public: get order by code + token
router.get('/orders/:orderCode', async (req, res) => {
  try {
    const { orderCode } = req.params
    const accessTokenHash = getOrderAccessTokenHash(req)
    if (!accessTokenHash) return res.status(401).json({ error: 'Token akses order diperlukan.' })

    const rows = await query(
      `SELECT o.id, o.order_code AS orderCode, o.product_id AS productId,
              o.payment_method AS paymentMethod, o.customer_name AS customerName,
              o.customer_email AS customerEmail, o.customer_whatsapp AS customerWhatsapp, o.website,
              o.kind, o.design_id AS designId, o.quantity, o.total_amount AS totalAmount,
              o.offer_amount AS offerAmount, o.offer_status AS offerStatus,
              o.customer_approved_at AS customerApprovedAt, o.payment_status AS paymentStatus,
              o.created_at AS createdAt, o.updated_at AS updatedAt,
              pp.file_name AS proofFileName, pp.status AS proofStatus,
              pp.review_note AS reviewNote, pp.reviewed_at AS reviewedAt,
              od.intake_snapshot AS intakeSnapshot, od.estimate_snapshot AS estimateSnapshot,
              od.work_config AS workConfig
       FROM orders o
       LEFT JOIN payment_proofs pp ON pp.order_id = o.id AND pp.status = 'submitted'
       LEFT JOIN order_details od ON od.order_id = o.id
       WHERE o.order_code = ? AND o.access_token_hash = ? LIMIT 1`,
      [orderCode.toUpperCase(), accessTokenHash]
    )

    if (!rows.length) {
      return res.status(404).json({ error: 'Order tidak ditemukan' })
    }

    res.json({ data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Order belum dapat dimuat' })
  }
})

// Public: track order by code + token (alias endpoint for frontend)
router.get('/orders/:orderCode/track', async (req, res) => {
  try {
    const { orderCode } = req.params
    const accessTokenHash = getOrderAccessTokenHash(req)
    if (!accessTokenHash) return res.status(401).json({ error: 'Token akses order diperlukan.' })

    const rows = await query(
      `SELECT o.id, o.order_code AS orderCode, o.product_id AS productId,
              o.payment_method AS paymentMethod, o.customer_name AS customerName,
              o.customer_email AS customerEmail, o.customer_whatsapp AS customerWhatsapp, o.website,
              o.kind, o.design_id AS designId, o.quantity, o.total_amount AS totalAmount,
              o.offer_amount AS offerAmount, o.offer_status AS offerStatus,
              o.customer_approved_at AS customerApprovedAt, o.payment_status AS paymentStatus,
              o.created_at AS createdAt, o.updated_at AS updatedAt,
              pp.file_name AS proofFileName, pp.status AS proofStatus,
              pp.review_note AS reviewNote, pp.reviewed_at AS reviewedAt,
              od.intake_snapshot AS intakeSnapshot, od.estimate_snapshot AS estimateSnapshot,
              od.work_config AS workConfig
       FROM orders o
       LEFT JOIN payment_proofs pp ON pp.order_id = o.id AND pp.status = 'submitted'
       LEFT JOIN order_details od ON od.order_id = o.id
       WHERE o.order_code = ? AND o.access_token_hash = ? LIMIT 1`,
      [orderCode.toUpperCase(), accessTokenHash]
    )

    if (!rows.length) {
      return res.status(404).json({ error: 'Order tidak ditemukan' })
    }

    res.json({ data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Order belum dapat dimuat' })
  }
})

// Public: submit payment proof
router.post('/orders/:orderCode/payment-proof', upload.single('proof'), async (req, res) => {
  try {
    const { orderCode } = req.params
    const accessTokenHash = getOrderAccessTokenHash(req)

    if (!accessTokenHash) {
      return res.status(401).json({ error: 'Token akses order diperlukan.' })
    }

    if (!req.file) {
      return res.status(400).json({ error: 'File bukti pembayaran wajib diunggah.' })
    }

    // Verify order exists
    const orderRows = await query(
      `SELECT id, offer_status, customer_approved_at, total_amount FROM orders WHERE order_code = ? AND access_token_hash = ? LIMIT 1`,
      [orderCode.toUpperCase(), accessTokenHash]
    )

    if (!orderRows.length) {
      return res.status(404).json({ error: 'Order tidak ditemukan' })
    }

    const order = orderRows[0]
    const isConsultation = Number(order.total_amount) === 0

    // Konsultasi: tolak bukti jika penawaran belum disetujui pelanggan
    if (isConsultation && (order.offer_status !== 'approved' || !order.customer_approved_at)) {
      return res.status(403).json({
        error: 'Penawaran harga belum disetujui. Pembayaran hanya dapat dilakukan setelah admin membuat penawaran dan pelanggan menyetujuinya.',
      })
    }

    const orderId = order.id
    const proofId = uuidv4()

    // Upload via storage adapter (local disk for dev, R2/S3 for production)
    const uploaded = await storageAdapter.upload(orderId, {
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      buffer: req.file.buffer,
    })

    await query(
      `INSERT INTO payment_proofs (id, order_id, order_code, file_name, content_type,
                size_bytes, storage_path, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [proofId, orderId, orderCode.toUpperCase(), uploaded.fileName,
       uploaded.contentType, uploaded.sizeBytes, uploaded.storagePath]
    )

    await query(
      `UPDATE orders SET payment_status = 'proof_submitted', updated_at = CURRENT_TIMESTAMP
       WHERE order_code = ?`,
      [orderCode.toUpperCase()]
    )

    res.json({
      data: {
        id: proofId,
        orderId,
        status: 'proof_submitted',
        fileName: uploaded.fileName,
        sizeBytes: uploaded.sizeBytes,
        storagePath: uploaded.storagePath,
        publicUrl: uploaded.publicUrl,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Bukti pembayaran belum dapat dikirim' })
  }
})

// Public: customer approves consultation offer (enables full payment)
router.post('/orders/:orderCode/approve-offer', async (req, res) => {
  try {
    const { orderCode } = req.params
    const accessTokenHash = getOrderAccessTokenHash(req)
    if (!accessTokenHash) return res.status(401).json({ error: 'Token akses order diperlukan.' })

    const rows = await query(
      `SELECT id, offer_status, customer_approved_at, total_amount FROM orders WHERE order_code = ? AND access_token_hash = ? LIMIT 1`,
      [orderCode.toUpperCase(), accessTokenHash]
    )

    if (!rows.length) {
      return res.status(404).json({ error: 'Order tidak ditemukan' })
    }

    const order = rows[0]
    const isConsultation = Number(order.total_amount) === 0

    if (!isConsultation) {
      return res.status(400).json({ error: 'Hanya order konsultasi yang memerlukan persetujuan penawaran.' })
    }

    if (order.offer_status !== 'approved') {
      return res.status(400).json({ error: 'Penawaran belum disetujui admin. Pelanggan hanya dapat menyetujui penawaran yang telah dibuat admin.' })
    }

    if (order.customer_approved_at) {
      return res.status(400).json({ error: 'Pelanggan sudah menyetujui penawaran sebelumnya.' })
    }

    await query(
      `UPDATE orders SET customer_approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE order_code = ?`,
      [orderCode.toUpperCase()]
    )

    res.json({
      data: {
        orderCode: orderCode.toUpperCase(),
        customerApprovedAt: new Date().toISOString(),
        message: 'Penawaran disetujui. Silakan transfer lunas penuh dan unggah bukti transfer.',
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Persetujuan penawaran belum dapat diproses' })
  }
})

// Admin: create or update consultation offer (amount + status)
router.post('/admin/orders/:orderCode/offer', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { orderCode } = req.params
    const { offerAmount, offerStatus, reviewNote } = req.body

    const orderRows = await query(
      `SELECT id, total_amount, offer_status FROM orders WHERE order_code = ? LIMIT 1`,
      [orderCode.toUpperCase()]
    )

    if (!orderRows.length) {
      return res.status(404).json({ error: 'Order tidak ditemukan' })
    }

    const order = orderRows[0]
    const isConsultation = Number(order.total_amount) === 0

    if (!isConsultation) {
      return res.status(400).json({ error: 'Hanya order konsultasi yang dapat menerima penawaran harga.' })
    }

    if (!offerStatus || !['pending', 'approved', 'rejected'].includes(offerStatus)) {
      return res.status(400).json({ error: 'offerStatus wajib diisi: pending, approved, atau rejected.' })
    }

    const offerAmountVal = offerAmount !== undefined ? Number(offerAmount) : null
    if (offerStatus === 'approved' && (!offerAmountVal || offerAmountVal <= 0)) {
      return res.status(400).json({ error: 'offerAmount wajib lebih dari 0 bila offerStatus approved.' })
    }

    await query(
      `UPDATE orders SET offer_amount = ?, offer_status = ?, updated_at = CURRENT_TIMESTAMP
       WHERE order_code = ?`,
      [offerAmountVal, offerStatus, orderCode.toUpperCase()]
    )

    res.json({
      data: {
        orderCode: orderCode.toUpperCase(),
        offerAmount: offerAmountVal,
        offerStatus,
        reviewNote: reviewNote || null,
        updatedBy: req.user?.id || null,
        message: offerStatus === 'approved'
          ? 'Penawaran harga dibuat. Tunggu persetujuan pelanggan sebelum pembayaran.'
          : offerStatus === 'rejected'
          ? 'Penawaran harga ditolak.'
          : 'Penawaran harga ditetapkan menunggu persetujuan admin.',
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Penawaran harga belum dapat dibuat' })
  }
})

// Public: invitation designs
router.get('/invitation-designs', async (req, res) => {
  try {
    const { productId } = req.query
    const rows = await query(
      `SELECT id, product_id AS productId, kind, name, template_key AS templateKey,
              shape_label AS shapeLabel, package_label AS packageLabel,
              price_amount AS priceAmount, revision_limit AS revisionLimit,
              extra_revision_price AS extraRevisionPrice,
              design_workdays AS designWorkdays, requires_photo AS requiresPhoto,
              requires_rsvp_contact AS requiresRsvpContact, min_qty AS minQty,
              order_multiple AS orderMultiple, is_published AS isPublished,
              preview_note AS previewNote
       FROM invitation_designs
       WHERE product_id = ? AND is_published = TRUE
       ORDER BY created_at ASC`,
      [productId]
    )
    res.json({ data: rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Desain undangan belum dapat dimuat' })
  }
})

// Public: public invitation by slug
router.get('/public-invitations/:slug', async (req, res) => {
  try {
    const rows = await query(
      `SELECT slug, content FROM invitation_publications
       WHERE slug = ? AND is_published = TRUE LIMIT 1`,
      [req.params.slug]
    )
    if (!rows.length) {
      return res.status(404).json({ error: 'Undangan tidak ditemukan' })
    }
    res.json({ data: rows[0].content })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Undangan tidak dapat dimuat' })
  }
})

// Admin: list all orders
router.get('/admin/orders', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, payment_status, limit = 50, page = 1 } = req.query
    const pageNum = Math.max(parseInt(page, 10) || 1, 1)
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100)
    const offset = (pageNum - 1) * limitNum

    let sql = `
      SELECT o.id, o.order_code AS orderCode, o.product_id AS productId,
             o.payment_method AS paymentMethod, o.customer_name AS customerName,
             o.customer_email AS customerEmail, o.customer_whatsapp AS customerWhatsapp, o.website,
             o.kind, o.design_id AS designId, o.quantity, o.total_amount AS totalAmount,
             o.offer_amount AS offerAmount, o.offer_status AS offerStatus,
             o.customer_approved_at AS customerApprovedAt, o.payment_status AS paymentStatus,
             o.created_at AS createdAt, o.updated_at AS updatedAt,
             p.name AS productName, p.slug AS productSlug,
             pp.file_name AS proofFileName, pp.status AS proofStatus,
             pp.review_note AS reviewNote, pp.reviewed_at AS reviewedAt
      FROM orders o
      LEFT JOIN products p ON o.product_id = p.id
      LEFT JOIN payment_proofs pp ON pp.order_id = o.id AND pp.status = 'submitted'
      WHERE 1=1
    `
    const params = []

    if (status) {
      sql += ` AND o.payment_status = ?`
      params.push(status)
    }

    sql += ` ORDER BY o.created_at DESC LIMIT ? OFFSET ?`
    params.push(limitNum, offset)

    const rows = await query(sql, params)
    res.json({ data: rows, meta: { page: pageNum, limit: limitNum } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Daftar order admin belum dapat dimuat' })
  }
})

// Admin: get order detail by code
router.get('/admin/orders/:orderCode', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { orderCode } = req.params
    const rows = await query(
      `SELECT o.id, o.order_code AS orderCode, o.product_id AS productId,
              o.payment_method AS paymentMethod, o.customer_name AS customerName,
              o.customer_email AS customerEmail, o.customer_whatsapp AS customerWhatsapp, o.website,
              o.kind, o.design_id AS designId, o.quantity, o.total_amount AS totalAmount,
              o.offer_amount AS offerAmount, o.offer_status AS offerStatus,
              o.customer_approved_at AS customerApprovedAt, o.payment_status AS paymentStatus,
              o.created_at AS createdAt, o.updated_at AS updatedAt,
              p.name AS productName, p.slug AS productSlug,
              pp.id AS proofId, pp.file_name AS proofFileName,
              pp.content_type AS proofContentType, pp.size_bytes AS proofSizeBytes,
              pp.storage_path AS proofStoragePath, pp.status AS proofStatus,
              pp.review_note AS reviewNote, pp.reviewed_by AS reviewedBy,
              pp.reviewed_at AS reviewedAt, pp.created_at AS proofCreatedAt,
              od.intake_snapshot AS intakeSnapshot, od.estimate_snapshot AS estimateSnapshot,
              od.work_config AS workConfig
       FROM orders o
       LEFT JOIN products p ON o.product_id = p.id
       LEFT JOIN payment_proofs pp ON pp.order_id = o.id
       LEFT JOIN order_details od ON od.order_id = o.id
       WHERE o.order_code = ? LIMIT 1`,
      [orderCode.toUpperCase()]
    )

    if (!rows.length) {
      return res.status(404).json({ error: 'Order tidak ditemukan' })
    }

    res.json({ data: rows[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Detail order admin belum dapat dimuat' })
  }
})

// Admin: verify or reject payment proof (orderCode-based, PATCH)
router.patch('/admin/orders/:orderCode/payment-proof', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { orderCode } = req.params
    const { action, reviewNote } = req.body

    if (!action || !['verify', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Aksi wajib diisi: verify atau reject' })
    }

    const orderRows = await query(
      `SELECT id, payment_status FROM orders WHERE order_code = ? LIMIT 1`,
      [orderCode.toUpperCase()]
    )

    if (!orderRows.length) {
      return res.status(404).json({ error: 'Order tidak ditemukan' })
    }

    const order = orderRows[0]
    if (order.payment_status === 'verified') {
      return res.status(400).json({ error: 'Pembayaran sudah terverifikasi' })
    }

    const proofRows = await query(
      `SELECT id FROM payment_proofs WHERE order_id = ? AND status = 'submitted' ORDER BY created_at DESC LIMIT 1`,
      [order.id]
    )

    if (!proofRows.length) {
      return res.status(400).json({ error: 'Bukti pembayaran belum diunggah' })
    }

    const proofId = proofRows[0].id
    const newStatus = action === 'verify' ? 'verified' : 'rejected'

    await query(
      `UPDATE payment_proofs SET status = ?, review_note = ?, reviewed_by = ?,
                reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [newStatus, reviewNote || null, req.user?.id || null, proofId]
    )

    await query(
      `UPDATE orders SET payment_status = ?, updated_at = CURRENT_TIMESTAMP
       WHERE order_code = ?`,
      [newStatus, orderCode.toUpperCase()]
    )

    res.json({
      data: {
        orderCode: orderCode.toUpperCase(),
        paymentStatus: newStatus,
        proofStatus: newStatus,
        verifiedBy: req.user?.id || null,
        reviewedAt: new Date().toISOString(),
        reviewNote: reviewNote || null,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Verifikasi bukti pembayaran belum dapat diproses' })
  }
})

// Admin: verify or reject payment proof (orderId-based, POST /review alias for frontend)
router.post('/admin/orders/:orderId/review', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { orderId } = req.params
    const { decision, note } = req.body

    if (!decision || !['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ error: 'Keputusan wajib diisi: approve atau reject' })
    }

    if (decision === 'reject' && (!note || !note.trim())) {
      return res.status(400).json({ error: 'Penolakan wajib disertai catatan untuk pelanggan.' })
    }

    const orderRows = await query(
      `SELECT id, order_code, payment_status FROM orders WHERE id = ? LIMIT 1`,
      [orderId]
    )

    if (!orderRows.length) {
      return res.status(404).json({ error: 'Order tidak ditemukan' })
    }

    const order = orderRows[0]
    if (order.payment_status === 'verified') {
      return res.status(400).json({ error: 'Pembayaran sudah terverifikasi' })
    }

    const proofRows = await query(
      `SELECT id FROM payment_proofs WHERE order_id = ? AND status = 'submitted' ORDER BY created_at DESC LIMIT 1`,
      [order.id]
    )

    if (!proofRows.length) {
      return res.status(400).json({ error: 'Bukti pembayaran belum diunggah' })
    }

    const proofId = proofRows[0].id
    const newStatus = decision === 'approve' ? 'verified' : 'rejected'

    await query(
      `UPDATE payment_proofs SET status = ?, review_note = ?, reviewed_by = ?,
                reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [newStatus, note || null, req.user?.id || null, proofId]
    )

    await query(
      `UPDATE orders SET payment_status = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [newStatus, order.id]
    )

    res.json({
      data: {
        orderId: order.id,
        orderCode: order.order_code,
        paymentStatus: newStatus,
        proofStatus: newStatus,
        verifiedBy: req.user?.id || null,
        reviewedAt: new Date().toISOString(),
        reviewNote: note || null,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Verifikasi bukti pembayaran belum dapat diproses' })
  }
})

// Admin: get payment proof file (signed URL for R2, direct for local)
router.get('/admin/payment-proofs/:proofId/file', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { proofId } = req.params

    const rows = await query(
      `SELECT pp.id, pp.order_id, pp.file_name, pp.content_type, pp.storage_path, pp.status
       FROM payment_proofs pp
       WHERE pp.id = ? LIMIT 1`,
      [proofId]
    )

    if (!rows.length) {
      return res.status(404).json({ error: 'Bukti pembayaran tidak ditemukan' })
    }

    const proof = rows[0]

    if (process.env.STORAGE_PROVIDER === 'r2' && storageAdapter instanceof R2Storage) {
      const signedUrl = storageAdapter.generatePresignedGetUrl(proof.storage_path, 3600)
      return res.redirect(302, signedUrl)
    }

    // Local disk: stream file directly
    const filePath = proof.storage_path
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File bukti tidak ditemukan pada disk.' })
    }

    res.setHeader('Content-Type', proof.content_type || 'application/octet-stream')
    res.setHeader('Content-Disposition', `inline; filename="${proof.file_name}"`)
    fs.createReadStream(filePath).pipe(res)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Akses file bukti gagal.' })
  }
})

export default router

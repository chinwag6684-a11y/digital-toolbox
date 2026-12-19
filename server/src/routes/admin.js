import { Router } from 'express'
import { query, getConnection } from '../db.js'
import { v4 as uuidv4 } from 'uuid'
import { authenticateToken, requireAdmin } from '../middleware/auth.js'

const router = Router()

const PAYMENT_METHODS = new Set(['dana', 'ovo', 'qris'])

// Admin: manage real manual-transfer instructions. No payment destination is seeded in production.
router.get('/payment-instructions', authenticateToken, requireAdmin, async (_req, res) => {
  try {
    const rows = await query(
      `SELECT method, account_label AS accountLabel, account_detail AS accountDetail,
              instructions, is_active AS isActive, updated_at AS updatedAt
       FROM payment_instructions
       ORDER BY method ASC, updated_at DESC`
    )
    const latestByMethod = new Map()
    for (const row of rows) {
      if (!latestByMethod.has(row.method)) latestByMethod.set(row.method, row)
    }
    res.json({ data: Array.from(latestByMethod.values()) })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Instruksi pembayaran admin belum dapat dimuat' })
  }
})

router.put('/payment-instructions/:method', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const method = String(req.params.method || '').toLowerCase()
    const { accountLabel, accountDetail, instructions, isActive } = req.body
    if (!PAYMENT_METHODS.has(method)) {
      return res.status(400).json({ error: 'Metode pembayaran tidak didukung.' })
    }
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ error: 'Status aktif wajib dipilih.' })
    }

    const label = String(accountLabel || '').trim()
    const detail = String(accountDetail || '').trim()
    const instructionText = String(instructions || '').trim()
    if (isActive && (!label || !detail || !instructionText)) {
      return res.status(400).json({ error: 'Label, detail akun, dan instruksi wajib diisi sebelum metode diaktifkan.' })
    }
    if (label.length > 255 || detail.length > 255 || instructionText.length > 5000) {
      return res.status(400).json({ error: 'Panjang data instruksi pembayaran melebihi batas.' })
    }

    const existing = await query(
      `SELECT id FROM payment_instructions WHERE method = ? ORDER BY updated_at DESC`,
      [method]
    )
    if (existing.length > 0) {
      await query(
        `UPDATE payment_instructions SET account_label = ?, account_detail = ?, instructions = ?,
                is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE method = ?`,
        [label, detail, instructionText, isActive ? 1 : 0, method]
      )
    } else {
      await query(
        `INSERT INTO payment_instructions (id, method, account_label, account_detail, instructions, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [uuidv4(), method, label, detail, instructionText, isActive ? 1 : 0]
      )
    }

    const saved = await query(
      `SELECT method, account_label AS accountLabel, account_detail AS accountDetail,
              instructions, is_active AS isActive, updated_at AS updatedAt
       FROM payment_instructions WHERE method = ? ORDER BY updated_at DESC LIMIT 1`,
      [method]
    )
    res.json({ data: saved[0] })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Instruksi pembayaran belum dapat disimpan' })
  }
})

// Admin: list all products (all statuses)
router.get('/products', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const rows = await query(
      `SELECT p.id, p.name, p.slug, p.short_description, p.description,
              p.product_type, p.target_industries, p.featured,
              p.ebook_details, p.undangan_desain_details, p.website_details,
              p.sales_model, p.fulfillment_type, p.sku, p.published_at,
              p.status, p.category_id,
              c.name AS category_name, c.slug AS category_slug,
              pp.id AS plan_id, pp.name AS plan_name, pp.billing_type,
              pp.price_amount, pp.currency_code, pp.features, pp.is_active AS plan_is_active
       FROM products p
       INNER JOIN categories c ON p.category_id = c.id
       LEFT JOIN product_plans pp ON pp.product_id = p.id
       ORDER BY p.updated_at DESC`
    )

    const productMap = new Map()
    for (const row of rows) {
      if (!productMap.has(row.id)) {
        productMap.set(row.id, {
          id: row.id,
          name: row.name,
          slug: row.slug,
          shortDescription: row.short_description,
          longDescription: row.description,
          productType: row.product_type,
          targetIndustries: row.target_industries ? JSON.parse(row.target_industries) : [],
          featured: row.featured === 1 || row.featured === true,
          ebookDetails: row.ebook_details ? JSON.parse(row.ebook_details) : null,
          undanganDesainDetails: row.undangan_desain_details ? JSON.parse(row.undangan_desain_details) : null,
          websiteDetails: row.website_details ? JSON.parse(row.website_details) : null,
          salesModel: row.sales_model,
          fulfillmentType: row.fulfillment_type,
          sku: row.sku,
          publishedAt: row.published_at,
          status: row.status,
          category: row.category_slug,
          categoryName: row.category_name,
          plans: [],
        })
      }
      const product = productMap.get(row.id)
      if (row.plan_id) {
        product.plans.push({
          id: row.plan_id,
          name: row.plan_name,
          billingType: row.billing_type,
          priceAmount: row.price_amount ? Number(row.price_amount) : null,
          currencyCode: row.currency_code || 'IDR',
          features: row.features ? JSON.parse(row.features) : [],
          isActive: row.plan_is_active === 1 || row.plan_is_active === true,
        })
      }
    }

    const products = Array.from(productMap.values()).map((p) => ({
      ...p,
      price: p.plans.filter((pl) => pl.priceAmount !== null).length > 0
        ? Math.min(...p.plans.filter((pl) => pl.priceAmount !== null).map((pl) => pl.priceAmount))
        : 0,
      priceLabel: 'Lihat detail',
      image: '📦',
      isActive: p.status === 'published',
      requiresConsultation: p.plans.some((pl) => pl.billingType === 'custom_quote'),
      orderFlow: 'analysis-consultation',
    }))

    res.json({ data: products })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Daftar produk admin belum dapat dimuat' })
  }
})

// Admin: set product status
router.patch('/products/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const { isActive } = req.body
    const status = isActive ? 'published' : 'draft'

    await query(`UPDATE products SET status = ? WHERE id = ?`, [status, id])

    res.json({ data: { id, status, isActive: status === 'published' } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Status produk belum bisa disimpan' })
  }
})

// Admin: create product
router.post('/products', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const {
      name, slug, categoryValue, productType, shortDescription, description,
      status, featured, salesModel, fulfillmentType, sku, targetIndustries,
      plans, ebookDetails, undanganDesainDetails, websiteDetails,
    } = req.body

    const productId = uuidv4()
    await query(
      `INSERT INTO products (id, name, slug, category_id, product_type, sales_model,
                fulfillment_type, sku, short_description, description, status, featured,
                ebook_details, undangan_desain_details, website_details, target_industries)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId, name.trim(), slug.trim(), categoryValue,
        productType, salesModel || null, fulfillmentType || null, sku?.trim() || null,
        shortDescription.trim(), description.trim(), status, featured ? 1 : 0,
        ebookDetails ? JSON.stringify(ebookDetails) : null,
        undanganDesainDetails ? JSON.stringify(undanganDesainDetails) : null,
        websiteDetails ? JSON.stringify(websiteDetails) : null,
        JSON.stringify(targetIndustries || []),
      ]
    )

    if (plans && plans.length > 0) {
      for (const plan of plans) {
        await query(
          `INSERT INTO product_plans (id, product_id, name, billing_type, price_amount, currency_code, features, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
          [uuidv4(), productId, plan.name.trim(), plan.billingType,
           plan.billingType === 'custom_quote' ? null : plan.priceAmount, 'IDR',
           JSON.stringify(plan.features || []), true]
        )
      }
    }

    res.json({ data: { id: productId } })
  } catch (err) {
    console.error(err)
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: 'Slug sudah dipakai produk lain' })
    } else {
      res.status(500).json({ error: 'Produk belum bisa dibuat' })
    }
  }
})

// Admin: update product
router.put('/products/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const {
      name, slug, categoryValue, productType, shortDescription, description,
      status, featured, salesModel, fulfillmentType, sku, targetIndustries,
      plans, ebookDetails, undanganDesainDetails, websiteDetails,
    } = req.body

    await query(
      `UPDATE products SET name = ?, slug = ?, category_id = ?, product_type = ?,
                sales_model = ?, fulfillment_type = ?, sku = ?,
                short_description = ?, description = ?, status = ?, featured = ?,
                ebook_details = ?, undangan_desain_details = ?, website_details = ?,
                target_industries = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        name.trim(), slug.trim(), categoryValue, productType,
        salesModel || null, fulfillmentType || null, sku?.trim() || null,
        shortDescription.trim(), description.trim(), status, featured ? 1 : 0,
        ebookDetails ? JSON.stringify(ebookDetails) : null,
        undanganDesainDetails ? JSON.stringify(undanganDesainDetails) : null,
        websiteDetails ? JSON.stringify(websiteDetails) : null,
        JSON.stringify(targetIndustries || []), id,
      ]
    )

    await query(`DELETE FROM product_plans WHERE product_id = ?`, [id])

    if (plans && plans.length > 0) {
      for (const plan of plans) {
        await query(
          `INSERT INTO product_plans (id, product_id, name, billing_type, price_amount, currency_code, features, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
          [uuidv4(), id, plan.name.trim(), plan.billingType,
           plan.billingType === 'custom_quote' ? null : plan.priceAmount, 'IDR',
           JSON.stringify(plan.features || []), true]
        )
      }
    }

    res.json({ data: { id } })
  } catch (err) {
    console.error(err)
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: 'Slug sudah dipakai produk lain' })
    } else {
      res.status(500).json({ error: 'Produk belum bisa disimpan' })
    }
  }
})

// Admin: list categories
router.get('/categories', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const rows = await query(
      `SELECT id, name, slug, description, is_active, sort_order
       FROM categories
       ORDER BY sort_order ASC, name ASC`
    )
    const categories = rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      isActive: row.is_active === 1 || row.is_active === true,
      sortOrder: row.sort_order,
    }))
    res.json({ data: categories })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Kategori admin belum dapat dimuat' })
  }
})

// Admin: create category
router.post('/categories', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, slug, description, sortOrder } = req.body
    const id = uuidv4()
    await query(
      `INSERT INTO categories (id, name, slug, description, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, TRUE)`,
      [id, name.trim(), slug.trim(), description || null, sortOrder || 0]
    )
    res.json({
      data: { id, name: name.trim(), slug: slug.trim(), description: description || null, isActive: true, sortOrder: sortOrder || 0 },
    })
  } catch (err) {
    console.error(err)
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: 'Slug kategori sudah dipakai' })
    } else {
      res.status(500).json({ error: 'Kategori belum bisa dibuat' })
    }
  }
})

// Admin: set category active
router.patch('/categories/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const { isActive } = req.body
    await query(`UPDATE categories SET is_active = ? WHERE id = ?`, [isActive ? 1 : 0, id])
    res.json({ data: { id, isActive } })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Status kategori belum bisa disimpan' })
  }
})

export default router

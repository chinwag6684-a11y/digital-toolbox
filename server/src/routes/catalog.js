import { Router } from 'express'
import { query } from '../db.js'
import { v4 as uuidv4 } from 'uuid'

const router = Router()

// Public: list active categories
router.get('/categories', async (req, res) => {
  try {
    const rows = await query(
      `SELECT id, name, slug, is_active, sort_order
       FROM categories
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, name ASC`
    )

    const categories = [
      { id: 'all', name: 'Semua', icon: '📦', count: 0 },
      ...rows.map((row) => ({
        id: row.slug,
        name: row.name,
        icon: getCategoryIcon(row.slug),
        count: 0,
      })),
    ]

    res.json({ data: categories })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Kategori belum dapat dimuat' })
  }
})

function getCategoryIcon(slug) {
  const icons = {
    ebook: '📘',
    'undangan-desain': '💌',
    website: '🌐',
    aplikasi: '📱',
    'presentasi-slide': '📊',
    'ai-applications': '🧠',
    'prompt-ai-tools': '🤖',
    'ai-automation': '⚡',
    'umkm-support': '🏪',
    'dokumen-legalitas': '📋',
    'identitas-mockup': '🎨',
    'konten-medsos': '📣',
    'analisis-strategi': '📈',
    'google-bisnis-maps': '📍',
    all: '📦',
  }
  return icons[slug] || '📦'
}

// Public: list products with optional category/search filter
router.get('/products', async (req, res) => {
  try {
    const { category, search, page = 1, limit = 50 } = req.query
    const pageNum = Math.max(parseInt(page, 10) || 1, 1)
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100)
    const offset = (pageNum - 1) * limitNum

    let sql = `
      SELECT p.id, p.name, p.slug, p.short_description, p.description,
             p.product_type, p.target_industries, p.featured,
             p.ebook_details, p.undangan_desain_details, p.website_details,
             p.sales_model, p.fulfillment_type, p.sku, p.published_at,
             p.status, p.category_id,
             c.id AS category_id_join, c.name AS category_name, c.slug AS category_slug,
             pp.id AS plan_id, pp.name AS plan_name, pp.billing_type,
             pp.price_amount, pp.currency_code, pp.features, pp.is_active AS plan_is_active
      FROM products p
      INNER JOIN categories c ON p.category_id = c.id
      LEFT JOIN product_plans pp ON pp.product_id = p.id AND pp.is_active = TRUE
      WHERE p.status = 'published' AND c.is_active = TRUE
    `
    const params = []

    if (category && category !== 'all') {
      sql += ` AND c.slug = ?`
      params.push(category)
    }

    if (search) {
      sql += ` AND (p.name LIKE ? OR p.short_description LIKE ? OR p.description LIKE ?)`
      const like = `%${search}%`
      params.push(like, like, like)
    }

    sql += ` ORDER BY p.featured DESC, p.published_at DESC, p.name ASC`
    sql += ` LIMIT ? OFFSET ?`
    params.push(limitNum, offset)

    const rows = await query(sql, params)

    // Group by product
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
          categoryId: row.category_id_join,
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

    const products = Array.from(productMap.values()).map((p) => {
      const priced = p.plans.filter((pl) => pl.billingType !== 'custom_quote' && pl.priceAmount !== null)
      const lowestPrice = priced.length > 0 ? Math.min(...priced.map((pl) => pl.priceAmount)) : 0
      const hasCustomQuote = p.plans.some((pl) => pl.billingType === 'custom_quote')
      const priceLabel = priced.length > 0
        ? `Mulai ${formatRupiah(lowestPrice)}`
        : hasCustomQuote ? 'Konsultasi harga' : 'Hubungi kami'

      return {
        ...p,
        price: lowestPrice,
        priceLabel,
        image: getCategoryIcon(p.category),
        isDemo: false,
        isActive: p.status === 'published',
        status: p.status,
        requiresConsultation: hasCustomQuote,
        orderFlow: toOrderFlow(p.productType),
        targetAudience: p.targetIndustries.length > 0 ? `Industri: ${p.targetIndustries.join(', ')}` : 'Bisnis yang membutuhkan solusi ini',
        deliverables: [],
        estimatedDays: 0,
        estimatedText: 'Sesuai kesepakatan',
        requirements: [],
        revisionPolicy: 'Kebijakan revisi disepakati saat konsultasi.',
        deliveryMethod: 'Detail penyerahan disepakati saat konsultasi.',
        tags: p.targetIndustries,
        productKind: normalizeProductKind(p.productType),
        salesModel: p.sales_model,
        fulfillmentType: p.fulfillment_type,
        sku: p.sku,
        templateKey: null,
        templateVersion: null,
        formTemplateKey: null,
        formTemplateVersion: null,
      }
    })

    const searchTerm = (search || '').trim().toLowerCase()
    const filtered = searchTerm
      ? products.filter((p) =>
          p.name.toLowerCase().includes(searchTerm) ||
          p.shortDescription.toLowerCase().includes(searchTerm) ||
          p.longDescription.toLowerCase().includes(searchTerm) ||
          p.tags.some((t) => t.toLowerCase().includes(searchTerm))
        )
      : products

    res.json({
      data: filtered,
      meta: { page: pageNum, limit: limitNum, total: filtered.length, totalPages: Math.ceil(filtered.length / limitNum), hasNext: pageNum * limitNum < filtered.length, hasPrev: pageNum > 1 },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Katalog belum dapat dimuat' })
  }
})

function toOrderFlow(productType) {
  switch (productType) {
    case 'template':
    case 'digital':
    case 'physical':
      return 'instant-download'
    case 'service':
    case 'professional':
      return 'analysis-consultation'
    default:
      return 'website-app-automation'
  }
}

function normalizeProductKind(value) {
  const kinds = ['physical', 'digital', 'service', 'professional', 'subscription', 'hybrid']
  const map = { saas: 'subscription', web_app: 'digital', template: 'digital' }
  if (map[value]) return map[value]
  return kinds.includes(value) ? value : undefined
}

function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount)
}

// Public: get single product by slug
router.get('/products/:slug', async (req, res) => {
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
       LEFT JOIN product_plans pp ON pp.product_id = p.id AND pp.is_active = TRUE
       WHERE p.slug = ? AND p.status = 'published' AND c.is_active = TRUE`,
      [req.params.slug]
    )

    if (!rows.length) {
      return res.status(404).json({ error: 'Produk tidak ditemukan' })
    }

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

    const product = productMap.get(rows[0].id)
    const priced = product.plans.filter((pl) => pl.billingType !== 'custom_quote' && pl.priceAmount !== null)
    const lowestPrice = priced.length > 0 ? Math.min(...priced.map((pl) => pl.priceAmount)) : 0
    const hasCustomQuote = product.plans.some((pl) => pl.billingType === 'custom_quote')

    res.json({
      data: {
        ...product,
        price: lowestPrice,
        priceLabel: priced.length > 0 ? `Mulai ${formatRupiah(lowestPrice)}` : hasCustomQuote ? 'Konsultasi harga' : 'Hubungi kami',
        image: getCategoryIcon(product.category),
        isDemo: false,
        isActive: product.status === 'published',
        status: product.status,
        requiresConsultation: hasCustomQuote,
        orderFlow: toOrderFlow(product.productType),
        targetAudience: product.targetIndustries.length > 0 ? `Industri: ${product.targetIndustries.join(', ')}` : 'Bisnis yang membutuhkan solusi ini',
        deliverables: [],
        estimatedDays: 0,
        estimatedText: 'Sesuai kesepakatan',
        requirements: [],
        revisionPolicy: 'Kebijakan revisi disepakati saat konsultasi.',
        deliveryMethod: 'Detail penyerahan disepakati saat konsultasi.',
        tags: product.targetIndustries,
        productKind: normalizeProductKind(product.productType),
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Detail produk belum dapat dimuat' })
  }
})

export default router

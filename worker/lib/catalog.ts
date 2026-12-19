import {
  CATEGORIES,
  PRODUCTS,
  formatRupiah,
  getCategoryLabel,
  getProductPriceLabel,
  getProductSlug,
  type ProductCategory,
} from '../../src/data/products'
import { json, notFound } from './http'

function isActiveProduct(product: (typeof PRODUCTS)[number]): boolean {
  return product.isActive !== false
}

function parsePositiveInt(value: string | null, fallback: number, max: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  if (!Number.isFinite(parsed) || parsed < 1) return fallback
  return Math.min(parsed, max)
}

function paginate<T>(items: T[], url: URL, defaultLimit = 12) {
  const page = parsePositiveInt(url.searchParams.get('page'), 1, 10_000)
  const limit = parsePositiveInt(url.searchParams.get('limit'), defaultLimit, 100)
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const start = (page - 1) * limit
  return {
    data: items.slice(start, start + limit),
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  }
}

export function filterProducts(url: URL, forcedCategory?: string): ReturnType<typeof paginate> {
  const categoryParam = forcedCategory ?? url.searchParams.get('category') ?? 'all'
  const search = (url.searchParams.get('search') ?? '').trim().toLowerCase()
  let products = PRODUCTS.filter(isActiveProduct)
  if (categoryParam && categoryParam !== 'all') {
    products = products.filter((p) => p.category === categoryParam)
  }
  if (search) {
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.shortDescription.toLowerCase().includes(search) ||
        p.longDescription.toLowerCase().includes(search) ||
        p.tags.some((tag) => tag.toLowerCase().includes(search)),
    )
  }
  return paginate(products, url)
}

export function handleCategories(): Response {
  const data = CATEGORIES.filter((cat) => cat.id !== 'all').map((cat) => ({
    ...cat,
    count: PRODUCTS.filter((p) => isActiveProduct(p) && p.category === cat.id).length,
  }))
  return json({ data })
}

export function handleProducts(url: URL): Response {
  return json(filterProducts(url))
}

export function handleProduct(identifier: string): Response {
  const decoded = decodeURIComponent(identifier)
  const product = PRODUCTS.find((p) => isActiveProduct(p) && (p.id === decoded || getProductSlug(p) === decoded))
  if (!product) return notFound('Produk tidak ditemukan.')
  return json({ data: product })
}

export function handleCategoryProducts(categoryId: string, url: URL): Response {
  const valid = CATEGORIES.some((cat) => cat.id === categoryId)
  if (!valid) return json({ data: [], meta: { page: 1, limit: 12, total: 0, totalPages: 1, hasNext: false, hasPrev: false } })
  return json(filterProducts(url, categoryId as ProductCategory))
}

/** Ringkasan katalog untuk system prompt AI chat (hanya data publik). */
export function buildCatalogSummary(): string {
  const active = PRODUCTS.filter(isActiveProduct)
  const byCategory = new Map<string, typeof active>()
  for (const product of active) {
    const list = byCategory.get(product.category) ?? []
    list.push(product)
    byCategory.set(product.category, list)
  }
  const lines: string[] = []
  for (const [category, items] of byCategory) {
    lines.push(`## ${getCategoryLabel(category as ProductCategory)} (${category})`)
    for (const product of items.slice(0, 30)) {
      const price = product.price > 0 ? formatRupiah(product.price) : getProductPriceLabel(product)
      lines.push(`- ${product.name} | ${price} | ${product.shortDescription}`)
    }
    if (items.length > 30) lines.push(`- ... dan ${items.length - 30} produk lain`)
  }
  return lines.join('\n')
}

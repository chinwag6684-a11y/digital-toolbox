import { http, HttpResponse } from 'msw'
import { PRODUCTS, CATEGORIES, type ProductCategory } from '../../data/products'

const API_BASE = '/api/v1'

function getProductsByCategory(category: ProductCategory) {
  if (category === 'all') return PRODUCTS.filter(p => p.isActive)
  return PRODUCTS.filter(p => p.isActive && p.category === category)
}

export const handlers = [
  http.get(`${API_BASE}/categories`, () => {
    return HttpResponse.json({
      data: CATEGORIES.filter(c => c.id !== 'all').map(cat => ({
        ...cat,
        count: PRODUCTS.filter(p => p.isActive && p.category === cat.id).length,
      })),
    })
  }),

  http.get(`${API_BASE}/products`, ({ request }) => {
    const url = new URL(request.url)
    const category = url.searchParams.get('category') as ProductCategory | null
    const search = url.searchParams.get('search')?.toLowerCase() || ''
    const page = parseInt(url.searchParams.get('page') || '1')
    const limit = parseInt(url.searchParams.get('limit') || '12')

    let products = getProductsByCategory(category || 'all')

    if (search) {
      products = products.filter(p =>
        p.name.toLowerCase().includes(search) ||
        p.shortDescription.toLowerCase().includes(search) ||
        p.longDescription.toLowerCase().includes(search) ||
        p.tags.some(t => t.toLowerCase().includes(search))
      )
    }

    const total = products.length
    const totalPages = Math.ceil(total / limit)
    const start = (page - 1) * limit
    const paginatedProducts = products.slice(start, start + limit)

    return HttpResponse.json({
      data: paginatedProducts,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    })
  }),

  http.get(`${API_BASE}/products/:id`, ({ params }) => {
    const product = PRODUCTS.find(p => p.id === params.id)
    if (!product || !product.isActive) {
      return HttpResponse.json({ error: 'Product not found' }, { status: 404 })
    }
    return HttpResponse.json({ data: product })
  }),

  http.get(`${API_BASE}/categories/:id/products`, ({ params, request }) => {
    const url = new URL(request.url)
    const page = parseInt(url.searchParams.get('page') || '1')
    const limit = parseInt(url.searchParams.get('limit') || '12')

    const products = getProductsByCategory(params.id as ProductCategory)
    const total = products.length
    const totalPages = Math.ceil(total / limit)
    const start = (page - 1) * limit
    const paginatedProducts = products.slice(start, start + limit)

    return HttpResponse.json({
      data: paginatedProducts,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    })
  }),

  // Handler untuk permintaan GET ke root `/` (mis. health check API) agar MSW
  // tidak mencetak peringatan "unhandled request" di konsol dev.
  http.get(`${API_BASE}/`, () => {
    return HttpResponse.json({ ok: true }, { status: 200 })
  }),
]
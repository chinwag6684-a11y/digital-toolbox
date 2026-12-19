import { http, HttpResponse } from 'msw'
import { PRODUCTS } from '../../data/products'
import { calculatePackageTotal } from '../../lib/pricing/pricing'

const API_BASE = '/api/v1'

interface DemoPackage {
  id: string
  name: string
  slug: string
  status: 'draft' | 'published' | 'archived'
  version: number
  components: Array<{ productId: string; qty: number; required: boolean }>
  addons: Array<{ productId: string; amount: number; required: boolean }>
  snapshot: unknown
}

function seedPackages(): DemoPackage[] {
  const ebook = PRODUCTS.find((p) => p.category === 'ebook')
  const website = PRODUCTS.find((p) => p.category === 'website')
  if (!ebook || !website) return []
  return [
    {
      id: 'paket-umkm',
      name: 'Paket UMKM Digital',
      slug: 'paket-umkm-digital',
      status: 'published',
      version: 1,
      components: [
        { productId: ebook.id, qty: 1, required: true },
        { productId: website.id, qty: 1, required: true },
      ],
      addons: [],
      snapshot: null,
    },
  ]
}

let packageStore: DemoPackage[] = seedPackages()

export function resetPackageMockStore(): void {
  packageStore = seedPackages()
}

function priceMap(): Map<string, number> {
  return new Map(PRODUCTS.filter((p) => p.isActive).map((p) => [p.id, p.price]))
}

function computeTotals(pkg: DemoPackage) {
  return calculatePackageTotal(
    pkg.components.map((c) => ({ productId: c.productId, qty: c.qty, required: c.required })),
    pkg.addons.map((a) => ({ productId: a.productId, amount: a.amount, required: a.required })),
    priceMap(),
  )
}

export const packageHandlers = [
  http.post(`${API_BASE}/admin/packages`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const slug = typeof body.slug === 'string' ? body.slug.trim() : ''
    if (!name || !slug) {
      return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Nama dan slug paket wajib diisi.' } }, { status: 400 })
    }
    const pkg: DemoPackage = {
      id: `paket-${slug}`,
      name,
      slug,
      status: 'draft',
      version: 0,
      components: [],
      addons: [],
      snapshot: null,
    }
    packageStore.push(pkg)
    return HttpResponse.json({ data: pkg }, { status: 201 })
  }),
  http.put(`${API_BASE}/admin/packages/:id/components`, async ({ params, request }) => {
    const pkg = packageStore.find((p) => p.id === String(params.id))
    if (!pkg) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Paket tidak ditemukan.' } }, { status: 404 })
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const items = Array.isArray(body.items) ? body.items : []
    const addons = Array.isArray(body.addons) ? body.addons : []
    const productsById = new Map(PRODUCTS.map((p) => [p.id, p]))
    for (const item of items as Array<Record<string, unknown>>) {
      const product = productsById.get(String(item.productId ?? item.product_id))
      if (!product || !product.isActive) {
        return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Komponen paket harus produk aktif.' } }, { status: 400 })
      }
    }
    pkg.components = (items as Array<Record<string, unknown>>).map((item) => ({
      productId: String(item.productId ?? item.product_id),
      qty: typeof item.qty === 'number' && item.qty >= 1 ? item.qty : 1,
      required: item.required !== false,
    }))
    pkg.addons = (addons as Array<Record<string, unknown>>).map((addon) => ({
      productId: String(addon.productId ?? addon.product_id),
      amount: typeof addon.amount === 'number' && addon.amount >= 0 ? addon.amount : 0,
      required: addon.required === true,
    }))
    pkg.status = 'draft'
    return HttpResponse.json({ data: pkg })
  }),
  http.get(`${API_BASE}/admin/packages`, () =>
    HttpResponse.json({
      data: packageStore.map((pkg) => {
        let totals: { normalTotal: number; selectedTotal: number } | null = null
        try { totals = computeTotals(pkg) } catch { totals = null }
        return { ...pkg, totals }
      }),
    }),
  ),
  http.post(`${API_BASE}/admin/packages/:id/publish`, ({ params }) => {
    const pkg = packageStore.find((p) => p.id === String(params.id))
    if (!pkg) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Paket tidak ditemukan.' } }, { status: 404 })
    }
    let totals: { normalTotal: number; selectedTotal: number }
    try {
      totals = computeTotals(pkg)
    } catch {
      return HttpResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Komponen paket belum tersedia atau belum aktif.' } },
        { status: 400 },
      )
    }
    pkg.version += 1
    pkg.status = 'published'
    pkg.snapshot = {
      version: pkg.version,
      components: pkg.components,
      addons: pkg.addons,
      normalTotal: totals.normalTotal,
      selectedTotal: totals.selectedTotal,
    }
    return HttpResponse.json({ data: pkg })
  }),
  http.get(`${API_BASE}/packages/:id/calculate`, ({ params }) => {
    const pkg = packageStore.find((p) => p.id === String(params.id) && p.status === 'published')
    if (!pkg) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Paket tidak tersedia.' } }, { status: 404 })
    }
    try {
      const totals = computeTotals(pkg)
      return HttpResponse.json({ data: { ...totals, version: pkg.version, snapshot: pkg.snapshot } })
    } catch {
      return HttpResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Harga komponen paket tidak tersedia.' } },
        { status: 400 },
      )
    }
  }),
]

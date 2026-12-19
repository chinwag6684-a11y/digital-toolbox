import { http, HttpResponse } from 'msw'
import { PRODUCTS } from '../../data/products'

const API_BASE = '/api/v1'

interface DemoVariantOption {
  id: string
  label: string
  code: string | null
  price_delta_amount: number | null
  is_active: boolean
}

interface DemoVariant {
  id: string
  product_id: string
  name: string
  selection_type: 'single' | 'multiple'
  required: boolean
  is_active: boolean
  options: DemoVariantOption[]
}

function seedVariants(): DemoVariant[] {
  const ebook = PRODUCTS.find((p) => p.category === 'ebook')
  if (!ebook) return []
  return [
    {
      id: 'var-format-1',
      product_id: ebook.id,
      name: 'Format berkas',
      selection_type: 'single',
      required: true,
      is_active: true,
      options: [
        { id: 'opt-pdf', label: 'PDF', code: 'pdf', price_delta_amount: 0, is_active: true },
        { id: 'opt-epub', label: 'EPUB', code: 'epub', price_delta_amount: 0, is_active: true },
      ],
    },
  ]
}

let variantStore: DemoVariant[] = seedVariants()

export function resetVariantMockStore(): void {
  variantStore = seedVariants()
}

export const variantHandlers = [
  http.get(`${API_BASE}/admin/products/:productId/variants`, ({ params }) =>
    HttpResponse.json({ data: variantStore.filter((v) => v.product_id === String(params.productId)) }),
  ),
  http.post(`${API_BASE}/admin/products/:productId/variants`, async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) {
      return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Nama variasi wajib diisi.' } }, { status: 400 })
    }
    const variant: DemoVariant = {
      id: `var-${Date.now()}`,
      product_id: String(params.productId),
      name,
      selection_type: body.selection_type === 'multiple' ? 'multiple' : 'single',
      required: body.required === true,
      is_active: true,
      options: [],
    }
    variantStore.push(variant)
    return HttpResponse.json({ data: variant }, { status: 201 })
  }),
  http.post(`${API_BASE}/admin/variants/:variantId/options`, async ({ params, request }) => {
    const variant = variantStore.find((v) => v.id === String(params.variantId))
    if (!variant) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Variasi tidak ditemukan.' } }, { status: 404 })
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const label = typeof body.label === 'string' ? body.label.trim() : ''
    if (!label) {
      return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Label opsi wajib diisi.' } }, { status: 400 })
    }
    const option: DemoVariantOption = {
      id: `opt-${Date.now()}`,
      label,
      code: typeof body.code === 'string' ? body.code : null,
      price_delta_amount: typeof body.price_delta_amount === 'number' ? body.price_delta_amount : null,
      is_active: true,
    }
    variant.options.push(option)
    return HttpResponse.json({ data: option }, { status: 201 })
  }),
  http.delete(`${API_BASE}/admin/variants/:variantId/options/:optionId`, ({ params }) => {
    const variant = variantStore.find((v) => v.id === String(params.variantId))
    if (!variant) return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Variasi tidak ditemukan.' } }, { status: 404 })
    variant.options = variant.options.filter((o) => o.id !== String(params.optionId))
    return HttpResponse.json({ data: variant })
  }),
  http.patch(`${API_BASE}/admin/variants/:variantId/options/:optionId`, async ({ params, request }) => {
    const variant = variantStore.find((v) => v.id === String(params.variantId))
    const option = variant?.options.find((o) => o.id === String(params.optionId))
    if (!variant || !option) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Opsi tidak ditemukan.' } }, { status: 404 })
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    if (typeof body.is_active === 'boolean') option.is_active = body.is_active
    if (typeof body.price_delta_amount === 'number') option.price_delta_amount = body.price_delta_amount
    return HttpResponse.json({ data: option })
  }),
  http.delete(`${API_BASE}/admin/variants/:variantId`, ({ params }) => {
    variantStore = variantStore.filter((v) => v.id !== String(params.variantId))
    return HttpResponse.json({ data: { deleted: true } })
  }),
]

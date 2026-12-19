import { http, HttpResponse } from 'msw'
import { PRODUCTS } from '../../data/products'

const API_BASE = '/api/v1'

interface DemoPricingRule {
  id: string
  productId: string
  model: string
  params: Record<string, unknown>
  version: number
  isActive: boolean
}

interface DemoPriceHistory {
  productId: string
  previousRule: DemoPricingRule | null
  newRule: DemoPricingRule
  reason: string
  createdAt: string
}

function seedRules(): DemoPricingRule[] {
  const product = PRODUCTS.find((p) => p.category === 'ebook')
  if (!product) return []
  return [
    {
      id: 'rule-seed-1',
      productId: product.id,
      model: 'fixed',
      params: { base_amount: product.price },
      version: 1,
      isActive: true,
    },
  ]
}

let ruleStore: DemoPricingRule[] = seedRules()
let historyStore: DemoPriceHistory[] = []

export function resetPricingMockStore(): void {
  ruleStore = seedRules()
  historyStore = []
}

export const pricingAdminHandlers = [
  http.get(`${API_BASE}/admin/pricing-rules`, () =>
    HttpResponse.json({ data: ruleStore }),
  ),
  http.get(`${API_BASE}/admin/price-history`, () =>
    HttpResponse.json({ data: historyStore }),
  ),
  http.post(`${API_BASE}/admin/pricing-rules`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const productId = typeof body.productId === 'string' ? body.productId : ''
    const baseAmount = typeof body.baseAmount === 'number' ? body.baseAmount : Number.NaN
    const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
    const product = PRODUCTS.find((p) => p.id === productId)
    if (!product) {
      return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Produk tidak ditemukan.' } }, { status: 400 })
    }
    if (!Number.isInteger(baseAmount) || baseAmount < 0) {
      return HttpResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Harga dasar harus bilangan bulat rupiah >= 0.' } },
        { status: 400 },
      )
    }
    const previous = [...ruleStore].reverse().find((r) => r.productId === productId && r.isActive) ?? null
    if (previous) previous.isActive = false
    const rule: DemoPricingRule = {
      id: `rule-${productId}-${(previous?.version ?? 0) + 1}`,
      productId,
      model: 'fixed',
      params: { base_amount: baseAmount },
      version: (previous?.version ?? 0) + 1,
      isActive: true,
    }
    ruleStore.push(rule)
    historyStore.push({
      productId,
      previousRule: previous,
      newRule: rule,
      reason: reason || 'Perubahan harga via admin demo',
      createdAt: new Date().toISOString(),
    })
    return HttpResponse.json({ data: rule }, { status: 201 })
  }),
]

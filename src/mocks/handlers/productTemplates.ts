import { http, HttpResponse } from 'msw'

const API_BASE = '/api/v1'

interface DemoProductTemplate {
  id: string
  name: string
  description: string | null
}

interface DemoProductTemplateVersion {
  id: string
  template_id: string
  version: number
  status: 'draft' | 'published' | 'archived'
  product_type: string | null
  sales_model: string | null
  fulfillment_type: string | null
  config: Record<string, unknown>
}

function seedTemplates(): DemoProductTemplate[] {
  return [{ id: 'tpl-ebook-standar', name: 'Ebook standar', description: 'Template bawaan kategori Ebook (demo).' }]
}

function seedVersions(): DemoProductTemplateVersion[] {
  return [
    {
      id: 'tpl-ebook-standar-v1',
      template_id: 'tpl-ebook-standar',
      version: 1,
      status: 'published',
      product_type: 'digital',
      sales_model: 'fixed',
      fulfillment_type: 'manual-digital',
      config: {},
    },
  ]
}

let templateStore: DemoProductTemplate[] = seedTemplates()
let versionStore: DemoProductTemplateVersion[] = seedVersions()

export function resetProductTemplateMockStore(): void {
  templateStore = seedTemplates()
  versionStore = seedVersions()
}

export const productTemplateHandlers = [
  http.get(`${API_BASE}/admin/product-templates`, () =>
    HttpResponse.json({ data: templateStore }),
  ),
  http.post(`${API_BASE}/admin/product-templates`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) {
      return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Nama template wajib diisi.' } }, { status: 400 })
    }
    const tpl: DemoProductTemplate = {
      id: `tpl-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name,
      description: typeof body.description === 'string' ? body.description : null,
    }
    templateStore.push(tpl)
    return HttpResponse.json({ data: tpl }, { status: 201 })
  }),
  http.get(`${API_BASE}/admin/product-templates/:id/versions`, ({ params }) =>
    HttpResponse.json({
      data: versionStore.filter((v) => v.template_id === String(params.id)).sort((a, b) => b.version - a.version),
    }),
  ),
  http.post(`${API_BASE}/admin/product-templates/:id/versions`, async ({ params, request }) => {
    const templateId = String(params.id)
    if (!templateStore.some((t) => t.id === templateId)) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Template tidak ditemukan.' } }, { status: 404 })
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const existing = versionStore.filter((v) => v.template_id === templateId)
    const version: DemoProductTemplateVersion = {
      id: `${templateId}-v${existing.length + 1}`,
      template_id: templateId,
      version: existing.length + 1,
      status: 'draft',
      product_type: typeof body.product_type === 'string' ? body.product_type : null,
      sales_model: typeof body.sales_model === 'string' ? body.sales_model : null,
      fulfillment_type: typeof body.fulfillment_type === 'string' ? body.fulfillment_type : null,
      config: {},
    }
    versionStore.push(version)
    return HttpResponse.json({ data: version }, { status: 201 })
  }),
  http.post(`${API_BASE}/admin/product-templates/:id/publish`, ({ params }) => {
    const version = versionStore.find((v) => v.id === String(params.id) && v.status === 'draft')
    if (!version) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Draft tidak ditemukan.' } }, { status: 404 })
    }
    version.status = 'published'
    return HttpResponse.json({ data: version })
  }),
]

import { http, HttpResponse } from 'msw'
import { PRODUCTS, type Product } from '../../data/products'
import {
  INQUIRY_FIELDS_BY_FLOW,
  getUndanganDesainFields,
  getWebsiteOrderFields,
  type InquiryCategoryField,
} from '../../components/inquiryFields'
import {
  buildTemplateFromLegacyFields,
  normalizeFormFields,
  validateFormAnswers,
  type FormTemplateVersion,
} from '../../lib/forms/formTemplates'

const API_BASE = '/api/v1'

function legacyFieldsForKey(key: string): { name: string; fields: InquiryCategoryField[] } | null {
  if (key.startsWith('alur-')) {
    const flow = key.slice('alur-'.length) as keyof typeof INQUIRY_FIELDS_BY_FLOW
    const fields = INQUIRY_FIELDS_BY_FLOW[flow]
    return fields ? { name: `Alur ${flow}`, fields } : null
  }
  if (key === 'website-order') {
    return { name: 'Order Website', fields: getWebsiteOrderFields() }
  }
  if (key === 'undangan-digital' || key === 'undangan-cetak') {
    const product = PRODUCTS.find((p) => p.category === 'undangan-desain' && p.undanganDesainDetails)
    if (!product?.undanganDesainDetails) return null
    const details =
      key === 'undangan-cetak'
        ? { ...product.undanganDesainDetails, fulfillmentType: 'digital-dan-cetak' as const }
        : { ...product.undanganDesainDetails, fulfillmentType: 'digital' as const }
    return { name: key === 'undangan-cetak' ? 'Undangan cetak' : 'Undangan digital', fields: getUndanganDesainFields(details) }
  }
  return null
}

const SEED_KEYS = [
  'alur-custom-design',
  'alur-analysis-consultation',
  'alur-website-app-automation',
  'website-order',
  'undangan-digital',
  'undangan-cetak',
]

function seedStore(): Map<string, FormTemplateVersion[]> {
  const store = new Map<string, FormTemplateVersion[]>()
  for (const key of SEED_KEYS) {
    const source = legacyFieldsForKey(key)
    if (!source) continue
    const version = buildTemplateFromLegacyFields(key, source.name, source.fields)
    store.set(key, [{ ...version, status: 'published' }])
  }
  return store
}

let templateStore: Map<string, FormTemplateVersion[]> = seedStore()

export function resetFormTemplateMockStore(): void {
  templateStore = seedStore()
}

export function templateKeyForProduct(product: Product): string | null {
  if (product.category === 'undangan-desain') {
    const fulfillment = product.undanganDesainDetails?.fulfillmentType
    return fulfillment && fulfillment !== 'digital' ? 'undangan-cetak' : 'undangan-digital'
  }
  if (product.category === 'website') return 'website-order'
  return `alur-${product.orderFlow}`
}

export function getPublishedFormTemplate(key: string): FormTemplateVersion | null {
  const versions = templateStore.get(key) ?? []
  const published = versions.filter((v) => v.status === 'published')
  return published.length > 0 ? published[published.length - 1] : null
}

function listTemplates() {
  return [...templateStore.entries()].map(([key, versions]) => ({
    key,
    name: versions[versions.length - 1]?.name ?? key,
    versions: versions.map((v) => ({
      version: v.version,
      status: v.status,
      fieldCount: v.fields.length,
    })),
  }))
}

export const formTemplateHandlers = [
  http.get(`${API_BASE}/admin/form-templates`, () =>
    HttpResponse.json({ data: listTemplates() }),
  ),
  http.get(`${API_BASE}/admin/form-templates/:key/draft`, ({ params }) => {
    const key = String(params.key)
    const versions = templateStore.get(key)
    if (!versions) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Template tidak ditemukan.' } }, { status: 404 })
    }
    const draft = [...versions].reverse().find((v) => v.status === 'draft')
    const published = getPublishedFormTemplate(key)
    const current = draft ?? published
    if (!current) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Template tidak ditemukan.' } }, { status: 404 })
    }
    return HttpResponse.json({ data: current })
  }),
  http.put(`${API_BASE}/admin/form-templates/:key/draft`, async ({ params, request }) => {
    const key = String(params.key)
    const versions = templateStore.get(key)
    const source = legacyFieldsForKey(key)
    if (!versions || !source) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Template tidak ditemukan.' } }, { status: 404 })
    }
    const body = (await request.json().catch(() => ({}))) as { fields?: unknown }
    const fields = normalizeFormFields(body.fields)
    if (fields.length === 0) {
      return HttpResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Draft harus memiliki minimal satu field valid.' } },
        { status: 400 },
      )
    }
    const nextVersion = Math.max(...versions.map((v) => v.version)) + 1
    const draft: FormTemplateVersion = {
      key, name: source.name, version: nextVersion, status: 'draft', fields, conditions: [],
    }
    versions.push(draft)
    return HttpResponse.json({ data: draft }, { status: 201 })
  }),
  http.post(`${API_BASE}/admin/form-templates/:key/publish`, ({ params }) => {
    const key = String(params.key)
    const versions = templateStore.get(key)
    const source = legacyFieldsForKey(key)
    if (!versions || !source) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Template tidak ditemukan.' } }, { status: 404 })
    }
    const existingDraft = [...versions].reverse().find((v) => v.status === 'draft')
    const base = existingDraft ?? buildTemplateFromLegacyFields(key, source.name, source.fields)
    const nextVersion = Math.max(...versions.map((v) => v.version)) + 1
    const published: FormTemplateVersion = { ...base, version: nextVersion, status: 'published' }
    versions.push(published)
    return HttpResponse.json({ data: published }, { status: 201 })
  }),
  http.get(`${API_BASE}/form-templates/:key`, ({ params, request }) => {
    const key = String(params.key)
    const versionParam = new URL(request.url).searchParams.get('version')
    const versions = templateStore.get(key) ?? []
    const match = versionParam
      ? versions.find((v) => v.version === Number(versionParam) && v.status === 'published')
      : getPublishedFormTemplate(key)
    if (!match) {
      return HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Konfigurasi form tidak ditemukan.' } }, { status: 404 })
    }
    return HttpResponse.json({ data: match })
  }),
]

export { validateFormAnswers }

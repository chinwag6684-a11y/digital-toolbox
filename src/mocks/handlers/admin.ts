import { http, HttpResponse } from 'msw'
import {
  CATEGORIES,
  PRODUCTS,
  formatRupiah,
  getCategoryIcon,
  type EbookDetails,
  type OrderFlowType,
  type UndanganDesainDetails,
  type WebsiteDetails,
  type Product,
  type ProductCategory,
} from '../../data/products'
import { DEMO_ADMIN_CREDENTIALS, DEMO_ADMIN_USER } from '../../lib/demoAdmin'
import {
  toDbProductType,
  type AdminCategory,
  type AdminProductInput,
  type AdminProductPlanInput,
} from '../../lib/admin/products'

/**
 * MSW handlers untuk Fase 4 (Admin Dasar) — MODE DEMO SAJA.
 *
 * Handler ini hanya berjalan di browser development (MSW worker) dan
 * test Node. Handler ini BUKAN backend nyata: tidak ada session cookie
 * HttpOnly/Secure/CSRF (A-04) dan tidak ada database. Kredensial demo
 * ditampilkan terang-terangan di halaman login.
 *
 * Saat backend eksternal tersedia, handler ini diganti panggilan API
 * real ke endpoint yang sama (lihat docs/OPENAPI_CONTRACT.yaml).
 */

const API_BASE = '/api/v1'

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

function seedDemoCategories(): AdminCategory[] {
  return CATEGORIES.filter((c) => c.id !== 'all').map((c, index) => ({
    id: c.id,
    name: c.name,
    slug: c.id,
    description: null,
    isActive: true,
    sortOrder: index,
  }))
}

let demoAdminLoggedIn = false
let adminProductStore: Product[] = PRODUCTS.map((p) => ({ ...p }))
let adminCategoryStore: AdminCategory[] = seedDemoCategories()

export function resetAdminMockStore(): void {
  demoAdminLoggedIn = false
  adminProductStore = PRODUCTS.map((p) => ({ ...p }))
  adminCategoryStore = seedDemoCategories()
}

function toOrderFlow(productType: string): OrderFlowType {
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

function buildDemoProduct(input: AdminProductInput, existing?: Product): Product {
  const plans = (input.plans ?? []).map((plan: AdminProductPlanInput, index: number) => ({
    id: existing?.plans?.[index]?.id ?? `demo-plan-${input.slug}-${index}`,
    name: plan.name,
    billingType: plan.billingType,
    priceAmount: plan.billingType === 'custom_quote' ? null : plan.priceAmount,
    currencyCode: 'IDR',
    features: plan.features ?? [],
  }))
  const priced = plans
    .filter((plan) => plan.billingType !== 'custom_quote' && plan.priceAmount !== null)
    .map((plan) => plan.priceAmount as number)
  const hasCustomQuote = plans.some((plan) => plan.billingType === 'custom_quote')
  const category = CATEGORIES.find((c) => c.id === input.categoryValue)
  const industries = input.targetIndustries ?? []

  return {
    id: existing?.id ?? `demo-${input.slug}`,
    slug: input.slug,
    name: input.name,
    category: input.categoryValue as ProductCategory,
    categoryName: category?.name,
    price: priced.length > 0 ? Math.min(...priced) : 0,
    priceLabel:
      priced.length > 0
        ? `Mulai ${formatRupiah(Math.min(...priced))}`
        : hasCustomQuote
          ? 'Konsultasi harga'
          : 'Hubungi kami',
    image: getCategoryIcon(input.categoryValue),
    shortDescription: input.shortDescription,
    longDescription: input.description,
    isDemo: true,
    isActive: input.status === 'published',
    status: input.status,
    featured: input.featured,
    requiresConsultation: hasCustomQuote,
    orderFlow: toOrderFlow(input.productType),
    productKind: toDbProductType(input.productType),
    salesModel: input.salesModel ?? undefined,
    fulfillmentType: input.fulfillmentType ?? undefined,
    sku: input.sku?.trim() ? input.sku.trim() : null,
    targetAudience:
      industries.length > 0 ? `Industri: ${industries.join(', ')}` : 'Bisnis yang membutuhkan solusi ini',
    deliverables: [...new Set(plans.flatMap((plan) => plan.features))].slice(0, 8),
    estimatedDays: 0,
    estimatedText: 'Sesuai kesepakatan',
    requirements: existing?.requirements ?? [],
    revisionPolicy: existing?.revisionPolicy ?? 'Kebijakan revisi disepakati saat konsultasi.',
    deliveryMethod: existing?.deliveryMethod ?? 'Detail penyerahan disepakati saat konsultasi.',
    tags: industries,
    plans,
    ebookDetails:
      input.categoryValue === 'ebook' && input.ebookDetails ? { ...input.ebookDetails } : null,
    undanganDesainDetails:
      input.categoryValue === 'undangan-desain' && input.undanganDesainDetails
        ? { ...input.undanganDesainDetails }
        : null,
    websiteDetails:
      input.categoryValue === 'website' && input.websiteDetails
        ? { ...input.websiteDetails }
        : null,
  }
}

const EBOOK_ACCESS_METHODS = ['unduhan-langsung', 'tautan-google-drive', 'email', 'tautan-wetransfer']

function validateEbookDetails(details: EbookDetails | null | undefined): string | null {
  if (!details) return 'Detail ebook wajib diisi: format file dan cara akses.'
  if (!details.fileFormat?.trim() || details.fileFormat.trim().length > 50) {
    return 'Format file ebook wajib diisi (maksimal 50 karakter).'
  }
  if (!EBOOK_ACCESS_METHODS.includes(details.accessMethod)) {
    return 'Cara akses ebook belum dipilih dengan benar.'
  }
  for (const [value, label] of [
    [details.fileCount, 'Jumlah file'],
    [details.maxDownloads, 'Batas unduhan'],
    [details.downloadExpiryDays, 'Masa unduh'],
  ] as const) {
    if (value !== null && value !== undefined && (!Number.isInteger(value) || value < 1)) {
      return `${label} ebook harus bilangan bulat 1 atau lebih (kosongkan bila tanpa batas).`
    }
  }
  if (details.packageContents && details.packageContents.length > 500) {
    return 'Isi paket ebook terlalu panjang (maksimal 500 karakter).'
  }
  return null
}

const UNDANGAN_FULFILLMENT_TYPES = ['digital', 'cetak', 'digital-dan-cetak']

function validateUndanganDesainDetails(
  details: UndanganDesainDetails | null | undefined,
): string | null {
  if (!details) return 'Konfigurasi undangan/desain wajib diisi: jenis acara dan tipe hasil.'
  if (!details.eventTypes?.trim() || details.eventTypes.trim().length > 200) {
    return 'Jenis acara/desain wajib diisi (maksimal 200 karakter).'
  }
  if (!UNDANGAN_FULFILLMENT_TYPES.includes(details.fulfillmentType)) {
    return 'Tipe hasil undangan/desain belum dipilih dengan benar.'
  }
  if (
    (details.fulfillmentType === 'cetak' || details.fulfillmentType === 'digital-dan-cetak') &&
    !details.printSpecs?.trim()
  ) {
    return 'Spesifikasi cetak wajib diisi untuk produk dengan hasil cetak fisik.'
  }
  if (details.resultFormat && details.resultFormat.length > 200) {
    return 'Format hasil terlalu panjang (maksimal 200 karakter).'
  }
  if (details.designVariants && details.designVariants.length > 500) {
    return 'Pilihan/varian desain terlalu panjang (maksimal 500 karakter).'
  }
  if (details.printSpecs && details.printSpecs.length > 300) {
    return 'Spesifikasi cetak terlalu panjang (maksimal 300 karakter).'
  }
  if (details.revisionLimit && details.revisionLimit.length > 200) {
    return 'Ketentuan revisi terlalu panjang (maksimal 200 karakter).'
  }
  if (details.estimatedDuration && details.estimatedDuration.length > 100) {
    return 'Estimasi pengerjaan terlalu panjang (maksimal 100 karakter).'
  }
  return null
}

const WEBSITE_TYPES = ['one-page', 'profil-usaha', 'link-in-bio', 'reservasi-sederhana', 'lainnya']
const WEBSITE_DOMAIN_HOSTING_STATUSES = ['termasuk', 'tidak-termasuk', 'opsional']

function validateWebsiteDetails(details: WebsiteDetails | null | undefined): string | null {
  if (!details) return 'Konfigurasi website wajib diisi: jenis website dan status domain/hosting.'
  if (!WEBSITE_TYPES.includes(details.websiteType)) {
    return 'Jenis website belum dipilih dengan benar.'
  }
  if (!WEBSITE_DOMAIN_HOSTING_STATUSES.includes(details.domainHostingStatus)) {
    return 'Status domain/hosting belum dipilih dengan benar.'
  }
  if (
    details.pageCount !== null &&
    details.pageCount !== undefined &&
    (!Number.isInteger(details.pageCount) || details.pageCount < 1)
  ) {
    return 'Jumlah halaman harus bilangan bulat 1 atau lebih (kosongkan bila tidak berlaku).'
  }
  if (details.packageScope && details.packageScope.length > 500) {
    return 'Ruang lingkup paket terlalu panjang (maksimal 500 karakter).'
  }
  if (details.customerMaterials && details.customerMaterials.length > 300) {
    return 'Kebutuhan materi terlalu panjang (maksimal 300 karakter).'
  }
  if (details.estimatedDuration && details.estimatedDuration.length > 100) {
    return 'Estimasi pengerjaan terlalu panjang (maksimal 100 karakter).'
  }
  if (details.revisionLimit && details.revisionLimit.length > 200) {
    return 'Ketentuan revisi terlalu panjang (maksimal 200 karakter).'
  }
  return null
}

function validateProductInput(input: Partial<AdminProductInput>, excludeId?: string): string | null {
  if (!input.name?.trim()) return 'Nama produk wajib diisi.'
  if (!input.slug || !SLUG_RE.test(input.slug)) return 'Slug belum benar. Gunakan huruf kecil, angka, dan tanda hubung.'
  if (!input.categoryValue || !CATEGORIES.some((c) => c.id === input.categoryValue)) {
    return 'Kategori produk wajib dipilih.'
  }
  if (!input.shortDescription?.trim()) return 'Deskripsi singkat wajib diisi.'
  if (!input.description?.trim()) return 'Deskripsi lengkap wajib diisi.'
  if (input.categoryValue === 'ebook') {
    const ebookError = validateEbookDetails(input.ebookDetails)
    if (ebookError) return ebookError
  }
  if (input.categoryValue === 'undangan-desain') {
    const undanganError = validateUndanganDesainDetails(input.undanganDesainDetails)
    if (undanganError) return undanganError
  }
  if (input.categoryValue === 'website') {
    const websiteError = validateWebsiteDetails(input.websiteDetails)
    if (websiteError) return websiteError
  }
  if (adminProductStore.some((p) => p.slug === input.slug && p.id !== excludeId)) {
    return 'Slug sudah dipakai produk demo lain. Gunakan slug yang berbeda.'
  }
  return null
}

/** Dipakai handler admin lain (mis. workflow inquiry) untuk cek sesi demo. */
export function isDemoAdminLoggedIn(): boolean {
  return demoAdminLoggedIn
}

function unauthorized() {
  return HttpResponse.json({ error: 'Sesi demo tidak aktif. Silakan login.' }, { status: 401 })
}

export const adminHandlers = [
  http.post(`${API_BASE}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as { email?: string; password?: string }
    const email = body.email?.trim().toLowerCase()
    const password = body.password ?? ''

    if (email === DEMO_ADMIN_CREDENTIALS.email && password === DEMO_ADMIN_CREDENTIALS.password) {
      demoAdminLoggedIn = true
      return HttpResponse.json({
        data: { user: DEMO_ADMIN_USER, session: 'demo-session-not-a-real-cookie' },
      })
    }

    return HttpResponse.json(
      { error: 'Email atau kata sandi salah. (Mode demo: gunakan kredensial demo di halaman login.)' },
      { status: 401 },
    )
  }),

  http.post(`${API_BASE}/auth/logout`, () => {
    demoAdminLoggedIn = false
    return HttpResponse.json({ data: null })
  }),

  http.get(`${API_BASE}/auth/me`, () => {
    if (!demoAdminLoggedIn) return unauthorized()
    return HttpResponse.json({ data: DEMO_ADMIN_USER })
  }),

  http.get(`${API_BASE}/admin/products`, () => {
    if (!demoAdminLoggedIn) return unauthorized()
    return HttpResponse.json({ data: adminProductStore })
  }),

  http.post(`${API_BASE}/admin/products`, async ({ request }) => {
    if (!demoAdminLoggedIn) return unauthorized()

    const input = (await request.json()) as AdminProductInput
    const error = validateProductInput(input)
    if (error) return HttpResponse.json({ error }, { status: 400 })

    const product = buildDemoProduct(input)
    adminProductStore = [product, ...adminProductStore]
    return HttpResponse.json({ data: product }, { status: 201 })
  }),

  http.patch(`${API_BASE}/admin/products/:id`, async ({ params, request }) => {
    if (!demoAdminLoggedIn) return unauthorized()

    const body = (await request.json()) as AdminProductInput & { isActive?: boolean }
    const index = adminProductStore.findIndex((p) => p.id === params.id)
    if (index === -1) {
      return HttpResponse.json({ error: 'Produk tidak ditemukan.' }, { status: 404 })
    }

    if (typeof body.isActive === 'boolean' && !body.name) {
      const wasActive = adminProductStore[index].isActive
      adminProductStore[index] = {
        ...adminProductStore[index],
        isActive: body.isActive,
        status: body.isActive ? 'published' : wasActive ? 'draft' : adminProductStore[index].status,
      }
      return HttpResponse.json({ data: adminProductStore[index] })
    }

    const error = validateProductInput(body, String(params.id))
    if (error) return HttpResponse.json({ error }, { status: 400 })

    adminProductStore[index] = buildDemoProduct(body, adminProductStore[index])
    return HttpResponse.json({ data: adminProductStore[index] })
  }),

  http.get(`${API_BASE}/admin/categories`, () => {
    if (!demoAdminLoggedIn) return unauthorized()
    return HttpResponse.json({ data: adminCategoryStore })
  }),

  http.post(`${API_BASE}/admin/categories`, async ({ request }) => {
    if (!demoAdminLoggedIn) return unauthorized()

    const body = (await request.json()) as { name?: string; slug?: string; description?: string | null; sortOrder?: number }
    if (!body.name?.trim()) return HttpResponse.json({ error: 'Nama kategori wajib diisi.' }, { status: 400 })
    if (!body.slug || !SLUG_RE.test(body.slug)) {
      return HttpResponse.json({ error: 'Slug belum benar. Gunakan huruf kecil, angka, dan tanda hubung.' }, { status: 400 })
    }
    if (adminCategoryStore.some((c) => c.slug === body.slug)) {
      return HttpResponse.json({ error: 'Slug kategori sudah dipakai. Gunakan slug yang berbeda.' }, { status: 400 })
    }

    const category: AdminCategory = {
      id: body.slug,
      name: body.name.trim(),
      slug: body.slug,
      description: body.description ?? null,
      isActive: true,
      sortOrder: body.sortOrder ?? adminCategoryStore.length,
    }
    adminCategoryStore = [...adminCategoryStore, category]
    return HttpResponse.json({ data: category }, { status: 201 })
  }),

  http.patch(`${API_BASE}/admin/categories/:id`, async ({ params, request }) => {
    if (!demoAdminLoggedIn) return unauthorized()

    const body = (await request.json()) as { isActive?: boolean }
    if (typeof body.isActive !== 'boolean') {
      return HttpResponse.json({ error: 'Field isActive (boolean) wajib diisi.' }, { status: 400 })
    }

    const index = adminCategoryStore.findIndex((c) => c.id === params.id)
    if (index === -1) {
      return HttpResponse.json({ error: 'Kategori tidak ditemukan.' }, { status: 404 })
    }

    adminCategoryStore[index] = { ...adminCategoryStore[index], isActive: body.isActive }
    return HttpResponse.json({ data: adminCategoryStore[index] })
  }),
]

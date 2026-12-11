import {
  CATEGORIES,
  PRODUCTS,
  formatRupiah,
  getCategoryIcon,
  getProductBySlug,
  type BillingType,
  type EbookAccessMethod,
  type EbookDetails,
  type OrderFlowType,
  type Product,
  type ProductCategory,
  type ProductPlan,
  type UndanganDesainDetails,
  type UndanganFulfillmentType,
  type WebsiteDetails,
  type WebsiteDomainHostingStatus,
  type WebsiteType,
} from '../../data/products'

/**
 * Lapisan data katalog.
 *
 * - Bila `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` tersedia, data dibaca
 *   dari PostgREST dengan RLS (hanya produk published pada kategori aktif).
 * - Bila belum (development lokal tanpa project Supabase), data demo statis
 *   dipakai agar UI tetap dapat dikembangkan dan diuji.
 *
 * Pencarian teks dilakukan di client atas hasil query (katalog MVP kecil),
 * sesuai docs/API_CONTRACT.md §2.1.
 */

export interface CatalogCategory {
  id: string
  name: string
  icon: string
}

export interface CatalogProductFilters {
  category?: string
  search?: string
}

const PRODUCT_SELECT = [
  'id',
  'name',
  'slug',
  'short_description',
  'description',
  'product_type',
  'target_industries',
  'featured',
  'ebook_details',
  'undangan_desain_details',
  'website_details',
  'published_at',
  'category_id',
  'categories!inner(id,name,slug,is_active)',
  'product_plans(id,name,billing_type,price_amount,currency_code,features,is_active)',
].join(',')

interface SupabaseCategoryRow {
  id: string
  name: string
  slug: string
  is_active: boolean
}

interface SupabasePlanRow {
  id: string
  name: string
  billing_type: string
  price_amount: number | string | null
  currency_code: string
  features: unknown
  is_active: boolean
}

export interface SupabaseProductRow {
  id: string
  name: string
  slug: string
  short_description: string
  description: string
  product_type: string
  target_industries: string[] | null
  featured: boolean
  ebook_details?: unknown
  undangan_desain_details?: unknown
  website_details?: unknown
  published_at: string | null
  status?: string
  category_id?: string
  categories: SupabaseCategoryRow | SupabaseCategoryRow[] | null
  product_plans: SupabasePlanRow[] | null
}

const BILLING_TYPES: BillingType[] = ['one_time', 'monthly', 'yearly', 'custom_quote']

/**
 * Muat Supabase client secara lazy agar @supabase/supabase-js tidak masuk
 * chunk awal ketika katalog masih memakai fallback demo.
 */
async function loadSupabaseClient() {
  const { getSupabaseClient } = await import('../supabase/client')
  return getSupabaseClient()
}

function toBillingType(value: string): BillingType {
  return BILLING_TYPES.includes(value as BillingType) ? (value as BillingType) : 'custom_quote'
}

function toOrderFlow(productType: string): OrderFlowType {
  switch (productType) {
    case 'template':
      return 'instant-download'
    case 'service':
      return 'analysis-consultation'
    case 'saas':
    case 'web_app':
    default:
      return 'website-app-automation'
  }
}

function firstRelation<T>(relation: T | T[] | null): T | null {
  if (!relation) return null
  return Array.isArray(relation) ? (relation[0] ?? null) : relation
}

function normalizeFeatures(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
}

const EBOOK_ACCESS_METHODS: EbookAccessMethod[] = [
  'unduhan-langsung',
  'tautan-google-drive',
  'email',
  'tautan-wetransfer',
]

function toPositiveIntOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null
}

function toTrimmedString(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

/**
 * Normalisasi `ebook_details` jsonb dari database. Mengembalikan null bila
 * data tidak valid (format/cara akses wajib), bukan menebak nilai. Angka di
 * luar rentang valid dibuang ke null, bukan dipaksa.
 */
export function normalizeEbookDetails(value: unknown): EbookDetails | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const fileFormat = toTrimmedString(record.fileFormat, 50)
  const accessMethod = record.accessMethod
  if (!fileFormat || !EBOOK_ACCESS_METHODS.includes(accessMethod as EbookAccessMethod)) return null
  return {
    fileFormat,
    packageContents: toTrimmedString(record.packageContents, 500),
    fileCount: toPositiveIntOrNull(record.fileCount),
    language: toTrimmedString(record.language, 50),
    version: toTrimmedString(record.version, 50),
    accessMethod: accessMethod as EbookAccessMethod,
    maxDownloads: toPositiveIntOrNull(record.maxDownloads),
    downloadExpiryDays: toPositiveIntOrNull(record.downloadExpiryDays),
  }
}

const UNDANGAN_FULFILLMENT_TYPES: UndanganFulfillmentType[] = [
  'digital',
  'cetak',
  'digital-dan-cetak',
]

/**
 * Normalisasi `undangan_desain_details` jsonb dari database. Mengembalikan
 * null bila data tidak valid (jenis acara + tipe hasil wajib), bukan menebak.
 */
export function normalizeUndanganDesainDetails(value: unknown): UndanganDesainDetails | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const eventTypes = toTrimmedString(record.eventTypes, 200)
  const fulfillmentType = record.fulfillmentType
  if (!eventTypes || !UNDANGAN_FULFILLMENT_TYPES.includes(fulfillmentType as UndanganFulfillmentType)) {
    return null
  }
  return {
    eventTypes,
    resultFormat: toTrimmedString(record.resultFormat, 200),
    fulfillmentType: fulfillmentType as UndanganFulfillmentType,
    designVariants: toTrimmedString(record.designVariants, 500),
    printSpecs: toTrimmedString(record.printSpecs, 300),
    revisionLimit: toTrimmedString(record.revisionLimit, 200),
    requiresPreview: record.requiresPreview === true,
    estimatedDuration: toTrimmedString(record.estimatedDuration, 100),
  }
}

const WEBSITE_TYPES: WebsiteType[] = [
  'one-page',
  'profil-usaha',
  'link-in-bio',
  'reservasi-sederhana',
  'lainnya',
]

const WEBSITE_DOMAIN_HOSTING_STATUSES: WebsiteDomainHostingStatus[] = [
  'termasuk',
  'tidak-termasuk',
  'opsional',
]

/**
 * Normalisasi `website_details` jsonb dari database. Mengembalikan null bila
 * data tidak valid (jenis website + status domain/hosting wajib). Tidak ada
 * kredensial apa pun dalam konfigurasi ini.
 */
export function normalizeWebsiteDetails(value: unknown): WebsiteDetails | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  const websiteType = record.websiteType
  const domainHostingStatus = record.domainHostingStatus
  if (
    !WEBSITE_TYPES.includes(websiteType as WebsiteType) ||
    !WEBSITE_DOMAIN_HOSTING_STATUSES.includes(domainHostingStatus as WebsiteDomainHostingStatus)
  ) {
    return null
  }
  return {
    websiteType: websiteType as WebsiteType,
    pageCount: toPositiveIntOrNull(record.pageCount),
    packageScope: toTrimmedString(record.packageScope, 500),
    customerMaterials: toTrimmedString(record.customerMaterials, 300),
    domainHostingStatus: domainHostingStatus as WebsiteDomainHostingStatus,
    estimatedDuration: toTrimmedString(record.estimatedDuration, 100),
    revisionLimit: toTrimmedString(record.revisionLimit, 200),
  }
}

function normalizePriceAmount(value: number | string | null): number | null {
  if (value === null || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function mapSupabaseProductRow(row: SupabaseProductRow): Product | null {
  const category = firstRelation(row.categories)
  if (!category) return null

  const activePlans = (row.product_plans ?? []).filter((plan) => plan.is_active)
  const plans: ProductPlan[] = activePlans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    billingType: toBillingType(plan.billing_type),
    priceAmount: normalizePriceAmount(plan.price_amount),
    currencyCode: plan.currency_code,
    features: normalizeFeatures(plan.features),
  }))

  const pricedAmounts = plans
    .filter((plan) => plan.billingType !== 'custom_quote' && plan.priceAmount !== null)
    .map((plan) => plan.priceAmount as number)
  const lowestPrice = pricedAmounts.length > 0 ? Math.min(...pricedAmounts) : 0
  const hasCustomQuote = plans.some((plan) => plan.billingType === 'custom_quote')

  const priceLabel = pricedAmounts.length > 0
    ? `Mulai ${formatRupiah(lowestPrice)}`
    : hasCustomQuote
      ? 'Konsultasi harga'
      : 'Hubungi kami'

  const planFeatures = plans.flatMap((plan) => plan.features)
  const deliverables = [...new Set(planFeatures)].slice(0, 8)
  const industries = row.target_industries ?? []

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: category.slug as ProductCategory,
    categoryName: category.name,
    price: lowestPrice,
    priceLabel,
    image: getCategoryIcon(category.slug),
    shortDescription: row.short_description,
    longDescription: row.description,
    isDemo: false,
    isActive: true,
    status: 'published',
    featured: row.featured,
    /**
     * Konsultasi selektif untuk data Supabase ditentukan oleh paket
     * `custom_quote`. Produk berharga tetap (one_time/monthly/yearly)
     * tidak menampilkan form konsultasi meski product_type-nya service.
     */
    requiresConsultation: hasCustomQuote,
    orderFlow: toOrderFlow(row.product_type),
    targetAudience: industries.length > 0
      ? `Industri: ${industries.join(', ')}`
      : 'Bisnis yang membutuhkan solusi ini',
    deliverables,
    estimatedDays: 0,
    estimatedText: 'Sesuai kesepakatan',
    requirements: [],
    revisionPolicy: 'Kebijakan revisi disepakati saat konsultasi.',
    deliveryMethod: 'Detail penyerahan disepakati saat konsultasi.',
    tags: industries,
    plans,
    ebookDetails: category.slug === 'ebook' ? normalizeEbookDetails(row.ebook_details) : null,
    undanganDesainDetails:
      category.slug === 'undangan-desain'
        ? normalizeUndanganDesainDetails(row.undangan_desain_details)
        : null,
    websiteDetails:
      category.slug === 'website' ? normalizeWebsiteDetails(row.website_details) : null,
  }
}

export function filterDemoProducts(filters: CatalogProductFilters = {}): Product[] {
  const category = filters.category ?? 'all'
  const search = filters.search?.trim().toLowerCase() ?? ''

  return PRODUCTS.filter((product) => {
    if (!product.isActive) return false
    if (category !== 'all' && product.category !== category) return false
    if (!search) return true
    return (
      product.name.toLowerCase().includes(search) ||
      product.shortDescription.toLowerCase().includes(search) ||
      product.longDescription.toLowerCase().includes(search) ||
      product.tags.some((tag) => tag.toLowerCase().includes(search))
    )
  })
}

export function getDemoCategories(): CatalogCategory[] {
  return CATEGORIES.map(({ id, name, icon }) => ({ id, name, icon }))
}

export async function fetchCategories(): Promise<CatalogCategory[]> {
  const supabase = await loadSupabaseClient()
  if (!supabase) return getDemoCategories()

  const { data, error } = await supabase
    .from('categories')
    .select('id,name,slug,is_active,sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })

  if (error) {
    throw new Error('Kategori belum dapat dimuat. Coba lagi sebentar lagi.')
  }

  const rows = (data ?? []) as Array<{ id: string; name: string; slug: string }>
  return [
    { id: 'all', name: 'Semua', icon: '📦' },
    ...rows.map((row) => ({
      id: row.slug,
      name: row.name,
      icon: getCategoryIcon(row.slug),
    })),
  ]
}

export async function fetchProducts(filters: CatalogProductFilters = {}): Promise<Product[]> {
  const supabase = await loadSupabaseClient()
  if (!supabase) return filterDemoProducts(filters)

  let query = supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('status', 'published')
    .eq('categories.is_active', true)
    .order('featured', { ascending: false })
    .order('published_at', { ascending: false })

  if (filters.category && filters.category !== 'all') {
    query = query.eq('categories.slug', filters.category)
  }

  const { data, error } = await query
  if (error) {
    throw new Error('Katalog belum dapat dimuat. Coba lagi sebentar lagi.')
  }

  const products = ((data ?? []) as unknown as SupabaseProductRow[])
    .map(mapSupabaseProductRow)
    .filter((product): product is Product => product !== null)

  const search = filters.search?.trim().toLowerCase() ?? ''
  if (!search) return products

  return products.filter(
    (product) =>
      product.name.toLowerCase().includes(search) ||
      product.shortDescription.toLowerCase().includes(search) ||
      product.longDescription.toLowerCase().includes(search) ||
      product.tags.some((tag) => tag.toLowerCase().includes(search)),
  )
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  const supabase = await loadSupabaseClient()
  if (!supabase) return getProductBySlug(slug) ?? null

  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('status', 'published')
    .eq('slug', slug)
    .eq('categories.is_active', true)
    .maybeSingle()

  if (error) {
    throw new Error('Detail produk belum dapat dimuat. Coba lagi sebentar lagi.')
  }
  if (!data) return null

  return mapSupabaseProductRow(data as unknown as SupabaseProductRow)
}

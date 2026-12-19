import {
  CATEGORIES,
  PRODUCTS,
  formatRupiah,
  getCategoryIcon,
  getProductBySlug,
  type BillingType,
  type EbookAccessMethod,
  type EbookDetails,
  type FulfillmentType,
  type OrderFlowType,
  type Product,
  type ProductCategory,
  type ProductKind,
  type ProductPlan,
  type SalesModel,
  type UndanganDesainDetails,
  type UndanganFulfillmentType,
  type WebsiteDetails,
  type WebsiteDomainHostingStatus,
  type WebsiteType,
} from '../../data/products'
import { catalogApi } from '../api/client'

/**
 * Lapisan data katalog.
 * Data dibaca dari REST API (MySQL backend) dengan fallback ke data demo
 * bila API tidak tersedia (development lokal tanpa backend).
 *
 * Pencarian teks dilakukan di server sisi API, dengan filter klien sebagai cadangan.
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

const BILLING_TYPES: BillingType[] = ['one_time', 'monthly', 'yearly', 'custom_quote']

function toBillingType(value: string): BillingType {
  return BILLING_TYPES.includes(value as BillingType) ? (value as BillingType) : 'custom_quote'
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
    case 'saas':
    case 'web_app':
    case 'subscription':
    case 'hybrid':
    default:
      return 'website-app-automation'
  }
}

const PRODUCT_KINDS: ProductKind[] = ['physical', 'digital', 'service', 'professional', 'subscription', 'hybrid']
const SALES_MODELS: SalesModel[] = [
  'fixed', 'variable', 'quantity', 'package', 'subscription', 'pay-per-use', 'request-quotation', 'custom-project',
]
const FULFILLMENT_TYPES: FulfillmentType[] = [
  'internal', 'vendor', 'auto-digital', 'manual-digital', 'shipping', 'license', 'hybrid',
]

export function normalizeProductKind(value: unknown): ProductKind | undefined {
  if (value === 'saas') return 'subscription'
  if (value === 'web_app' || value === 'template') return 'digital'
  return typeof value === 'string' && PRODUCT_KINDS.includes(value as ProductKind)
    ? (value as ProductKind)
    : undefined
}

export function normalizeSalesModel(value: unknown): SalesModel | undefined {
  return typeof value === 'string' && SALES_MODELS.includes(value as SalesModel)
    ? (value as SalesModel)
    : undefined
}

export function normalizeFulfillmentType(value: unknown): FulfillmentType | undefined {
  return typeof value === 'string' && FULFILLMENT_TYPES.includes(value as FulfillmentType)
    ? (value as FulfillmentType)
    : undefined
}

function normalizePositiveVersion(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : null
}

function normalizeFeatures(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
}

const EBOOK_ACCESS_METHODS: EbookAccessMethod[] = [
  'unduhan-langsung', 'tautan-google-drive', 'email', 'tautan-wetransfer',
]

function toPositiveIntOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null
}

function toTrimmedString(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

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
  'digital', 'cetak', 'digital-dan-cetak',
]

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
  'one-page', 'profil-usaha', 'link-in-bio', 'reservasi-sederhana', 'lainnya',
]

const WEBSITE_DOMAIN_HOSTING_STATUSES: WebsiteDomainHostingStatus[] = [
  'termasuk', 'tidak-termasuk', 'opsional',
]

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

export function mapApiProductRow(row: any): Product | null {
  const category = row.category || 'all'
  const activePlans = (row.plans ?? []).filter((plan: any) => plan.isActive !== false)
  const plans: ProductPlan[] = activePlans.map((plan: any) => ({
    id: plan.id,
    name: plan.name,
    billingType: toBillingType(plan.billingType),
    priceAmount: normalizePriceAmount(plan.priceAmount),
    currencyCode: plan.currencyCode || 'IDR',
    features: normalizeFeatures(plan.features),
  }))

  const pricedAmounts = plans
    .filter((plan) => plan.billingType !== 'custom_quote' && plan.priceAmount !== null)
    .map((plan) => plan.priceAmount as number)
  const lowestPrice = pricedAmounts.length > 0 ? Math.min(...pricedAmounts) : row.price || 0
  const hasCustomQuote = plans.some((plan) => plan.billingType === 'custom_quote')

  const priceLabel = pricedAmounts.length > 0
    ? `Mulai ${formatRupiah(lowestPrice)}`
    : hasCustomQuote ? 'Konsultasi harga' : 'Hubungi kami'

  const planFeatures = plans.flatMap((plan) => plan.features)
  const deliverables = [...new Set(planFeatures)].slice(0, 8)

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: category as ProductCategory,
    categoryName: row.categoryName,
    price: lowestPrice,
    priceLabel,
    image: row.image ?? getCategoryIcon(category),
    shortDescription: row.shortDescription,
    longDescription: row.longDescription,
    isDemo: row.isDemo ?? false,
    isActive: row.isActive !== false,
    status: row.status,
    featured: row.featured,
    requiresConsultation: row.requiresConsultation ?? hasCustomQuote,
    orderFlow: row.orderFlow ?? toOrderFlow(row.productType ?? 'digital'),
    targetAudience: row.targetAudience ?? 'Bisnis yang membutuhkan solusi ini',
    deliverables,
    estimatedDays: row.estimatedDays ?? 0,
    estimatedText: row.estimatedText ?? 'Sesuai kesepakatan',
    requirements: row.requirements ?? [],
    revisionPolicy: row.revisionPolicy ?? 'Kebijakan revisi disepakati saat konsultasi.',
    deliveryMethod: row.deliveryMethod ?? 'Detail penyerahan disepakati saat konsultasi.',
    tags: row.tags ?? [],
    plans,
    ebookDetails: category === 'ebook' ? normalizeEbookDetails(row.ebookDetails) : null,
    undanganDesainDetails:
      category === 'undangan-desain' ? normalizeUndanganDesainDetails(row.undanganDesainDetails) : null,
    websiteDetails:
      category === 'website' ? normalizeWebsiteDetails(row.websiteDetails) : null,
    productKind: normalizeProductKind(row.productKind ?? row.productType),
    salesModel: normalizeSalesModel(row.salesModel),
    fulfillmentType: normalizeFulfillmentType(row.fulfillmentType),
    sku: row.sku ?? null,
    templateKey: row.templateKey ?? null,
    templateVersion: normalizePositiveVersion(row.templateVersion),
    formTemplateKey: row.formTemplateKey ?? null,
    formTemplateVersion: normalizePositiveVersion(row.formTemplateVersion),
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
  try {
    const response = await catalogApi.getCategories()
    const data = response.data as Array<{ id: string; name: string; icon: string; count: number }>
    return [
      { id: 'all', name: 'Semua', icon: '📦' },
      ...data.map((row) => ({ id: row.id, name: row.name, icon: row.icon })),
    ]
  } catch {
    return getDemoCategories()
  }
}

export async function fetchProducts(filters: CatalogProductFilters = {}): Promise<Product[]> {
  try {
    const response = await catalogApi.getProducts({
      category: filters.category as ProductCategory,
      search: filters.search,
    })
    const products = (response.data as any[]).map(mapApiProductRow).filter((p): p is Product => p !== null)

    if (products.length > 0) {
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
  } catch {
    // Fallback ke data demo bila API gagal
  }

  return filterDemoProducts(filters)
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  try {
    const response = await catalogApi.getProduct(slug)
    return mapApiProductRow(response.data as any)
  } catch {
    return getProductBySlug(slug) ?? null
  }
}

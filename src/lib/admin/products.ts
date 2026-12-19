import type { ApiResponse } from '../api/client'
import type {
  BillingType,
  EbookDetails,
  FulfillmentType,
  Product,
  ProductKind,
  SalesModel,
  UndanganDesainDetails,
  WebsiteDetails,
} from '../../data/products'

export type AdminProductStatus = 'draft' | 'published' | 'archived'
export type AdminProductType = ProductKind | 'saas' | 'web_app' | 'template'

const LEGACY_PRODUCT_TYPE_MAP: Record<string, ProductKind> = {
  saas: 'subscription',
  web_app: 'digital',
  template: 'digital',
}

export function toDbProductType(value: AdminProductType): ProductKind {
  return LEGACY_PRODUCT_TYPE_MAP[value] ?? (value as ProductKind)
}

export interface AdminProductPlanInput {
  name: string
  billingType: BillingType
  priceAmount: number | null
  features: string[]
}

export interface AdminProductInput {
  name: string
  slug: string
  categoryValue: string
  productType: AdminProductType
  shortDescription: string
  description: string
  status: AdminProductStatus
  featured: boolean
  salesModel?: SalesModel | null
  fulfillmentType?: FulfillmentType | null
  sku?: string | null
  targetIndustries: string[]
  plans: AdminProductPlanInput[]
  ebookDetails: EbookDetails | null
  undanganDesainDetails: UndanganDesainDetails | null
  websiteDetails: WebsiteDetails | null
  gallery?: string[]
  previewImages?: string[]
}

export interface AdminCategory {
  id: string
  name: string
  slug: string
  description: string | null
  isActive: boolean
  sortOrder: number
}

export interface AdminCategoryInput {
  name: string
  slug: string
  description: string | null
  sortOrder: number
}

function mapAdminProduct(row: any): Product | null {
  const plans: any[] = row.plans ?? []
  const priced = plans.filter((pl) => pl.billingType !== 'custom_quote' && pl.priceAmount !== null)
  const lowestPrice = priced.length > 0 ? Math.min(...priced.map((pl) => pl.priceAmount as number)) : 0
  const hasCustomQuote = plans.some((pl) => pl.billingType === 'custom_quote')

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category ?? 'all',
    categoryName: row.categoryName,
    price: lowestPrice,
    priceLabel: priced.length > 0 ? `Mulai ${(row as any).priceLabel ?? lowestPrice.toLocaleString('id-ID', { style: 'currency', currency: 'IDR' })}` : hasCustomQuote ? 'Konsultasi harga' : 'Hubungi kami',
    image: row.image ?? '📦',
    shortDescription: row.shortDescription,
    longDescription: row.longDescription,
    isDemo: false,
    isActive: row.status === 'published',
    status: row.status,
    featured: row.featured,
    requiresConsultation: hasCustomQuote,
    orderFlow: row.orderFlow ?? 'analysis-consultation',
    targetAudience: row.targetAudience ?? 'Bisnis yang membutuhkan solusi ini',
    deliverables: row.deliverables ?? [],
    estimatedDays: row.estimatedDays ?? 0,
    estimatedText: row.estimatedText ?? 'Sesuai kesepakatan',
    requirements: row.requirements ?? [],
    revisionPolicy: row.revisionPolicy ?? 'Kebijakan revisi disepakati saat konsultasi.',
    deliveryMethod: row.deliveryMethod ?? 'Detail penyerahan disepakati saat konsultasi.',
    tags: row.tags ?? [],
    plans: plans.map((pl: any) => ({
      id: pl.id,
      name: pl.name,
      billingType: pl.billingType,
      priceAmount: pl.priceAmount,
      currencyCode: pl.currencyCode,
      features: pl.features,
    })),
    productKind: row.productKind,
    salesModel: row.salesModel,
    fulfillmentType: row.fulfillmentType,
    sku: row.sku,
    gallery: row.gallery ?? [],
    previewImages: row.previewImages ?? [],
  }
}

/**
 * Daftar produk untuk admin (semua status).
 */
export async function listAdminProducts(): Promise<ApiResponse<Product[]>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.listProducts()
  const products = (response.data as any[]).map(mapAdminProduct).filter((p): p is Product => p !== null)
  return { data: products }
}

export async function setAdminProductStatus(
  id: string,
  status: 'draft' | 'published' | 'archived',
): Promise<ApiResponse<Product>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.setProductActive(id, status === 'published')
  const product = mapAdminProduct(response.data as any)
  if (!product) {
    throw new Error('Produk tersimpan tetapi detailnya belum dapat dibaca ulang.')
  }
  return { data: product }
}

function toProductRow(input: AdminProductInput) {
  return {
    name: input.name.trim(),
    slug: input.slug.trim(),
    categoryValue: input.categoryValue,
    productType: toDbProductType(input.productType),
    salesModel: input.salesModel ?? null,
    fulfillmentType: input.fulfillmentType ?? null,
    sku: input.sku?.trim() ? input.sku.trim() : null,
    shortDescription: input.shortDescription.trim(),
    description: input.description.trim(),
    status: input.status,
    featured: input.featured,
    ebookDetails: input.ebookDetails,
    undanganDesainDetails: input.undanganDesainDetails,
    websiteDetails: input.websiteDetails,
    targetIndustries: input.targetIndustries,
    gallery: input.gallery?.map((url) => url.trim()).filter(Boolean) ?? [],
    previewImages: input.previewImages?.map((url) => url.trim()).filter(Boolean) ?? [],
    plans: input.plans.map((plan) => ({
      name: plan.name.trim(),
      billingType: plan.billingType,
      priceAmount: plan.billingType === 'custom_quote' ? null : plan.priceAmount,
      features: plan.features,
    })),
  }
}

export async function createAdminProduct(input: AdminProductInput): Promise<ApiResponse<Product>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.createProduct(toProductRow(input))
  const product = mapAdminProduct(response.data as any)
  if (!product) {
    throw new Error('Produk tersimpan tetapi detailnya belum dapat dibaca ulang.')
  }
  return { data: product }
}

export async function updateAdminProduct(id: string, input: AdminProductInput): Promise<ApiResponse<Product>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.updateProduct(id, toProductRow(input))
  const product = mapAdminProduct(response.data as any)
  if (!product) {
    throw new Error('Produk tersimpan tetapi detailnya belum dapat dibaca ulang.')
  }
  return { data: product }
}

export async function listAdminCategories(): Promise<ApiResponse<AdminCategory[]>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.listCategories()
  const categories = (response.data as any[]).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
  }))
  return { data: categories }
}

export async function createAdminCategory(input: AdminCategoryInput): Promise<ApiResponse<AdminCategory>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.createCategory({
    name: input.name.trim(),
    slug: input.slug.trim(),
    description: input.description,
    sortOrder: input.sortOrder,
  })
  const row = response.data as any
  return {
    data: {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      isActive: row.isActive,
      sortOrder: row.sortOrder,
    },
  }
}

export async function setAdminCategoryActive(
  id: string,
  isActive: boolean,
): Promise<ApiResponse<AdminCategory>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.setCategoryActive(id, isActive)
  const row = response.data as any
  return {
    data: {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      isActive: row.isActive,
      sortOrder: row.sortOrder,
    },
  }
}

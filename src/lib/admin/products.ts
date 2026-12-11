import type { ApiResponse } from '../api/client'
import type {
  BillingType,
  EbookDetails,
  Product,
  UndanganDesainDetails,
  WebsiteDetails,
} from '../../data/products'
import { mapSupabaseProductRow, type SupabaseProductRow } from '../catalog/catalog'

export type AdminProductStatus = 'draft' | 'published' | 'archived'
export type AdminProductType = 'saas' | 'web_app' | 'template' | 'service'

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
  targetIndustries: string[]
  plans: AdminProductPlanInput[]
  /** Detail khusus ebook; wajib null untuk kategori selain Ebook. */
  ebookDetails: EbookDetails | null
  /** Konfigurasi khusus undangan/desain; wajib null untuk kategori selain Undangan & Desain. */
  undanganDesainDetails: UndanganDesainDetails | null
  /** Konfigurasi khusus website; wajib null untuk kategori selain Website. */
  websiteDetails: WebsiteDetails | null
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

const ADMIN_PRODUCT_SELECT = [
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
  'status',
  'category_id',
  'categories(id,name,slug,is_active)',
  'product_plans(id,name,billing_type,price_amount,currency_code,features,is_active)',
].join(',')

async function loadClient() {
  const { getSupabaseClient } = await import('../supabase/client')
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase belum dikonfigurasi.')
  return client
}

function mapAdminProduct(row: SupabaseProductRow): Product | null {
  const mapped = mapSupabaseProductRow(row)
  if (!mapped) return null
  const status = row.status === 'draft' || row.status === 'archived' ? row.status : 'published'
  return { ...mapped, status, isActive: status === 'published' }
}

/**
 * Daftar produk untuk admin (semua status). RLS admin yang menjadi
 * otorisasi sebenarnya; UI hanya memfilter tampilan.
 */
export async function listAdminProducts(): Promise<ApiResponse<Product[]>> {
  const supabase = await loadClient()
  const { data, error } = await supabase
    .from('products')
    .select(ADMIN_PRODUCT_SELECT)
    .order('updated_at', { ascending: false })

  if (error) {
    throw new Error('Daftar produk belum dapat dimuat. Coba lagi sebentar lagi.')
  }

  const products = ((data ?? []) as unknown as SupabaseProductRow[])
    .map(mapAdminProduct)
    .filter((product): product is Product => product !== null)

  return { data: products }
}

export async function setAdminProductStatus(
  id: string,
  status: 'draft' | 'published' | 'archived',
): Promise<ApiResponse<Product>> {
  const supabase = await loadClient()
  const { data, error } = await supabase
    .from('products')
    .update({ status })
    .eq('id', id)
    .select(ADMIN_PRODUCT_SELECT)
    .single()

  if (error || !data) {
    throw new Error('Status produk belum bisa disimpan. Coba lagi sebentar lagi.')
  }

  const product = mapAdminProduct(data as unknown as SupabaseProductRow)
  if (!product) {
    throw new Error('Produk tersimpan tetapi detailnya belum dapat dibaca ulang.')
  }
  return { data: product }
}

function toProductRow(input: AdminProductInput) {
  return {
    name: input.name.trim(),
    slug: input.slug.trim(),
    category_id: input.categoryValue,
    product_type: input.productType,
    short_description: input.shortDescription.trim(),
    description: input.description.trim(),
    status: input.status,
    featured: input.featured,
    ebook_details: input.ebookDetails,
    undangan_desain_details: input.undanganDesainDetails,
    website_details: input.websiteDetails,
    target_industries: input.targetIndustries,
  }
}

function toPlanRows(productId: string, plans: AdminProductPlanInput[]) {
  return plans.map((plan) => ({
    product_id: productId,
    name: plan.name.trim(),
    billing_type: plan.billingType,
    price_amount: plan.billingType === 'custom_quote' ? null : plan.priceAmount,
    currency_code: 'IDR',
    features: plan.features,
    is_active: true,
  }))
}

async function reloadAdminProduct(supabase: Awaited<ReturnType<typeof loadClient>>, id: string): Promise<Product> {
  const { data, error } = await supabase.from('products').select(ADMIN_PRODUCT_SELECT).eq('id', id).single()
  if (error || !data) throw new Error('Produk tersimpan tetapi detailnya belum dapat dibaca ulang.')
  const product = mapAdminProduct(data as unknown as SupabaseProductRow)
  if (!product) throw new Error('Produk tersimpan tetapi detailnya belum dapat dibaca ulang.')
  return product
}

export async function createAdminProduct(input: AdminProductInput): Promise<ApiResponse<Product>> {
  const supabase = await loadClient()
  const { data, error } = await supabase.from('products').insert(toProductRow(input)).select('id').single()
  if (error || !data) {
    throw new Error(
      error?.code === '23505'
        ? 'Slug sudah dipakai produk lain. Gunakan slug yang berbeda.'
        : 'Produk belum bisa dibuat. Periksa isian lalu coba lagi.',
    )
  }

  if (input.plans.length > 0) {
    const { error: planError } = await supabase.from('product_plans').insert(toPlanRows(data.id, input.plans))
    if (planError) throw new Error('Produk dibuat, tetapi paketnya belum bisa disimpan. Ubah produk lagi untuk melengkapi paket.')
  }

  return { data: await reloadAdminProduct(supabase, data.id) }
}

export async function updateAdminProduct(id: string, input: AdminProductInput): Promise<ApiResponse<Product>> {
  const supabase = await loadClient()
  const { error } = await supabase.from('products').update(toProductRow(input)).eq('id', id)
  if (error) {
    throw new Error(
      error.code === '23505'
        ? 'Slug sudah dipakai produk lain. Gunakan slug yang berbeda.'
        : 'Produk belum bisa disimpan. Periksa isian lalu coba lagi.',
    )
  }

  const { error: deleteError } = await supabase.from('product_plans').delete().eq('product_id', id)
  if (deleteError) throw new Error('Produk tersimpan, tetapi paket lama belum bisa diganti. Coba simpan lagi.')

  if (input.plans.length > 0) {
    const { error: planError } = await supabase.from('product_plans').insert(toPlanRows(id, input.plans))
    if (planError) throw new Error('Produk tersimpan, tetapi paket barunya belum bisa disimpan. Coba simpan lagi.')
  }

  return { data: await reloadAdminProduct(supabase, id) }
}

export async function listAdminCategories(): Promise<ApiResponse<AdminCategory[]>> {
  const supabase = await loadClient()
  const { data, error } = await supabase
    .from('categories')
    .select('id,name,slug,description,is_active,sort_order')
    .order('sort_order', { ascending: true })

  if (error) throw new Error('Kategori belum dapat dimuat. Coba lagi sebentar lagi.')

  const categories = ((data ?? []) as Array<{
    id: string
    name: string
    slug: string
    description: string | null
    is_active: boolean
    sort_order: number
  }>).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    isActive: row.is_active,
    sortOrder: row.sort_order,
  }))

  return { data: categories }
}

export async function createAdminCategory(input: AdminCategoryInput): Promise<ApiResponse<AdminCategory>> {
  const supabase = await loadClient()
  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: input.name.trim(),
      slug: input.slug.trim(),
      description: input.description,
      sort_order: input.sortOrder,
      is_active: true,
    })
    .select('id,name,slug,description,is_active,sort_order')
    .single()

  if (error || !data) {
    throw new Error(
      error?.code === '23505'
        ? 'Slug kategori sudah dipakai. Gunakan slug yang berbeda.'
        : 'Kategori belum bisa dibuat. Periksa isian lalu coba lagi.',
    )
  }

  return {
    data: {
      id: data.id,
      name: data.name,
      slug: data.slug,
      description: data.description,
      isActive: data.is_active,
      sortOrder: data.sort_order,
    },
  }
}

export async function setAdminCategoryActive(
  id: string,
  isActive: boolean,
): Promise<ApiResponse<AdminCategory>> {
  const supabase = await loadClient()
  const { data, error } = await supabase
    .from('categories')
    .update({ is_active: isActive })
    .eq('id', id)
    .select('id,name,slug,description,is_active,sort_order')
    .single()

  if (error || !data) throw new Error('Status kategori belum bisa disimpan. Coba lagi sebentar lagi.')

  return {
    data: {
      id: data.id,
      name: data.name,
      slug: data.slug,
      description: data.description,
      isActive: data.is_active,
      sortOrder: data.sort_order,
    },
  }
}

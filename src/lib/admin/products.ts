import type { ApiResponse } from '../api/client'
import type { Product } from '../../data/products'
import { mapSupabaseProductRow, type SupabaseProductRow } from '../catalog/catalog'

const ADMIN_PRODUCT_SELECT = [
  'id',
  'name',
  'slug',
  'short_description',
  'description',
  'product_type',
  'target_industries',
  'featured',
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

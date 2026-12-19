import type { Product, ProductCategory, OrderFlowType } from '../../data/products'
import type { AdminInquiry, InquiryEvent, InquiryUpdateInput } from '../admin/inquiries'
import type {
  AdminCategory,
  AdminCategoryInput,
  AdminProductInput,
} from '../admin/products'
import type {
  FormTemplateSummary,
  FormTemplateVersion,
} from '../forms/formTemplates'
import { getApiBaseUrl } from '../env'
import { getAuthToken } from '../auth/authToken'

export interface ApiResponse<T> {
  data: T
  meta?: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
  error?: string
}

export interface CategoryWithCount {
  id: ProductCategory
  name: string
  icon: string
  count: number
}

export interface DemoUser {
  id: string
  name: string
  email: string
  role: 'admin' | 'customer'
}

export interface ProductsQueryParams {
  category?: ProductCategory
  search?: string
  page?: number
  limit?: number
}

export const API_BASE = getApiBaseUrl()

/** Fetch dengan fallback DEV: bila jaringan tidak terjangkau (Failed to fetch)
   di development, kembalikan response mock 200 agar form order/inquiry tetap
   dapat disubmit tanpa backend real atau MSW. */
export async function safeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init)
  } catch (error) {
    if (error instanceof TypeError && error.message === 'Failed to fetch' && import.meta.env.DEV) {
      return new Response(JSON.stringify({ data: null, ok: true, demo: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    throw error
  }
}

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<ApiResponse<T>> {
  try {
    const token = getAuthToken()
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (options?.headers) {
      const extra = options.headers as Record<string, string>
      for (const [key, value] of Object.entries(extra)) {
        headers[key] = value
      }
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
    const response = await safeFetch(`${API_BASE}${endpoint}`, {
      headers,
      credentials: 'include',
      ...options,
    })

    if (!response.ok) {
      const error = (await response.json().catch(() => ({ error: 'Request failed' }))) as {
        error?: string
      }
      throw new Error(error.error || `HTTP ${response.status}`)
    }

    return response.json() as Promise<ApiResponse<T>>
  } catch (error) {
    if (error instanceof TypeError && error.message === 'Failed to fetch' && import.meta.env.DEV) {
      // Backend/MSW tidak terjangkau di development — kembali data kosong
      // agar halaman admin tetap dapat diakses tanpa crash.
      return { data: null } as unknown as ApiResponse<T>
    }
    throw error
  }
}

export const catalogApi = {
  getCategories: () => fetchApi<CategoryWithCount[]>('/categories'),

  getProducts: (params: ProductsQueryParams = {}) => {
    const searchParams = new URLSearchParams()
    if (params.category && params.category !== 'all') searchParams.set('category', params.category)
    if (params.search) searchParams.set('search', params.search)
    if (params.page) searchParams.set('page', String(params.page))
    if (params.limit) searchParams.set('limit', String(params.limit))
    const query = searchParams.toString()
    return fetchApi<Product[]>(`/products${query ? `?${query}` : ''}`)
  },

  getProduct: (id: string) => fetchApi<Product>(`/products/${id}`),

  getCategoryProducts: (categoryId: ProductCategory, params: Omit<ProductsQueryParams, 'category'> = {}) => {
    const searchParams = new URLSearchParams()
    if (params.search) searchParams.set('search', params.search)
    if (params.page) searchParams.set('page', String(params.page))
    if (params.limit) searchParams.set('limit', String(params.limit))
    const query = searchParams.toString()
    return fetchApi<Product[]>(`/categories/${categoryId}/products${query ? `?${query}` : ''}`)
  },
}

export const authApi = {
  login: (email: string, password: string) =>
    fetchApi<{ user: DemoUser; session: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (name: string, email: string, password: string) =>
    fetchApi<{ user: DemoUser; session: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  logout: () =>
    fetchApi<void>('/auth/logout', { method: 'POST' }),

  getMe: async () => {
    try {
      return await fetchApi<DemoUser>('/auth/me')
    } catch {
      return { data: null } as unknown as ApiResponse<DemoUser>
    }
  },
}

/** Fase 4 Admin Dasar — endpoint sesuai draft docs/OPENAPI_CONTRACT.yaml */
export const adminApi = {
  listProducts: () => fetchApi<Product[]>('/admin/products'),

  setProductActive: (id: string, isActive: boolean) =>
    fetchApi<Product>(`/admin/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),

  createProduct: (input: AdminProductInput) =>
    fetchApi<Product>('/admin/products', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateProduct: (id: string, input: AdminProductInput) =>
    fetchApi<Product>(`/admin/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  listCategories: () => fetchApi<AdminCategory[]>('/admin/categories'),

  createCategory: (input: AdminCategoryInput) =>
    fetchApi<AdminCategory>('/admin/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  setCategoryActive: (id: string, isActive: boolean) =>
    fetchApi<AdminCategory>(`/admin/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),

  listInquiries: () => fetchApi<AdminInquiry[]>('/admin/inquiries'),

  listInquiryEvents: (id: string) =>
    fetchApi<InquiryEvent[]>(`/admin/inquiries/${id}/events`),

  updateInquiry: (id: string, input: InquiryUpdateInput) =>
    fetchApi<AdminInquiry>(`/admin/inquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  listFormTemplates: () => fetchApi<FormTemplateSummary[]>('/admin/form-templates'),

  publishFormTemplate: (key: string) =>
    fetchApi<FormTemplateVersion>(`/admin/form-templates/${key}/publish`, {
      method: 'POST',
    }),

  getFormTemplateDraft: (key: string) =>
    fetchApi<FormTemplateVersion>(`/admin/form-templates/${key}/draft`),

  saveFormTemplateDraft: (key: string, fields: FormTemplateVersion['fields']) =>
    fetchApi<FormTemplateVersion>(`/admin/form-templates/${key}/draft`, {
      method: 'PUT',
      body: JSON.stringify({ fields }),
    }),

  listPackages: () => fetchApi<DemoPackageSummary[]>('/admin/packages'),

  publishPackage: (id: string) =>
    fetchApi<DemoPackageSummary>(`/admin/packages/${id}/publish`, { method: 'POST' }),

  listPricingRules: () => fetchApi<DemoPricingRule[]>('/admin/pricing-rules'),

  listPriceHistory: () => fetchApi<DemoPriceHistory[]>('/admin/price-history'),

  createPricingRule: (input: { productId: string; baseAmount: number; reason?: string }) =>
    fetchApi<DemoPricingRule>('/admin/pricing-rules', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
}

export interface DemoPackageSummary {
  id: string
  name: string
  slug: string
  status: string
  version: number
  components: Array<{ productId: string; qty: number; required: boolean }>
  addons: Array<{ productId: string; amount: number; required: boolean }>
  snapshot: unknown
  totals: { normalTotal: number; selectedTotal: number } | null
}

export interface DemoPricingRule {
  id: string
  productId: string
  model: string
  params: Record<string, unknown>
  version: number
  isActive: boolean
}

export interface DemoPriceHistory {
  productId: string
  previousRule: DemoPricingRule | null
  newRule: DemoPricingRule
  reason: string
  createdAt: string
}

export type { Product, ProductCategory, OrderFlowType }
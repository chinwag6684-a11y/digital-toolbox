import type { Product, ProductCategory, OrderFlowType } from '../../data/products'
import type { AdminInquiry, InquiryEvent, InquiryUpdateInput } from '../admin/inquiries'
import type {
  AdminCategory,
  AdminCategoryInput,
  AdminProductInput,
} from '../admin/products'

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

export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<ApiResponse<T>> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    credentials: 'include',
    ...options,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(error.error || `HTTP ${response.status}`)
  }

  return response.json()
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

  getMe: () => fetchApi<DemoUser>('/auth/me'),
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
}

export const orderApi = {
  createOrder: (items: { productId: string; quantity: number }[]) =>
    fetchApi<{ orderId: string; total: number; bankAccounts: unknown[] }>('/orders', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  getOrder: (id: string) =>
    fetchApi<unknown>(`/orders/${id}`),

  getMyOrders: () =>
    fetchApi<unknown[]>('/orders/my'),

  uploadPaymentProof: (orderId: string, file: File) => {
    const formData = new FormData()
    formData.append('proof', file)
    return fetch(`${API_BASE}/orders/${orderId}/payment-proof`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    }).then(r => r.json()) as Promise<ApiResponse<{ uploadUrl: string }>>
  },
}

export const downloadApi = {
  getDownloadToken: (orderId: string, productId: string) =>
    fetchApi<{ token: string; expiresAt: string; downloadUrl: string }>(
      `/orders/${orderId}/products/${productId}/download-token`,
      { method: 'POST' }
    ),

  downloadFile: (token: string) =>
    fetch(`${API_BASE}/download/${token}`, { credentials: 'include' }).then(r => r.blob()),
}

export type { Product, ProductCategory, OrderFlowType }
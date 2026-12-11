import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { catalogApi, orderApi, authApi, downloadApi, adminApi } from './client'
import type { ProductsQueryParams, ProductCategory } from './client'
import { isSupabaseConfigured } from '../env'
import {
  listAdminProducts,
  setAdminProductStatus,
  createAdminProduct,
  updateAdminProduct,
  listAdminCategories,
  createAdminCategory,
  setAdminCategoryActive,
  type AdminProductInput,
  type AdminCategoryInput,
} from '../admin/products'
import {
  listAdminInquiries,
  listAdminInquiryEvents,
  updateAdminInquiry,
  type InquiryUpdateInput,
} from '../admin/inquiries'

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60 * 1000,
  })
}

export function useProducts(params: ProductsQueryParams = {}) {
  return useQuery({
    queryKey: ['products', params],
    queryFn: () => catalogApi.getProducts(params),
    staleTime: 2 * 60 * 1000,
    placeholderData: (previous) => previous,
  })
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ['product', id],
    queryFn: () => catalogApi.getProduct(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCategoryProducts(categoryId: ProductCategory, params: Omit<ProductsQueryParams, 'category'> = {}) {
  return useQuery({
    queryKey: ['products', 'category', categoryId, params],
    queryFn: () => catalogApi.getCategoryProducts(categoryId, params),
    enabled: !!categoryId,
    staleTime: 2 * 60 * 1000,
    placeholderData: (previous) => previous,
  })
}

export function useCreateOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: orderApi.createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
  })
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ['order', id],
    queryFn: () => orderApi.getOrder(id),
    enabled: !!id,
  })
}

export function useMyOrders() {
  return useQuery({
    queryKey: ['orders', 'my'],
    queryFn: orderApi.getMyOrders,
  })
}

export function useUploadPaymentProof() {
  return useMutation({
    mutationFn: ({ orderId, file }: { orderId: string; file: File }) =>
      orderApi.uploadPaymentProof(orderId, file),
  })
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      authApi.login(email, password),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })
    },
  })
}

export function useRegister() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ name, email, password }: { name: string; email: string; password: string }) =>
      authApi.register(name, email, password),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      queryClient.clear()
    },
  })
}

export function useMe() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: authApi.getMe,
    retry: false,
    staleTime: 10 * 60 * 1000,
  })
}

export function useDownloadToken(orderId: string, productId: string) {
  return useMutation({
    mutationFn: () => downloadApi.getDownloadToken(orderId, productId),
  })
}

export function useDownloadFile() {
  return useMutation({
    mutationFn: (token: string) => downloadApi.downloadFile(token),
  })
}

/** Fase 4 Admin Dasar (demo MSW sampai backend real tersedia) */
export function useAdminProducts(enabled: boolean) {
  const supabaseMode = isSupabaseConfigured()
  return useQuery({
    queryKey: ['admin', 'products', supabaseMode ? 'supabase' : 'demo'],
    queryFn: supabaseMode ? listAdminProducts : adminApi.listProducts,
    enabled,
    staleTime: 30 * 1000,
  })
}

export function useSetProductActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      isSupabaseConfigured()
        ? setAdminProductStatus(id, isActive ? 'published' : 'draft')
        : adminApi.setProductActive(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      queryClient.invalidateQueries({ queryKey: ['catalog'] })
    },
  })
}

/** IMP-08 — CRUD produk, paket, kategori (demo MSW atau Supabase). */
function invalidateCatalog(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
  queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })
  queryClient.invalidateQueries({ queryKey: ['products'] })
  queryClient.invalidateQueries({ queryKey: ['categories'] })
  queryClient.invalidateQueries({ queryKey: ['catalog'] })
}

export function useAdminCategories(enabled: boolean) {
  const supabaseMode = isSupabaseConfigured()
  return useQuery({
    queryKey: ['admin', 'categories', supabaseMode ? 'supabase' : 'demo'],
    queryFn: supabaseMode ? listAdminCategories : adminApi.listCategories,
    enabled,
    staleTime: 30 * 1000,
  })
}

export function useCreateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AdminProductInput) =>
      isSupabaseConfigured() ? createAdminProduct(input) : adminApi.createProduct(input),
    onSuccess: () => invalidateCatalog(queryClient),
  })
}

export function useUpdateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: AdminProductInput }) =>
      isSupabaseConfigured() ? updateAdminProduct(id, input) : adminApi.updateProduct(id, input),
    onSuccess: () => invalidateCatalog(queryClient),
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AdminCategoryInput) =>
      isSupabaseConfigured() ? createAdminCategory(input) : adminApi.createCategory(input),
    onSuccess: () => invalidateCatalog(queryClient),
  })
}

export function useSetCategoryActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      isSupabaseConfigured() ? setAdminCategoryActive(id, isActive) : adminApi.setCategoryActive(id, isActive),
    onSuccess: () => invalidateCatalog(queryClient),
  })
}

/** IMP-09 — workflow permintaan admin (demo MSW atau Supabase). */
export function useAdminInquiries(enabled: boolean) {
  const supabaseMode = isSupabaseConfigured()
  return useQuery({
    queryKey: ['admin', 'inquiries', supabaseMode ? 'supabase' : 'demo'],
    queryFn: supabaseMode ? listAdminInquiries : adminApi.listInquiries,
    enabled,
    staleTime: 15 * 1000,
  })
}

export function useAdminInquiryEvents(inquiryId: string | null) {
  const supabaseMode = isSupabaseConfigured()
  return useQuery({
    queryKey: ['admin', 'inquiry-events', inquiryId, supabaseMode ? 'supabase' : 'demo'],
    queryFn: () =>
      supabaseMode
        ? listAdminInquiryEvents(inquiryId as string)
        : adminApi.listInquiryEvents(inquiryId as string),
    enabled: Boolean(inquiryId),
    staleTime: 10 * 1000,
  })
}

export function useUpdateInquiry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: InquiryUpdateInput & { id: string }) =>
      isSupabaseConfigured()
        ? updateAdminInquiry(id, input)
        : adminApi.updateInquiry(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'inquiries'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'inquiry-events'] })
    },
  })
}
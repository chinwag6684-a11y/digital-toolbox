import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { catalogApi, orderApi, authApi, downloadApi, adminApi } from './client'
import type { ProductsQueryParams, ProductCategory } from './client'
import { isSupabaseConfigured } from '../env'
import { listAdminProducts, setAdminProductStatus } from '../admin/products'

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
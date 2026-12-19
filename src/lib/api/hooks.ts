import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { catalogApi, authApi, adminApi } from './client'
import { createEbookOrder, fetchEbookOrder, submitPaymentProof } from '../orders/api'
import type { ProductsQueryParams, ProductCategory } from './client'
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
import type { FormTemplateVersion } from '../forms/formTemplates'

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
  return useMutation({
    mutationFn: createEbookOrder,
  })
}

export function useOrder(orderCode: string, accessToken: string) {
  return useQuery({
    queryKey: ['order', orderCode],
    queryFn: () => fetchEbookOrder(orderCode, accessToken),
    enabled: Boolean(orderCode && accessToken),
  })
}

export function useUploadPaymentProof() {
  return useMutation({
    mutationFn: ({ orderCode, accessToken, file }: { orderCode: string; accessToken: string; file: File }) =>
      submitPaymentProof(orderCode, accessToken, file),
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

/** Admin Dasar — semua via REST API (MySQL backend). */
export function useAdminProducts(enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'products'],
    queryFn: listAdminProducts,
    enabled,
    staleTime: 30 * 1000,
  })
}

export function useSetProductActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      setAdminProductStatus(id, isActive ? 'published' : 'draft'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      queryClient.invalidateQueries({ queryKey: ['catalog'] })
    },
  })
}

function invalidateCatalog(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
  queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })
  queryClient.invalidateQueries({ queryKey: ['products'] })
  queryClient.invalidateQueries({ queryKey: ['categories'] })
  queryClient.invalidateQueries({ queryKey: ['catalog'] })
}

export function useAdminCategories(enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: listAdminCategories,
    enabled,
    staleTime: 30 * 1000,
  })
}

export function useCreateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AdminProductInput) => createAdminProduct(input),
    onSuccess: () => invalidateCatalog(queryClient),
  })
}

export function useUpdateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: AdminProductInput }) =>
      updateAdminProduct(id, input),
    onSuccess: () => invalidateCatalog(queryClient),
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AdminCategoryInput) => createAdminCategory(input),
    onSuccess: () => invalidateCatalog(queryClient),
  })
}

export function useSetCategoryActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      setAdminCategoryActive(id, isActive),
    onSuccess: () => invalidateCatalog(queryClient),
  })
}

/** Admin workflow permintaan (via REST API). */
export function useAdminInquiries(enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'inquiries'],
    queryFn: listAdminInquiries,
    enabled,
    staleTime: 15 * 1000,
  })
}

export function useAdminInquiryEvents(inquiryId: string | null) {
  return useQuery({
    queryKey: ['admin', 'inquiry-events', inquiryId],
    queryFn: () => listAdminInquiryEvents(inquiryId as string),
    enabled: Boolean(inquiryId),
    staleTime: 10 * 1000,
  })
}

export function useUpdateInquiry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: InquiryUpdateInput & { id: string }) =>
      updateAdminInquiry(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'inquiries'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'inquiry-events'] })
    },
  })
}

export function useAdminFormTemplates(enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'form-templates'],
    queryFn: () => adminApi.listFormTemplates(),
    enabled,
    staleTime: 15 * 1000,
  })
}

export function usePublishFormTemplate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (key: string) => adminApi.publishFormTemplate(key),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'form-templates'] })
    },
  })
}

export function useFormTemplateDraft(key: string | null) {
  return useQuery({
    queryKey: ['admin', 'form-template-draft', key],
    queryFn: () => adminApi.getFormTemplateDraft(key as string),
    enabled: Boolean(key),
    staleTime: 10 * 1000,
  })
}

export function useSaveFormTemplateDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ key, fields }: { key: string; fields: FormTemplateVersion['fields'] }) =>
      adminApi.saveFormTemplateDraft(key, fields),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'form-templates'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'form-template-draft'] })
    },
  })
}

export function useAdminPackages(enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'packages'],
    queryFn: () => adminApi.listPackages(),
    enabled,
    staleTime: 15 * 1000,
  })
}

export function usePublishPackage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => adminApi.publishPackage(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'packages'] })
    },
  })
}

export function usePricingRules(enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'pricing-rules'],
    queryFn: () => adminApi.listPricingRules(),
    enabled,
    staleTime: 15 * 1000,
  })
}

export function usePriceHistory(enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'price-history'],
    queryFn: () => adminApi.listPriceHistory(),
    enabled,
    staleTime: 15 * 1000,
  })
}

export function useCreatePricingRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { productId: string; baseAmount: number; reason?: string }) =>
      adminApi.createPricingRule(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'pricing-rules'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'price-history'] })
    },
  })
}

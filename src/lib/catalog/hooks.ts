import { useQuery } from '@tanstack/react-query'
import { fetchCategories, fetchProductBySlug, fetchProducts } from './catalog'

export function useCatalogCategories() {
  return useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: fetchCategories,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  })
}

export function useCatalogProducts(category = 'all', search = '', enabled = true) {
  return useQuery({
    queryKey: ['catalog', 'products', category, search],
    queryFn: () => fetchProducts({ category, search }),
    enabled,
    staleTime: 2 * 60 * 1000,
    placeholderData: (previous) => previous,
    retry: 1,
  })
}

export function useCatalogProduct(slug: string) {
  return useQuery({
    queryKey: ['catalog', 'product', slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: slug.trim() !== '',
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}

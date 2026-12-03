import { useQuery } from '@tanstack/react-query'
import { fetchCategories, fetchProduct, fetchProducts, fetchRelatedProducts } from '../lib/catalogApi'

export function useProducts() {
  return useQuery({ queryKey: ['products'], queryFn: fetchProducts })
}

export function useProduct(id: string) {
  return useQuery({ queryKey: ['products', id], queryFn: () => fetchProduct(id), enabled: Boolean(id) })
}

export function useRelatedProducts(id: string) {
  return useQuery({
    queryKey: ['products', id, 'related'],
    queryFn: () => fetchRelatedProducts(id),
    enabled: Boolean(id),
  })
}

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: fetchCategories })
}

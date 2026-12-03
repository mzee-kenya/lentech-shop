import { api, getAllPages } from './api'
import type { StoreProduct, ProductCategory } from '../data/products'

interface ApiProduct {
  id: string
  name: string
  category: string
  categoryLabel: string
  description: string
  price: string | number
  previousPrice: string | number | null
  rating: string | number
  reviews: number
  image: string | null
  gallery: string[]
  stock: number
  popularity: number
  createdAt: string
  badge: string | null
  specifications: { label: string; value: string }[]
}

interface ApiCategory {
  id: number
  name: string
  display_label: string
  slug: string
  description: string
  image: string | null
  is_active: boolean
}

const categoryNames: Record<string, ProductCategory> = {
  electronics: 'Electronics',
  fashion: 'Fashion',
  'home & living': 'Home & Living',
  beauty: 'Beauty',
  'beauty & personal care': 'Beauty',
  sports: 'Sports',
  'sports & outdoors': 'Sports',
  accessories: 'Accessories',
}

const categoryFallbackImages: Record<ProductCategory, string> = {
  Electronics: 'photo-1498049794561-7780e7231661',
  Fashion: 'photo-1483985988355-763728e1935b',
  'Home & Living': 'photo-1616486338812-3dadae4b4ace',
  Beauty: 'photo-1596462502278-27bfdc403348',
  Sports: 'photo-1517836357463-d25dfeac3438',
  Accessories: 'photo-1523275335684-37898b6baf30',
}

export function mapApiProduct(apiProduct: ApiProduct): StoreProduct {
  const category = categoryNames[apiProduct.category.toLocaleLowerCase()] ?? 'Accessories'
  const fallbackImage = `https://images.unsplash.com/${categoryFallbackImages[category]}?auto=format&fit=crop&w=900&q=85`
  return {
    id: apiProduct.id,
    name: apiProduct.name,
    category,
    categoryLabel: apiProduct.categoryLabel || apiProduct.category,
    description: apiProduct.description,
    price: Number(apiProduct.price),
    previousPrice: apiProduct.previousPrice == null ? undefined : Number(apiProduct.previousPrice),
    rating: Number(apiProduct.rating),
    reviews: apiProduct.reviews,
    image: apiProduct.image || apiProduct.gallery[0] || fallbackImage,
    gallery: apiProduct.gallery.length ? apiProduct.gallery : [apiProduct.image || fallbackImage],
    stock: apiProduct.stock,
    popularity: apiProduct.popularity,
    createdAt: apiProduct.createdAt,
    badge: apiProduct.badge || undefined,
    specifications: apiProduct.specifications,
  }
}

export async function fetchProducts() {
  const products = await getAllPages<ApiProduct>('/products/')
  return products.map(mapApiProduct)
}

export async function fetchProduct(id: string) {
  const { data } = await api.get<ApiProduct>(`/products/${encodeURIComponent(id)}/`)
  return mapApiProduct(data)
}

export async function fetchRelatedProducts(id: string) {
  const products = await getAllPages<ApiProduct>(`/products/${encodeURIComponent(id)}/related/`)
  return products.map(mapApiProduct)
}

export async function fetchCategories() {
  return getAllPages<ApiCategory>('/categories/')
}

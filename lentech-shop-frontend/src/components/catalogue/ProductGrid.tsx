import { SearchX } from 'lucide-react'
import type { StoreProduct } from '../../data/products'
import ProductCard from './ProductCard'

export default function ProductGrid({ products }: { products: StoreProduct[] }) {
  if (products.length === 0) {
    return (
      <div className="catalogue-empty" role="status">
        <span><SearchX size={25} aria-hidden="true" /></span>
        <h2>No products found</h2>
        <p>Try changing your search or clearing one of your filters.</p>
      </div>
    )
  }

  return (
    <div className="catalogue-grid" aria-live="polite">
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  )
}

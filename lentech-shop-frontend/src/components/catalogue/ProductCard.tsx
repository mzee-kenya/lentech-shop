import { useState } from 'react'
import { Heart, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { StoreProduct } from '../../data/products'
import { useStorefront } from '../../context/useStorefront'
import { getApiError } from '../../lib/api'
import PriceDisplay from './PriceDisplay'
import RatingDisplay from './RatingDisplay'

export default function ProductCard({ product }: { product: StoreProduct }) {
  const [isAdded, setIsAdded] = useState(false)
  const [actionError, setActionError] = useState('')
  const { addToCart, toggleWishlist, wishlistIds } = useStorefront()
  const isWishlisted = wishlistIds.includes(product.id)

  async function handleAddToCart() {
    setActionError('')
    try {
      await addToCart(product.id)
      setIsAdded(true)
      window.setTimeout(() => setIsAdded(false), 1300)
    } catch (error) {
      setActionError(getApiError(error, 'This item could not be added to your bag.').message)
    }
  }

  async function handleWishlist() {
    setActionError('')
    try {
      await toggleWishlist(product.id)
    } catch (error) {
      setActionError(getApiError(error, 'Your wishlist could not be updated.').message)
    }
  }

  return (
    <article className="product-card catalogue-product-card">
      <div className="product-image-wrap">
        <Link
          className="product-image-link"
          to={`/product/${product.id}`}
          aria-label={`View ${product.name}`}
          tabIndex={-1}
        >
          <img
            className="product-image"
            src={product.image}
            alt={product.name}
            loading="lazy"
            width="720"
            height="720"
          />
        </Link>
        {product.badge && <span className="product-badge">{product.badge}</span>}
        {product.previousPrice && (
          <span className="product-discount">-{Math.round((1 - product.price / product.previousPrice) * 100)}%</span>
        )}
        <button
          className={`product-wishlist${isWishlisted ? ' is-selected' : ''}`}
          type="button"
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          onClick={() => void handleWishlist()}
        >
          <Heart size={18} fill={isWishlisted ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        {actionError && <p className="market-field-error" role="alert">{actionError}</p>}
      </div>
      <div className="product-information">
        <p className="product-category">{product.categoryLabel}</p>
        <h3><Link to={`/product/${product.id}`}>{product.name}</Link></h3>
        <RatingDisplay rating={product.rating} reviews={product.reviews} compact />
        <div className="catalogue-card-price">
          <PriceDisplay product={product} />
        </div>
        <button
          className={`product-add-button${isAdded ? ' is-added' : ''}`}
          type="button"
          disabled={product.stock === 0}
          onClick={handleAddToCart}
        >
          <ShoppingBag size={15} aria-hidden="true" />
          {product.stock === 0 ? 'Out of stock' : isAdded ? 'Added to bag' : 'Add to cart'}
        </button>
      </div>
    </article>
  )
}

import { useState } from 'react'
import { Check, Heart, ShoppingBag, Truck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/catalogue/Breadcrumbs'
import PriceDisplay from '../components/catalogue/PriceDisplay'
import ProductGallery from '../components/catalogue/ProductGallery'
import ProductGrid from '../components/catalogue/ProductGrid'
import QuantitySelector from '../components/catalogue/QuantitySelector'
import RatingDisplay from '../components/catalogue/RatingDisplay'
import { useStorefront } from '../context/useStorefront'
import { getApiError } from '../lib/api'
import { useProduct, useRelatedProducts } from '../hooks/useCatalog'
import './Catalogue.css'

export default function ProductDetailPage() {
  const { id = '' } = useParams()
  const productQuery = useProduct(id)
  const relatedQuery = useRelatedProducts(id)
  const product = productQuery.data
  const [quantity, setQuantity] = useState(1)
  const [addedMessage, setAddedMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const { addToCart, toggleWishlist, wishlistIds } = useStorefront()

  if (productQuery.isLoading) {
    return <main className="catalogue-page"><div className="catalogue-container product-not-found"><p role="status">Loading product…</p></div></main>
  }

  if (productQuery.isError) {
    return (
      <main className="catalogue-page">
        <div className="catalogue-container product-not-found">
          <h1>We couldn&apos;t load that product.</h1>
          <p role="alert">{getApiError(productQuery.error, 'Please try again in a moment.').message}</p>
          <Link className="detail-primary-button" to="/shop">Explore the shop</Link>
        </div>
      </main>
    )
  }

  if (!product) {
    return (
      <main className="catalogue-page">
        <div className="catalogue-container product-not-found">
          <span className="catalogue-eyebrow">A little detour</span>
          <h1>We couldn&apos;t find that product.</h1>
          <p>It may have moved on. There are plenty of other good finds to discover.</p>
          <Link className="detail-primary-button" to="/shop">Explore the shop</Link>
        </div>
      </main>
    )
  }

  const selectedProduct = product
  const isWishlisted = wishlistIds.includes(selectedProduct.id)
  const relatedProducts = relatedQuery.data ?? []

  async function handleAddToCart() {
    setActionError('')
    try {
      await addToCart(selectedProduct.id, quantity)
      setAddedMessage(`${quantity} ${quantity === 1 ? 'item' : 'items'} added to your bag.`)
      window.setTimeout(() => setAddedMessage(''), 2600)
    } catch (error) {
      setActionError(getApiError(error, 'This item could not be added to your bag.').message)
    }
  }

  async function handleWishlist() {
    setActionError('')
    try {
      await toggleWishlist(selectedProduct.id)
    } catch (error) {
      setActionError(getApiError(error, 'Your wishlist could not be updated.').message)
    }
  }

  return (
    <main className="catalogue-page product-detail-page">
      <div className="catalogue-container">
        <Breadcrumbs
          items={[
            { label: 'Shop', to: '/shop' },
            { label: selectedProduct.category },
            { label: selectedProduct.name },
          ]}
        />
        <section className="product-detail-layout" aria-labelledby="product-detail-title">
          <ProductGallery product={selectedProduct} />
          <div className="product-detail-information">
            <span className="detail-category">{selectedProduct.categoryLabel}</span>
            <h1 id="product-detail-title">{selectedProduct.name}</h1>
            <RatingDisplay rating={selectedProduct.rating} reviews={selectedProduct.reviews} />
            <div className="detail-price">
              <PriceDisplay product={selectedProduct} large />
              {selectedProduct.previousPrice && (
                <span className="detail-saving">
                  You save KES {(selectedProduct.previousPrice - selectedProduct.price).toLocaleString('en-KE')}
                </span>
              )}
            </div>
            <p className="detail-description">{selectedProduct.description}</p>

            <div className={`stock-status${selectedProduct.stock === 0 ? ' is-unavailable' : ''}`}>
              <span className="stock-status-dot" />
              {selectedProduct.stock === 0
                ? 'Currently out of stock'
                : selectedProduct.stock < 10
                  ? `Only ${selectedProduct.stock} left in stock`
                  : 'In stock and ready to discover'}
            </div>

            <div className="detail-delivery-note">
              <Truck size={17} aria-hidden="true" />
              <span>Convenient delivery across Kenya</span>
            </div>

            <div className="detail-purchase-actions">
              <QuantitySelector
                value={quantity}
                onChange={setQuantity}
                max={Math.max(1, selectedProduct.stock)}
              />
              <button
                className="detail-primary-button"
                type="button"
                disabled={selectedProduct.stock === 0}
                onClick={handleAddToCart}
              >
                <ShoppingBag size={17} aria-hidden="true" />
                Add to cart
              </button>
              <button
                className={`detail-wishlist-button${isWishlisted ? ' is-selected' : ''}`}
                type="button"
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={isWishlisted}
                onClick={() => void handleWishlist()}
              >
                <Heart size={19} fill={isWishlisted ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            </div>
            <p className="add-to-bag-message" aria-live="polite">
              {addedMessage && <><Check size={15} aria-hidden="true" />{addedMessage}</>}
            </p>
            {actionError && <p className="market-form-error" role="alert">{actionError}</p>}

            <div className="product-specifications">
              <h2>Good to know</h2>
              <dl>
                {selectedProduct.specifications.map(({ label, value }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section className="related-products-section" aria-labelledby="related-products-heading">
          <div className="section-heading">
            <div>
              <span className="catalogue-eyebrow">Keep exploring</span>
              <h2 id="related-products-heading">A few more good finds.</h2>
            </div>
            <Link className="catalogue-back-link" to="/shop">Back to the shop</Link>
          </div>
          {relatedQuery.isLoading ? (
            <p role="status">Finding more like this…</p>
          ) : relatedQuery.isError ? (
            <p className="market-form-error" role="alert">{getApiError(relatedQuery.error, 'Related products could not be loaded.').message}</p>
          ) : relatedProducts.length ? (
            <ProductGrid products={relatedProducts} />
          ) : (
            <p>No related products are available yet.</p>
          )}
        </section>
      </div>
    </main>
  )
}

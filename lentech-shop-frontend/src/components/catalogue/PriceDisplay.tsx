import { getDiscountPercent, type StoreProduct } from '../../data/products'

export default function PriceDisplay({
  product,
  large = false,
}: {
  product: StoreProduct
  large?: boolean
}) {
  const discount = getDiscountPercent(product)

  return (
    <div className={`price-display${large ? ' price-display-large' : ''}`}>
      <span className="current-price">KES {product.price.toLocaleString('en-KE')}</span>
      {product.previousPrice && (
        <>
          <span className="previous-price">
            KES {product.previousPrice.toLocaleString('en-KE')}
          </span>
          <span className="discount-label">-{discount}%</span>
        </>
      )}
    </div>
  )
}

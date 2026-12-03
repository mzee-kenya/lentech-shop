import { SlidersHorizontal, X } from 'lucide-react'
import { productCategories, type ProductCategory } from '../../data/products'

export interface CatalogueFilters {
  categories: ProductCategory[]
  minPrice: string
  maxPrice: string
  minRating: number
  inStock: boolean
  discounted: boolean
}

interface ProductFiltersProps {
  value: CatalogueFilters
  onChange: (value: CatalogueFilters) => void
  onClear: () => void
  onClose?: () => void
  mobile?: boolean
}

export default function ProductFilters({
  value,
  onChange,
  onClear,
  onClose,
  mobile = false,
}: ProductFiltersProps) {
  const activeCount =
    value.categories.length +
    Number(value.minPrice !== '') +
    Number(value.maxPrice !== '') +
    Number(value.minRating > 0) +
    Number(value.inStock) +
    Number(value.discounted)

  function update(partial: Partial<CatalogueFilters>) {
    onChange({ ...value, ...partial })
  }

  return (
    <div className={`product-filters${mobile ? ' filters-mobile' : ''}`}>
      <div className="filters-heading">
        <div>
          <SlidersHorizontal size={17} aria-hidden="true" />
          <h2>Filters</h2>
          {activeCount > 0 && <span className="filter-count">{activeCount}</span>}
        </div>
        {mobile && (
          <button type="button" className="filter-close" aria-label="Close filters" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <fieldset className="filter-group">
        <legend>Category</legend>
        {productCategories.map((category) => (
          <label className="filter-option" key={category}>
            <input
              type="checkbox"
              checked={value.categories.includes(category)}
              onChange={(event) => {
                const categories = event.target.checked
                  ? [...value.categories, category]
                  : value.categories.filter((item) => item !== category)
                update({ categories })
              }}
            />
            <span className="filter-checkbox" aria-hidden="true" />
            <span>{category}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="filter-group">
        <legend>Price range</legend>
        <div className="price-range-inputs">
          <label>
            <span className="sr-only">Minimum price in KES</span>
            <span className="price-input-prefix">KES</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="Min"
              value={value.minPrice}
              onChange={(event) => update({ minPrice: event.target.value })}
            />
          </label>
          <span className="price-range-dash" aria-hidden="true">–</span>
          <label>
            <span className="sr-only">Maximum price in KES</span>
            <span className="price-input-prefix">KES</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="Max"
              value={value.maxPrice}
              onChange={(event) => update({ maxPrice: event.target.value })}
            />
          </label>
        </div>
      </fieldset>

      <fieldset className="filter-group">
        <legend>Customer rating</legend>
        {[4, 3, 2, 1].map((rating) => (
          <label className="filter-option rating-filter-option" key={rating}>
            <input
              type="radio"
              name={mobile ? 'mobile-rating-filter' : 'rating-filter'}
              checked={value.minRating === rating}
              onChange={() => update({ minRating: rating })}
            />
            <span className="filter-radio" aria-hidden="true" />
            <span className="filter-stars" aria-label={`${rating} stars and up`}>
              {'★'.repeat(rating)}<span>{'★'.repeat(5 - rating)}</span>
            </span>
            <span className="rating-and-up">&amp; up</span>
          </label>
        ))}
        <label className="filter-option">
          <input
            type="radio"
            name={mobile ? 'mobile-rating-filter' : 'rating-filter'}
            checked={value.minRating === 0}
            onChange={() => update({ minRating: 0 })}
          />
          <span className="filter-radio" aria-hidden="true" />
          <span>Any rating</span>
        </label>
      </fieldset>

      <fieldset className="filter-group filter-group-last">
        <legend>Availability &amp; offers</legend>
        <label className="filter-option">
          <input
            type="checkbox"
            checked={value.inStock}
            onChange={(event) => update({ inStock: event.target.checked })}
          />
          <span className="filter-checkbox" aria-hidden="true" />
          <span>In stock</span>
        </label>
        <label className="filter-option">
          <input
            type="checkbox"
            checked={value.discounted}
            onChange={(event) => update({ discounted: event.target.checked })}
          />
          <span className="filter-checkbox" aria-hidden="true" />
          <span>On sale</span>
        </label>
      </fieldset>

      <div className="filter-actions">
        <button type="button" className="clear-filters-button" onClick={onClear}>
          Clear all
        </button>
        {mobile && (
          <button type="button" className="apply-filters-button" onClick={onClose}>
            Show results
          </button>
        )}
      </div>
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useLocation, useSearchParams } from 'react-router-dom'
import Breadcrumbs from '../components/catalogue/Breadcrumbs'
import ProductFilters, { type CatalogueFilters } from '../components/catalogue/ProductFilters'
import ProductGrid from '../components/catalogue/ProductGrid'
import ProductSorting, { type ProductSort } from '../components/catalogue/ProductSorting'
import { productCategories, type ProductCategory } from '../data/products'
import { getApiError } from '../lib/api'
import { useProducts } from '../hooks/useCatalog'
import './Catalogue.css'

const initialFilters: CatalogueFilters = {
  categories: [],
  minPrice: '',
  maxPrice: '',
  minRating: 0,
  inStock: false,
  discounted: false,
}

function isProductCategory(value: string | null): value is ProductCategory {
  return productCategories.some((category) => category === value)
}

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const productsQuery = useProducts()
  const products = productsQuery.data ?? []
  const [filters, setFilters] = useState<CatalogueFilters>(() => ({
    ...initialFilters,
    categories: searchParams.getAll('category').filter(isProductCategory),
    minPrice: searchParams.get('minPrice') ?? '',
    maxPrice: searchParams.get('maxPrice') ?? '',
    minRating: Number(searchParams.get('minRating') ?? 0),
    inStock: searchParams.get('inStock') === 'true',
    discounted: searchParams.get('discounted') === 'true',
  }))
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [sort, setSort] = useState<ProductSort>(() => {
    const param = searchParams.get('sort')
    return param === 'newest' || param === 'price-asc' || param === 'price-desc' || param === 'rating'
      ? param
      : 'popular'
  })

  const visibleProducts = (() => {
    const normalizedQuery = search.trim().toLocaleLowerCase()
    const filtered = products.filter((product) => {
      const matchesSearch =
        !normalizedQuery ||
        product.name.toLocaleLowerCase().includes(normalizedQuery) ||
        product.category.toLocaleLowerCase().includes(normalizedQuery) ||
        product.categoryLabel.toLocaleLowerCase().includes(normalizedQuery) ||
        product.description.toLocaleLowerCase().includes(normalizedQuery)
      const matchesCategory =
        filters.categories.length === 0 || filters.categories.includes(product.category)
      const matchesMinPrice =
        filters.minPrice === '' || product.price >= Number(filters.minPrice)
      const matchesMaxPrice =
        filters.maxPrice === '' || product.price <= Number(filters.maxPrice)
      const matchesRating = product.rating >= filters.minRating
      const matchesAvailability = !filters.inStock || product.stock > 0
      const matchesDiscount = !filters.discounted || Boolean(product.previousPrice)

      return (
        matchesSearch &&
        matchesCategory &&
        matchesMinPrice &&
        matchesMaxPrice &&
        matchesRating &&
        matchesAvailability &&
        matchesDiscount
      )
    })

    return filtered.sort((a, b) => {
      switch (sort) {
        case 'price-asc':
          return a.price - b.price
        case 'price-desc':
          return b.price - a.price
        case 'newest':
          return b.createdAt.localeCompare(a.createdAt)
        case 'rating':
          return b.rating - a.rating || b.reviews - a.reviews
        case 'popular':
          return b.popularity - a.popularity
      }
    })
  })()

  const activeFilters =
    filters.categories.length +
    Number(filters.minPrice !== '') +
    Number(filters.maxPrice !== '') +
    Number(filters.minRating > 0) +
    Number(filters.inStock) +
    Number(filters.discounted)

  function updateSearch(value: string) {
    setSearch(value)
  }

  function clearSearch() {
    setSearch('')
    const next = new URLSearchParams(searchParams)
    next.delete('q')
    setSearchParams(next, { replace: true, state: location.state })
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = new URLSearchParams(searchParams)
    if (search.trim()) next.set('q', search.trim())
    else next.delete('q')
    setSearchParams(next, { replace: true, state: location.state })
  }

  function updateSort(value: ProductSort) {
    setSort(value)
  }

  function clearFilters() {
    setFilters(initialFilters)
    const next = new URLSearchParams(searchParams)
    next.delete('category')
    next.delete('minPrice')
    next.delete('maxPrice')
    next.delete('minRating')
    next.delete('inStock')
    next.delete('discounted')
    setSearchParams(next, { replace: true, state: location.state })
  }

  function handleFilterChange(value: CatalogueFilters) {
    setFilters(value)
  }

  return (
    <main className="catalogue-page">
      <div className="catalogue-container">
        <Breadcrumbs items={[{ label: 'Shop' }]} />
        <header className="catalogue-header">
          <div>
            <span className="catalogue-eyebrow">Take a look around</span>
            <h1>Find your next good thing.</h1>
            <p>Everyday favourites, thoughtful essentials and new things to love.</p>
          </div>
          <span className="catalogue-header-mark" aria-hidden="true">
            {String(visibleProducts.length).padStart(2, '0')}
            <span>finds</span>
          </span>
        </header>

        <div className="catalogue-search-row">
          <form className="catalogue-search" role="search" onSubmit={submitSearch}>
            <Search size={18} aria-hidden="true" />
            <label className="sr-only" htmlFor="catalogue-search-input">
              Search products and categories
            </label>
            <input
              id="catalogue-search-input"
              type="search"
              placeholder="Search products or categories..."
              value={search}
              onChange={(event) => updateSearch(event.target.value)}
            />
            {search && (
              <button type="button" aria-label="Clear search" onClick={clearSearch}>
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </form>
          <div className="catalogue-category-chips" aria-label="Quick product categories">
            <button
              type="button"
              className={filters.categories.length === 0 ? 'is-selected' : ''}
              onClick={() => handleFilterChange({ ...filters, categories: [] })}
            >
              All finds
            </button>
            {productCategories.slice(0, 4).map((category) => (
              <button
                type="button"
                key={category}
                className={filters.categories.includes(category) ? 'is-selected' : ''}
                onClick={() =>
                  handleFilterChange({
                    ...filters,
                    categories: filters.categories.includes(category)
                      ? filters.categories.filter((item) => item !== category)
                      : [...filters.categories, category],
                  })
                }
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div className="catalogue-results-toolbar">
          <div className="catalogue-results-copy">
            <strong>{visibleProducts.length}</strong>
            <span>{visibleProducts.length === 1 ? 'good find' : 'good finds'}</span>
            {search && <span className="catalogue-query-label">for “{search}”</span>}
          </div>
          <button
            className="mobile-filter-trigger"
            type="button"
            aria-expanded={mobileFiltersOpen}
            onClick={() => setMobileFiltersOpen(true)}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Filters
            {activeFilters > 0 && <span>{activeFilters}</span>}
          </button>
          <ProductSorting value={sort} onChange={updateSort} />
        </div>

        <div className="catalogue-layout">
          <aside className="catalogue-sidebar" aria-label="Product filters">
            <ProductFilters value={filters} onChange={handleFilterChange} onClear={clearFilters} />
          </aside>
          <section className="catalogue-results" aria-label="Products">
            {productsQuery.isLoading ? (
              <p className="market-dashboard-empty" role="status">Loading products…</p>
            ) : productsQuery.isError ? (
              <p className="market-form-error" role="alert">
                {getApiError(productsQuery.error, 'Products could not be loaded.').message}
              </p>
            ) : (
              <ProductGrid products={visibleProducts} />
            )}
          </section>
        </div>
      </div>

      <div
        className={`filter-drawer-backdrop${mobileFiltersOpen ? ' is-open' : ''}`}
        aria-hidden="true"
        onClick={() => setMobileFiltersOpen(false)}
      />
      <aside
        className={`filter-drawer${mobileFiltersOpen ? ' is-open' : ''}`}
        aria-label="Product filters"
        aria-hidden={!mobileFiltersOpen}
        inert={!mobileFiltersOpen}
      >
        <ProductFilters
          value={filters}
          onChange={handleFilterChange}
          onClear={clearFilters}
          onClose={() => setMobileFiltersOpen(false)}
          mobile
        />
      </aside>
    </main>
  )
}

export type ProductSort =
  | 'popular'
  | 'newest'
  | 'price-asc'
  | 'price-desc'
  | 'rating'

export default function ProductSorting({
  value,
  onChange,
}: {
  value: ProductSort
  onChange: (value: ProductSort) => void
}) {
  return (
    <label className="sorting-control">
      <span>Sort by</span>
      <select
        aria-label="Sort products"
        value={value}
        onChange={(event) => onChange(event.target.value as ProductSort)}
      >
        <option value="popular">Most popular</option>
        <option value="newest">Newest arrivals</option>
        <option value="price-asc">Price: low to high</option>
        <option value="price-desc">Price: high to low</option>
        <option value="rating">Highest rated</option>
      </select>
    </label>
  )
}

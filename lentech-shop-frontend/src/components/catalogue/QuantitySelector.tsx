import { Minus, Plus } from 'lucide-react'

export default function QuantitySelector({
  value,
  onChange,
  max = Number.MAX_SAFE_INTEGER,
}: {
  value: number
  onChange: (value: number) => void
  max?: number
}) {
  return (
    <div className="quantity-selector" aria-label="Quantity">
      <button
        type="button"
        aria-label="Decrease quantity"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
      >
        <Minus size={15} aria-hidden="true" />
      </button>
      <output aria-live="polite" aria-label={`${value} items`}>{value}</output>
      <button
        type="button"
        aria-label="Increase quantity"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
      >
        <Plus size={15} aria-hidden="true" />
      </button>
    </div>
  )
}

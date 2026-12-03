import { Star } from 'lucide-react'

export default function RatingDisplay({
  rating,
  reviews,
  compact = false,
}: {
  rating: number
  reviews: number
  compact?: boolean
}) {
  return (
    <span className={`rating-display${compact ? ' rating-compact' : ''}`}>
      <Star size={14} fill="currentColor" aria-hidden="true" />
      <strong>{rating.toFixed(1)}</strong>
      <span className="rating-review-count">
        {compact ? `(${reviews})` : `${reviews} reviews`}
      </span>
      <span className="sr-only">{rating.toFixed(1)} out of 5 stars</span>
    </span>
  )
}

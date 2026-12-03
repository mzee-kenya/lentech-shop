import { useState } from 'react'
import type { StoreProduct } from '../../data/products'

export default function ProductGallery({ product }: { product: StoreProduct }) {
  const [selectedImage, setSelectedImage] = useState(0)
  const images = product.gallery.length ? product.gallery : [product.image]

  return (
    <div className="product-gallery">
      <div className="gallery-main-image">
        <img src={images[selectedImage]} alt={product.name} fetchPriority="high" />
      </div>
      {images.length > 1 && (
        <div className="gallery-thumbnails" aria-label="Product images">
          {images.map((image, index) => (
            <button
              type="button"
              key={image}
              className={selectedImage === index ? 'is-selected' : ''}
              aria-label={`View product image ${index + 1}`}
              aria-pressed={selectedImage === index}
              onClick={() => setSelectedImage(index)}
            >
              <img src={image} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

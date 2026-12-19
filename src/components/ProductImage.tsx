import { type ProductCategory } from '../data/products'
import { productImagePlaceholder, productMockupImage } from '../lib/productImagePlaceholder'
import { useState } from 'react'

interface ProductImageProps {
  category: ProductCategory
  image?: string | null
  alt?: string
  className?: string
  width?: number
  height?: number
  seed?: string
}

export function ProductImage({
  category,
  image,
  alt = 'Produk',
  className = '',
  width = 400,
  height = 300,
  seed,
}: ProductImageProps) {
  const isHttp = image && image.startsWith('http')
  const fallback = isHttp ? image : productMockupImage(category, seed ?? category)
  const [src, setSrc] = useState(fallback)
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      onError={() => setSrc(productImagePlaceholder(category))}
      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
    />
  )
}

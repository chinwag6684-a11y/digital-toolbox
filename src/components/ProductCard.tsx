import { Link } from 'react-router-dom';
import {
  type Product,
  formatRupiah,
  getCategoryLabel,
  getProductSlug,
  isConsultationProduct,
} from '../data/products';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
  onOrder?: (product: Product) => void;
}

function getPriceDisplay(product: Product): string {
  if (product.priceLabel && product.priceLabel !== 'Konsultasi harga' && product.priceLabel !== 'Minta penawaran') return product.priceLabel;
  if (product.plans && product.plans.length > 0) {
    const minPrice = Math.min(...product.plans.filter(p => p.priceAmount !== null).map(p => p.priceAmount ?? Infinity));
    if (minPrice !== Infinity && minPrice > 0) return `${formatRupiah(minPrice)}`;
  }
  if (product.price > 0) return `${formatRupiah(product.price)}`;
  return 'Konsultasi harga';
}

function renderStars(rating: number | null, maxStars = 5) {
  if (rating === null || rating === undefined) return null;
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating - fullStars >= 0.5;
  const stars = [];
  for (let i = 0; i < maxStars; i++) {
    if (i < fullStars) {
      stars.push(<span key={i} className="star full" aria-hidden="true">★</span>);
    } else if (i === fullStars && hasHalfStar) {
      stars.push(<span key={i} className="star half" aria-hidden="true">★</span>);
    } else {
      stars.push(<span key={i} className="star empty" aria-hidden="true">★</span>);
    }
  }
  return <span className="stars" aria-label={`Rating ${rating} dari 5`}>{stars}</span>;
}

export function ProductCard({ product, onOrder }: ProductCardProps) {
  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const priceDisplay = getPriceDisplay(product);
  const needsConsultation = isConsultationProduct(product);
  const waText = `Halo DigitalBox, saya tertarik dengan produk "${product.name}" (${priceDisplay}). Bisakah ada informasi lebih lanjut?`;
  const waUrl = `https://wa.me/6281234567890?text=${encodeURIComponent(waText)}`;

  const handleOrderClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onOrder?.(product);
  };

  return (
    <article className="product-card" data-product-id={product.id}>
      <Link
        to={`/produk/${getProductSlug(product)}`}
        className="product-link"
        aria-label={`Lihat detail ${product.name}`}
      >
        <div className="product-content">
          <div className="product-labels">
            <span className="product-category">
              {product.categoryName ?? getCategoryLabel(product.category)}
            </span>
          </div>
          <h3 className="product-title">{product.name}</h3>
          <p className="product-desc">{product.shortDescription}</p>

          {(product.rating !== null && product.rating !== undefined && product.reviewCount !== null && product.reviewCount !== undefined) && (
            <div className="product-rating">
              {renderStars(product.rating)}
              <span className="rating-text">{product.reviewCount} ulasan</span>
            </div>
          )}

          {product.features && product.features.length > 0 && (
            <ul className="product-features">
              {product.features.slice(0, 3).map((feature, idx) => (
                <li key={idx} className="feature-item">
                  <span className="feature-check" aria-hidden="true">✓</span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="product-price-block">
            <div className="product-price-wrapper">
              {hasDiscount && (
                <span className="product-original-price" aria-label="Harga asli">
                  {formatRupiah(product.originalPrice!)}
                </span>
              )}
              <span className="product-price">{priceDisplay}</span>
            </div>
            <button
              type="button"
              className="btn-wa-sm"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); window.open(waUrl, '_blank'); }}
              aria-label={`Chat WhatsApp tentang ${product.name}`}
            >
              <span className="wa-icon" aria-hidden="true">💬</span> Chat WA
            </button>
          </div>
        </div>
      </Link>
      {onOrder && (
        <div className="product-card-actions">
          <button
            type="button"
            className={`btn-primary product-card-action ${needsConsultation ? 'btn-konsultasi' : 'btn-beli'}`}
            aria-haspopup="dialog"
            aria-label={`${needsConsultation ? 'Minta konsultasi untuk' : 'Pesan'} ${product.name}`}
            onClick={handleOrderClick}
          >
            {needsConsultation ? '💬 Minta Konsultasi' : '🛒 Pesan Sekarang'}
          </button>
        </div>
      )}
    </article>
  );
}
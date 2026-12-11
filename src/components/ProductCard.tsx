import { Link } from 'react-router-dom';
import {
  type Product,
  formatRupiah,
  getCategoryLabel,
  getProductPriceLabel,
  getProductSlug,
  isConsultationProduct,
} from '../data/products';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.originalPrice! - product.price) / product.originalPrice!) * 100)
    : 0;
  const needsConsultation = isConsultationProduct(product);

  return (
    <article className="product-card" data-product-id={product.id}>
      <Link
        to={`/produk/${getProductSlug(product)}`}
        className="product-link"
        aria-label={`Lihat detail ${product.name}`}
      >
        <div className="product-image">
          <span className="product-emoji" aria-hidden="true">{product.image}</span>
          {product.isDemo && <span className="demo-badge" aria-label="Produk demo">DEMO</span>}
          {hasDiscount && <span className="discount-badge" aria-label={`${discountPercent}% diskon`}>-{discountPercent}%</span>}
        </div>
        <div className="product-content">
          <div className="product-labels">
            <span className="product-category">
              {product.categoryName ?? getCategoryLabel(product.category)}
            </span>
            {needsConsultation && (
              <span className="product-consultation">Konsultasi</span>
            )}
          </div>
          <h3 className="product-title">{product.name}</h3>
          <p className="product-desc">{product.shortDescription}</p>
          <div className="product-footer">
            <div className="product-price-wrapper">
              {hasDiscount && (
                <span className="product-original-price" aria-label="Harga asli">{formatRupiah(product.originalPrice!)}</span>
              )}
              <span className="product-price">{getProductPriceLabel(product)}</span>
            </div>
            <span className="product-cta" aria-hidden="true">Lihat detail →</span>
          </div>
        </div>
      </Link>
    </article>
  );
}

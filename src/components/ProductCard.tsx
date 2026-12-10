import { Link } from 'react-router-dom';
import { type Product, formatRupiah, getOrderFlowLabel } from '../data/products';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.originalPrice! - product.price) / product.originalPrice!) * 100)
    : 0;

  return (
    <article className="product-card" data-product-id={product.id}>
      <Link to={`/produk/${product.id}`} className="product-link" aria-label={`Lihat detail ${product.name}`}>
        <div className="product-image">
          <span className="product-emoji" aria-hidden="true">{product.image}</span>
          {product.isDemo && <span className="demo-badge" aria-label="Produk demo">DEMO</span>}
          {hasDiscount && <span className="discount-badge" aria-label={`${discountPercent}% diskon`}>-{discountPercent}%</span>}
        </div>
        <div className="product-content">
          <span className="product-category">{getCategoryLabel(product.category)}</span>
          <h3 className="product-title">{product.name}</h3>
          <p className="product-desc">{product.shortDescription}</p>
          <div className="product-meta">
            <span className="product-flow" aria-label={`Alur pemesanan: ${getOrderFlowLabel(product.orderFlow)}`}>
              {getOrderFlowIcon(product.orderFlow)} {getOrderFlowLabel(product.orderFlow)}
            </span>
            {product.estimatedDays > 0 && (
              <span className="product-estimate" aria-label={`Estimasi ${product.estimatedDays} hari`}>
                📅 {product.estimatedDays} hari
              </span>
            )}
          </div>
          <div className="product-footer">
            <div className="product-price-wrapper">
              {hasDiscount && (
                <span className="product-original-price" aria-label="Harga asli">{formatRupiah(product.originalPrice!)}</span>
              )}
              <span className="product-price">{formatRupiah(product.price)}</span>
            </div>
          </div>
        </div>
      </Link>
      <button className="btn-product" aria-label={`Beli ${product.name}`}>
        Beli Sekarang
      </button>
    </article>
  );
}

function getCategoryLabel(category: Product['category']): string {
  const labels: Record<Product['category'], string> = {
    all: 'Semua',
    ebook: 'Ebook',
    'undangan-desain': 'Undangan & Desain',
    website: 'Website',
    aplikasi: 'Aplikasi',
    'presentasi-slide': 'Presentasi & Slide',
    'prompt-ai-tools': 'Prompt & AI Tools',
    'konten-medsos': 'Konten & Medsos',
    'dokumen-legalitas': 'Dokumen & Legalitas',
    'identitas-mockup': 'Identitas & Mockup',
    'ai-automation': 'AI Automation',
    'analisis-strategi': 'Analisis & Strategi',
    'google-bisnis-maps': 'Google Bisnis & Maps',
  };
  return labels[category] || category;
}

function getOrderFlowIcon(flow: Product['orderFlow']): string {
  const icons: Record<Product['orderFlow'], string> = {
    'instant-download': '⚡',
    'custom-design': '✏️',
    'website-app-automation': '🔧',
    'analysis-consultation': '📋',
  };
  return icons[flow] || '📦';
}
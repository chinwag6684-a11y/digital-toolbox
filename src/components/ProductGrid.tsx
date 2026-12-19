import { type Product } from '../data/products';
import { ProductCard } from './ProductCard';
import './ProductGrid.css';

interface ProductGridProps {
  products: Product[];
  emptyMessage?: string;
  emptyDescription?: string;
  onOrder: (product: Product) => void;
}

export function ProductGrid({ products, emptyMessage, emptyDescription, onOrder }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="empty-state" role="status" aria-live="polite">
        <span className="empty-icon" aria-hidden="true">🔍</span>
        <h3>{emptyMessage || 'Produk tidak ditemukan'}</h3>
        <p>{emptyDescription || 'Coba gunakan kata kunci lain atau pilih kategori berbeda.'}</p>
      </div>
    );
  }

  return (
    <div className="product-grid" role="list" aria-label="Daftar produk">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} onOrder={onOrder} />
      ))}
    </div>
  );
}

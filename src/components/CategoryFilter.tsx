import { useLocation } from 'react-router-dom';
import { CATEGORIES, type ProductCategory } from '../data/products';
import './CategoryFilter.css';

interface CategoryFilterProps {
  activeCategory: ProductCategory;
  onCategoryChange: (category: ProductCategory) => void;
}

export function CategoryFilter({ activeCategory, onCategoryChange }: CategoryFilterProps) {
  const location = useLocation();
  const isCatalogPage = location.pathname === '/katalog' || location.pathname.startsWith('/katalog/');

  return (
    <section id="kategori" className="categories" aria-label="Kategori produk">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">Kategori Produk</h2>
          <p className="section-subtitle">
            Jelajahi produk berdasarkan kategori yang Anda butuhkan
          </p>
        </div>
        <div className="category-list" role="tablist" aria-label="Filter kategori">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              role="tab"
              aria-selected={activeCategory === cat.id}
              aria-controls={`panel-${cat.id}`}
              id={`tab-${cat.id}`}
              className={`category-pill ${activeCategory === cat.id ? 'active' : ''} ${!isCatalogPage && cat.id !== 'all' ? 'nav-link' : ''}`}
              onClick={() => {
                if (!isCatalogPage && cat.id !== 'all') {
                  onCategoryChange(cat.id);
                  window.location.hash = 'katalog';
                } else {
                  onCategoryChange(cat.id);
                }
              }}
            >
              <span className="category-icon" aria-hidden="true">{cat.icon}</span>
              <span className="category-name">{cat.name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
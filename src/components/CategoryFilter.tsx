import { useLocation } from 'react-router-dom';
import type { CatalogCategory } from '../lib/catalog/catalog';
import './CategoryFilter.css';

interface CategoryFilterProps {
  categories: CatalogCategory[];
  activeCategory: string;
  onCategoryChange: (category: string) => void;
}

export function CategoryFilter({ categories, activeCategory, onCategoryChange }: CategoryFilterProps) {
  const location = useLocation();
  const isCatalogPage = location.pathname === '/katalog' || location.pathname.startsWith('/katalog/');

  return (
    <section id="kategori" className="categories" aria-label="Kategori produk">
      <div className="container">
        <div className="category-list" role="tablist" aria-label="Filter kategori">
          {categories.map((cat) => (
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

import './Skeleton.css'

export function ProductCardSkeleton() {
  return (
    <article className="product-card skeleton-card">
      <div className="product-image skeleton-image"></div>
      <div className="product-content skeleton-content">
        <div className="skeleton-line skeleton-category"></div>
        <div className="skeleton-line skeleton-title"></div>
        <div className="skeleton-line skeleton-desc"></div>
        <div className="skeleton-line skeleton-desc-short"></div>
        <div className="skeleton-line skeleton-meta"></div>
        <div className="skeleton-line skeleton-price"></div>
        <div className="skeleton-line skeleton-button"></div>
      </div>
    </article>
  )
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="product-grid skeleton-grid" role="status" aria-label="Memuat produk...">
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  )
}

export function ProductDetailSkeleton() {
  return (
    <div className="product-detail skeleton-detail">
      <nav className="breadcrumb skeleton-breadcrumb" aria-hidden="true">
        <div className="container">
          <div className="skeleton-line skeleton-breadcrumb-item"></div>
        </div>
      </nav>

      <section className="product-detail-header skeleton-header" aria-hidden="true">
        <div className="container">
          <div className="product-detail-grid skeleton-grid-header">
            <div className="product-gallery">
              <div className="main-image skeleton-main-image"></div>
            </div>
            <div className="product-info skeleton-info">
              <div className="skeleton-line skeleton-category"></div>
              <div className="skeleton-line skeleton-title-large"></div>
              <div className="skeleton-line skeleton-meta"></div>
              <div className="skeleton-line skeleton-desc"></div>
              <div className="skeleton-line skeleton-desc"></div>
              <div className="skeleton-line skeleton-price"></div>
              <div className="skeleton-buttons">
                <div className="skeleton-line skeleton-button-lg"></div>
                <div className="skeleton-line skeleton-button-lg"></div>
              </div>
              <div className="skeleton-tags">
                <div className="skeleton-tag"></div>
                <div className="skeleton-tag"></div>
                <div className="skeleton-tag"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="product-detail-sections skeleton-sections" aria-hidden="true">
        <div className="container">
          <div className="detail-tabs skeleton-tabs">
            <div className="skeleton-tab"></div>
            <div className="skeleton-tab"></div>
            <div className="skeleton-tab"></div>
          </div>
          <div className="detail-grid skeleton-grid-tabs">
            <div className="detail-section skeleton-section">
              <div className="skeleton-line skeleton-section-title"></div>
              <div className="skeleton-line"></div>
              <div className="skeleton-line"></div>
            </div>
            <div className="detail-section skeleton-section">
              <div className="skeleton-line skeleton-section-title"></div>
              <div className="skeleton-line"></div>
              <div className="skeleton-line"></div>
              <div className="skeleton-line"></div>
            </div>
            <div className="detail-section skeleton-section">
              <div className="skeleton-line skeleton-section-title"></div>
              <div className="skeleton-line"></div>
            </div>
            <div className="detail-section skeleton-section">
              <div className="skeleton-line skeleton-section-title"></div>
              <div className="skeleton-line"></div>
              <div className="skeleton-line"></div>
              <div className="skeleton-line"></div>
            </div>
          </div>
        </div>
      </section>

      <section className="related-products skeleton-related" aria-hidden="true">
        <div className="container">
          <div className="skeleton-line skeleton-section-title-wide"></div>
          <div className="related-grid skeleton-related-grid">
            <div className="related-card skeleton-related-card"></div>
            <div className="related-card skeleton-related-card"></div>
            <div className="related-card skeleton-related-card"></div>
            <div className="related-card skeleton-related-card"></div>
          </div>
        </div>
      </section>
    </div>
  )
}

export function CategoryFilterSkeleton() {
  return (
    <section className="categories skeleton-categories" aria-hidden="true">
      <div className="container">
        <div className="skeleton-line skeleton-section-title"></div>
        <div className="skeleton-line skeleton-section-subtitle"></div>
        <div className="category-list skeleton-category-list">
          <div className="skeleton-pill"></div>
          <div className="skeleton-pill"></div>
          <div className="skeleton-pill"></div>
          <div className="skeleton-pill"></div>
          <div className="skeleton-pill"></div>
          <div className="skeleton-pill"></div>
        </div>
      </div>
    </section>
  )
}

export function SearchBarSkeleton() {
  return (
    <div className="search-bar skeleton-search-bar" aria-hidden="true">
      <div className="search-wrapper skeleton-search-wrapper"></div>
      <div className="skeleton-line skeleton-button"></div>
    </div>
  )
}
import { useMemo, useState } from 'react'
import { useAdminProducts, useSetProductActive } from '../../lib/api/hooks'
import { CATEGORIES, formatRupiah, getOrderFlowLabel } from '../../data/products'
import { ErrorState } from '../ErrorBoundary'
import './Admin.css'

export function AdminProducts() {
  const { data, isLoading, isError, error, refetch } = useAdminProducts(true)
  const setActive = useSetProductActive()
  const [searchQuery, setSearchQuery] = useState('')

  const products = useMemo(() => data?.data ?? [], [data])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)),
    )
  }, [products, searchQuery])

  if (isLoading) {
    return (
      <div aria-live="polite">
        <h1 className="admin-title">Produk</h1>
        <p className="admin-subtitle">Memuat produk demo…</p>
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Gagal Memuat Produk Demo"
        message={error instanceof Error ? error.message : 'Terjadi kesalahan.'}
        onRetry={() => void refetch()}
      />
    )
  }

  return (
    <div>
      <h1 className="admin-title">Produk</h1>
      <p className="admin-subtitle">
        Aktif/nonaktifkan produk contoh. Perubahan hanya di memori MSW sesi ini — hilang saat
        halaman dimuat ulang dan tidak tersimpan ke database.
      </p>

      {setActive.isError && (
        <div className="admin-error" role="alert">
          Gagal menyimpan perubahan:{' '}
          {setActive.error instanceof Error ? setActive.error.message : 'terjadi kesalahan'}
        </div>
      )}

      <div className="search-bar admin-search-bar" role="search" aria-label="Cari produk admin">
        <div className="search-wrapper">
          <span className="search-icon" aria-hidden="true">
            🔍
          </span>
          <input
            type="search"
            className="search-input"
            placeholder="Cari produk demo…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Kata kunci pencarian produk admin"
          />
        </div>
        <span className="admin-result-count" aria-live="polite">
          {filtered.length} produk
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state" role="status">
          <span className="empty-icon" aria-hidden="true">
            🔍
          </span>
          <h3>Tidak ada produk yang cocok</h3>
          <p>Coba kata kunci lain.</p>
        </div>
      ) : (
        <div aria-label="Daftar produk demo">
          {filtered.map((product) => {
            const isPending = setActive.isPending && setActive.variables?.id === product.id
            const categoryName =
              CATEGORIES.find((c) => c.id === product.category)?.name ?? product.category
            return (
              <article key={product.id} className="admin-product-row">
                <span className="admin-product-emoji" aria-hidden="true">
                  {product.image}
                </span>
                <div className="admin-product-main">
                  <span className="product-category">{categoryName}</span>
                  <h3 className="admin-product-name">{product.name}</h3>
                  <p className="admin-product-meta">
                    {formatRupiah(product.price)} · Alur: {getOrderFlowLabel(product.orderFlow)} ·
                    Estimasi:{' '}
                    {product.estimatedDays === 0 ? 'instan' : `${product.estimatedDays} hari`}
                  </p>
                  <span
                    className={`admin-badge ${product.isActive ? 'admin-badge-active' : 'admin-badge-inactive'}`}
                  >
                    {product.isActive ? 'Aktif · DEMO' : 'Nonaktif · DEMO'}
                  </span>
                </div>
                <button
                  type="button"
                  className={`admin-toggle-btn ${product.isActive ? 'is-active' : 'is-inactive'}`}
                  disabled={isPending}
                  aria-pressed={product.isActive}
                  aria-label={`${product.isActive ? 'Nonaktifkan' : 'Aktifkan'} ${product.name}`}
                  onClick={() => setActive.mutate({ id: product.id, isActive: !product.isActive })}
                >
                  {isPending ? 'Menyimpan…' : product.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

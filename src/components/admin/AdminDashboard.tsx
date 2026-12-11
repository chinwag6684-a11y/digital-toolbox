import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAdminProducts } from '../../lib/api/hooks'
import { CATEGORIES } from '../../data/products'
import { useAdminAuth } from './adminSession'
import { ErrorState } from '../ErrorBoundary'
import './Admin.css'

export function AdminDashboard() {
  const { mode } = useAdminAuth()
  const { data, isLoading, isError, error, refetch } = useAdminProducts(true)
  const products = useMemo(() => data?.data ?? [], [data])

  const activeCount = products.filter((p) => p.isActive).length
  const inactiveCount = products.length - activeCount

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const product of products) {
      counts.set(product.category, (counts.get(product.category) ?? 0) + 1)
    }
    return CATEGORIES.filter((c) => c.id !== 'all')
      .map((c) => ({ ...c, count: counts.get(c.id) ?? 0 }))
      .sort((a, b) => b.count - a.count)
  }, [products])

  if (isLoading) {
    return (
      <div aria-live="polite">
        <h1 className="admin-title">Dashboard</h1>
        <p className="admin-subtitle">Memuat data…</p>
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Gagal Memuat Dashboard"
        message={error instanceof Error ? error.message : 'Terjadi kesalahan.'}
        onRetry={() => void refetch()}
      />
    )
  }

  return (
    <div>
      <h1 className="admin-title">Dashboard</h1>
      <p className="admin-subtitle">
        {mode === 'demo'
          ? 'Ringkasan katalog contoh (MSW). Angka ini bukan data penjualan/transaksi nyata.'
          : 'Ringkasan katalog dari database Supabase. Data ditampilkan sesuai hak akses admin (RLS).'}
      </p>

      <div className="admin-stats" aria-label="Statistik katalog">
        <div className="admin-stat">
          <span className="admin-stat-value">{products.length}</span>
          <span className="admin-stat-label">Total Produk</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{activeCount}</span>
          <span className="admin-stat-label">Published</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{inactiveCount}</span>
          <span className="admin-stat-label">Draft/Arsip</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{categoryCounts.filter((c) => c.count > 0).length}</span>
          <span className="admin-stat-label">Kategori Terisi</span>
        </div>
      </div>

      <section className="admin-card" aria-labelledby="admin-cat-title">
        <h2 id="admin-cat-title" className="admin-card-title">
          Produk per Kategori
        </h2>
        {categoryCounts.map((cat) => (
          <div key={cat.id} className="admin-cat-row">
            <span>
              <span aria-hidden="true">{cat.icon}</span> {cat.name}
            </span>
            <strong>{cat.count}</strong>
          </div>
        ))}
      </section>

      <section className="admin-card" aria-labelledby="admin-next-title">
        <h2 id="admin-next-title" className="admin-card-title">
          Langkah Berikutnya
        </h2>
        <p className="admin-card-text">
          Dashboard ini menampilkan status katalog. Pengelolaan kategori, formulir produk lengkap,
          dan workflow permintaan (status, penugasan, catatan, riwayat) dikerjakan pada IMP-08/IMP-09.{' '}
          <Link to="/admin/produk">Kelola status produk</Link>.
        </p>
      </section>
    </div>
  )
}

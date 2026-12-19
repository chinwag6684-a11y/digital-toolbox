import { useMemo, useState } from 'react'
import {
  useAdminCategories,
  useAdminProducts,
  useCreateProduct,
  useSetProductActive,
  useUpdateProduct,
} from '../../lib/api/hooks'
import type { AdminProductInput } from '../../lib/admin/products'
import {
  CATEGORIES,
  getOrderFlowLabel,
  getProductPriceLabel,
  isConsultationProduct,
  type Product,
} from '../../data/products'
import { useAdminAuth } from './adminSession'
import { ErrorState } from '../ErrorBoundary'
import { InquiryDialog } from '../InquiryDialog'
import { AdminProductForm } from './AdminProductForm'
import './Admin.css'

type StatusFilter = 'all' | 'published' | 'draft' | 'archived'

function getProductStatus(product: Product): Exclude<StatusFilter, 'all'> {
  return product.status ?? (product.isActive ? 'published' : 'draft')
}

export function AdminProducts() {
  const { mode } = useAdminAuth()
  const { data, isLoading, isError, error, refetch } = useAdminProducts(true)
  const categoriesQuery = useAdminCategories(true)
  const setActive = useSetProductActive()
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const categories = useMemo(() => categoriesQuery.data?.data ?? [], [categoriesQuery.data])

  function openCreate() {
    setEditing(null)
    setFormError(null)
    setFormOpen(true)
  }

  function openEdit(product: Product) {
    setEditing(product)
    setFormError(null)
    setFormOpen(true)
  }

  function handleSubmitProduct(input: AdminProductInput) {
    const onSuccess = () => {
      setFormOpen(false)
      setEditing(null)
      setFormError(null)
    }
    const onError = (mutationError: Error) => setFormError(mutationError.message)
    if (editing) {
      updateProduct.mutate({ id: editing.id, input }, { onSuccess, onError })
    } else {
      createProduct.mutate(input, { onSuccess, onError })
    }
  }

  const products = useMemo(() => data?.data ?? [], [data])

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: products.length,
      published: 0,
      draft: 0,
      archived: 0,
    }
    for (const product of products) {
      counts[getProductStatus(product)] += 1
    }
    return counts
  }, [products])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return products.filter((product) => {
      if (statusFilter !== 'all' && getProductStatus(product) !== statusFilter) return false
      if (!q) return true
      return (
        product.name.toLowerCase().includes(q) ||
        product.shortDescription.toLowerCase().includes(q) ||
        product.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [products, searchQuery, statusFilter])

  if (isLoading) {
    return (
      <div aria-live="polite">
        <h1 className="admin-title">Produk</h1>
        <p className="admin-subtitle">Memuat produk…</p>
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Gagal Memuat Produk"
        message={error instanceof Error ? error.message : 'Terjadi kesalahan.'}
        onRetry={() => void refetch()}
      />
    )
  }

  return (
    <div>
      <div className="admin-head-row">
        <div>
          <h1 className="admin-title">Produk</h1>
          <p className="admin-subtitle">
            {mode === 'demo'
              ? 'Kelola produk contoh (tambah, ubah, aktif/nonaktifkan, arsipkan). Perubahan hanya di memori MSW sesi ini — hilang saat halaman dimuat ulang dan tidak tersimpan ke database.'
              : 'Katalog di backend Cloudflare dibaca dari bundel aplikasi (hanya baca). Perubahan produk/kategori dilakukan lewat kode lalu deploy ulang.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          aria-haspopup="dialog"
          onClick={openCreate}
        >
          + Tambah Produk
        </button>
      </div>

      {setActive.isError && (
        <div className="admin-error" role="alert">
          Gagal menyimpan perubahan:{' '}
          {setActive.error instanceof Error ? setActive.error.message : 'terjadi kesalahan'}
        </div>
      )}

      <div className="admin-filters" role="group" aria-label="Filter status produk">
        {(['all', 'published', 'draft', 'archived'] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={`admin-filter-chip ${statusFilter === value ? 'active' : ''}`}
            aria-pressed={statusFilter === value}
            onClick={() => setStatusFilter(value)}
          >
            {value === 'all' ? 'Semua' : value === 'published' ? 'Published' : value === 'draft' ? 'Draft' : 'Archived'}
            <span className="admin-filter-count">{statusCounts[value]}</span>
          </button>
        ))}
      </div>

      <div className="search-bar admin-search-bar" role="search" aria-label="Cari produk admin">
        <div className="search-wrapper">
          <span className="search-icon" aria-hidden="true">
            🔍
          </span>
          <input
            type="search"
            className="search-input"
            placeholder="Cari produk…"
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
        <div aria-label="Daftar produk">
          {filtered.map((product) => {
            const isPending = setActive.isPending && setActive.variables?.id === product.id
            const categoryName =
              product.categoryName ??
              CATEGORIES.find((c) => c.id === product.category)?.name ??
              product.category
            const status = getProductStatus(product)
            return (
              <article key={product.id} className="admin-product-row">
                <span className="admin-product-emoji" aria-hidden="true">
                  {product.image}
                </span>
                <div className="admin-product-main">
                  <span className="product-category">{categoryName}</span>
                  <h3 className="admin-product-name">{product.name}</h3>
                  <p className="admin-product-meta">
                    {getProductPriceLabel(product)} · Alur: {getOrderFlowLabel(product.orderFlow)} ·
                    Estimasi:{' '}
                    {product.estimatedDays === 0 ? product.estimatedText ?? 'instan' : `${product.estimatedDays} hari`}
                  </p>
                  <span className="admin-badges">
                    <span
                      className={`admin-badge ${product.isActive ? 'admin-badge-active' : 'admin-badge-inactive'}`}
                    >
                      {status === 'published'
                        ? `Published${mode === 'demo' ? ' · DEMO' : ''}`
                        : status === 'archived'
                          ? 'Archived'
                          : `Draft${mode === 'demo' ? ' · DEMO' : ''}`}
                    </span>
                    {isConsultationProduct(product) && (
                      <span className="admin-badge admin-badge-consultation">Konsultasi</span>
                    )}
                  </span>
                </div>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="btn-outline"
                    aria-haspopup="dialog"
                    aria-label={`Ubah ${product.name}`}
                    onClick={() => openEdit(product)}
                  >
                    Ubah
                  </button>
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
                </div>
              </article>
            )
          })}
        </div>
      )}

      <InquiryDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
          setFormError(null)
        }}
        title={editing ? `Ubah produk: ${editing.name}` : 'Tambah produk baru'}
      >
        <AdminProductForm
          key={editing ? editing.id : 'create'}
          title={editing ? 'Ubah Produk' : 'Tambah Produk Baru'}
          product={editing}
          categories={categories}
          submitting={createProduct.isPending || updateProduct.isPending}
          serverError={formError}
          onSubmit={handleSubmitProduct}
        />
      </InquiryDialog>
    </div>
  )
}

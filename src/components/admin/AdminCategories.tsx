import { useId, useMemo, useState, type FormEvent } from 'react'
import {
  useAdminCategories,
  useAdminProducts,
  useCreateCategory,
  useSetCategoryActive,
} from '../../lib/api/hooks'
import { useAdminAuth } from './adminSession'
import { slugify } from '../../lib/slug'
import { ErrorState } from '../ErrorBoundary'
import './Admin.css'

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function AdminCategories() {
  const { mode } = useAdminAuth()
  const categoriesQuery = useAdminCategories(true)
  const productsQuery = useAdminProducts(true)
  const createCategory = useCreateCategory()
  const setCategoryActive = useSetCategoryActive()
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [description, setDescription] = useState('')
  const [sortOrder, setSortOrder] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [guardError, setGuardError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const categories = useMemo(() => categoriesQuery.data?.data ?? [], [categoriesQuery.data])
  const products = useMemo(() => productsQuery.data?.data ?? [], [productsQuery.data])

  const productCountBySlug = useMemo(() => {
    const counts = new Map<string, number>()
    for (const product of products) {
      counts.set(product.category, (counts.get(product.category) ?? 0) + 1)
    }
    return counts
  }, [products])

  function fieldId(field: string) {
    return `admin-category-${uid}-${field}`
  }

  function handleCreate(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    setSuccess(null)
    if (name.trim().length < 3) {
      setFormError('Nama kategori minimal 3 karakter.')
      return
    }
    if (!SLUG_RE.test(slug.trim())) {
      setFormError('Slug belum benar. Gunakan huruf kecil, angka, dan tanda hubung.')
      return
    }
    createCategory.mutate(
      {
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim() ? description.trim() : null,
        sortOrder: sortOrder.trim() ? Number(sortOrder) : categories.length,
      },
      {
        onSuccess: () => {
          setName('')
          setSlug('')
          setSlugTouched(false)
          setDescription('')
          setSortOrder('')
          setSuccess('Kategori dibuat.')
        },
        onError: (error) => setFormError(error.message),
      },
    )
  }

  function handleToggle(id: string, targetSlug: string, nextActive: boolean) {
    setGuardError(null)
    setSuccess(null)
    if (!nextActive) {
      const count = productCountBySlug.get(targetSlug) ?? 0
      if (count > 0) {
        setGuardError(
          `Kategori ini masih berisi ${count} produk — pindahkan atau arsipkan produknya dulu sebelum menonaktifkan kategori. Kategori tidak dihapus permanen dari halaman ini.`,
        )
        return
      }
    }
    setCategoryActive.mutate(
      { id, isActive: nextActive },
      {
        onSuccess: () => setSuccess(nextActive ? 'Kategori diaktifkan kembali.' : 'Kategori dinonaktifkan.'),
        onError: (error) => setGuardError(error.message),
      },
    )
  }

  if (categoriesQuery.isLoading || productsQuery.isLoading) {
    return (
      <div aria-live="polite">
        <h1 className="admin-title">Kategori</h1>
        <p className="admin-subtitle">Memuat kategori…</p>
      </div>
    )
  }

  if (categoriesQuery.isError) {
    return (
      <ErrorState
        title="Gagal Memuat Kategori"
        message={
          categoriesQuery.error instanceof Error ? categoriesQuery.error.message : 'Terjadi kesalahan.'
        }
        onRetry={() => void categoriesQuery.refetch()}
      />
    )
  }

  return (
    <div>
      <h1 className="admin-title">Kategori</h1>
      <p className="admin-subtitle">
        {mode === 'demo'
          ? 'Kelola kategori contoh. Perubahan hanya di memori MSW sesi ini.'
          : 'Kelola kategori katalog. Kategori nonaktif tidak tampil di katalog publik.'}{' '}
        Kategori tidak dihapus permanen — gunakan nonaktif, dan kategori yang masih berisi produk tidak dapat dinonaktifkan.
      </p>

      {success && (
        <div className="admin-success" role="status">
          {success}
        </div>
      )}
      {guardError && (
        <div className="admin-error" role="alert">
          {guardError}
        </div>
      )}

      <form className="admin-inline-form" onSubmit={handleCreate} noValidate>
        <div className="admin-form-field">
          <label htmlFor={fieldId('name')}>Nama kategori *</label>
          <input
            id={fieldId('name')}
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (!slugTouched) setSlug(slugify(e.target.value))
            }}
            required
          />
        </div>
        <div className="admin-form-field">
          <label htmlFor={fieldId('slug')}>Slug (URL) *</label>
          <input
            id={fieldId('slug')}
            type="text"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true)
              setSlug(e.target.value)
            }}
            required
          />
        </div>
        <div className="admin-form-field">
          <label htmlFor={fieldId('description')}>Deskripsi (opsional)</label>
          <input
            id={fieldId('description')}
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="admin-form-field">
          <label htmlFor={fieldId('sort_order')}>Urutan tampil</label>
          <input
            id={fieldId('sort_order')}
            type="number"
            min="0"
            inputMode="numeric"
            placeholder={String(categories.length)}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />
        </div>
        {formError && (
          <div className="admin-error admin-form-field-full" role="alert">
            {formError}
          </div>
        )}
        <button type="submit" className="btn-primary" disabled={createCategory.isPending}>
          {createCategory.isPending ? 'Membuat…' : 'Buat Kategori'}
        </button>
      </form>

      {categories.length === 0 ? (
        <div className="empty-state" role="status">
          <span className="empty-icon" aria-hidden="true">
            🗂️
          </span>
          <h3>Belum ada kategori</h3>
          <p>Buat kategori pertama lewat formulir di atas.</p>
        </div>
      ) : (
        <div aria-label="Daftar kategori">
          {categories.map((category) => {
            const count = productCountBySlug.get(category.slug) ?? 0
            const isPending =
              setCategoryActive.isPending && setCategoryActive.variables?.id === category.id
            return (
              <article key={category.id} className="admin-product-row">
                <div className="admin-product-main">
                  <h3 className="admin-product-name">{category.name}</h3>
                  <p className="admin-product-meta">
                    Slug: {category.slug} · {count} produk
                    {category.description ? ` · ${category.description}` : ''}
                  </p>
                  <span className="admin-badges">
                    <span
                      className={`admin-badge ${category.isActive ? 'admin-badge-active' : 'admin-badge-inactive'}`}
                    >
                      {category.isActive ? 'Aktif' : 'Nonaktif'}
                      {mode === 'demo' ? ' · DEMO' : ''}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  className={`admin-toggle-btn ${category.isActive ? 'is-active' : 'is-inactive'}`}
                  disabled={isPending}
                  aria-pressed={category.isActive}
                  aria-label={`${category.isActive ? 'Nonaktifkan' : 'Aktifkan'} kategori ${category.name}`}
                  onClick={() => handleToggle(category.id, category.slug, !category.isActive)}
                >
                  {isPending ? 'Menyimpan…' : category.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

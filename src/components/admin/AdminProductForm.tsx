import { useId, useState, type FormEvent } from 'react'
import type { BillingType, Product } from '../../data/products'
import type {
  AdminCategory,
  AdminProductInput,
  AdminProductStatus,
  AdminProductType,
} from '../../lib/admin/products'
import { slugify } from '../../lib/slug'
import './Admin.css'

interface PlanDraft {
  name: string
  billingType: BillingType
  price: string
  features: string
}

interface AdminProductFormProps {
  title: string
  product: Product | null
  categories: AdminCategory[]
  submitting: boolean
  serverError: string | null
  onSubmit: (input: AdminProductInput) => void
}

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const BILLING_OPTIONS: Array<{ value: BillingType; label: string }> = [
  { value: 'one_time', label: 'Sekali bayar' },
  { value: 'monthly', label: 'Bulanan' },
  { value: 'yearly', label: 'Tahunan' },
  { value: 'custom_quote', label: 'Harga via konsultasi' },
]
const TYPE_OPTIONS: Array<{ value: AdminProductType; label: string }> = [
  { value: 'template', label: 'Template / unduhan instan' },
  { value: 'service', label: 'Jasa / konsultasi' },
  { value: 'web_app', label: 'Website / aplikasi' },
  { value: 'saas', label: 'SaaS / berlangganan' },
]

function emptyPlan(): PlanDraft {
  return { name: '', billingType: 'one_time', price: '', features: '' }
}

export function AdminProductForm({
  title,
  product,
  categories,
  submitting,
  serverError,
  onSubmit,
}: AdminProductFormProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const initialCategory =
    categories.find((c) => c.slug === product?.category)?.id ?? categories.find((c) => c.isActive)?.id ?? ''

  const [name, setName] = useState(product?.name ?? '')
  const [slug, setSlug] = useState(product?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(Boolean(product?.slug))
  const [categoryValue, setCategoryValue] = useState(initialCategory)
  const [productType, setProductType] = useState<AdminProductType>(
    product?.orderFlow === 'instant-download'
      ? 'template'
      : product?.orderFlow === 'analysis-consultation'
        ? 'service'
        : 'web_app',
  )
  const [shortDescription, setShortDescription] = useState(product?.shortDescription ?? '')
  const [description, setDescription] = useState(product?.longDescription ?? '')
  const [status, setStatus] = useState<AdminProductStatus>(product?.status ?? 'draft')
  const [featured, setFeatured] = useState(Boolean(product?.featured))
  const [industriesText, setIndustriesText] = useState((product?.tags ?? []).join(', '))
  const [plans, setPlans] = useState<PlanDraft[]>(
    product?.plans && product.plans.length > 0
      ? product.plans.map((plan) => ({
          name: plan.name,
          billingType: plan.billingType,
          price: plan.priceAmount === null ? '' : String(plan.priceAmount),
          features: plan.features.join('\n'),
        }))
      : [emptyPlan()],
  )
  const [errors, setErrors] = useState<Record<string, string>>({})

  const fieldId = (field: string) => `admin-product-${uid}-${field}`
  const errorId = (field: string) => `admin-product-${uid}-${field}-error`

  function updatePlan(index: number, patch: Partial<PlanDraft>) {
    setPlans((prev) => prev.map((plan, i) => (i === index ? { ...plan, ...patch } : plan)))
  }

  const meaningfulPlans = plans.filter(
    (plan) =>
      plan.name.trim() !== '' ||
      plan.price.trim() !== '' ||
      plan.features.trim() !== '' ||
      plan.billingType !== 'one_time',
  )

  function validate(): Record<string, string> {
    const next: Record<string, string> = {}
    if (name.trim().length < 3) next.name = 'Nama produk minimal 3 karakter.'
    if (!SLUG_RE.test(slug.trim())) next.slug = 'Slug belum benar. Gunakan huruf kecil, angka, dan tanda hubung.'
    if (!categoryValue) next.category = 'Kategori wajib dipilih. Buat kategori dulu bila belum ada.'
    if (!shortDescription.trim()) next.short_description = 'Deskripsi singkat wajib diisi.'
    if (!description.trim()) next.description = 'Deskripsi lengkap wajib diisi.'
    plans.forEach((plan, index) => {
      if (!meaningfulPlans.includes(plan)) return
      if (!plan.name.trim()) next[`plan_name_${index}`] = 'Nama paket wajib diisi.'
      if (plan.billingType !== 'custom_quote') {
        const price = Number(plan.price)
        if (!plan.price.trim() || !Number.isFinite(price) || price < 0) {
          next[`plan_price_${index}`] = 'Harga wajib berupa angka 0 atau lebih.'
        }
      }
    })
    return next
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    const nextErrors = validate()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    onSubmit({
      name: name.trim(),
      slug: slug.trim(),
      categoryValue,
      productType,
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      status,
      featured,
      targetIndustries: industriesText.split(',').map((item) => item.trim()).filter(Boolean),
      plans: meaningfulPlans.map((plan) => ({
        name: plan.name.trim(),
        billingType: plan.billingType,
        priceAmount:
          plan.billingType === 'custom_quote' ? null : Math.round(Number(plan.price)),
        features: plan.features.split('\n').map((item) => item.trim()).filter(Boolean),
      })),
    })
  }

  function renderError(field: string) {
    if (!errors[field]) return null
    return (
      <p className="field-error" id={errorId(field)} role="alert">
        {errors[field]}
      </p>
    )
  }

  return (
    <form className="admin-product-form" onSubmit={handleSubmit} noValidate>
      <h2 className="admin-form-title">{title}</h2>

      {serverError && (
        <div className="admin-error" role="alert">
          {serverError}
        </div>
      )}

      <div className="admin-form-grid">
        <div className="admin-form-field admin-form-field-full">
          <label htmlFor={fieldId('name')}>Nama produk *</label>
          <input
            id={fieldId('name')}
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (!slugTouched) setSlug(slugify(e.target.value))
            }}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? errorId('name') : undefined}
            required
          />
          {renderError('name')}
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
            aria-invalid={Boolean(errors.slug)}
            aria-describedby={errors.slug ? errorId('slug') : undefined}
            required
          />
          {renderError('slug')}
        </div>

        <div className="admin-form-field">
          <label htmlFor={fieldId('category')}>Kategori *</label>
          <select
            id={fieldId('category')}
            value={categoryValue}
            onChange={(e) => setCategoryValue(e.target.value)}
            aria-invalid={Boolean(errors.category)}
            aria-describedby={errors.category ? errorId('category') : undefined}
            required
          >
            <option value="">— Pilih kategori —</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id} disabled={!category.isActive && category.id !== initialCategory}>
                {category.name}{category.isActive ? '' : ' (nonaktif)'}
              </option>
            ))}
          </select>
          {renderError('category')}
        </div>

        <div className="admin-form-field">
          <label htmlFor={fieldId('type')}>Jenis produk</label>
          <select
            id={fieldId('type')}
            value={productType}
            onChange={(e) => setProductType(e.target.value as AdminProductType)}
          >
            {TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="admin-form-field">
          <label htmlFor={fieldId('status')}>Status</label>
          <select
            id={fieldId('status')}
            value={status}
            onChange={(e) => setStatus(e.target.value as AdminProductStatus)}
          >
            <option value="draft">Draft — tidak tampil publik</option>
            <option value="published">Published — tampil publik</option>
            <option value="archived">Archived — diarsipkan</option>
          </select>
        </div>

        <div className="admin-form-field admin-form-field-full">
          <label htmlFor={fieldId('short_description')}>Deskripsi singkat *</label>
          <input
            id={fieldId('short_description')}
            type="text"
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            aria-invalid={Boolean(errors.short_description)}
            aria-describedby={errors.short_description ? errorId('short_description') : undefined}
            required
          />
          {renderError('short_description')}
        </div>

        <div className="admin-form-field admin-form-field-full">
          <label htmlFor={fieldId('description')}>Deskripsi lengkap *</label>
          <textarea
            id={fieldId('description')}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? errorId('description') : undefined}
            required
          />
          {renderError('description')}
        </div>

        <div className="admin-form-field admin-form-field-full">
          <label htmlFor={fieldId('industries')}>Industri target (pisahkan koma)</label>
          <input
            id={fieldId('industries')}
            type="text"
            placeholder="Contoh: UMKM, kuliner, fashion"
            value={industriesText}
            onChange={(e) => setIndustriesText(e.target.value)}
          />
        </div>

        <div className="admin-form-field admin-form-field-full admin-form-check">
          <label htmlFor={fieldId('featured')}>
            <input
              id={fieldId('featured')}
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
            />
            <span>Tandai sebagai produk unggulan</span>
          </label>
        </div>
      </div>

      <h3 className="admin-form-subtitle">Paket &amp; harga</h3>
      {plans.map((plan, index) => (
        <div className="admin-plan-row" key={`plan-${index}`}>
          <div className="admin-form-field">
            <label htmlFor={fieldId(`plan_name_${index}`)}>Nama paket *</label>
            <input
              id={fieldId(`plan_name_${index}`)}
              type="text"
              placeholder="Contoh: Standalone"
              value={plan.name}
              onChange={(e) => updatePlan(index, { name: e.target.value })}
              aria-invalid={Boolean(errors[`plan_name_${index}`])}
              aria-describedby={errors[`plan_name_${index}`] ? errorId(`plan_name_${index}`) : undefined}
              required
            />
            {renderError(`plan_name_${index}`)}
          </div>

          <div className="admin-form-field">
            <label htmlFor={fieldId(`plan_billing_${index}`)}>Tipe billing</label>
            <select
              id={fieldId(`plan_billing_${index}`)}
              value={plan.billingType}
              onChange={(e) => updatePlan(index, { billingType: e.target.value as BillingType })}
            >
              {BILLING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-form-field">
            <label htmlFor={fieldId(`plan_price_${index}`)}>
              Harga (Rp){plan.billingType === 'custom_quote' ? ' — via konsultasi' : ' *'}
            </label>
            <input
              id={fieldId(`plan_price_${index}`)}
              type="number"
              min="0"
              inputMode="numeric"
              placeholder={plan.billingType === 'custom_quote' ? 'Tidak ditentukan' : 'Contoh: 99000'}
              value={plan.price}
              disabled={plan.billingType === 'custom_quote'}
              onChange={(e) => updatePlan(index, { price: e.target.value })}
              aria-invalid={Boolean(errors[`plan_price_${index}`])}
              aria-describedby={errors[`plan_price_${index}`] ? errorId(`plan_price_${index}`) : undefined}
              required={plan.billingType !== 'custom_quote'}
            />
            {renderError(`plan_price_${index}`)}
          </div>

          <div className="admin-form-field admin-form-field-full">
            <label htmlFor={fieldId(`plan_features_${index}`)}>Fitur paket (satu per baris)</label>
            <textarea
              id={fieldId(`plan_features_${index}`)}
              rows={3}
              placeholder={'Fitur 1\nFitur 2'}
              value={plan.features}
              onChange={(e) => updatePlan(index, { features: e.target.value })}
            />
          </div>

          {plans.length > 1 && (
            <button
              type="button"
              className="btn-outline admin-plan-remove"
              onClick={() => setPlans((prev) => prev.filter((_, i) => i !== index))}
              aria-label={`Hapus paket ${plan.name || index + 1}`}
            >
              Hapus paket
            </button>
          )}
        </div>
      ))}

      <button
        type="button"
        className="btn-outline"
        onClick={() => setPlans((prev) => [...prev, emptyPlan()])}
      >
        + Tambah paket
      </button>

      <button type="submit" className="btn-primary btn-lg admin-form-submit" disabled={submitting}>
        {submitting ? 'Menyimpan…' : product ? 'Simpan Perubahan' : 'Buat Produk'}
      </button>
    </form>
  )
}

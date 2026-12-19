import { useId, useState, type FormEvent } from 'react'
import {
  EBOOK_ACCESS_LABELS,
  FULFILLMENT_TYPE_LABELS,
  PRODUCT_KIND_LABELS,
  SALES_MODEL_LABELS,
  UNDANGAN_FULFILLMENT_LABELS,
  WEBSITE_DOMAIN_HOSTING_LABELS,
  WEBSITE_TYPE_LABELS,
  type BillingType,
  type EbookAccessMethod,
  type FulfillmentType,
  type Product,
  type ProductKind,
  type SalesModel,
  type UndanganFulfillmentType,
  type WebsiteDomainHostingStatus,
  type WebsiteType,
} from '../../data/products'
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
const TYPE_OPTIONS: Array<{ value: AdminProductType; label: string }> = (
  Object.entries(PRODUCT_KIND_LABELS) as Array<[ProductKind, string]>
).map(([value, label]) => ({ value, label }))
const SALES_MODEL_OPTIONS = (
  Object.entries(SALES_MODEL_LABELS) as Array<[SalesModel, string]>
).map(([value, label]) => ({ value, label }))
const FULFILLMENT_OPTIONS = (
  Object.entries(FULFILLMENT_TYPE_LABELS) as Array<[FulfillmentType, string]>
).map(([value, label]) => ({ value, label }))
const EBOOK_ACCESS_OPTIONS = (
  Object.entries(EBOOK_ACCESS_LABELS) as Array<[EbookAccessMethod, string]>
).map(([value, label]) => ({ value, label }))
const UNDANGAN_FULFILLMENT_OPTIONS = (
  Object.entries(UNDANGAN_FULFILLMENT_LABELS) as Array<[UndanganFulfillmentType, string]>
).map(([value, label]) => ({ value, label }))
const WEBSITE_TYPE_OPTIONS = (
  Object.entries(WEBSITE_TYPE_LABELS) as Array<[WebsiteType, string]>
).map(([value, label]) => ({ value, label }))
const WEBSITE_DOMAIN_HOSTING_OPTIONS = (
  Object.entries(WEBSITE_DOMAIN_HOSTING_LABELS) as Array<[WebsiteDomainHostingStatus, string]>
).map(([value, label]) => ({ value, label }))

function parseOptionalPositiveInt(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null
}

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
  // Slug produk lama dipertahankan apa adanya. Produk lama tanpa slug
  // (mis. data seed/demo) mendapat slug valid turunan namanya agar dapat
  // disimpan tanpa mengetik slug manual. Slug produk yang sudah ada tidak
  // pernah diganti diam-diam saat nama diedit (slugTouched selalu true
  // untuk produk existing); hanya produk baru yang slug-nya mengikuti nama.
  const [slug, setSlug] = useState(
    product?.slug?.trim() ? product.slug : product ? slugify(product.name) : '',
  )
  const [slugTouched, setSlugTouched] = useState(Boolean(product))
  const [categoryValue, setCategoryValue] = useState(initialCategory)
  const [productType, setProductType] = useState<AdminProductType>(
    product?.productKind ??
      (product?.orderFlow === 'instant-download'
        ? 'digital'
        : product?.orderFlow === 'analysis-consultation'
          ? 'service'
          : 'digital'),
  )
  const [salesModel, setSalesModel] = useState<SalesModel | ''>(product?.salesModel ?? '')
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType | ''>(product?.fulfillmentType ?? '')
  const [sku, setSku] = useState(product?.sku ?? '')
  const [shortDescription, setShortDescription] = useState(product?.shortDescription ?? '')
  const [description, setDescription] = useState(product?.longDescription ?? '')
  const [status, setStatus] = useState<AdminProductStatus>(product?.status ?? 'draft')
  const [featured, setFeatured] = useState(Boolean(product?.featured))
  const [galleryText, setGalleryText] = useState((product?.gallery ?? []).join(', '))
  const [previewImagesText, setPreviewImagesText] = useState((product?.previewImages ?? []).join(', '))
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

  const selectedCategorySlug = categories.find((c) => c.id === categoryValue)?.slug ?? ''
  const isEbookCategory = selectedCategorySlug === 'ebook'
  const existingEbook = product?.ebookDetails ?? null
  const [ebookFormat, setEbookFormat] = useState(existingEbook?.fileFormat ?? '')
  const [ebookContents, setEbookContents] = useState(existingEbook?.packageContents ?? '')
  const [ebookFileCount, setEbookFileCount] = useState(
    existingEbook?.fileCount === null || existingEbook?.fileCount === undefined ? '' : String(existingEbook.fileCount),
  )
  const [ebookLanguage, setEbookLanguage] = useState(existingEbook?.language ?? '')
  const [ebookVersion, setEbookVersion] = useState(existingEbook?.version ?? '')
  const [ebookAccessMethod, setEbookAccessMethod] = useState<EbookAccessMethod | ''>(
    existingEbook?.accessMethod ?? '',
  )
  const [ebookMaxDownloads, setEbookMaxDownloads] = useState(
    existingEbook?.maxDownloads === null || existingEbook?.maxDownloads === undefined
      ? ''
      : String(existingEbook.maxDownloads),
  )
  const [ebookExpiryDays, setEbookExpiryDays] = useState(
    existingEbook?.downloadExpiryDays === null || existingEbook?.downloadExpiryDays === undefined
      ? ''
      : String(existingEbook.downloadExpiryDays),
  )

  const isUndanganCategory = selectedCategorySlug === 'undangan-desain'
  const existingUndangan = product?.undanganDesainDetails ?? null
  const [undanganEventTypes, setUndanganEventTypes] = useState(existingUndangan?.eventTypes ?? '')
  const [undanganResultFormat, setUndanganResultFormat] = useState(existingUndangan?.resultFormat ?? '')
  const [undanganFulfillment, setUndanganFulfillment] = useState<UndanganFulfillmentType | ''>(
    existingUndangan?.fulfillmentType ?? '',
  )
  const [undanganVariants, setUndanganVariants] = useState(existingUndangan?.designVariants ?? '')
  const [undanganPrintSpecs, setUndanganPrintSpecs] = useState(existingUndangan?.printSpecs ?? '')
  const [undanganRevisionLimit, setUndanganRevisionLimit] = useState(existingUndangan?.revisionLimit ?? '')
  const [undanganRequiresPreview, setUndanganRequiresPreview] = useState(
    Boolean(existingUndangan?.requiresPreview),
  )
  const [undanganEstimatedDuration, setUndanganEstimatedDuration] = useState(
    existingUndangan?.estimatedDuration ?? '',
  )

  const isWebsiteCategory = selectedCategorySlug === 'website'
  const existingWebsite = product?.websiteDetails ?? null
  const [websiteType, setWebsiteType] = useState<WebsiteType | ''>(existingWebsite?.websiteType ?? '')
  const [websitePageCount, setWebsitePageCount] = useState(
    existingWebsite?.pageCount === null || existingWebsite?.pageCount === undefined
      ? ''
      : String(existingWebsite.pageCount),
  )
  const [websiteScope, setWebsiteScope] = useState(existingWebsite?.packageScope ?? '')
  const [websiteMaterials, setWebsiteMaterials] = useState(existingWebsite?.customerMaterials ?? '')
  const [websiteDomainHosting, setWebsiteDomainHosting] = useState<WebsiteDomainHostingStatus | ''>(
    existingWebsite?.domainHostingStatus ?? '',
  )
  const [websiteEstimatedDuration, setWebsiteEstimatedDuration] = useState(
    existingWebsite?.estimatedDuration ?? '',
  )
  const [websiteRevisionLimit, setWebsiteRevisionLimit] = useState(existingWebsite?.revisionLimit ?? '')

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
    if (isEbookCategory) {
      if (!ebookFormat.trim()) next.ebook_format = 'Format file ebook wajib diisi. Contoh: PDF.'
      else if (ebookFormat.trim().length > 50) next.ebook_format = 'Format file maksimal 50 karakter.'
      if (!ebookAccessMethod) next.ebook_access = 'Cara akses ebook wajib dipilih.'
      const numericChecks: Array<[string, string, string]> = [
        [ebookFileCount, 'ebook_file_count', 'Jumlah file harus bilangan bulat 1 atau lebih (kosongkan bila tidak dinyatakan).'],
        [ebookMaxDownloads, 'ebook_max_downloads', 'Batas unduhan harus bilangan bulat 1 atau lebih (kosongkan bila tanpa batas).'],
        [ebookExpiryDays, 'ebook_expiry_days', 'Masa unduh harus bilangan bulat 1 atau lebih (kosongkan bila tanpa batas waktu).'],
      ]
      for (const [value, key, message] of numericChecks) {
        if (value.trim() && parseOptionalPositiveInt(value) === null) next[key] = message
      }
      if (ebookContents.length > 500) next.ebook_contents = 'Isi paket maksimal 500 karakter.'
    }
    if (isUndanganCategory) {
      if (!undanganEventTypes.trim()) next.undangan_event_types = 'Jenis acara/desain wajib diisi.'
      else if (undanganEventTypes.trim().length > 200) {
        next.undangan_event_types = 'Jenis acara/desain maksimal 200 karakter.'
      }
      if (!undanganFulfillment) next.undangan_fulfillment = 'Tipe hasil wajib dipilih.'
      if (
        (undanganFulfillment === 'cetak' || undanganFulfillment === 'digital-dan-cetak') &&
        !undanganPrintSpecs.trim()
      ) {
        next.undangan_print_specs = 'Spesifikasi cetak wajib diisi untuk produk hasil cetak fisik.'
      }
      if (undanganResultFormat.length > 200) next.undangan_result_format = 'Format hasil maksimal 200 karakter.'
      if (undanganVariants.length > 500) next.undangan_variants = 'Pilihan/varian desain maksimal 500 karakter.'
      if (undanganPrintSpecs.length > 300) next.undangan_print_specs = 'Spesifikasi cetak maksimal 300 karakter.'
      if (undanganRevisionLimit.length > 200) next.undangan_revision = 'Ketentuan revisi maksimal 200 karakter.'
      if (undanganEstimatedDuration.length > 100) {
        next.undangan_estimated = 'Estimasi pengerjaan maksimal 100 karakter.'
      }
    }
    if (isWebsiteCategory) {
      if (!websiteType) next.website_type = 'Jenis website wajib dipilih.'
      if (!websiteDomainHosting) next.website_domain_hosting = 'Status domain/hosting wajib dipilih.'
      if (websitePageCount.trim() && parseOptionalPositiveInt(websitePageCount) === null) {
        next.website_page_count =
          'Jumlah halaman harus bilangan bulat 1 atau lebih (kosongkan bila tidak berlaku).'
      }
      if (websiteScope.length > 500) next.website_scope = 'Ruang lingkup paket maksimal 500 karakter.'
      if (websiteMaterials.length > 300) next.website_materials = 'Kebutuhan materi maksimal 300 karakter.'
      if (websiteEstimatedDuration.length > 100) {
        next.website_estimated = 'Estimasi pengerjaan maksimal 100 karakter.'
      }
      if (websiteRevisionLimit.length > 200) next.website_revision = 'Ketentuan revisi maksimal 200 karakter.'
    }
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
      salesModel: salesModel || null,
      fulfillmentType: fulfillmentType || null,
      sku: sku.trim() || null,
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      status,
      featured,
      targetIndustries: industriesText.split(',').map((item) => item.trim()).filter(Boolean),
      gallery: galleryText.split(',').map((item) => item.trim()).filter(Boolean),
      previewImages: previewImagesText.split(',').map((item) => item.trim()).filter(Boolean),
      ebookDetails: isEbookCategory
        ? {
            fileFormat: ebookFormat.trim(),
            packageContents: ebookContents.trim(),
            fileCount: parseOptionalPositiveInt(ebookFileCount),
            language: ebookLanguage.trim(),
            version: ebookVersion.trim(),
            accessMethod: ebookAccessMethod as EbookAccessMethod,
            maxDownloads: parseOptionalPositiveInt(ebookMaxDownloads),
            downloadExpiryDays: parseOptionalPositiveInt(ebookExpiryDays),
          }
        : null,
      undanganDesainDetails: isUndanganCategory
        ? {
            eventTypes: undanganEventTypes.trim(),
            resultFormat: undanganResultFormat.trim(),
            fulfillmentType: undanganFulfillment as UndanganFulfillmentType,
            designVariants: undanganVariants.trim(),
            printSpecs: undanganPrintSpecs.trim(),
            revisionLimit: undanganRevisionLimit.trim(),
            requiresPreview: undanganRequiresPreview,
            estimatedDuration: undanganEstimatedDuration.trim(),
          }
        : null,
      websiteDetails: isWebsiteCategory
        ? {
            websiteType: websiteType as WebsiteType,
            pageCount: parseOptionalPositiveInt(websitePageCount),
            packageScope: websiteScope.trim(),
            customerMaterials: websiteMaterials.trim(),
            domainHostingStatus: websiteDomainHosting as WebsiteDomainHostingStatus,
            estimatedDuration: websiteEstimatedDuration.trim(),
            revisionLimit: websiteRevisionLimit.trim(),
          }
        : null,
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
          <label htmlFor={fieldId('sales_model')}>Model penjualan</label>
          <select
            id={fieldId('sales_model')}
            value={salesModel}
            onChange={(e) => setSalesModel(e.target.value as SalesModel | '')}
          >
            <option value="">— Belum ditetapkan —</option>
            {SALES_MODEL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="admin-form-field">
          <label htmlFor={fieldId('fulfillment_type')}>Jenis penyelesaian</label>
          <select
            id={fieldId('fulfillment_type')}
            value={fulfillmentType}
            onChange={(e) => setFulfillmentType(e.target.value as FulfillmentType | '')}
          >
            <option value="">— Belum ditetapkan —</option>
            {FULFILLMENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="admin-form-field">
          <label htmlFor={fieldId('sku')}>SKU</label>
          <input
            id={fieldId('sku')}
            type="text"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="Opsional, unik bila diisi"
          />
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

        <div className="admin-form-field admin-form-field-full">
          <label htmlFor={fieldId('gallery')}>URL gambar galeri (pisahkan koma)</label>
          <input
            id={fieldId('gallery')}
            type="text"
            placeholder="Contoh: https://cdn.example.com/img1.jpg, https://cdn.example.com/img2.jpg"
            value={galleryText}
            onChange={(e) => setGalleryText(e.target.value)}
          />
          <p className="admin-form-hint">
            Daftar URL gambar produk yang akan ditampilkan di halaman detail. Kosongkan bila tidak ada galeri.
          </p>
        </div>

        <div className="admin-form-field admin-form-field-full">
          <label htmlFor={fieldId('preview_images')}>URL gambar pratinjau/contoh (pisahkan koma)</label>
          <input
            id={fieldId('preview_images')}
            type="text"
            placeholder="Contoh: https://cdn.example.com/preview-1.jpg, https://cdn.example.com/preview-2.jpg"
            value={previewImagesText}
            onChange={(e) => setPreviewImagesText(e.target.value)}
          />
          <p className="admin-form-hint">
            Daftar URL gambar pratinjau/contoh produk yang ditampilkan di halaman detail (carousel). Untuk ebook maksimal 5 halaman pratinjau. Kosongkan bila tidak ada pratinjau.
          </p>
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

      {isEbookCategory && (
        <>
          <h3 className="admin-form-subtitle">Detail Ebook</h3>
          <div className="admin-form-grid">
            <div className="admin-form-field">
              <label htmlFor={fieldId('ebook_format')}>Format file *</label>
              <input
                id={fieldId('ebook_format')}
                type="text"
                placeholder="Contoh: PDF"
                value={ebookFormat}
                onChange={(e) => setEbookFormat(e.target.value)}
                aria-invalid={Boolean(errors.ebook_format)}
                aria-describedby={errors.ebook_format ? errorId('ebook_format') : undefined}
                required
              />
              {renderError('ebook_format')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('ebook_access')}>Cara akses *</label>
              <select
                id={fieldId('ebook_access')}
                value={ebookAccessMethod}
                onChange={(e) => setEbookAccessMethod(e.target.value as EbookAccessMethod)}
                aria-invalid={Boolean(errors.ebook_access)}
                aria-describedby={errors.ebook_access ? errorId('ebook_access') : undefined}
                required
              >
                <option value="">— Pilih cara akses —</option>
                {EBOOK_ACCESS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {renderError('ebook_access')}
            </div>

            <div className="admin-form-field admin-form-field-full">
              <label htmlFor={fieldId('ebook_contents')}>Isi paket ebook</label>
              <textarea
                id={fieldId('ebook_contents')}
                rows={3}
                placeholder="Contoh: 1 file PDF ebook (120 halaman) + 1 file workbook pendamping"
                value={ebookContents}
                onChange={(e) => setEbookContents(e.target.value)}
                aria-invalid={Boolean(errors.ebook_contents)}
                aria-describedby={errors.ebook_contents ? errorId('ebook_contents') : undefined}
              />
              {renderError('ebook_contents')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('ebook_file_count')}>Jumlah file dalam paket</label>
              <input
                id={fieldId('ebook_file_count')}
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="Kosongkan bila tidak dinyatakan"
                value={ebookFileCount}
                onChange={(e) => setEbookFileCount(e.target.value)}
                aria-invalid={Boolean(errors.ebook_file_count)}
                aria-describedby={errors.ebook_file_count ? errorId('ebook_file_count') : undefined}
              />
              {renderError('ebook_file_count')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('ebook_language')}>Bahasa</label>
              <input
                id={fieldId('ebook_language')}
                type="text"
                placeholder="Contoh: Bahasa Indonesia"
                value={ebookLanguage}
                onChange={(e) => setEbookLanguage(e.target.value)}
              />
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('ebook_version')}>Versi / edisi</label>
              <input
                id={fieldId('ebook_version')}
                type="text"
                placeholder="Contoh: Edisi 2026"
                value={ebookVersion}
                onChange={(e) => setEbookVersion(e.target.value)}
              />
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('ebook_max_downloads')}>Batas jumlah unduhan</label>
              <input
                id={fieldId('ebook_max_downloads')}
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="Kosongkan = tanpa batas"
                value={ebookMaxDownloads}
                onChange={(e) => setEbookMaxDownloads(e.target.value)}
                aria-invalid={Boolean(errors.ebook_max_downloads)}
                aria-describedby={errors.ebook_max_downloads ? errorId('ebook_max_downloads') : undefined}
              />
              {renderError('ebook_max_downloads')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('ebook_expiry_days')}>Masa unduh (hari)</label>
              <input
                id={fieldId('ebook_expiry_days')}
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="Kosongkan = tanpa batas waktu"
                value={ebookExpiryDays}
                onChange={(e) => setEbookExpiryDays(e.target.value)}
                aria-invalid={Boolean(errors.ebook_expiry_days)}
                aria-describedby={errors.ebook_expiry_days ? errorId('ebook_expiry_days') : undefined}
              />
              {renderError('ebook_expiry_days')}
            </div>
          </div>
        </>
      )}

      {isUndanganCategory && (
        <>
          <h3 className="admin-form-subtitle">Konfigurasi Undangan &amp; Desain</h3>
          <p className="admin-form-hint">
            Paket file digital/siap cetak tidak mencakup pencetakan atau pengiriman fisik, kecuali produk
            ini secara eksplisit menawarkan hasil cetak pada tipe hasil di bawah.
          </p>
          <div className="admin-form-grid">
            <div className="admin-form-field admin-form-field-full">
              <label htmlFor={fieldId('undangan_event_types')}>Jenis acara/desain *</label>
              <input
                id={fieldId('undangan_event_types')}
                type="text"
                placeholder="Contoh: Pernikahan, khitanan, ulang tahun, company gathering"
                value={undanganEventTypes}
                onChange={(e) => setUndanganEventTypes(e.target.value)}
                aria-invalid={Boolean(errors.undangan_event_types)}
                aria-describedby={errors.undangan_event_types ? errorId('undangan_event_types') : undefined}
                required
              />
              {renderError('undangan_event_types')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('undangan_fulfillment')}>Tipe hasil *</label>
              <select
                id={fieldId('undangan_fulfillment')}
                value={undanganFulfillment}
                onChange={(e) => setUndanganFulfillment(e.target.value as UndanganFulfillmentType)}
                aria-invalid={Boolean(errors.undangan_fulfillment)}
                aria-describedby={errors.undangan_fulfillment ? errorId('undangan_fulfillment') : undefined}
                required
              >
                <option value="">— Pilih tipe hasil —</option>
                {UNDANGAN_FULFILLMENT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {renderError('undangan_fulfillment')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('undangan_result_format')}>Format hasil</label>
              <input
                id={fieldId('undangan_result_format')}
                type="text"
                placeholder="Contoh: Gambar JPG/PNG, halaman web, video MP4"
                value={undanganResultFormat}
                onChange={(e) => setUndanganResultFormat(e.target.value)}
                aria-invalid={Boolean(errors.undangan_result_format)}
                aria-describedby={errors.undangan_result_format ? errorId('undangan_result_format') : undefined}
              />
              {renderError('undangan_result_format')}
            </div>

            <div className="admin-form-field admin-form-field-full">
              <label htmlFor={fieldId('undangan_variants')}>Pilihan/varian desain</label>
              <textarea
                id={fieldId('undangan_variants')}
                rows={2}
                placeholder="Contoh: Tema elegan, rustic krem-cokelat, modern minimalis (satu per baris atau koma)"
                value={undanganVariants}
                onChange={(e) => setUndanganVariants(e.target.value)}
                aria-invalid={Boolean(errors.undangan_variants)}
                aria-describedby={errors.undangan_variants ? errorId('undangan_variants') : undefined}
              />
              {renderError('undangan_variants')}
            </div>

            <div className="admin-form-field admin-form-field-full">
              <label htmlFor={fieldId('undangan_print_specs')}>Spesifikasi cetak (bila ada)</label>
              <input
                id={fieldId('undangan_print_specs')}
                type="text"
                placeholder="Contoh: Art carton 260gsm, A5/A6, laminasi doff — atau spesifikasi file siap cetak"
                value={undanganPrintSpecs}
                onChange={(e) => setUndanganPrintSpecs(e.target.value)}
                aria-invalid={Boolean(errors.undangan_print_specs)}
                aria-describedby={errors.undangan_print_specs ? errorId('undangan_print_specs') : undefined}
              />
              {renderError('undangan_print_specs')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('undangan_revision')}>Ketentuan revisi</label>
              <input
                id={fieldId('undangan_revision')}
                type="text"
                placeholder="Contoh: 2 kali revisi desain mayor"
                value={undanganRevisionLimit}
                onChange={(e) => setUndanganRevisionLimit(e.target.value)}
                aria-invalid={Boolean(errors.undangan_revision)}
                aria-describedby={errors.undangan_revision ? errorId('undangan_revision') : undefined}
              />
              {renderError('undangan_revision')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('undangan_estimated')}>Estimasi pengerjaan</label>
              <input
                id={fieldId('undangan_estimated')}
                type="text"
                placeholder="Contoh: 3–5 hari kerja"
                value={undanganEstimatedDuration}
                onChange={(e) => setUndanganEstimatedDuration(e.target.value)}
                aria-invalid={Boolean(errors.undangan_estimated)}
                aria-describedby={errors.undangan_estimated ? errorId('undangan_estimated') : undefined}
              />
              {renderError('undangan_estimated')}
            </div>

            <div className="admin-form-field admin-form-field-full admin-form-check">
              <label htmlFor={fieldId('undangan_preview')}>
                <input
                  id={fieldId('undangan_preview')}
                  type="checkbox"
                  checked={undanganRequiresPreview}
                  onChange={(e) => setUndanganRequiresPreview(e.target.checked)}
                />
                <span>Pratinjau akhir wajib disetujui pelanggan sebelum produksi/cetak dimulai</span>
              </label>
            </div>
          </div>
        </>
      )}

      {isWebsiteCategory && (
        <>
          <h3 className="admin-form-subtitle">Konfigurasi Website</h3>
          <p className="admin-form-hint">
            Jangan meminta atau menyimpan kata sandi, token, API key, atau kredensial akses apa pun di sini.
            Akses domain/hosting/akun dibahas dengan pelanggan lewat cara aman setelah pemesanan.
          </p>
          <div className="admin-form-grid">
            <div className="admin-form-field">
              <label htmlFor={fieldId('website_type')}>Jenis website *</label>
              <select
                id={fieldId('website_type')}
                value={websiteType}
                onChange={(e) => setWebsiteType(e.target.value as WebsiteType)}
                aria-invalid={Boolean(errors.website_type)}
                aria-describedby={errors.website_type ? errorId('website_type') : undefined}
                required
              >
                <option value="">— Pilih jenis website —</option>
                {WEBSITE_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {renderError('website_type')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('website_page_count')}>Jumlah halaman (bila berlaku)</label>
              <input
                id={fieldId('website_page_count')}
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="Kosongkan bila tidak dinyatakan"
                value={websitePageCount}
                onChange={(e) => setWebsitePageCount(e.target.value)}
                aria-invalid={Boolean(errors.website_page_count)}
                aria-describedby={errors.website_page_count ? errorId('website_page_count') : undefined}
              />
              {renderError('website_page_count')}
            </div>

            <div className="admin-form-field admin-form-field-full">
              <label htmlFor={fieldId('website_scope')}>Fitur/ruang lingkup paket</label>
              <textarea
                id={fieldId('website_scope')}
                rows={3}
                placeholder="Contoh: Beranda, Tentang, Layanan, Galeri, Kontak/WhatsApp, formulir reservasi"
                value={websiteScope}
                onChange={(e) => setWebsiteScope(e.target.value)}
                aria-invalid={Boolean(errors.website_scope)}
                aria-describedby={errors.website_scope ? errorId('website_scope') : undefined}
              />
              {renderError('website_scope')}
            </div>

            <div className="admin-form-field admin-form-field-full">
              <label htmlFor={fieldId('website_materials')}>Materi yang perlu disediakan pelanggan</label>
              <input
                id={fieldId('website_materials')}
                type="text"
                placeholder="Contoh: Teks profil & layanan, foto produk, logo"
                value={websiteMaterials}
                onChange={(e) => setWebsiteMaterials(e.target.value)}
                aria-invalid={Boolean(errors.website_materials)}
                aria-describedby={errors.website_materials ? errorId('website_materials') : undefined}
              />
              {renderError('website_materials')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('website_domain_hosting')}>Status domain/hosting *</label>
              <select
                id={fieldId('website_domain_hosting')}
                value={websiteDomainHosting}
                onChange={(e) => setWebsiteDomainHosting(e.target.value as WebsiteDomainHostingStatus)}
                aria-invalid={Boolean(errors.website_domain_hosting)}
                aria-describedby={errors.website_domain_hosting ? errorId('website_domain_hosting') : undefined}
                required
              >
                <option value="">— Pilih status —</option>
                {WEBSITE_DOMAIN_HOSTING_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {renderError('website_domain_hosting')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('website_estimated')}>Estimasi pengerjaan</label>
              <input
                id={fieldId('website_estimated')}
                type="text"
                placeholder="Contoh: 7 hari kerja"
                value={websiteEstimatedDuration}
                onChange={(e) => setWebsiteEstimatedDuration(e.target.value)}
                aria-invalid={Boolean(errors.website_estimated)}
                aria-describedby={errors.website_estimated ? errorId('website_estimated') : undefined}
              />
              {renderError('website_estimated')}
            </div>

            <div className="admin-form-field">
              <label htmlFor={fieldId('website_revision')}>Ketentuan revisi</label>
              <input
                id={fieldId('website_revision')}
                type="text"
                placeholder="Contoh: 2x revisi per tahap"
                value={websiteRevisionLimit}
                onChange={(e) => setWebsiteRevisionLimit(e.target.value)}
                aria-invalid={Boolean(errors.website_revision)}
                aria-describedby={errors.website_revision ? errorId('website_revision') : undefined}
              />
              {renderError('website_revision')}
            </div>
          </div>
        </>
      )}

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

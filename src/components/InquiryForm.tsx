import { useId, useState, type FormEvent } from 'react'
import { submitInquiry, InquiryApiError, type InquiryResult } from '../lib/api/inquiry'
import { formatJakartaDateTime } from '../lib/datetime'
import { env } from '../lib/env'
import {
  EBOOK_ACCESS_LABELS,
  UNDANGAN_FULFILLMENT_LABELS,
  WEBSITE_DOMAIN_HOSTING_LABELS,
  WEBSITE_TYPE_LABELS,
  formatRupiah,
  type OrderFlowType,
  type Product,
} from '../data/products'
import {
  getInquiryFields,
  getUndanganDesainFields,
  getWebsiteOrderFields,
  type InquiryMode,
} from './inquiryFields'
import './InquiryForm.css'

interface InquiryFormProps {
  productId?: string | null
  productName?: string
  /** Produk terpilih (mode order); dipakai ringkasan khusus Ebook. */
  product?: Product | null
  title: string
  description?: string
  orderFlow?: OrderFlowType
  mode?: InquiryMode
  requirements?: string[]
}

type FieldErrors = Record<string, string>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^[+0-9][0-9\s\-()]{4,29}$/

export function InquiryForm({
  productId = null,
  productName,
  product = null,
  title,
  description,
  orderFlow,
  mode = 'general',
  requirements,
}: InquiryFormProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [contactName, setContactName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [answers, setAnswers] = useState<Record<string, string>>(
    (): Record<string, string> =>
      mode === 'order' && product?.category === 'website' && product.websiteDetails
        ? { jenis_website: WEBSITE_TYPE_LABELS[product.websiteDetails.websiteType] }
        : {},
  )
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState<InquiryResult | null>(null)
  const [submittedAt, setSubmittedAt] = useState<Date | null>(null)

  const isOrder = mode === 'order'
  // Undangan & Desain memakai field intake khusus kategori (bukan field
  // generik custom-design); kategori custom-design lain tidak berubah.
  const isUndanganOrder = isOrder && product?.category === 'undangan-desain'
  // Website memakai field intake khusus kategori Website; Aplikasi dan
  // kategori website-app-automation lain tetap memakai field generik lama.
  const isWebsiteOrder = isOrder && product?.category === 'website'
  const categoryFields = isUndanganOrder
    ? getUndanganDesainFields(product?.undanganDesainDetails)
    : isWebsiteOrder
      ? getWebsiteOrderFields()
      : getInquiryFields(orderFlow)

  // Ebook: ringkasan produk/paket/harga dari data katalog (bukan input klien)
  // dan hanya data nama/email/WhatsApp yang diminta. Harga tidak pernah
  // dikirim klien — yang dikirim hanya plan_id; server memvalidasi paket
  // milik produk (Edge Function create-inquiry) bila backend aktif.
  const isEbookOrder = isOrder && product?.category === 'ebook'
  const pricedPlans = isEbookOrder || isUndanganOrder || isWebsiteOrder
    ? (product?.plans ?? []).filter(
        (plan) => plan.billingType !== 'custom_quote' && plan.priceAmount !== null,
      )
    : []
  const [selectedPlanId, setSelectedPlanId] = useState(pricedPlans[0]?.id ?? '')
  const selectedPlan = pricedPlans.find((plan) => plan.id === selectedPlanId) ?? pricedPlans[0]

  const fieldId = (name: string) => `inquiry-${uid}-${name}`
  const errorId = (name: string) => `inquiry-${uid}-${name}-error`

  function validateClient(): FieldErrors {
    const next: FieldErrors = {}
    if (!contactName.trim()) next.contact_name = 'Nama lengkap wajib diisi.'
    else if (contactName.trim().length > 100) next.contact_name = 'Nama terlalu panjang (maksimal 100 karakter).'
    if (!email.trim()) next.email = 'Alamat email wajib diisi.'
    else if (!EMAIL_RE.test(email.trim())) next.email = 'Format email belum benar. Contoh: nama@bisnis.id.'
    if (businessName.trim().length > 150) next.business_name = 'Nama bisnis terlalu panjang (maksimal 150 karakter).'
    if (!phone.trim() && isOrder) {
      next.phone = 'Nomor HP/WhatsApp wajib diisi agar link/produk dapat dikirimkan ke Anda.'
    } else if (phone.trim() && !PHONE_RE.test(phone.trim())) {
      next.phone = 'Nomor HP/WhatsApp belum benar. Gunakan angka, spasi, tanda -, atau awalan +.'
    }
    for (const field of categoryFields) {
      if (field.required && !(answers[field.key] ?? '').trim()) {
        next[field.key] = `${field.label.replace(/\s*\*$/, '')} wajib diisi.`
      }
    }
    if (isOrder && !consent) {
      next.consent = 'Centang persetujuan kontak terlebih dahulu agar kami dapat menghubungi Anda.'
    }
    if ((isEbookOrder || isUndanganOrder || isWebsiteOrder) && pricedPlans.length > 0 && !selectedPlan) {
      next.plan = 'Paket wajib dipilih.'
    }
    if (!isOrder) {
      if (!message.trim()) next.message = 'Ceritakan kebutuhan Anda terlebih dahulu.'
      else if (message.trim().length < 10) next.message = 'Ceritakan kebutuhan Anda minimal 10 karakter agar kami bisa membantu dengan tepat.'
      else if (message.trim().length > 2000) next.message = 'Pesan terlalu panjang (maksimal 2000 karakter). Ringkas lagi ya.'
    } else if (message.trim().length > 2000) {
      next.message = 'Catatan terlalu panjang (maksimal 2000 karakter). Ringkas lagi ya.'
    }
    return next
  }

  function buildMessage(): string {
    const lines: string[] = []
    if (productName && isOrder) lines.push(`Formulir pesanan produk: ${productName}`)
    if ((isEbookOrder || isUndanganOrder || isWebsiteOrder) && selectedPlan) lines.push(`Paket dipilih: ${selectedPlan.name}`)
    if (productName && mode === 'consultation') lines.push(`Permintaan konsultasi produk: ${productName}`)
    for (const field of categoryFields) {
      const value = (answers[field.key] ?? '').trim()
      if (value) lines.push(`${field.label.replace(/\s*\*$/, '')}: ${value}`)
    }
    if (consent) lines.push('Persetujuan kontak via WhatsApp/email: Ya')
    const note = message.trim()
    if (note) lines.push(isOrder ? `Catatan: ${note}` : note)
    let composed = lines.join('\n')
    if (composed.length < 10) composed += '\nMohon dihubungi untuk tindak lanjut.'
    return composed.slice(0, 2000)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    const clientErrors = validateClient()
    setErrors(clientErrors)
    setGeneralError(null)
    if (Object.keys(clientErrors).length > 0) return

    setSubmitting(true)
    try {
      const result = await submitInquiry({
        product_id: productId,
        plan_id: isEbookOrder || isUndanganOrder ? selectedPlan?.id ?? null : null,
        contact_name: contactName.trim(),
        business_name: businessName.trim() ? businessName.trim() : null,
        email: email.trim(),
        phone: phone.trim() ? phone.trim() : null,
        message: buildMessage(),
        website,
      })
      setSuccess(result)
      setSubmittedAt(new Date())
    } catch (error) {
      if (error instanceof InquiryApiError) {
        if (error.fields) {
          const mapped: FieldErrors = {}
          for (const [key, messages] of Object.entries(error.fields)) {
            if (key in mapped || messages.length === 0) continue
            ;(mapped as Record<string, string>)[key] = messages[0]
          }
          setErrors(mapped)
        }
        setGeneralError(error.message)
      } else {
        setGeneralError('Permintaan belum bisa disimpan. Periksa koneksi Anda lalu coba lagi.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function resetForm() {
    setSuccess(null)
    setSubmittedAt(null)
    setErrors({})
    setGeneralError(null)
    setContactName('')
    setBusinessName('')
    setEmail('')
    setPhone('')
    setMessage('')
    setAnswers({})
    setSelectedPlanId(pricedPlans[0]?.id ?? '')
    setConsent(false)
    setWebsite('')
  }

  if (success) {
    return (
      <div className="inquiry-success" role="status">
        <h3>{isOrder ? '✅ Pesanan Terkirim' : '✅ Permintaan Terkirim'}</h3>
        <p>
          {isOrder
            ? 'Terima kasih! Tim kami akan menghubungi Anda melalui WhatsApp/email untuk konfirmasi pembayaran dan pengiriman akses produk.'
            : 'Terima kasih! Tim kami akan menghubungi Anda melalui email yang diberikan.'}
        </p>
        {success.reference_code && (
          <p>
            Nomor referensi Anda: <strong className="inquiry-reference">{success.reference_code}</strong>
          </p>
        )}
        {submittedAt && (
          <p className="inquiry-timestamp">
            Waktu kirim (WIB):{' '}
            <time dateTime={submittedAt.toISOString()}>{formatJakartaDateTime(submittedAt)}</time>
          </p>
        )}
        {env.isUsingMockApi() && (
          <p className="inquiry-demo-note">Mode demo: data hanya tersimpan di mock sesi browser ini.</p>
        )}
        <button type="button" className="btn-outline" onClick={resetForm}>
          {isOrder ? 'Kirim Pesanan Lain' : 'Kirim Permintaan Lain'}
        </button>
      </div>
    )
  }

  return (
    <form className="inquiry-form" onSubmit={handleSubmit} noValidate>
      <h2 className="inquiry-title">{title}</h2>
      {description && <p className="inquiry-description">{description}</p>}
      {productName && (
        <p className="inquiry-product">
          Produk: <strong>{productName}</strong>
        </p>
      )}

      {isEbookOrder && product && (
        <div className="inquiry-order-summary">
          <p>
            <strong>Ringkasan pesanan</strong>
          </p>
          {pricedPlans.length > 1 ? (
            <div className="inquiry-field">
              <label htmlFor={fieldId('plan')}>Paket *</label>
              <select
                id={fieldId('plan')}
                value={selectedPlan?.id ?? ''}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                aria-invalid={Boolean(errors.plan)}
                aria-describedby={errors.plan ? errorId('plan') : undefined}
                required
              >
                {pricedPlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} — {formatRupiah(plan.priceAmount ?? 0)}
                  </option>
                ))}
              </select>
              {errors.plan && (
                <p className="field-error" id={errorId('plan')} role="alert">{errors.plan}</p>
              )}
            </div>
          ) : selectedPlan ? (
            <p>Paket: <strong>{selectedPlan.name}</strong></p>
          ) : null}
          <p>
            Harga:{' '}
            <strong>
              {selectedPlan ? formatRupiah(selectedPlan.priceAmount ?? 0) : (product.priceLabel ?? formatRupiah(product.price))}
            </strong>
          </p>
          {product.ebookDetails && (
            <ul>
              <li>Format file: {product.ebookDetails.fileFormat}</li>
              {product.ebookDetails.packageContents && <li>Isi paket: {product.ebookDetails.packageContents}</li>}
              {product.ebookDetails.fileCount !== null && <li>Jumlah file: {product.ebookDetails.fileCount}</li>}
              {product.ebookDetails.language && <li>Bahasa: {product.ebookDetails.language}</li>}
              {product.ebookDetails.version && <li>Versi: {product.ebookDetails.version}</li>}
              <li>Cara akses: {EBOOK_ACCESS_LABELS[product.ebookDetails.accessMethod]}</li>
              {product.ebookDetails.maxDownloads !== null && (
                <li>Batas unduhan: {product.ebookDetails.maxDownloads} kali</li>
              )}
              {product.ebookDetails.downloadExpiryDays !== null && (
                <li>Masa unduh: {product.ebookDetails.downloadExpiryDays} hari sejak akses diberikan</li>
              )}
            </ul>
          )}
          <p className="inquiry-order-summary-note">
            Pembayaran dilakukan dengan transfer manual penuh setelah pesanan Anda diterima — instruksi
            pembayaran resmi akan dikirim tim kami, dan akses ebook diberikan setelah bukti transfer
            diverifikasi admin. Tidak ada pembayaran otomatis pada formulir ini.
          </p>
        </div>
      )}

      {isUndanganOrder && product && (
        <div className="inquiry-order-summary">
          <p>
            <strong>Ringkasan pilihan</strong>
          </p>
          {pricedPlans.length > 1 ? (
            <div className="inquiry-field">
              <label htmlFor={fieldId('plan')}>Paket *</label>
              <select
                id={fieldId('plan')}
                value={selectedPlan?.id ?? ''}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                aria-invalid={Boolean(errors.plan)}
                aria-describedby={errors.plan ? errorId('plan') : undefined}
                required
              >
                {pricedPlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} — {formatRupiah(plan.priceAmount ?? 0)}
                  </option>
                ))}
              </select>
              {errors.plan && (
                <p className="field-error" id={errorId('plan')} role="alert">{errors.plan}</p>
              )}
            </div>
          ) : selectedPlan ? (
            <p>Paket: <strong>{selectedPlan.name}</strong></p>
          ) : null}
          <p>
            Harga:{' '}
            <strong>
              {selectedPlan ? formatRupiah(selectedPlan.priceAmount ?? 0) : (product.priceLabel ?? formatRupiah(product.price))}
            </strong>
          </p>
          <ul>
            {product.undanganDesainDetails?.estimatedDuration ? (
              <li>Estimasi pengerjaan: {product.undanganDesainDetails.estimatedDuration}</li>
            ) : product.estimatedDays > 0 ? (
              <li>Estimasi pengerjaan: ±{product.estimatedDays} hari</li>
            ) : product.estimatedText ? (
              <li>Estimasi pengerjaan: {product.estimatedText}</li>
            ) : null}
            <li>
              Revisi:{' '}
              {product.undanganDesainDetails?.revisionLimit
                ? product.undanganDesainDetails.revisionLimit
                : product.revisionPolicy}
            </li>
            {product.undanganDesainDetails && (
              <li>Hasil: {UNDANGAN_FULFILLMENT_LABELS[product.undanganDesainDetails.fulfillmentType]}</li>
            )}
            {product.undanganDesainDetails?.designVariants && (
              <li>Pilihan desain: {product.undanganDesainDetails.designVariants}</li>
            )}
            {product.undanganDesainDetails?.printSpecs && (
              <li>Spesifikasi cetak: {product.undanganDesainDetails.printSpecs}</li>
            )}
            {product.undanganDesainDetails?.requiresPreview && (
              <li>Pratinjau akhir akan dikirim untuk persetujuan Anda sebelum produksi dimulai.</li>
            )}
          </ul>
          {product.undanganDesainDetails?.fulfillmentType === 'digital' && (
            <p className="inquiry-order-summary-note">
              Hasil berupa file digital/siap cetak — tidak termasuk pencetakan, finishing, atau pengiriman
              barang fisik.
            </p>
          )}
          <p className="inquiry-order-summary-note">
            Pembayaran dilakukan dengan transfer manual penuh setelah pesanan Anda diterima — instruksi
            pembayaran resmi akan dikirim tim kami, dan pengerjaan dimulai setelah bukti transfer
            diverifikasi admin. Tidak ada pembayaran otomatis pada formulir ini.
          </p>
        </div>
      )}

      {isWebsiteOrder && product && (
        <div className="inquiry-order-summary">
          <p>
            <strong>Ringkasan paket</strong>
          </p>
          {pricedPlans.length > 1 ? (
            <div className="inquiry-field">
              <label htmlFor={fieldId('plan')}>Paket *</label>
              <select
                id={fieldId('plan')}
                value={selectedPlan?.id ?? ''}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                aria-invalid={Boolean(errors.plan)}
                aria-describedby={errors.plan ? errorId('plan') : undefined}
                required
              >
                {pricedPlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} — {formatRupiah(plan.priceAmount ?? 0)}
                  </option>
                ))}
              </select>
              {errors.plan && (
                <p className="field-error" id={errorId('plan')} role="alert">{errors.plan}</p>
              )}
            </div>
          ) : selectedPlan ? (
            <p>Paket: <strong>{selectedPlan.name}</strong></p>
          ) : null}
          <p>
            Harga:{' '}
            <strong>
              {selectedPlan ? formatRupiah(selectedPlan.priceAmount ?? 0) : (product.priceLabel ?? formatRupiah(product.price))}
            </strong>
          </p>
          <ul>
            {product.websiteDetails && (
              <li>Jenis website: {WEBSITE_TYPE_LABELS[product.websiteDetails.websiteType]}</li>
            )}
            {product.websiteDetails?.pageCount !== null && product.websiteDetails?.pageCount !== undefined && (
              <li>Jumlah halaman: {product.websiteDetails.pageCount} halaman</li>
            )}
            {product.websiteDetails?.packageScope && (
              <li>Ruang lingkup paket: {product.websiteDetails.packageScope}</li>
            )}
            {product.websiteDetails?.customerMaterials && (
              <li>Materi yang perlu Anda siapkan: {product.websiteDetails.customerMaterials}</li>
            )}
            {product.websiteDetails && (
              <li>{WEBSITE_DOMAIN_HOSTING_LABELS[product.websiteDetails.domainHostingStatus]}</li>
            )}
            {product.websiteDetails?.estimatedDuration ? (
              <li>Estimasi pengerjaan: {product.websiteDetails.estimatedDuration}</li>
            ) : product.estimatedDays > 0 ? (
              <li>Estimasi pengerjaan: ±{product.estimatedDays} hari</li>
            ) : product.estimatedText ? (
              <li>Estimasi pengerjaan: {product.estimatedText}</li>
            ) : null}
            <li>
              Revisi:{' '}
              {product.websiteDetails?.revisionLimit
                ? product.websiteDetails.revisionLimit
                : product.revisionPolicy}
            </li>
          </ul>
          <p className="inquiry-order-summary-note">
            Jangan kirim kata sandi atau kredensial domain, hosting, email, maupun akun pihak ketiga melalui
            formulir ini. Bila akses diperlukan, pengaturannya akan dibahas lewat cara aman setelah pesanan
            Anda diterima.
          </p>
          <p className="inquiry-order-summary-note">
            Pembayaran dilakukan dengan transfer manual penuh setelah pesanan Anda diterima — instruksi
            pembayaran resmi akan dikirim tim kami, dan pengerjaan dimulai setelah bukti transfer
            diverifikasi admin. Tidak ada pembayaran otomatis pada formulir ini.
          </p>
        </div>
      )}

      {requirements && requirements.length > 0 && (
        <div className="inquiry-requirements">
          <p>
            <strong>Yang perlu Anda siapkan:</strong>
          </p>
          <ul>
            {requirements.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {generalError && (
        <div className="inquiry-alert" role="alert">
          {generalError}
        </div>
      )}

      <div className="inquiry-grid">
        <div className="inquiry-field">
          <label htmlFor={fieldId('contact_name')}>Nama Lengkap *</label>
          <input
            id={fieldId('contact_name')}
            type="text"
            autoComplete="name"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            aria-invalid={Boolean(errors.contact_name)}
            aria-describedby={errors.contact_name ? errorId('contact_name') : undefined}
            required
          />
          {errors.contact_name && (
            <p className="field-error" id={errorId('contact_name')} role="alert">{errors.contact_name}</p>
          )}
        </div>

        {!(isEbookOrder || isUndanganOrder || isWebsiteOrder) && (
          <div className="inquiry-field">
            <label htmlFor={fieldId('business_name')}>Nama Bisnis / Usaha</label>
            <input
              id={fieldId('business_name')}
              type="text"
              autoComplete="organization"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              aria-invalid={Boolean(errors.business_name)}
              aria-describedby={errors.business_name ? errorId('business_name') : undefined}
            />
            {errors.business_name && (
              <p className="field-error" id={errorId('business_name')} role="alert">{errors.business_name}</p>
            )}
          </div>
        )}

        <div className="inquiry-field">
          <label htmlFor={fieldId('email')}>Email *</label>
          <input
            id={fieldId('email')}
            type="email"
            autoComplete="email"
            placeholder="nama@bisnis.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? errorId('email') : undefined}
            required
          />
          {errors.email && (
            <p className="field-error" id={errorId('email')} role="alert">{errors.email}</p>
          )}
        </div>

        <div className="inquiry-field">
          <label htmlFor={fieldId('phone')}>
            Nomor HP / WhatsApp{isOrder ? ' *' : ''}
          </label>
          <input
            id={fieldId('phone')}
            type="tel"
            autoComplete="tel"
            placeholder="+62 812 3456 7890"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? errorId('phone') : undefined}
            required={isOrder}
          />
          {errors.phone && (
            <p className="field-error" id={errorId('phone')} role="alert">{errors.phone}</p>
          )}
        </div>
      </div>

      {categoryFields.length > 0 && (
        <>
          <h3 className="inquiry-section-title">Detail sesuai jenis produk</h3>
          <div className="inquiry-grid">
            {categoryFields.map((field) => (
              <div
                key={field.key}
                className={`inquiry-field${field.fullWidth || field.type === 'textarea' ? ' inquiry-field-full' : ''}`}
              >
                <label htmlFor={fieldId(field.key)}>{field.label}</label>
                {field.type === 'textarea' && (
                  <textarea
                    id={fieldId(field.key)}
                    rows={3}
                    placeholder={field.placeholder}
                    value={answers[field.key] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    aria-invalid={Boolean(errors[field.key])}
                    aria-describedby={errors[field.key] ? errorId(field.key) : undefined}
                    required={field.required}
                  />
                )}
                {field.type === 'select' && (
                  <select
                    id={fieldId(field.key)}
                    value={answers[field.key] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    aria-invalid={Boolean(errors[field.key])}
                    aria-describedby={errors[field.key] ? errorId(field.key) : undefined}
                    required={field.required}
                  >
                    <option value="">— Pilih —</option>
                    {(field.options ?? []).map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                )}
                {(field.type === 'text' || field.type === 'date' || field.type === 'number') && (
                  <input
                    id={fieldId(field.key)}
                    type={field.type}
                    placeholder={field.placeholder}
                    value={answers[field.key] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    aria-invalid={Boolean(errors[field.key])}
                    aria-describedby={errors[field.key] ? errorId(field.key) : undefined}
                    required={field.required}
                  />
                )}
                {errors[field.key] && (
                  <p className="field-error" id={errorId(field.key)} role="alert">{errors[field.key]}</p>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {!(isEbookOrder || isUndanganOrder || isWebsiteOrder) && (
        <div className="inquiry-field">
          <label htmlFor={fieldId('message')}>
            {isOrder ? 'Catatan untuk tim kami (opsional)' : 'Ceritakan Kebutuhan Anda *'}
          </label>
        <textarea
          id={fieldId('message')}
          rows={isOrder ? 3 : 5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? errorId('message') : undefined}
          required={!isOrder}
        />
        {errors.message && (
          <p className="field-error" id={errorId('message')} role="alert">{errors.message}</p>
        )}
        </div>
      )}

      <div className="inquiry-field inquiry-consent">
        <label htmlFor={fieldId('consent')}>
          <input
            id={fieldId('consent')}
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? errorId('consent') : undefined}
            required={isOrder}
          />
          <span>
            Saya bersedia dihubungi via WhatsApp dan/atau email mengenai {isOrder ? 'pesanan' : 'permintaan'} ini.
            {isOrder ? ' *' : ''}
          </span>
        </label>
        {errors.consent && (
          <p className="field-error" id={errorId('consent')} role="alert">{errors.consent}</p>
        )}
      </div>

      <div className="hp-field" aria-hidden="true">
        <label htmlFor={fieldId('website')}>
          Website (abaikan)
          <input
            id={fieldId('website')}
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>

      <button type="submit" className="btn-primary btn-lg inquiry-submit" disabled={submitting}>
        {submitting ? 'Mengirim…' : isOrder ? 'Kirim Pesanan' : 'Kirim Permintaan'}
      </button>
      <p className="inquiry-privacy-note">
        Data hanya digunakan untuk menindaklanjuti permintaan Anda. *wajib diisi
        {env.isUsingMockApi() ? ' · Mode demo (MSW): tidak ada backend nyata.' : ''}
      </p>
    </form>
  )
}

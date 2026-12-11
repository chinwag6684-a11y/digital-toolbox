import { useId, useState, type FormEvent } from 'react'
import { submitInquiry, InquiryApiError, type InquiryResult } from '../lib/api/inquiry'
import { formatJakartaDateTime } from '../lib/datetime'
import { env } from '../lib/env'
import type { OrderFlowType } from '../data/products'
import { getInquiryFields, type InquiryMode } from './inquiryFields'
import './InquiryForm.css'

interface InquiryFormProps {
  productId?: string | null
  productName?: string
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
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState<InquiryResult | null>(null)
  const [submittedAt, setSubmittedAt] = useState<Date | null>(null)

  const isOrder = mode === 'order'
  const categoryFields = getInquiryFields(orderFlow)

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
        plan_id: null,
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

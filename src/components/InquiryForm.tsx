import { useId, useState, type FormEvent } from 'react'
import { submitInquiry, InquiryApiError, type InquiryResult } from '../lib/api/inquiry'
import { formatJakartaDateTime } from '../lib/datetime'
import { env } from '../lib/env'
import './InquiryForm.css'

interface InquiryFormProps {
  productId?: string | null
  productName?: string
  title: string
  description?: string
}

type FieldErrors = Partial<Record<'contact_name' | 'business_name' | 'email' | 'phone' | 'message', string>>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^[+0-9][0-9\s\-()]{4,29}$/

export function InquiryForm({ productId = null, productName, title, description }: InquiryFormProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [contactName, setContactName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState<InquiryResult | null>(null)
  const [submittedAt, setSubmittedAt] = useState<Date | null>(null)

  const fieldId = (name: string) => `inquiry-${uid}-${name}`
  const errorId = (name: string) => `inquiry-${uid}-${name}-error`

  function validateClient(): FieldErrors {
    const next: FieldErrors = {}
    if (!contactName.trim()) next.contact_name = 'Nama lengkap wajib diisi.'
    else if (contactName.trim().length > 100) next.contact_name = 'Nama terlalu panjang (maksimal 100 karakter).'
    if (!email.trim()) next.email = 'Alamat email wajib diisi.'
    else if (!EMAIL_RE.test(email.trim())) next.email = 'Format email belum benar. Contoh: nama@bisnis.id.'
    if (businessName.trim().length > 150) next.business_name = 'Nama bisnis terlalu panjang (maksimal 150 karakter).'
    if (phone.trim() && !PHONE_RE.test(phone.trim())) next.phone = 'Nomor HP/WhatsApp belum benar. Gunakan angka, spasi, tanda -, atau awalan +.'
    if (!message.trim()) next.message = 'Ceritakan kebutuhan Anda terlebih dahulu.'
    else if (message.trim().length < 10) next.message = 'Ceritakan kebutuhan Anda minimal 10 karakter agar kami bisa membantu dengan tepat.'
    else if (message.trim().length > 2000) next.message = 'Pesan terlalu panjang (maksimal 2000 karakter). Ringkas lagi ya.'
    return next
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
        message: message.trim(),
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
    setWebsite('')
  }

  if (success) {
    return (
      <div className="inquiry-success" role="status">
        <h3>✅ Permintaan Terkirim</h3>
        <p>Terima kasih! Tim kami akan menghubungi Anda melalui email yang diberikan.</p>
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
          Kirim Permintaan Lain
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
          <label htmlFor={fieldId('phone')}>Nomor HP / WhatsApp</label>
          <input
            id={fieldId('phone')}
            type="tel"
            autoComplete="tel"
            placeholder="+62 812 3456 7890"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? errorId('phone') : undefined}
          />
          {errors.phone && (
            <p className="field-error" id={errorId('phone')} role="alert">{errors.phone}</p>
          )}
        </div>
      </div>

      <div className="inquiry-field">
        <label htmlFor={fieldId('message')}>Ceritakan Kebutuhan Anda *</label>
        <textarea
          id={fieldId('message')}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? errorId('message') : undefined}
          required
        />
        {errors.message && (
          <p className="field-error" id={errorId('message')} role="alert">{errors.message}</p>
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
        {submitting ? 'Mengirim…' : 'Kirim Permintaan'}
      </button>
      <p className="inquiry-privacy-note">
        Data hanya digunakan untuk menindaklanjuti permintaan Anda. *wajib diisi
        {env.isUsingMockApi() ? ' · Mode demo (MSW): tidak ada backend nyata.' : ''}
      </p>
    </form>
  )
}

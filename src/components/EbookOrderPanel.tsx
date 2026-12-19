import { useEffect, useId, useState } from 'react'
import {
  formatRupiah,
  getProductPriceLabel,
  type Product,
} from '../data/products'
import {
  createEbookOrder,
  fetchEbookOrder,
  fetchPaymentInstructions,
  OrderApiError,
  submitPaymentProof,
} from '../lib/orders/api'
import {
  MAX_PROOF_BYTES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHODS,
  PAYMENT_STATUS_LABELS,
  FULFILLMENT_STATUS_LABELS,
  PROOF_ACCEPTED_TYPES,
  type CustomerOrderView,
  type PaymentInstruction,
  type PaymentMethod,
} from '../lib/orders/orders'
import './InquiryForm.css'
import './EbookOrderPanel.css'

interface Props {
  product: Product
}

type Step = 'form' | 'created' | 'tracking'

function storageKey(productId: string): string {
  return `catalog-order:${productId}`
}

function readSavedAccess(productId: string): { orderCode: string; accessToken: string } | null {
  try {
    const raw =
      sessionStorage.getItem(storageKey(productId)) ??
      sessionStorage.getItem(`ebook-order:${productId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { orderCode?: string; accessToken?: string }
    if (parsed.orderCode && parsed.accessToken) {
      return { orderCode: parsed.orderCode, accessToken: parsed.accessToken }
    }
  } catch {
    // penyimpanan sesi tidak tersedia — pelanggan dapat memasukkan manual
  }
  return null
}

function fieldErrors(error: unknown): Record<string, string[]> {
  return error instanceof OrderApiError ? (error.fields ?? {}) : {}
}

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export function CatalogOrderPanel({ product }: Props) {
  const isEbook = product.category === 'ebook'
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [step, setStep] = useState<Step>('form')
  const [instructions, setInstructions] = useState<PaymentInstruction[]>([])
  const [instructionsError, setInstructionsError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [method, setMethod] = useState<PaymentMethod | ''>('')
  const [website, setWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string[]>>({})
  const [formFailure, setFormFailure] = useState<string | null>(null)

  const [savedAccess] = useState(() => readSavedAccess(product.id))
  const [createdCode, setCreatedCode] = useState<string | null>(() => savedAccess?.orderCode ?? null)
  const [createdToken, setCreatedToken] = useState<string | null>(() => savedAccess?.accessToken ?? null)
  const [createdTotal, setCreatedTotal] = useState<number | null>(null)
  const [createdInstruction, setCreatedInstruction] = useState<PaymentInstruction | null>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)
  const [proofSending, setProofSending] = useState(false)
  const [proofSent, setProofSent] = useState(false)

  const [trackCode, setTrackCode] = useState(() => savedAccess?.orderCode ?? '')
  const [trackToken, setTrackToken] = useState(() => savedAccess?.accessToken ?? '')
  const [tracking, setTracking] = useState(false)
  const [trackFailure, setTrackFailure] = useState<string | null>(null)
  const [trackedOrder, setTrackedOrder] = useState<CustomerOrderView | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchPaymentInstructions()
      .then((rows) => {
        if (cancelled) return
        setInstructions(rows)
        if (rows.length === 1) setMethod(rows[0].method)
      })
      .catch(() => {
        if (!cancelled) setInstructionsError('Instruksi pembayaran belum dapat dimuat. Muat ulang halaman lalu coba lagi.')
      })
    return () => {
      cancelled = true
    }
  }, [product.id])

  const instructionFor = (value: PaymentMethod) => instructions.find((i) => i.method === value)

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    setFormFailure(null)
    setFormErrors({})
    const clientErrors: Record<string, string[]> = {}
    if (!name.trim()) clientErrors.customerName = ['Nama lengkap wajib diisi.']
    if (!email.trim()) clientErrors.customerEmail = ['Alamat email wajib diisi.']
    if (!whatsapp.trim()) clientErrors.customerWhatsapp = ['Nomor WhatsApp wajib diisi.']
    if (!method) clientErrors.paymentMethod = ['Pilih metode pembayaran.']
    if (Object.keys(clientErrors).length > 0) {
      setFormErrors(clientErrors)
      return
    }
    if (!method) return
    setSubmitting(true)
    try {
      const result = await createEbookOrder({
        productId: product.id,
        paymentMethod: method,
        customerName: name.trim(),
        customerEmail: email.trim(),
        customerWhatsapp: whatsapp.trim(),
        website,
      })
      const order = result.order
      setCreatedCode(order.orderCode)
      setCreatedToken(result.accessToken)
      setCreatedTotal(order.totalAmount)
      setCreatedInstruction(
        instructions.find((i) => i.method === order.paymentMethod) ?? {
          method: order.paymentMethod,
          accountLabel: order.instructionSnapshot.accountLabel,
          accountDetail: order.instructionSnapshot.accountDetail,
          instructions: order.instructionSnapshot.instructions,
          isActive: true,
          updatedAt: order.createdAt,
        },
      )
      setTrackCode(order.orderCode)
      setTrackToken(result.accessToken)
      try {
        sessionStorage.setItem(
          storageKey(product.id),
          JSON.stringify({ orderCode: order.orderCode, accessToken: result.accessToken }),
        )
      } catch {
        // abaikan bila sesi tidak dapat disimpan
      }
      setProofSent(false)
      setStep('created')
    } catch (error) {
      const fields = fieldErrors(error)
      if (Object.keys(fields).length > 0) setFormErrors(fields)
      else setFormFailure(errorText(error, 'Order belum dapat dibuat. Coba lagi.'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmitProof(event: React.FormEvent) {
    event.preventDefault()
    setProofError(null)
    if (!createdCode || !createdToken) {
      setProofError('Order belum dibuat. Selesaikan langkah pemesanan dulu.')
      return
    }
    if (!proofFile) {
      setProofError('Pilih berkas bukti transfer terlebih dahulu.')
      return
    }
    if (!(PROOF_ACCEPTED_TYPES as readonly string[]).includes(proofFile.type)) {
      setProofError('Format bukti belum didukung. Gunakan JPG, PNG, WebP, atau PDF.')
      return
    }
    if (proofFile.size > MAX_PROOF_BYTES) {
      setProofError('Berkas bukti terlalu besar. Maksimal 5 MB.')
      return
    }
    setProofSending(true)
    try {
      await submitPaymentProof(createdCode, createdToken, proofFile)
      setProofSent(true)
      setProofFile(null)
    } catch (error) {
      setProofError(errorText(error, 'Bukti belum dapat dikirim. Coba lagi.'))
    } finally {
      setProofSending(false)
    }
  }

  async function handleTrack(event: React.FormEvent) {
    event.preventDefault()
    setTrackFailure(null)
    setTrackedOrder(null)
    if (!trackCode.trim() || !trackToken.trim()) {
      setTrackFailure('Isi kode order dan token akses terlebih dahulu.')
      return
    }
    setTracking(true)
    try {
      const view = await fetchEbookOrder(trackCode.trim(), trackToken.trim())
      setTrackedOrder(view)
    } catch (error) {
      setTrackFailure(errorText(error, 'Status order belum dapat dimuat.'))
    } finally {
      setTracking(false)
    }
  }

  const showCreatedStep = step === 'created' && createdCode

  return (
    <div className="ebook-order-panel" aria-label="Formulir pemesanan produk">
      <h2 className="inquiry-title">{isEbook ? 'Pesan Ebook Ini' : 'Pesan Layanan Ini'}</h2>
      <p className="inquiry-description">
        Tanpa akun. Isi data singkat, transfer lunas sesuai instruksi admin, lalu unggah bukti
        pembayaran. {isEbook ? 'Ebook dikirim' : 'Pengerjaan dimulai'} setelah bukti diverifikasi admin.
      </p>

      <div className="ebook-order-steps" role="tablist" aria-label="Langkah pemesanan">
        <button
          type="button"
          role="tab"
          aria-selected={step === 'form'}
          className={`ebook-order-step-tab${step === 'form' ? ' active' : ''}`}
          onClick={() => setStep('form')}
        >
          1. Data &amp; Pembayaran
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={Boolean(showCreatedStep)}
          className={`ebook-order-step-tab${showCreatedStep ? ' active' : ''}`}
          disabled={!createdCode}
          onClick={() => setStep('created')}
        >
          2. Instruksi &amp; Bukti
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={step === 'tracking'}
          className={`ebook-order-step-tab${step === 'tracking' ? ' active' : ''}`}
          onClick={() => setStep('tracking')}
        >
          3. Status Order
        </button>
      </div>

      {step === 'form' && (
        <form onSubmit={handleCreate} noValidate>
          <div className="inquiry-order-summary" aria-label="Ringkasan produk">
            <p>
              <strong>{product.name}</strong>
            </p>
            <ul>
              <li>
                Harga katalog: {getProductPriceLabel(product)}
              </li>
              <li>Pembayaran manual lunas penuh, tanpa DP.</li>
              <li>Total final ditentukan server saat order dibuat.</li>
            </ul>
          </div>

          <div className="inquiry-grid">
            <div className="inquiry-field inquiry-field-full">
              <label htmlFor={`eo-${uid}-name`}>Nama lengkap *</label>
              <input
                id={`eo-${uid}-name`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                aria-invalid={Boolean(formErrors.customerName)}
                aria-describedby={formErrors.customerName ? `eo-${uid}-name-err` : undefined}
              />
              {formErrors.customerName && (
                <span id={`eo-${uid}-name-err`} className="field-error" role="alert">
                  {formErrors.customerName.join(' ')}
                </span>
              )}
            </div>
            <div className="inquiry-field">
              <label htmlFor={`eo-${uid}-email`}>Alamat email *</label>
              <input
                id={`eo-${uid}-email`}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                aria-invalid={Boolean(formErrors.customerEmail)}
                aria-describedby={formErrors.customerEmail ? `eo-${uid}-email-err` : undefined}
              />
              {formErrors.customerEmail && (
                <span id={`eo-${uid}-email-err`} className="field-error" role="alert">
                  {formErrors.customerEmail.join(' ')}
                </span>
              )}
            </div>
            <div className="inquiry-field">
              <label htmlFor={`eo-${uid}-wa`}>Nomor WhatsApp *</label>
              <input
                id={`eo-${uid}-wa`}
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                autoComplete="tel"
                placeholder="08xxxxxxxxxx"
                aria-invalid={Boolean(formErrors.customerWhatsapp)}
                aria-describedby={formErrors.customerWhatsapp ? `eo-${uid}-wa-err` : undefined}
              />
              {formErrors.customerWhatsapp && (
                <span id={`eo-${uid}-wa-err`} className="field-error" role="alert">
                  {formErrors.customerWhatsapp.join(' ')}
                </span>
              )}
            </div>
          </div>

          <fieldset className="ebook-order-methods">
            <legend>Metode pembayaran (transfer manual lunas penuh) *</legend>
            {instructionsError && (
              <p className="inquiry-alert" role="alert">
                {instructionsError}
              </p>
            )}
            <div className="ebook-order-method-list">
              {PAYMENT_METHODS.map((option) => {
                const available = Boolean(instructionFor(option.value))
                return (
                  <label key={option.value} className="ebook-order-method">
                    <input
                      type="radio"
                      name={`eo-${uid}-method`}
                      value={option.value}
                      checked={method === option.value}
                      disabled={!available}
                      onChange={() => setMethod(option.value)}
                    />
                    <span>
                      <strong>{option.label}</strong>
                      <small>
                        {available
                          ? instructionFor(option.value)?.accountLabel
                          : 'Instruksi belum dikonfigurasi admin'}
                      </small>
                    </span>
                  </label>
                )
              })}
            </div>
            {formErrors.paymentMethod && (
              <span className="field-error" role="alert">
                {formErrors.paymentMethod.join(' ')}
              </span>
            )}
            {method && instructionFor(method) && (
              <div className="inquiry-order-summary" aria-live="polite">
                <p>
                  <strong>Instruksi {instructionFor(method)?.accountLabel}</strong>
                </p>
                <p>{instructionFor(method)?.accountDetail}</p>
                <p className="inquiry-order-summary-note">{instructionFor(method)?.instructions}</p>
              </div>
            )}
          </fieldset>

          <div className="hp-field" aria-hidden="true">
            <label htmlFor={`eo-${uid}-website`}>Website</label>
            <input
              id={`eo-${uid}-website`}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          {formFailure && (
            <p className="inquiry-alert" role="alert">
              {formFailure}
            </p>
          )}
          <button type="submit" className="btn-primary inquiry-submit" disabled={submitting}>
            {submitting ? 'Membuat order…' : 'Buat Order & Lihat Instruksi'}
          </button>
          <p className="inquiry-privacy-note">
            Data hanya dipakai untuk memproses order dan {isEbook ? 'mengirim ebook' : 'menyerahkan hasil layanan'}. Tanpa pembuatan akun.
          </p>
        </form>
      )}

      {showCreatedStep && (
        <div aria-live="polite">
          <div className="inquiry-success" role="status">
            <p>
              <strong>Order dibuat: {createdCode}</strong>
            </p>
            <p>
              Total yang harus dibayar: <strong>{formatRupiah(createdTotal ?? product.price)}</strong>{' '}
              ({createdInstruction?.method.toUpperCase() ?? ''})
            </p>
            <p>
              Simpan token akses (ditampilkan sekali saja):{' '}
              <code className="ebook-order-token">{createdToken}</code>
            </p>
            <p className="inquiry-order-summary-note">
              Token + kode order dipakai untuk mengunggah bukti dan memeriksa status pada tab
              “Status Order”.
            </p>
          </div>

          {createdInstruction && (
            <div className="inquiry-order-summary" aria-label="Instruksi pembayaran order">
              <p>
                <strong>Instruksi pembayaran {createdInstruction.accountLabel}</strong>
              </p>
              <p>{createdInstruction.accountDetail}</p>
              <p className="inquiry-order-summary-note">{createdInstruction.instructions}</p>
            </div>
          )}

          {proofSent ? (
            <p className="inquiry-success" role="status">
              Bukti pembayaran diterima. Status order: <strong>Review</strong> — menunggu verifikasi
              admin. Pantau status pada tab “Status Order”.
            </p>
          ) : (
            <form onSubmit={handleSubmitProof}>
              <h3 className="inquiry-section-title">Unggah bukti pembayaran</h3>
              <p className="inquiry-description">
                Setelah transfer lunas, unggah foto/scan bukti (JPG, PNG, WebP, atau PDF; maks. 5 MB).
                Bukti tersimpan privat dan hanya dapat dilihat admin.
              </p>
              <div className="inquiry-field">
                <label htmlFor={`eo-${uid}-proof`}>Berkas bukti transfer *</label>
                <input
                  id={`eo-${uid}-proof`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                />
                {proofFile && (
                  <span className="inquiry-order-summary-note">
                    {proofFile.name} ({`${(proofFile.size / 1024).toFixed(0)} KB`})
                  </span>
                )}
              </div>
              {proofError && (
                <p className="inquiry-alert" role="alert">
                  {proofError}
                </p>
              )}
              <button type="submit" className="btn-primary inquiry-submit" disabled={proofSending}>
                {proofSending ? 'Mengirim bukti…' : 'Kirim Bukti Pembayaran'}
              </button>
            </form>
          )}
        </div>
      )}

      {step === 'tracking' && (
        <form onSubmit={handleTrack}>
          <h3 className="inquiry-section-title">Periksa status order</h3>
          <div className="inquiry-grid">
            <div className="inquiry-field">
              <label htmlFor={`eo-${uid}-code`}>Kode order *</label>
              <input
                id={`eo-${uid}-code`}
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder="DBX-EBK-0001"
              />
            </div>
            <div className="inquiry-field">
              <label htmlFor={`eo-${uid}-token`}>Token akses *</label>
              <input
                id={`eo-${uid}-token`}
                value={trackToken}
                onChange={(e) => setTrackToken(e.target.value)}
                placeholder="Token dari saat order dibuat"
              />
            </div>
          </div>
          {trackFailure && (
            <p className="inquiry-alert" role="alert">
              {trackFailure}
            </p>
          )}
          <button type="submit" className="btn-outline inquiry-submit" disabled={tracking}>
            {tracking ? 'Memuat status…' : 'Lihat Status'}
          </button>

          {trackedOrder && (
            <div className="inquiry-order-summary" aria-live="polite">
              <p>
                <strong>{trackedOrder.orderCode}</strong> — {trackedOrder.productName}
              </p>
              <ul>
                <li>
                  Status: <strong>{ORDER_STATUS_LABELS[trackedOrder.status]}</strong>
                </li>
                <li>Pembayaran: {PAYMENT_STATUS_LABELS[trackedOrder.paymentStatus]}</li>
                <li>Pengerjaan: {FULFILLMENT_STATUS_LABELS[trackedOrder.fulfillmentStatus]}</li>
                <li>
                  Total: {formatRupiah(trackedOrder.totalAmount)} via{' '}
                  {trackedOrder.paymentMethod.toUpperCase()}
                </li>
              </ul>
              {trackedOrder.paymentStatus === 'rejected' && trackedOrder.lastReviewNote && (
                <p role="alert">
                  Catatan admin: {trackedOrder.lastReviewNote} Unggah ulang bukti yang benar pada
                  tab “Instruksi &amp; Bukti”.
                </p>
              )}
              {trackedOrder.downloadUrl && (
                <p>
                  <a
                    href={trackedOrder.downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary ebook-order-download"
                  >
                    {isEbook ? 'Unduh Ebook' : 'Buka Hasil'}
                  </a>
                  {trackedOrder.deliveryExpiresAt && (
                    <span className="inquiry-order-summary-note">
                      {' '}
                      Tautan berlaku sampai {new Date(trackedOrder.deliveryExpiresAt).toLocaleDateString('id-ID')}.
                    </span>
                  )}
                </p>
              )}
              {trackedOrder.fulfillmentStatus === 'failed' && (
                <p role="alert">
                  Pengerjaan gagal di sisi kami — admin akan menindaklanjuti. Tidak perlu
                  membayar ulang.
                </p>
              )}
            </div>
          )}
        </form>
      )}
    </div>
  )
}

import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatRupiah, type Product } from '../data/products'
import {
  createInvitationOrder,
  fetchInvitationCustomerOrder,
  fetchInvitationDesigns,
  invitationCustomerAction,
  quoteInvitationOrder,
  submitInvitationProof,
  type CreatedInvitationOrder,
  type DesignCatalogEntry,
} from '../lib/orders/invitationApi'
import {
  EVENT_TYPE_LABELS,
  SHIPPING_PAYMENT_LABELS,
  type InvitationCustomerView,
  type InvitationEstimate,
  type InvitationEventType,
  type InvitationFormAnswers,
  type InvitationQuote,
} from '../lib/orders/invitations'
import {
  MAX_PROOF_BYTES,
  PAYMENT_METHODS,
  PAYMENT_STATUS_LABELS,
  PROOF_ACCEPTED_TYPES,
  type PaymentInstruction,
  type PaymentMethod,
} from '../lib/orders/orders'
import { fetchPaymentInstructions, OrderApiError } from '../lib/orders/api'
import './InquiryForm.css'
import './EbookOrderPanel.css'
import './InvitationOrderPanel.css'

interface Props {
  product: Product
}

type Step = 'form' | 'created' | 'tracking'

const WORK_STATUS_LABELS: Record<string, string> = {
  waiting_payment: 'Menunggu pembayaran produk',
  designing: 'Desain sedang dikerjakan',
  preview_review: 'Preview menunggu tanggapan Anda',
  revision: 'Revisi sedang dikerjakan',
  revision_charge_pending: 'Menunggu keputusan biaya revisi berbayar',
  final_approved: 'Final disetujui — siap lanjut',
  in_production: 'Sedang diproduksi vendor',
  quality_check: 'Pemeriksaan kualitas (QC)',
  handoff: 'Siap diserahkan / dikirim',
  done: 'Selesai',
}

const PRODUCTION_STATUS_LABELS: Record<string, string> = {
  none: 'Belum diproduksi',
  queued: 'Antre produksi',
  in_production: 'Sedang diproduksi',
  completed: 'Produksi selesai',
  issue: 'Ada kendala produksi',
}

const SHIPPING_STATUS_LABELS: Record<string, string> = {
  none: 'Tidak berlaku (digital)',
  awaiting_quote: 'Menunggu konfirmasi ongkir admin',
  awaiting_customer_approval: 'Ongkir ditetapkan — menunggu persetujuan Anda',
  awaiting_shipping_payment: 'Ongkir disetujui — menunggu pembayaran ongkir',
  processing: 'Diproses (desain/produksi)',
  shipped: 'Sudah dikirim',
  delivered: 'Sudah diterima',
  on_hold: 'Ditahan — hubungi admin',
}

const OPTION_GROUP_LABELS: Record<string, string> = {
  bahan: 'Bahan',
  ukuran: 'Ukuran',
  finishing: 'Finishing',
  bentuk: 'Bentuk',
}

function fmtYmd(ymd: string | null): string {
  if (!ymd) return '-'
  const date = new Date(`${ymd}T12:00:00`)
  if (Number.isNaN(date.getTime())) return ymd
  return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function storageKey(productId: string): string {
  return `invitation-order:${productId}`
}

function readSavedAccess(productId: string): { orderCode: string; accessToken: string } | null {
  try {
    const raw = sessionStorage.getItem(storageKey(productId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as { orderCode?: string; accessToken?: string }
    if (parsed.orderCode && parsed.accessToken) {
      return { orderCode: parsed.orderCode, accessToken: parsed.accessToken }
    }
  } catch {
    // sesi tidak tersedia — isian manual tetap bisa
  }
  return null
}

function fieldErrors(error: unknown): Record<string, string[]> {
  return error instanceof OrderApiError ? (error.fields ?? {}) : {}
}

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

function EstimateSummary({ estimate }: { estimate: InvitationEstimate }) {
  return (
    <div className="invitation-estimate" aria-live="polite">
      <p><strong>Estimasi jadwal</strong> (dari data konfigurasi server)</p>
      <ul>
        <li>Preview siap: {fmtYmd(estimate.previewReadyDate)}</li>
        <li>Selesai produksi: {estimate.productionReadyDate ? fmtYmd(estimate.productionReadyDate) : 'Belum dapat diestimasi'}</li>
        <li>Perkiraan tiba: {estimate.arrivalFrom && estimate.arrivalTo ? `${fmtYmd(estimate.arrivalFrom)} s.d. ${fmtYmd(estimate.arrivalTo)}` : 'Belum dapat diestimasi'}</li>
      </ul>
      {estimate.reasons.length > 0 && (
        <ul className="invitation-estimate-reasons">
          {estimate.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      <p className="inquiry-order-summary-note">
        Estimasi disimpan sebagai snapshot order dan berubah hanya bila pembayaran terverifikasi
        atau admin memperbaruinya dengan alasan.
      </p>
    </div>
  )
}

export function InvitationOrderPanel({ product }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [step, setStep] = useState<Step>('form')
  const [designs, setDesigns] = useState<DesignCatalogEntry[]>([])
  const [designsError, setDesignsError] = useState<string | null>(null)
  const [designsLoading, setDesignsLoading] = useState(true)
  const [selectedDesignId, setSelectedDesignId] = useState('')
  const [quantityText, setQuantityText] = useState('')
  const [optionByGroup, setOptionByGroup] = useState<Record<string, string>>({})
  const [quoteState, setQuoteState] = useState<{ key: string; quote: InvitationQuote } | null>(null)
  const [quoteErrorState, setQuoteErrorState] = useState<{ key: string; message: string } | null>(null)
  const [quoteLoading, setQuoteLoading] = useState(false)

  const [instructions, setInstructions] = useState<PaymentInstruction[]>([])
  const [instructionsError, setInstructionsError] = useState<string | null>(null)
  const [method, setMethod] = useState<PaymentMethod | ''>('')
  const [name, setName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')

  const [eventType, setEventType] = useState<InvitationEventType>('pernikahan')
  const [listedName, setListedName] = useState('')
  const [eventDateText, setEventDateText] = useState('')
  const [eventTimeText, setEventTimeText] = useState('')
  const [locationText, setLocationText] = useState('')
  const [mapsUrl, setMapsUrl] = useState('')
  const [invitationText, setInvitationText] = useState('')
  const [additionalInfo, setAdditionalInfo] = useState('')
  const [rsvpContact, setRsvpContact] = useState('')
  const [photoNote, setPhotoNote] = useState('')

  const [recipientName, setRecipientName] = useState('')
  const [addressLine, setAddressLine] = useState('')
  const [city, setCity] = useState('')
  const [province, setProvince] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [contactPhone, setContactPhone] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string[]>>({})
  const [formFailure, setFormFailure] = useState<string | null>(null)

  const [savedAccess] = useState(() => readSavedAccess(product.id))
  const [created, setCreated] = useState<CreatedInvitationOrder | null>(null)
  const [createdCode, setCreatedCode] = useState<string | null>(() => savedAccess?.orderCode ?? null)
  const [createdToken, setCreatedToken] = useState<string | null>(() => savedAccess?.accessToken ?? null)
  const [productProofFile, setProductProofFile] = useState<File | null>(null)
  const [productProofError, setProductProofError] = useState<string | null>(null)
  const [productProofSending, setProductProofSending] = useState(false)
  const [productProofSent, setProductProofSent] = useState(false)

  const [trackCode, setTrackCode] = useState(() => savedAccess?.orderCode ?? '')
  const [trackToken, setTrackToken] = useState(() => savedAccess?.accessToken ?? '')
  const [tracking, setTracking] = useState(false)
  const [trackFailure, setTrackFailure] = useState<string | null>(null)
  const [tracked, setTracked] = useState<InvitationCustomerView | null>(null)
  const [shippingProofFile, setShippingProofFile] = useState<File | null>(null)
  const [shippingProofError, setShippingProofError] = useState<string | null>(null)
  const [shippingProofSending, setShippingProofSending] = useState(false)
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  const [revisionNotes, setRevisionNotes] = useState<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchInvitationDesigns(product.id), fetchPaymentInstructions()])
      .then(([entries, rows]) => {
        if (cancelled) return
        setDesigns(entries)
        if (entries.length === 1) {
          setSelectedDesignId(entries[0].design.id)
          const initial: Record<string, string> = {}
          for (const entry of entries) {
            for (const option of entry.options) {
              if (!(option.group in initial)) initial[option.group] = option.id
            }
          }
          setOptionByGroup(initial)
        }
        setInstructions(rows)
        if (rows.length === 1) setMethod(rows[0].method)
      })
      .catch(() => {
        if (!cancelled) {
          setDesignsError('Pilihan desain belum dapat dimuat. Muat ulang halaman lalu coba lagi.')
          setInstructionsError('Instruksi pembayaran belum dapat dimuat. Muat ulang halaman lalu coba lagi.')
        }
      })
      .finally(() => {
        if (!cancelled) setDesignsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [product.id])

  const selectedEntry = useMemo(
    () => designs.find((entry) => entry.design.id === selectedDesignId) ?? null,
    [designs, selectedDesignId],
  )
  const isPrint = selectedEntry?.design.kind === 'print'
  const optionGroups = useMemo(() => {
    if (!selectedEntry) return []
    const groups = new Map<string, typeof selectedEntry.options>()
    for (const option of selectedEntry.options) {
      groups.set(option.group, [...(groups.get(option.group) ?? []), option])
    }
    return Array.from(groups.entries()).map(([group, options]) => ({ group, options }))
  }, [selectedEntry])

  const quantity = isPrint ? Number.parseInt(quantityText, 10) : null
  const quantityValid = !isPrint || (quantity !== null && Number.isInteger(quantity) && quantity > 0)
  const optionIds = useMemo(
    () => Object.values(optionByGroup).filter(Boolean),
    [optionByGroup],
  )
  const optionsComplete = !isPrint || optionGroups.every((g) => Boolean(optionByGroup[g.group]))

  const quoteKey = `${selectedDesignId}|${isPrint ? (quantity ?? '') : ''}|${optionIds.join(',')}`
  const quote = quoteState?.key === quoteKey ? quoteState.quote : null
  const quoteError = quoteErrorState?.key === quoteKey ? quoteErrorState.message : null

  useEffect(() => {
    if (!selectedDesignId || !quantityValid || !optionsComplete) {
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      setQuoteLoading(true)
      quoteInvitationOrder({
        productId: product.id,
        designId: selectedDesignId,
        quantity: isPrint ? quantity : null,
        optionIds: isPrint ? optionIds : [],
      })
        .then((result) => {
          if (cancelled) return
          setQuoteState({ key: quoteKey, quote: result })
          setQuoteErrorState(null)
        })
        .catch((error) => {
          if (cancelled) return
          setQuoteState(null)
          setQuoteErrorState({
            key: quoteKey,
            message: errorText(error, 'Harga belum dapat dihitung untuk pilihan ini.'),
          })
        })
        .finally(() => {
          if (!cancelled) setQuoteLoading(false)
        })
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [product.id, selectedDesignId, quantity, isPrint, quantityValid, optionsComplete, optionIds, quoteKey])

  const instructionFor = (value: PaymentMethod) => instructions.find((i) => i.method === value)

  function refreshTracked(orderCode: string, token: string) {
    return fetchInvitationCustomerOrder(orderCode, token).then((view) => {
      setTracked(view)
      return view
    })
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    setFormFailure(null)
    setFormErrors({})
    const clientErrors: Record<string, string[]> = {}
    const need = (value: string, key: string, message: string) => {
      if (!value.trim()) clientErrors[key] = [message]
    }
    if (!selectedEntry) need(selectedDesignId, 'designId', 'Pilih desain terlebih dahulu.')
    need(name, 'customerName', 'Nama pemesan wajib diisi.')
    need(whatsapp, 'customerWhatsapp', 'Nomor WhatsApp wajib diisi.')
    if (!method) clientErrors.paymentMethod = ['Pilih metode pembayaran.']
    need(listedName, 'answers.listedName', 'Nama yang dicantumkan wajib diisi.')
    need(eventDateText, 'answers.eventDateText', 'Tanggal acara wajib diisi.')
    need(eventTimeText, 'answers.eventTimeText', 'Waktu acara wajib diisi.')
    need(locationText, 'answers.locationText', 'Lokasi acara wajib diisi.')
    if (isPrint) {
      if (!quantityValid) clientErrors.quantity = ['Jumlah pieces belum valid.']
      need(recipientName, 'recipient.recipientName', 'Nama penerima wajib diisi.')
      need(addressLine, 'recipient.addressLine', 'Alamat lengkap wajib diisi.')
      need(city, 'recipient.city', 'Kota/kabupaten wajib diisi.')
      need(province, 'recipient.province', 'Provinsi wajib diisi.')
      need(postalCode, 'recipient.postalCode', 'Kode pos wajib diisi.')
      need(contactPhone, 'recipient.contactPhone', 'Kontak pengiriman wajib diisi.')
    }
    if (selectedEntry?.design.requiresRsvpContact) {
      need(rsvpContact, 'answers.rsvpContact', 'Kontak RSVP wajib diisi untuk desain ini.')
    }
    if (Object.keys(clientErrors).length > 0) {
      setFormErrors(clientErrors)
      return
    }
    if (!selectedEntry || !method) return
    const answers: InvitationFormAnswers = {
      eventType,
      listedName: listedName.trim(),
      eventDateText: eventDateText.trim(),
      eventTimeText: eventTimeText.trim(),
      locationText: locationText.trim(),
      mapsUrl: mapsUrl.trim() || null,
      invitationText: invitationText.trim() || null,
      additionalInfo: additionalInfo.trim() || null,
      rsvpContact: rsvpContact.trim() || null,
      photoNote: photoNote.trim() || null,
      photoFileName: null,
    }
    setSubmitting(true)
    try {
      const result = await createInvitationOrder({
        productId: product.id,
        designId: selectedEntry.design.id,
        paymentMethod: method,
        customerName: name.trim(),
        customerWhatsapp: whatsapp.trim(),
        customerEmail: email.trim() || null,
        quantity: isPrint ? quantity : null,
        optionIds: isPrint ? optionIds : [],
        answers,
        recipient: isPrint
          ? {
              recipientName: recipientName.trim(),
              addressLine: addressLine.trim(),
              city: city.trim(),
              province: province.trim(),
              postalCode: postalCode.trim(),
              contactPhone: contactPhone.trim(),
            }
          : null,
        website,
      })
      setCreated(result)
      setCreatedCode(result.orderCode)
      setCreatedToken(result.accessToken)
      setTrackCode(result.orderCode)
      setTrackToken(result.accessToken)
      try {
        sessionStorage.setItem(
          storageKey(product.id),
          JSON.stringify({ orderCode: result.orderCode, accessToken: result.accessToken }),
        )
      } catch {
        // abaikan bila sesi tidak dapat disimpan
      }
      setProductProofSent(false)
      setStep('created')
    } catch (error) {
      const fields = fieldErrors(error)
      if (Object.keys(fields).length > 0) setFormErrors(fields)
      else setFormFailure(errorText(error, 'Order belum dapat dibuat. Coba lagi.'))
    } finally {
      setSubmitting(false)
    }
  }

  function validateProofFile(file: File | null): string | null {
    if (!file) return 'Pilih berkas bukti terlebih dahulu.'
    if (!(PROOF_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
      return 'Format bukti belum didukung. Gunakan JPG, PNG, WebP, atau PDF.'
    }
    if (file.size > MAX_PROOF_BYTES) return 'Berkas bukti terlalu besar. Maksimal 5 MB.'
    return null
  }

  async function handleSubmitProductProof(event: React.FormEvent) {
    event.preventDefault()
    setProductProofError(null)
    if (!createdCode || !createdToken) {
      setProductProofError('Order belum dibuat. Selesaikan langkah pemesanan dulu.')
      return
    }
    const invalid = validateProofFile(productProofFile)
    if (invalid || !productProofFile) {
      setProductProofError(invalid)
      return
    }
    setProductProofSending(true)
    try {
      await submitInvitationProof(createdCode, createdToken, 'product', productProofFile)
      setProductProofSent(true)
      setProductProofFile(null)
    } catch (error) {
      setProductProofError(errorText(error, 'Bukti belum dapat dikirim. Coba lagi.'))
    } finally {
      setProductProofSending(false)
    }
  }

  async function handleTrack(event: React.FormEvent) {
    event.preventDefault()
    setTrackFailure(null)
    setTracked(null)
    if (!trackCode.trim() || !trackToken.trim()) {
      setTrackFailure('Isi kode order dan token akses terlebih dahulu.')
      return
    }
    setTracking(true)
    try {
      await refreshTracked(trackCode.trim(), trackToken.trim())
    } catch (error) {
      setTrackFailure(errorText(error, 'Status order belum dapat dimuat.'))
    } finally {
      setTracking(false)
    }
  }

  async function handleCustomerAction(
    action: 'approve_shipping' | 'approve_preview' | 'request_revision' | 'approve_revision_charge',
    options: { previewId?: string; note?: string | null } = {},
  ) {
    if (!trackCode.trim() || !trackToken.trim()) return
    const busyKey = `${action}:${options.previewId ?? ''}`
    setActionBusy(busyKey)
    setTrackFailure(null)
    try {
      const view = await invitationCustomerAction(
        trackCode.trim(),
        trackToken.trim(),
        action,
        options,
      )
      setTracked(view)
    } catch (error) {
      setTrackFailure(errorText(error, 'Tanggapan belum dapat disimpan. Coba lagi.'))
    } finally {
      setActionBusy(null)
    }
  }

  async function handleSubmitShippingProof(event: React.FormEvent) {
    event.preventDefault()
    setShippingProofError(null)
    if (!trackCode.trim() || !trackToken.trim()) {
      setShippingProofError('Muat status order dengan kode order + token dulu.')
      return
    }
    const invalid = validateProofFile(shippingProofFile)
    if (invalid || !shippingProofFile) {
      setShippingProofError(invalid)
      return
    }
    setShippingProofSending(true)
    try {
      await submitInvitationProof(trackCode.trim(), trackToken.trim(), 'shipping', shippingProofFile)
      setShippingProofFile(null)
      await refreshTracked(trackCode.trim(), trackToken.trim())
    } catch (error) {
      setShippingProofError(errorText(error, 'Bukti ongkir belum dapat dikirim. Coba lagi.'))
    } finally {
      setShippingProofSending(false)
    }
  }

  const showCreatedStep = step === 'created' && createdCode
  const design = selectedEntry?.design ?? null

  function err(key: string) {
    const messages = formErrors[key]
    return messages?.length ? (
      <span className="field-error" role="alert">{messages.join(' ')}</span>
    ) : null
  }

  return (
    <div className="invitation-order-panel" aria-label="Formulir pemesanan undangan">
      <h2 className="inquiry-title">Pesan Undangan Ini</h2>
      <p className="inquiry-description">
        Tanpa akun. Pilih desain, isi data acara, lalu transfer lunas penuh untuk produk.
        {isPrint
          ? ' Ongkir dikonfirmasi admin terpisah dan harus Anda setujui serta bayar sebelum produksi dimulai.'
          : ' Undangan digital diterbitkan sebagai tautan publik setelah preview disetujui.'}
      </p>

      <div className="ebook-order-steps" role="tablist" aria-label="Langkah pemesanan">
        <button
          type="button"
          role="tab"
          aria-selected={step === 'form'}
          className={`ebook-order-step-tab${step === 'form' ? ' active' : ''}`}
          onClick={() => setStep('form')}
        >
          1. Desain &amp; Data Acara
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
          {designsLoading && <p role="status">Memuat pilihan desain…</p>}
          {designsError && (
            <p className="inquiry-alert" role="alert">{designsError}</p>
          )}
          {!designsLoading && designs.length === 0 && !designsError && (
            <p className="inquiry-alert" role="alert">
              Desain undangan untuk produk ini belum dikonfigurasi admin. Hubungi admin untuk
              penawaran manual.
            </p>
          )}

          <div className="inquiry-field inquiry-field-full">
            <label htmlFor={`inv-${uid}-design`}>Pilih desain *</label>
            <select
              id={`inv-${uid}-design`}
              value={selectedDesignId}
              onChange={(e) => {
                setSelectedDesignId(e.target.value)
                const entry = designs.find((item) => item.design.id === e.target.value)
                const initial: Record<string, string> = {}
                if (entry) {
                  for (const option of entry.options) {
                    if (!(option.group in initial)) initial[option.group] = option.id
                  }
                }
                setOptionByGroup(initial)
              }}
              aria-invalid={Boolean(formErrors.designId)}
            >
              <option value="">— Pilih desain —</option>
              {designs.map((entry) => (
                <option key={entry.design.id} value={entry.design.id}>
                  {entry.design.name} — {entry.design.packageLabel}
                  {entry.design.priceAmount !== null
                    ? ` (${formatRupiah(entry.design.priceAmount)})`
                    : ''}
                </option>
              ))}
            </select>
            {err('designId')}
            {design?.previewNote && (
              <span className="inquiry-order-summary-note">{design.previewNote}</span>
            )}
          </div>

          {design && (
            <div className="inquiry-order-summary" aria-label="Ringkasan desain terpilih">
              <p>
                <strong>{design.name}</strong>
                {design.shapeLabel ? ` · ${design.shapeLabel}` : ''}
              </p>
              <ul>
                <li>{design.packageLabel}</li>
                <li>Revisi termasuk paket: {design.revisionLimit} kali</li>
                {design.extraRevisionPrice !== null && (
                  <li>Revisi tambahan (bila melebihi paket): {formatRupiah(design.extraRevisionPrice)}/kali — hanya dengan persetujuan Anda</li>
                )}
                {design.requiresPhoto && <li>Foto diperlukan — tim akan meminta berkas setelah order terverifikasi</li>}
                {design.kind === 'print' && (
                  <li>
                    Harga per pieces mengikuti tier kuantitas
                    {design.minQty !== null ? `, minimum ${design.minQty} pieces` : ''}
                    {design.orderMultiple ? ` dan kelipatan ${design.orderMultiple}` : ''}.
                    Ongkir tidak termasuk dan dikonfirmasi admin terpisah.
                  </li>
                )}
              </ul>
            </div>
          )}

          {isPrint && design && (
            <>
              <div className="inquiry-grid">
                <div className="inquiry-field">
                  <label htmlFor={`inv-${uid}-qty`}>
                    Jumlah pieces *
                    {design.minQty !== null ? ` (min. ${design.minQty})` : ''}
                  </label>
                  <input
                    id={`inv-${uid}-qty`}
                    type="number"
                    inputMode="numeric"
                    min={design.minQty ?? 1}
                    step={design.orderMultiple ?? 1}
                    value={quantityText}
                    onChange={(e) => setQuantityText(e.target.value)}
                    placeholder="Contoh: 300"
                    aria-invalid={Boolean(formErrors.quantity)}
                  />
                  {err('quantity')}
                </div>
              </div>
              {optionGroups.map(({ group, options }) => (
                <div className="inquiry-field" key={group}>
                  <label htmlFor={`inv-${uid}-opt-${group}`}>
                    {OPTION_GROUP_LABELS[group] ?? group} *
                  </label>
                  <select
                    id={`inv-${uid}-opt-${group}`}
                    value={optionByGroup[group] ?? ''}
                    onChange={(e) =>
                      setOptionByGroup((prev) => ({ ...prev, [group]: e.target.value }))
                    }
                  >
                    <option value="">— Pilih —</option>
                    {options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                        {option.priceDeltaPerPiece > 0
                          ? ` (+${formatRupiah(option.priceDeltaPerPiece)}/pieces)`
                          : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </>
          )}

          <div className="inquiry-section-title" aria-hidden="true">Data acara</div>
          <div className="inquiry-grid">
            <div className="inquiry-field">
              <label htmlFor={`inv-${uid}-event-type`}>Jenis acara *</label>
              <select
                id={`inv-${uid}-event-type`}
                value={eventType}
                onChange={(e) => setEventType(e.target.value as InvitationEventType)}
              >
                {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="inquiry-field">
              <label htmlFor={`inv-${uid}-listed`}>Nama yang dicantumkan *</label>
              <input id={`inv-${uid}-listed`} value={listedName} onChange={(e) => setListedName(e.target.value)} placeholder="Contoh: Akmal & Sinta" aria-invalid={Boolean(formErrors['answers.listedName'])} />
              {err('answers.listedName')}
            </div>
            <div className="inquiry-field">
              <label htmlFor={`inv-${uid}-date`}>Tanggal acara (teks) *</label>
              <input id={`inv-${uid}-date`} value={eventDateText} onChange={(e) => setEventDateText(e.target.value)} placeholder="Contoh: Sabtu, 14 Februari 2027" aria-invalid={Boolean(formErrors['answers.eventDateText'])} />
              {err('answers.eventDateText')}
            </div>
            <div className="inquiry-field">
              <label htmlFor={`inv-${uid}-time`}>Waktu acara (teks) *</label>
              <input id={`inv-${uid}-time`} value={eventTimeText} onChange={(e) => setEventTimeText(e.target.value)} placeholder="Contoh: 10.00 WIB" aria-invalid={Boolean(formErrors['answers.eventTimeText'])} />
              {err('answers.eventTimeText')}
            </div>
            <div className="inquiry-field inquiry-field-full">
              <label htmlFor={`inv-${uid}-location`}>Lokasi / alamat acara *</label>
              <input id={`inv-${uid}-location`} value={locationText} onChange={(e) => setLocationText(e.target.value)} aria-invalid={Boolean(formErrors['answers.locationText'])} />
              {err('answers.locationText')}
            </div>
            <div className="inquiry-field inquiry-field-full">
              <label htmlFor={`inv-${uid}-maps`}>Tautan Google Maps (opsional)</label>
              <input id={`inv-${uid}-maps`} type="url" value={mapsUrl} onChange={(e) => setMapsUrl(e.target.value)} placeholder="https://maps…" />
            </div>
            <div className="inquiry-field inquiry-field-full">
              <label htmlFor={`inv-${uid}-text`}>Teks undangan tambahan (opsional)</label>
              <textarea id={`inv-${uid}-text`} rows={3} value={invitationText} onChange={(e) => setInvitationText(e.target.value)} />
            </div>
            <div className="inquiry-field inquiry-field-full">
              <label htmlFor={`inv-${uid}-additional`}>Info tambahan (opsional)</label>
              <textarea id={`inv-${uid}-additional`} rows={2} value={additionalInfo} onChange={(e) => setAdditionalInfo(e.target.value)} placeholder="Dress code, susunan acara, ucapan terima kasih…" />
            </div>
            {(design?.requiresRsvpContact || eventType === 'pernikahan') && (
              <div className="inquiry-field">
                <label htmlFor={`inv-${uid}-rsvp`}>
                  Kontak RSVP{design?.requiresRsvpContact ? ' *' : ' (opsional)'}
                </label>
                <input id={`inv-${uid}-rsvp`} value={rsvpContact} onChange={(e) => setRsvpContact(e.target.value)} placeholder="Nama / nomor WhatsApp RSVP" aria-invalid={Boolean(formErrors['answers.rsvpContact'])} />
                {err('answers.rsvpContact')}
              </div>
            )}
            <div className="inquiry-field inquiry-field-full">
              <label htmlFor={`inv-${uid}-photo`}>
                Tautan / catatan foto{design?.requiresPhoto ? ' (diperlukan)' : ' (opsional)'}
              </label>
              <input id={`inv-${uid}-photo`} value={photoNote} onChange={(e) => setPhotoNote(e.target.value)} placeholder="Tautan Drive/URL foto yang sudah ada — berkas lain menyusul setelah kami hubungi" />
            </div>
          </div>

          {isPrint && (
            <>
              <div className="inquiry-section-title" aria-hidden="true">Alamat penerima (pengiriman fisik)</div>
              <div className="inquiry-grid">
                <div className="inquiry-field">
                  <label htmlFor={`inv-${uid}-rname`}>Nama penerima *</label>
                  <input id={`inv-${uid}-rname`} value={recipientName} onChange={(e) => setRecipientName(e.target.value)} aria-invalid={Boolean(formErrors['recipient.recipientName'])} />
                  {err('recipient.recipientName')}
                </div>
                <div className="inquiry-field">
                  <label htmlFor={`inv-${uid}-rcity`}>Kota/kabupaten *</label>
                  <input id={`inv-${uid}-rcity`} value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={Boolean(formErrors['recipient.city'])} />
                  {err('recipient.city')}
                </div>
                <div className="inquiry-field inquiry-field-full">
                  <label htmlFor={`inv-${uid}-raddress`}>Alamat lengkap *</label>
                  <textarea id={`inv-${uid}-raddress`} rows={3} value={addressLine} onChange={(e) => setAddressLine(e.target.value)} aria-invalid={Boolean(formErrors['recipient.addressLine'])} />
                  {err('recipient.addressLine')}
                </div>
                <div className="inquiry-field">
                  <label htmlFor={`inv-${uid}-rprovince`}>Provinsi *</label>
                  <input id={`inv-${uid}-rprovince`} value={province} onChange={(e) => setProvince(e.target.value)} aria-invalid={Boolean(formErrors['recipient.province'])} />
                  {err('recipient.province')}
                </div>
                <div className="inquiry-field">
                  <label htmlFor={`inv-${uid}-rpostal`}>Kode pos *</label>
                  <input id={`inv-${uid}-rpostal`} value={postalCode} onChange={(e) => setPostalCode(e.target.value)} inputMode="numeric" aria-invalid={Boolean(formErrors['recipient.postalCode'])} />
                  {err('recipient.postalCode')}
                </div>
                <div className="inquiry-field">
                  <label htmlFor={`inv-${uid}-rphone`}>Kontak pengiriman *</label>
                  <input id={`inv-${uid}-rphone`} type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} aria-invalid={Boolean(formErrors['recipient.contactPhone'])} />
                  {err('recipient.contactPhone')}
                </div>
              </div>
            </>
          )}

          <div className="inquiry-section-title" aria-hidden="true">Data pemesan &amp; pembayaran produk</div>
          <div className="inquiry-grid">
            <div className="inquiry-field inquiry-field-full">
              <label htmlFor={`inv-${uid}-name`}>Nama pemesan *</label>
              <input id={`inv-${uid}-name`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={Boolean(formErrors.customerName)} />
              {err('customerName')}
            </div>
            <div className="inquiry-field">
              <label htmlFor={`inv-${uid}-wa`}>Nomor WhatsApp *</label>
              <input id={`inv-${uid}-wa`} type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel" placeholder="08xxxxxxxxxx" aria-invalid={Boolean(formErrors.customerWhatsapp)} />
              {err('customerWhatsapp')}
            </div>
            <div className="inquiry-field">
              <label htmlFor={`inv-${uid}-email`}>Email (opsional)</label>
              <input id={`inv-${uid}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={Boolean(formErrors.customerEmail)} />
              {err('customerEmail')}
            </div>
          </div>

          <fieldset className="ebook-order-methods">
            <legend>Metode pembayaran produk (transfer manual lunas penuh) *</legend>
            {instructionsError && (
              <p className="inquiry-alert" role="alert">{instructionsError}</p>
            )}
            <div className="ebook-order-method-list">
              {PAYMENT_METHODS.map((option) => {
                const available = Boolean(instructionFor(option.value))
                return (
                  <label key={option.value} className="ebook-order-method">
                    <input
                      type="radio"
                      name={`inv-${uid}-method`}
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
            {err('paymentMethod')}
            {method && instructionFor(method) && (
              <div className="inquiry-order-summary" aria-live="polite">
                <p><strong>Instruksi {instructionFor(method)?.accountLabel}</strong></p>
                <p>{instructionFor(method)?.accountDetail}</p>
                <p className="inquiry-order-summary-note">{instructionFor(method)?.instructions}</p>
              </div>
            )}
          </fieldset>

          {quoteLoading && <p role="status">Menghitung harga &amp; estimasi…</p>}
          {quoteError && (
            <p className="inquiry-alert" role="alert">{quoteError}</p>
          )}
          {quote && (
            <div className="inquiry-order-summary" aria-label="Ringkasan harga">
              <p>
                <strong>{quote.designName}</strong>
                {quote.kind === 'print' ? ` · ${quote.quantity} pieces` : ''}
              </p>
              <ul>
                <li>
                  Harga satuan: {formatRupiah(quote.unitPrice)}
                  {quote.kind === 'print' ? ' /pieces' : ''}
                </li>
                {quote.selectedOptions.map((option) => (
                  <li key={option.optionId}>
                    {OPTION_GROUP_LABELS[option.group] ?? option.group}: {option.label}
                    {option.priceDeltaPerPiece > 0 ? ` (+${formatRupiah(option.priceDeltaPerPiece)}/pieces)` : ''}
                  </li>
                ))}
                <li>
                  <strong>Total produk (lunas penuh): {formatRupiah(quote.totalAmount)}</strong>
                </li>
                {quote.kind === 'print' && (
                  <li>Ongkir belum termasuk — dikonfirmasi admin terpisah setelah pembayaran produk terverifikasi.</li>
                )}
              </ul>
              <EstimateSummary estimate={quote.estimate} />
            </div>
          )}

          <div className="hp-field" aria-hidden="true">
            <label htmlFor={`inv-${uid}-website`}>Website</label>
            <input id={`inv-${uid}-website`} value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
          </div>

          {formFailure && (
            <p className="inquiry-alert" role="alert">{formFailure}</p>
          )}
          <button type="submit" className="btn-primary inquiry-submit" disabled={submitting || designs.length === 0}>
            {submitting ? 'Membuat order…' : 'Setuju & Buat Order'}
          </button>
          <p className="inquiry-privacy-note">
            Dengan membuat order, Anda menyetujui ringkasan di atas. Data dipakai untuk memproses
            undangan dan menghubungi Anda. Tanpa pembuatan akun; jangan kirim password/API key.
          </p>
        </form>
      )}

      {showCreatedStep && created && (
        <div aria-live="polite">
          <div className="inquiry-success" role="status">
            <p><strong>Order dibuat: {created.orderCode}</strong></p>
            <p>
              Total produk yang harus dibayar: <strong>{formatRupiah(created.totalAmount)}</strong>{' '}
              ({created.kind === 'print' ? 'cetak — ongkir terpisah' : 'digital'})
            </p>
            <p>
              Simpan token akses (ditampilkan sekali saja):{' '}
              <code className="ebook-order-token">{created.accessToken}</code>
            </p>
            <p className="inquiry-order-summary-note">
              Token + kode order dipakai untuk mengunggah bukti dan memeriksa status pada tab
              “Status Order”. Jangan bagikan token kepada tamu undangan.
            </p>
          </div>

          <div className="inquiry-order-summary" aria-label="Instruksi pembayaran order">
            <p><strong>Instruksi pembayaran {created.instructionSnapshot.accountLabel}</strong></p>
            <p>{created.instructionSnapshot.accountDetail}</p>
            <p className="inquiry-order-summary-note">{created.instructionSnapshot.instructions}</p>
          </div>

          <EstimateSummary estimate={created.estimate} />

          {productProofSent ? (
            <p className="inquiry-success" role="status">
              Bukti pembayaran produk diterima — menunggu verifikasi admin. Pantau status pada
              tab “Status Order”.
            </p>
          ) : (
            <form onSubmit={handleSubmitProductProof}>
              <h3 className="inquiry-section-title">Unggah bukti pembayaran produk</h3>
              <p className="inquiry-description">
                Setelah transfer lunas, unggah bukti (JPG, PNG, WebP, atau PDF; maks. 5 MB).
                Bukti tersimpan privat dan hanya dapat dilihat admin.
              </p>
              <div className="inquiry-field">
                <label htmlFor={`inv-${uid}-proof`}>Berkas bukti transfer *</label>
                <input
                  id={`inv-${uid}-proof`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setProductProofFile(e.target.files?.[0] ?? null)}
                />
                {productProofFile && (
                  <span className="inquiry-order-summary-note">
                    {productProofFile.name} ({`${(productProofFile.size / 1024).toFixed(0)} KB`})
                  </span>
                )}
              </div>
              {productProofError && (
                <p className="inquiry-alert" role="alert">{productProofError}</p>
              )}
              <button type="submit" className="btn-primary inquiry-submit" disabled={productProofSending}>
                {productProofSending ? 'Mengirim bukti…' : 'Kirim Bukti Pembayaran Produk'}
              </button>
            </form>
          )}
        </div>
      )}

      {step === 'tracking' && (
        <div>
          <form onSubmit={handleTrack}>
            <h3 className="inquiry-section-title">Periksa status order</h3>
            <div className="inquiry-grid">
              <div className="inquiry-field">
                <label htmlFor={`inv-${uid}-code`}>Kode order *</label>
                <input id={`inv-${uid}-code`} value={trackCode} onChange={(e) => setTrackCode(e.target.value)} placeholder="ORD-20261212-XXXXXX" />
              </div>
              <div className="inquiry-field">
                <label htmlFor={`inv-${uid}-token`}>Token akses *</label>
                <input id={`inv-${uid}-token`} value={trackToken} onChange={(e) => setTrackToken(e.target.value)} placeholder="Token dari saat order dibuat" />
              </div>
            </div>
            {trackFailure && (
              <p className="inquiry-alert" role="alert">{trackFailure}</p>
            )}
            <button type="submit" className="btn-outline inquiry-submit" disabled={tracking}>
              {tracking ? 'Memuat status…' : 'Lihat Status'}
            </button>
          </form>

          {tracked && (
            <div className="inquiry-order-summary" aria-live="polite">
              <p>
                <strong>{tracked.orderCode}</strong> — {tracked.productName} · {tracked.designName}
              </p>
              <ul>
                <li>Pembayaran produk: {PAYMENT_STATUS_LABELS[tracked.paymentStatus as keyof typeof PAYMENT_STATUS_LABELS] ?? tracked.paymentStatus}</li>
                <li>Pengerjaan: {WORK_STATUS_LABELS[tracked.workStatus] ?? tracked.workStatus}</li>
                {tracked.kind === 'print' && (
                  <>
                    <li>Ongkir: {SHIPPING_PAYMENT_LABELS[tracked.shippingPaymentStatus]}{tracked.shippingAmount !== null ? ` — ${formatRupiah(tracked.shippingAmount)}` : ''}</li>
                    <li>Produksi: {PRODUCTION_STATUS_LABELS[tracked.productionStatus] ?? tracked.productionStatus}</li>
                    <li>Pengiriman: {SHIPPING_STATUS_LABELS[tracked.shippingStatus] ?? tracked.shippingStatus}</li>
                  </>
                )}
                <li>
                  Total produk: {formatRupiah(tracked.totalAmount)} via {tracked.paymentMethod.toUpperCase()}
                </li>
                {tracked.courierLabel && <li>Kurir: {tracked.courierLabel}</li>}
                {tracked.trackingNumber && <li>Nomor resi: {tracked.trackingNumber}</li>}
              </ul>
              {tracked.paymentStatus === 'rejected' && tracked.lastReviewNote && (
                <p role="alert">
                  Catatan admin: {tracked.lastReviewNote} Unggah ulang bukti yang benar pada tab
                  “Instruksi &amp; Bukti”.
                </p>
              )}
              <EstimateSummary estimate={tracked.estimate} />

              {tracked.kind === 'print' && tracked.shippingQuote && tracked.shippingPaymentStatus === 'quoted' && (
                <div className="invitation-shipping-quote">
                  <p>
                    <strong>Konfirmasi ongkir admin: {formatRupiah(tracked.shippingQuote.amount)}</strong>
                    {tracked.shippingQuote.courierLabel ? ` via ${tracked.shippingQuote.courierLabel}` : ''}
                    {tracked.shippingQuote.estimatedTransitDays !== null
                      ? ` · estimasi transit ${tracked.shippingQuote.estimatedTransitDays} hari`
                      : ''}
                  </p>
                  {tracked.shippingQuote.adminNote && <p>{tracked.shippingQuote.adminNote}</p>}
                  <p className="inquiry-order-summary-note">
                    Ongkir adalah tagihan pengiriman terpisah (bukan sisa harga produk). Produksi
                    dimulai setelah ongkir disetujui, dibayar, dan terverifikasi.
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={actionBusy === 'approve_shipping:'}
                    onClick={() => void handleCustomerAction('approve_shipping')}
                  >
                    {actionBusy === 'approve_shipping:' ? 'Menyimpan…' : 'Setujui Ongkir Ini'}
                  </button>
                </div>
              )}

              {tracked.kind === 'print' && tracked.shippingPaymentStatus === 'approved_by_customer' && (
                <form onSubmit={handleSubmitShippingProof}>
                  <h3 className="inquiry-section-title">Unggah bukti pembayaran ongkir</h3>
                  <div className="inquiry-field">
                    <label htmlFor={`inv-${uid}-ship-proof`}>Berkas bukti ongkir *</label>
                    <input
                      id={`inv-${uid}-ship-proof`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => setShippingProofFile(e.target.files?.[0] ?? null)}
                    />
                  </div>
                  {shippingProofError && (
                    <p className="inquiry-alert" role="alert">{shippingProofError}</p>
                  )}
                  <button type="submit" className="btn-primary inquiry-submit" disabled={shippingProofSending}>
                    {shippingProofSending ? 'Mengirim bukti ongkir…' : 'Kirim Bukti Ongkir'}
                  </button>
                </form>
              )}

              {tracked.previews.length > 0 && (
                <div>
                  <h3 className="inquiry-section-title">Preview / proof dari admin</h3>
                  {tracked.previews.map((preview) => (
                    <div key={preview.id} className="invitation-preview-item">
                      <p>
                        <strong>{preview.kind === 'proof' ? 'Proof final' : 'Preview'} v{preview.version}</strong>{' '}
                        — {preview.status}
                      </p>
                      <p className="inquiry-order-summary-note">
                        Berkas: {preview.storagePath}
                        {preview.sentAt ? ` · dikirim ${new Date(preview.sentAt).toLocaleDateString('id-ID')}` : ''}
                      </p>
                      {preview.adminNote && <p>Catatan admin: {preview.adminNote}</p>}
                      {preview.customerNote && <p>Tanggapan Anda: {preview.customerNote}</p>}
                      {preview.status === 'sent' && (
                        <div className="invitation-preview-actions">
                          <label>
                            Catatan revisi (bila minta revisi)
                            <textarea
                              rows={2}
                              value={revisionNotes[preview.id] ?? ''}
                              onChange={(e) =>
                                setRevisionNotes((prev) => ({ ...prev, [preview.id]: e.target.value }))
                              }
                              placeholder="Jelaskan perubahan yang diinginkan"
                            />
                          </label>
                          <div className="invitation-action-row">
                            <button
                              type="button"
                              className="btn-primary"
                              disabled={actionBusy === `approve_preview:${preview.id}`}
                              onClick={() =>
                                void handleCustomerAction('approve_preview', { previewId: preview.id })
                              }
                            >
                              {actionBusy === `approve_preview:${preview.id}` ? 'Menyimpan…' : 'Setujui'}
                            </button>
                            <button
                              type="button"
                              className="btn-outline"
                              disabled={actionBusy === `request_revision:${preview.id}`}
                              onClick={() =>
                                void handleCustomerAction('request_revision', {
                                  previewId: preview.id,
                                  note: revisionNotes[preview.id]?.trim() || null,
                                })
                              }
                            >
                              {actionBusy === `request_revision:${preview.id}` ? 'Menyimpan…' : 'Minta Revisi'}
                            </button>
                          </div>
                        </div>
                      )}
                      {preview.revisionChargeAmount !== null && !preview.revisionChargeApproved && (
                        <p role="alert">
                          Revisi ini melewati kuota paket dan berbayar{' '}
                          {formatRupiah(preview.revisionChargeAmount)}. Revisi hanya dikerjakan
                          setelah Anda menyetujui biaya ini.
                          <button
                            type="button"
                            className="btn-primary invitation-inline-btn"
                            disabled={actionBusy === `approve_revision_charge:${preview.id}`}
                            onClick={() =>
                              void handleCustomerAction('approve_revision_charge', { previewId: preview.id })
                            }
                          >
                            {actionBusy === `approve_revision_charge:${preview.id}` ? 'Menyimpan…' : 'Setujui Biaya Revisi'}
                          </button>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {tracked.publicSlug && (
                <p>
                  <strong>Undangan digital Anda:</strong>{' '}
                  <Link to={`/undangan/${tracked.publicSlug}`} className="btn-primary invitation-public-link">
                    Buka Halaman Undangan
                  </Link>
                  <span className="inquiry-order-summary-note">
                    {' '}Tautan publik untuk tamu — tanpa data pemesan/bukti pembayaran.
                  </span>
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

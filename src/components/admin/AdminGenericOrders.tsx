import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatRupiah } from '../../data/products'
import { API_BASE } from '../../lib/api/client'
import {
  ORDER_KIND_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  WORK_STATUS_LABELS,
  FULFILLMENT_STATUS_LABELS,
  SHIPPING_STATUS_LABELS,
  SHIPPING_PAYMENT_STATUS_LABELS,
  type WorkStatus,
  type FulfillmentStatus,
  type OrderFile,
} from '../../lib/orders/generic'
import {
  getAdminOrderDetail,
  listAdminOrders,
  uploadOrderFile,
  updateOrderProgress,
  verifyPaymentProof,
  retryOrderDelivery,
  setShippingQuote,
  createConsultationOffer,
} from '../../lib/orders/genericAdminApi'
import { useAdminAuth } from './adminSession'
import { ErrorState } from '../ErrorBoundary'
import './Admin.css'

const WORK_STATUS_OPTIONS: WorkStatus[] = [
  'waiting_payment',
  'designing',
  'developing',
  'preview_review',
  'revision',
  'final_approved',
  'in_production',
  'quality_check',
  'handoff',
  'done',
]

const FULFILLMENT_STATUS_OPTIONS: FulfillmentStatus[] = [
  'pending',
  'processing',
  'sent',
  'failed',
]

const FILE_KIND_LABELS: Record<OrderFile['kind'], string> = {
  photo: 'Foto/Referensi',
  reference: 'Referensi desain',
  proof: 'Bukti pembayaran',
  result: 'File hasil',
  document: 'Dokumen',
  mockup: 'Mockup',
  video: 'Video',
  other: 'Lainnya',
}

interface Props {
  detailOnly?: boolean
  externalSelectedId?: string | null
  onSelectOrder?: (id: string) => void
}

export function AdminGenericOrders({
  detailOnly = false,
  externalSelectedId,
  onSelectOrder,
}: Props) {
  const { mode } = useAdminAuth()
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState<string | null>(null)
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null)
  const selectedId = externalSelectedId ?? internalSelectedId
  const selectId = (id: string) => {
    setInternalSelectedId(id)
    onSelectOrder?.(id)
  }

  const [reviewNote, setReviewNote] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [progressBusy, setProgressBusy] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [fileKind, setFileKind] = useState<OrderFile['kind']>('result')
  const [fileToUpload, setFileToUpload] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [progressWorkStatus, setProgressWorkStatus] = useState<WorkStatus | ''>('')
  const [progressFulfillmentStatus, setProgressFulfillmentStatus] = useState<FulfillmentStatus | ''>('')
  const [deliveryUrl, setDeliveryUrl] = useState('')
  const [progressNote, setProgressNote] = useState('')
const [quoteAmount, setQuoteAmount] = useState('')
const [quoteCourier, setQuoteCourier] = useState('')
const [quoteTransit, setQuoteTransit] = useState('')
const [quoteNote, setQuoteNote] = useState('')
const [quoting, setQuoting] = useState(false)
const [offerAmount, setOfferAmount] = useState('')
const [offerStatus, setOfferStatus] = useState<'pending' | 'approved' | 'rejected'>('approved')
const [offerReviewNote, setOfferReviewNote] = useState('')
const [offering, setOffering] = useState(false)

  const ordersQuery = useQuery({ queryKey: ['admin', 'orders'], queryFn: () => listAdminOrders() })
  const detailQuery = useQuery({
    queryKey: ['admin', 'order', selectedId],
    queryFn: () => getAdminOrderDetail(selectedId as string),
    enabled: Boolean(selectedId),
  })

  const orders = ordersQuery.data ?? null
  const detail = detailQuery.data ?? null
  const loadError = ordersQuery.error
    ? ordersQuery.error instanceof Error
      ? ordersQuery.error.message
      : 'Data order belum dapat dimuat.'
    : null

  const reloadAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
  }

  const awaiting = useMemo(
    () => (orders ?? []).filter((o) => o.paymentStatus === 'proof_submitted').length,
    [orders],
  )

  const submittedProof = detail?.proofs.find((p) => p.status === 'submitted')

  async function handleReview(decision: 'approve' | 'reject') {
    if (!detail || !submittedProof) return
    if (decision === 'reject' && !reviewNote.trim()) {
      setNotice('Penolakan wajib disertai catatan untuk pelanggan.')
      return
    }
    setReviewing(true)
    setNotice(null)
    try {
      await verifyPaymentProof(
        detail.order.id,
        decision,
        reviewNote.trim() || null,
      )
      setReviewNote('')
      setNotice(
        decision === 'approve'
          ? 'Pembayaran disetujui. Status pembayaran diperbarui.'
          : 'Bukti ditolak dengan catatan. Pelanggan diminta mengunggah ulang bukti yang benar.',
      )
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Keputusan belum dapat disimpan.')
    } finally {
      setReviewing(false)
    }
  }

  async function handleProgressUpdate() {
    if (!detail) return
    setProgressBusy(true)
    setNotice(null)
    try {
      const updates: {
        workStatus?: WorkStatus
        fulfillmentStatus?: FulfillmentStatus
        deliveryUrl?: string
        note?: string
      } = {}
      if (progressWorkStatus) updates.workStatus = progressWorkStatus
      if (progressFulfillmentStatus) updates.fulfillmentStatus = progressFulfillmentStatus
      if (deliveryUrl.trim()) updates.deliveryUrl = deliveryUrl.trim()
      if (progressNote.trim()) updates.note = progressNote.trim()

      if (Object.keys(updates).length === 0) {
        setNotice('Pilih setidaknya satu field untuk diperbarui.')
        return
      }

      const updated = await updateOrderProgress(detail.order.id, updates)
      queryClient.setQueryData(['admin', 'order', detail.order.id], updated)
      setProgressWorkStatus('')
      setProgressFulfillmentStatus('')
      setDeliveryUrl('')
      setProgressNote('')
      setNotice('Progres order diperbarui.')
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Update progres belum dapat disimpan.')
    } finally {
      setProgressBusy(false)
    }
  }

  async function handleShippingQuote() {
    if (!detail) return
    const amount = Number(quoteAmount.replace(/[^\d]/g, ''))
    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice('Nominal ongkir harus lebih dari 0.')
      return
    }
    const transitDays = quoteTransit.trim() ? Number(quoteTransit) : null
    if (transitDays !== null && (!Number.isFinite(transitDays) || transitDays < 0)) {
      setNotice('Estimasi hari pengiriman tidak valid.')
      return
    }
    setQuoting(true)
    setNotice(null)
    try {
      const updated = await setShippingQuote(
        detail.order.id,
        amount,
        quoteCourier.trim() || null,
        transitDays,
        quoteNote.trim() || null,
      )
      queryClient.setQueryData(['admin', 'order', detail.order.id], updated)
      setQuoteAmount('')
      setQuoteCourier('')
      setQuoteTransit('')
      setQuoteNote('')
      setNotice('Penawaran ongkir disimpan. Pelanggan dapat melihat dan membayar ongkir di halaman Lacak Pesanan.')
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Penawaran ongkir belum dapat disimpan.')
    } finally {
      setQuoting(false)
    }
  }

  async function handleCreateOffer() {
    if (!detail) return
    const amount = Number(offerAmount.replace(/[^\d]/g, ''))
    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice('Nominal penawaran harus lebih dari 0.')
      return
    }
    if (detail.order.totalAmount !== 0) {
      setNotice('Hanya order konsultasi (total Rp0) yang dapat menerima penawaran harga.')
      return
    }
    setOffering(true)
    setNotice(null)
    try {
      const updated = await createConsultationOffer(
        detail.order.orderCode,
        amount,
        offerStatus,
        offerReviewNote.trim() || null,
      )
      queryClient.setQueryData(['admin', 'order', detail.order.id], updated)
      setOfferAmount('')
      setOfferReviewNote('')
      setNotice(
        offerStatus === 'approved'
          ? `Penawaran harga Rp${amount.toLocaleString('id-ID')} telah dibuat. Tunggu persetujuan pelanggan.`
          : `Penawaran harga ${offerStatus === 'rejected' ? 'ditolak' : 'disetapkan menunggu persetujuan admin'}.`,
      )
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Penawaran harga belum dapat dibuat.')
    } finally {
      setOffering(false)
    }
  }

  async function handleRetry() {
    if (!detail) return
    setRetrying(true)
    setNotice(null)
    try {
      const updated = await retryOrderDelivery(detail.order.id)
      queryClient.setQueryData(['admin', 'order', detail.order.id], updated)
      setNotice(
        updated.order.fulfillmentStatus === 'sent'
          ? 'Pengiriman berhasil diproses.'
          : 'Pengiriman dicoba ulang, tetapi masih gagal. Periksa log pengiriman di bawah.',
      )
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Pengiriman ulang belum dapat dijalankan.')
    } finally {
      setRetrying(false)
    }
  }

  async function handleFileUpload(event: React.FormEvent) {
    event.preventDefault()
    if (!fileToUpload) {
      setNotice('Pilih berkas terlebih dahulu.')
      return
    }
    setUploading(true)
    setNotice(null)
    try {
      await uploadOrderFile({ orderId: detail!.order.id, kind: fileKind, file: fileToUpload })
      setFileToUpload(null)
      setNotice('File hasil berhasil diunggah.')
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'File belum dapat diunggah.')
    } finally {
      setUploading(false)
    }
  }

  const detailLoading = Boolean(selectedId && detail?.order.id !== selectedId)

  return (
    <section aria-labelledby={detailOnly ? undefined : 'admin-generic-orders-title'}>
      {!detailOnly && (
        <>
          {detailOnly ? (
            <h2 id="admin-generic-orders-title" className="admin-section-title">
              Order Generik (12 Kategori)
            </h2>
          ) : (
            <h1 className="admin-title">Order Generik (12 Kategori)</h1>
          )}
          <p className="admin-subtitle">
            Antrean order katalog Website, Aplikasi, AI Applications, Prompt & AI Tools,
            Konten Medsos, Presentasi, Dokumen, Identitas & Mockup, AI Automation,
            Analisis & Strategi, Support Bisnis & UMKM, UMKM Support
            ({mode === 'api' ? 'API' : 'demo'}).
            Pembayaran manual lunas penuh; verifikasi admin adalah satu-satunya penentu status lunas (D-27).
            {awaiting > 0 && <> Saat ini <strong>{awaiting} order</strong> menunggu verifikasi.</>}
          </p>
        </>
      )}
      {notice && (
        <p role="status" className="admin-card-text" aria-live="polite">
          {notice}
        </p>
      )}

      {!detailOnly && (loadError ? (
        <ErrorState title="Gagal Memuat Order" message={loadError} onRetry={() => void reloadAll()} />
      ) : orders === null ? (
        <p className="admin-loading" role="status">
          Memuat antrean order…
        </p>
      ) : (
        <div className="admin-card" aria-label="Antrean order">
          {orders.length === 0 ? (
            <p className="admin-card-text">Belum ada order masuk.</p>
          ) : (
            <ul className="admin-recent-list">
              {orders.map((order) => (
                <li key={order.id}>
                  <button
                    type="button"
                    className="admin-recent-link"
                    aria-pressed={selectedId === order.id}
                    onClick={() => selectId(order.id)}
                  >
                    <span className={`admin-status admin-status-${order.status}`}>
                      {ORDER_KIND_LABELS[order.orderKind] || order.orderKind}
                    </span>
                    <span className="admin-recent-main">
                      <strong>{order.orderCode}</strong>
                      <span>
                        {order.productSnapshot.name} · {order.customerName} ·{' '}
                        {formatRupiah(order.totalAmount)} via {order.paymentMethod.toUpperCase()}
                      </span>
                      <span>
                        Status: {ORDER_STATUS_LABELS[order.status]} · Bayar:{' '}
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]} · Pengerjaan:{' '}
                        {WORK_STATUS_LABELS[order.workStatus]}
                        {order.shippingStatus !== 'none' && ` · Kirim: ${SHIPPING_STATUS_LABELS[order.shippingStatus]}`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}

      {selectedId && (
        <section className="admin-card" aria-label="Detail order" aria-live="polite">
          {detailLoading || !detail ? (
            <p className="admin-card-text" role="status">
              Memuat detail order…
            </p>
          ) : (
            <>
              <h2 className="admin-card-title">
                {detail.order.orderCode} — {detail.order.productSnapshot.name}
              </h2>
              <p className="admin-card-text">
                Kategori: <strong>{ORDER_KIND_LABELS[detail.order.orderKind] || detail.order.orderKind}</strong> ·{' '}
                Pelanggan: <strong>{detail.order.customerName}</strong> · {detail.order.customerEmail}{' '}
                · {detail.order.customerWhatsapp}
              </p>
              <p className="admin-card-text">
                Total (server): <strong>{formatRupiah(detail.order.totalAmount)}</strong> via{' '}
                {detail.order.paymentMethod.toUpperCase()} · Status: {ORDER_STATUS_LABELS[detail.order.status]} · Bayar:{' '}
                {PAYMENT_STATUS_LABELS[detail.order.paymentStatus]} · Pengerjaan:{' '}
                {WORK_STATUS_LABELS[detail.order.workStatus]} · Kirim:{' '}
                {detail.order.fulfillmentStatus === 'pending' ? FULFILLMENT_STATUS_LABELS[detail.order.fulfillmentStatus] : 
                  detail.order.shippingStatus !== 'none' ? SHIPPING_STATUS_LABELS[detail.order.shippingStatus] : FULFILLMENT_STATUS_LABELS[detail.order.fulfillmentStatus]}
                {detail.order.shippingPaymentStatus !== 'not_applicable' && ` · Ongkir Bayar: ${SHIPPING_PAYMENT_STATUS_LABELS[detail.order.shippingPaymentStatus]}`}
              </p>
              <p className="admin-card-text">
                Instruksi saat order dibuat: {detail.order.instructionSnapshot.accountLabel} —{' '}
                {detail.order.instructionSnapshot.accountDetail}
              </p>
              {detail.detail && Object.keys(detail.detail.intakeSnapshot).length > 0 && (
                <div>
                  <h3 className="admin-card-title">Data kebutuhan pelanggan</h3>
                  <ul className="admin-card-text">
                    {Object.entries(detail.detail.intakeSnapshot).map(([key, value]) => (
                      <li key={key}>
                        <strong>{key.replace(/_/g, ' ')}:</strong>{' '}
                        {value === null || value === undefined
                          ? '-'
                          : typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
                            ? String(value)
                            : JSON.stringify(value)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {detail.detail?.estimateSnapshot && (
                <p className="admin-card-text">
                  Estimasi dari pelanggan: <code>{JSON.stringify(detail.detail.estimateSnapshot)}</code>
                </p>
              )}
              {detail.order.lastReviewNote && (
                <p className="admin-card-text" role="alert">
                  Catatan penolakan terakhir: {detail.order.lastReviewNote}
                </p>
              )}

              <h3 className="admin-card-title">Bukti pembayaran</h3>
              {detail.proofs.length === 0 ? (
                <p className="admin-card-text">Pelanggan belum mengunggah bukti.</p>
              ) : (
                detail.proofs.map((proof) => (
                  <p key={proof.id} className="admin-card-text">
                    {proof.kind === 'shipping' ? '🚚 Ongkir' : '💰 Produk'} · {proof.fileName} ·{(proof.sizeBytes / 1024).toFixed(0)} KB ·{' '}
                    {proof.contentType} · status: <strong>{proof.status}</strong>
                    {proof.reviewNote ? ` · catatan: ${proof.reviewNote}` : ''} ·{' '}
                    <a
                      href={`${API_BASE}/admin/payment-proofs/${proof.id}/file`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Lihat bukti
                    </a>
                  </p>
                ))
              )}

              {submittedProof && (
                <div>
                  <h3 className="admin-card-title">Verifikasi bukti</h3>
                  <label>
                    Catatan (wajib bila menolak)
                    <textarea
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      rows={3}
                      placeholder="Alasan penolakan ditampilkan ke pelanggan"
                    />
                  </label>
                  <div className="admin-filters">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={reviewing}
                      onClick={() => void handleReview('approve')}
                    >
                      {reviewing ? 'Menyimpan…' : 'Setujui Pembayaran'}
                    </button>
                    <button
                      type="button"
                      className="admin-toggle-btn"
                      disabled={reviewing}
                      onClick={() => void handleReview('reject')}
                    >
                      Tolak dengan catatan
                    </button>
                  </div>
                </div>
              )}

              {detail.order.shippingStatus !== 'none' && (
                <div>
                  <h3 className="admin-card-title">Ongkir (terpisah dari harga produk)</h3>
                  <p className="admin-card-text">
                    Status ongkir: {SHIPPING_STATUS_LABELS[detail.order.shippingStatus]} · Pembayaran ongkir:{' '}
                    {SHIPPING_PAYMENT_STATUS_LABELS[detail.order.shippingPaymentStatus]}
                    {detail.order.shippingAmount !== null && ` · Nominal: ${formatRupiah(detail.order.shippingAmount)}`}
                  </p>
                  <div className="admin-filters">
                    <label>
                      Nominal ongkir (Rp)
                      <input
                        type="number"
                        min={1}
                        value={quoteAmount}
                        onChange={(e) => setQuoteAmount(e.target.value)}
                        placeholder="mis. 25000"
                      />
                    </label>
                    <label>
                      Kurir / layanan (opsional)
                      <input
                        type="text"
                        value={quoteCourier}
                        onChange={(e) => setQuoteCourier(e.target.value)}
                        placeholder="mis. JNE REG"
                      />
                    </label>
                    <label>
                      Estimasi hari (opsional)
                      <input
                        type="number"
                        min={0}
                        value={quoteTransit}
                        onChange={(e) => setQuoteTransit(e.target.value)}
                        placeholder="mis. 3"
                      />
                    </label>
                  </div>
                  <label className="admin-filters">
                    Catatan ongkir (opsional)
                    <textarea
                      value={quoteNote}
                      onChange={(e) => setQuoteNote(e.target.value)}
                      rows={2}
                      placeholder="Catatan untuk pelanggan"
                    />
                  </label>
                  <div className="admin-filters">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={quoting}
                      onClick={() => void handleShippingQuote()}
                    >
                      {quoting ? 'Menyimpan…' : 'Simpan Penawaran Ongkir'}
                    </button>
                  </div>
                </div>
              )}

              {detail.order.totalAmount === 0 && (
                <div>
                  <h3 className="admin-card-title">Penawaran Harga Konsultasi</h3>
                  <p className="admin-card-text">
                    Buat penawaran harga untuk pesanan konsultasi. Pelanggan hanya dapat melakukan
                    pembayaran setelah menyetujui penawaran ini.
                  </p>
                  <div className="admin-filters">
                    <label>
                      Nominal penawaran (Rp)
                      <input
                        type="number"
                        min={1}
                        value={offerAmount}
                        onChange={(e) => setOfferAmount(e.target.value)}
                        placeholder="mis. 500000"
                      />
                    </label>
                    <label>
                      Status penawaran
                      <select value={offerStatus} onChange={(e) => setOfferStatus(e.target.value as 'pending' | 'approved' | 'rejected')}>
                        <option value="pending">Menunggu (belum dikirim)</option>
                        <option value="approved">Disetujui (siap untuk pelanggan)</option>
                        <option value="rejected">Ditolak</option>
                      </select>
                    </label>
                  </div>
                  <label className="admin-filters">
                    Catatan penawaran (opsional)
                    <textarea
                      value={offerReviewNote}
                      onChange={(e) => setOfferReviewNote(e.target.value)}
                      rows={2}
                      placeholder="Catatan untuk pelanggan"
                    />
                  </label>
                  <div className="admin-filters">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={offering}
                      onClick={() => void handleCreateOffer()}
                    >
                      {offering ? 'Menyimpan…' : 'Buat Penawaran Harga'}
                    </button>
                  </div>
                </div>
              )}

              <h3 className="admin-card-title">Update progres pengerjaan & pengiriman</h3>
              <div className="admin-filters">
                <label>
                  Status Pengerjaan
                  <select
                    value={progressWorkStatus}
                    onChange={(e) => setProgressWorkStatus(e.target.value as WorkStatus)}
                  >
                    <option value="">— Tidak diubah —</option>
                    {WORK_STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{WORK_STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Status Pengiriman Hasil
                  <select
                    value={progressFulfillmentStatus}
                    onChange={(e) => setProgressFulfillmentStatus(e.target.value as FulfillmentStatus)}
                  >
                    <option value="">— Tidak diubah —</option>
                    {FULFILLMENT_STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{FULFILLMENT_STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="admin-filters">
                <label>
                  URL Pengiriman (link download/WeTransfer/Drive)
                  <input
                    type="url"
                    value={deliveryUrl}
                    onChange={(e) => setDeliveryUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </label>
              </div>
              <label className="admin-filters">
                Catatan progres (opsional)
                <textarea
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  rows={2}
                  placeholder="Catatan untuk tim/riwayat"
                />
              </label>
              <div className="admin-filters">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={progressBusy}
                  onClick={() => void handleProgressUpdate()}
                >
                  {progressBusy ? 'Menyimpan…' : 'Simpan Update Progres'}
                </button>
              </div>

              <h3 className="admin-card-title">Pengiriman hasil</h3>
              <p className="admin-card-text">
                Notifikasi otomatis email/WhatsApp belum diaktifkan di backend Cloudflare. Pelanggan melihat
                perubahan status dan tautan hasil di halaman Lacak Pesanan.
              </p>
              {detail.outbox.length === 0 ? (
                <p className="admin-card-text">Belum ada pesan otomatis terantre.</p>
              ) : (
                detail.outbox.map((message) => (
                  <p key={message.id} className="admin-card-text">
                    {message.channel} → {message.recipient} · {message.template} ·{' '}
                    <strong>{message.status}</strong> · percobaan {message.attempts}
                    {message.lastError ? ` · error: ${message.lastError}` : ''}
                  </p>
                ))
              )}
              {detail.order.paymentStatus === 'verified' && (
                <button
                  type="button"
                  className="btn-primary"
                  disabled={retrying}
                  onClick={() => void handleRetry()}
                >
                  {retrying ? 'Memproses…' : 'Tandai Pengiriman Hasil (pakai URL pengiriman di atas)'}
                </button>
              )}

              <h3 className="admin-card-title">File hasil & referensi</h3>
              {detail.files.length === 0 ? (
                <p className="admin-card-text">Belum ada file hasil yang diunggah admin.</p>
              ) : (
                detail.files.map((file) => (
                  <p key={file.id} className="admin-card-text">
                    {FILE_KIND_LABELS[file.kind] || file.kind} · {file.fileName}
                    {file.sizeBytes ? ` · ${(file.sizeBytes / 1024).toFixed(0)} KB` : ''} ·
                    {file.contentType} · uploaded by: {file.uploadedBy ?? '—'}
                    {file.isCustomerUpload && ' (upload pelanggan)'} ·{' '}
                    <a href={`/api/files/${file.id}/download`} target="_blank" rel="noopener noreferrer">
                      Unduh berkas
                    </a>
                  </p>
                ))
              )}
              <form onSubmit={handleFileUpload}>
                <div className="admin-filters">
                  <label>
                    Jenis file
                    <select
                      value={fileKind}
                      onChange={(e) => setFileKind(e.target.value as OrderFile['kind'])}
                    >
                      {Object.entries(FILE_KIND_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Berkas
                    <input
                      type="file"
                      accept="application/pdf,image/*,video/*"
                      onChange={(e) => setFileToUpload(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  <button type="submit" className="btn-primary" disabled={uploading || !fileToUpload}>
                    {uploading ? 'Mengunggah…' : 'Unggah File Hasil'}
                  </button>
                </div>
              </form>

              <h3 className="admin-card-title">Riwayat perubahan</h3>
              {detail.events.length === 0 ? (
                <p className="admin-card-text">Belum ada perubahan tercatat.</p>
              ) : (
                detail.events.map((event) => (
                  <p key={event.id} className="admin-card-text">
                    {event.change}
                    {event.note ? ` — ${event.note}` : ''}
                  </p>
                ))
              )}
            </>
          )}
        </section>
      )}
    </section>
  )
}
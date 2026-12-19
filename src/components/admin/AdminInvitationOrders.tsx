import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatRupiah } from '../../data/products'
import { EVENT_TYPE_LABELS, SHIPPING_PAYMENT_LABELS, type PreviewKind } from '../../lib/orders/invitations'
import {
  getAdminInvitationDetail,
  listAdminInvitationDesigns,
  listAdminInvitationOrders,
  publishInvitation,
  reviewInvitationProductProof,
  reviewInvitationShippingProof,
  saveAdminInvitationDesign,
  sendInvitationPreview,
  setAdminShippingQuote,
  updateInvitationProgress,
  type AdminInvitationDetail,
} from '../../lib/orders/invitationAdminApi'
import { PAYMENT_STATUS_LABELS } from '../../lib/orders/orders'
import { useAdminAuth } from './adminSession'
import { ErrorState } from '../ErrorBoundary'
import './Admin.css'

const WORK_STATUS_LABELS: Record<string, string> = {
  waiting_payment: 'Menunggu pembayaran',
  designing: 'Desain dikerjakan',
  preview_review: 'Preview menunggu pelanggan',
  revision: 'Revisi dikerjakan',
  revision_charge_pending: 'Biaya revisi menunggu persetujuan',
  final_approved: 'Final disetujui',
  in_production: 'Diproduksi vendor',
  quality_check: 'QC',
  handoff: 'Diserahkan/dikirim',
  done: 'Selesai',
}

const PRODUCTION_STATUS_LABELS: Record<string, string> = {
  none: 'Belum diproduksi',
  queued: 'Antre produksi',
  in_production: 'Sedang diproduksi',
  completed: 'Produksi selesai',
  issue: 'Kendala produksi',
}

const SHIPPING_STATUS_LABELS: Record<string, string> = {
  none: 'Tidak berlaku',
  awaiting_quote: 'Menunggu ongkir admin',
  awaiting_customer_approval: 'Menunggu persetujuan ongkir',
  awaiting_shipping_payment: 'Menunggu bayar ongkir',
  processing: 'Diproses',
  shipped: 'Terkirim',
  delivered: 'Diterima',
  on_hold: 'Ditahan',
}

export function AdminInvitationOrders({
  detailOnly = false,
  externalSelectedId,
  onSelectOrder,
}: {
  /** Hanya tampilkan detail order terpilih (dipakai daftar gabungan Orderan). */
  detailOnly?: boolean
  externalSelectedId?: string | null
  onSelectOrder?: (id: string) => void
} = {}) {
  const { mode } = useAdminAuth()
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState<string | null>(null)
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null)
  const selectedId = externalSelectedId ?? internalSelectedId
  const selectId = (id: string) => {
    setInternalSelectedId(id)
    onSelectOrder?.(id)
  }
  const [busy, setBusy] = useState<string | null>(null)

  const [reviewNote, setReviewNote] = useState('')
  const [shippingAmount, setShippingAmount] = useState('')
  const [shippingCourier, setShippingCourier] = useState('')
  const [shippingTransit, setShippingTransit] = useState('')
  const [shippingNote, setShippingNote] = useState('')
  const [previewFile, setPreviewFile] = useState<File | null>(null)
  const [previewNote, setPreviewNote] = useState('')
  const [vendorLabel, setVendorLabel] = useState('')
  const [courierLabel, setCourierLabel] = useState('')
  const [trackingNumber, setTrackingNumber] = useState('')
  const [etaDate, setEtaDate] = useState('')
  const [progressNote, setProgressNote] = useState('')

  const ordersQuery = useQuery({ queryKey: ['admin', 'invitations'], queryFn: listAdminInvitationOrders })
  const designsQuery = useQuery({ queryKey: ['admin', 'invitation-designs'], queryFn: listAdminInvitationDesigns })
  const detailQuery = useQuery({
    queryKey: ['admin', 'invitation', selectedId],
    queryFn: () => getAdminInvitationDetail(selectedId as string),
    enabled: Boolean(selectedId),
  })

  const orders = ordersQuery.data ?? null
  const detail: AdminInvitationDetail | null = detailQuery.data ?? null
  const loadError = ordersQuery.error instanceof Error ? ordersQuery.error.message : null

  async function reloadAll() {
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
  }

  async function run(key: string, action: () => Promise<AdminInvitationDetail>, success: string) {
    setNotice(null)
    setBusy(key)
    try {
      const updated = await action()
      queryClient.setQueryData(['admin', 'invitation', updated.order.id], updated)
      setNotice(success)
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Perubahan belum dapat disimpan.')
    } finally {
      setBusy(null)
    }
  }

  const awaitingProduct = (orders ?? []).filter((o) => o.paymentStatus === 'proof_submitted').length
  const awaitingShipping = (orders ?? []).filter((o) => o.shippingPaymentStatus === 'proof_submitted').length

  const productProof = detail?.proofs.find((p) => p.kind === 'product' && p.status === 'submitted')
  const shippingProof = detail?.proofs.find((p) => p.kind === 'shipping' && p.status === 'submitted')
  const order = detail?.order
  const detailLoading = Boolean(selectedId && detail?.order.id !== selectedId)

  async function handleSendPreview(kind: PreviewKind) {
    if (!detail) return
    if (!previewFile) {
      setNotice('Pilih berkas preview/proof terlebih dahulu.')
      return
    }
    await run(
      `preview-${kind}`,
      () =>
        sendInvitationPreview(detail.order.id, {
          kind,
          file: previewFile,
          adminNote: previewNote.trim() || null,
        }),
      `${kind === 'proof' ? 'Proof' : 'Preview'} terkirim ke pelanggan.`,
    )
    setPreviewFile(null)
    setPreviewNote('')
  }

  return (
    <section aria-labelledby={detailOnly ? undefined : 'admin-invitation-orders-title'}>
      {!detailOnly && (
        <>
          <h2 id="admin-invitation-orders-title" className="admin-section-title">
            Order Undangan (Digital &amp; Cetak)
          </h2>
          <p className="admin-subtitle">
            Pembayaran produk lunas penuh; ongkir cetak adalah tagihan terpisah yang harus disetujui
            dan terverifikasi sebelum produksi. Revisi berbayar hanya setelah disetujui pelanggan.
            {awaitingProduct > 0 && <> <strong>{awaitingProduct} bukti produk</strong> menunggu verifikasi.</>}
            {awaitingShipping > 0 && <> <strong>{awaitingShipping} bukti ongkir</strong> menunggu verifikasi.</>}
          </p>
        </>
      )}
      {notice && (
        <p role="status" className="admin-card-text" aria-live="polite">{notice}</p>
      )}

      {!detailOnly && (loadError ? (
        <ErrorState title="Gagal Memuat Undangan" message={loadError} onRetry={() => void reloadAll()} />
      ) : orders === null ? (
        <p className="admin-loading" role="status">Memuat antrean undangan…</p>
      ) : (
        <div className="admin-card" aria-label="Antrean order undangan">
          {orders.length === 0 ? (
            <p className="admin-card-text">Belum ada order undangan masuk.</p>
          ) : (
            <ul className="admin-recent-list">
              {orders.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="admin-recent-link"
                    aria-pressed={selectedId === item.id}
                    onClick={() => {
                      selectId(item.id)
                      setReviewNote('')
                      setProgressNote('')
                    }}
                  >
                    <span className={`admin-status admin-status-${item.status}`}>
                      {item.kind === 'print' ? 'Cetak' : 'Digital'}
                    </span>
                    <span className="admin-recent-main">
                      <strong>{item.orderCode}</strong>
                      <span>
                        {item.productName} · {item.customerName} · {formatRupiah(item.totalAmount)} via{' '}
                        {item.paymentMethod.toUpperCase()}
                      </span>
                      <span>
                        Bayar: {PAYMENT_STATUS_LABELS[item.paymentStatus as keyof typeof PAYMENT_STATUS_LABELS] ?? item.paymentStatus} ·{' '}
                        {WORK_STATUS_LABELS[item.workStatus] ?? item.workStatus}
                        {item.kind === 'print'
                          ? ` · Ongkir: ${SHIPPING_PAYMENT_LABELS[item.shippingPaymentStatus]}`
                          : ''}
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
        <section className="admin-card" aria-label="Detail order undangan" aria-live="polite">
          {detailLoading || !detail || !order ? (
            <p className="admin-card-text" role="status">Memuat detail undangan…</p>
          ) : (
            <>
              <h3 className="admin-card-title">
                {order.orderCode} — {order.productName} ({order.kind === 'print' ? 'Cetak' : 'Digital'})
              </h3>
              <p className="admin-card-text">
                Pelanggan: <strong>{order.customerName}</strong> · {order.customerEmail ?? 'tanpa email'} ·{' '}
                {order.customerWhatsapp}
              </p>
              <p className="admin-card-text">
                Total produk (server): <strong>{formatRupiah(order.totalAmount)}</strong> via{' '}
                {order.paymentMethod.toUpperCase()} · Bayar:{' '}
                {PAYMENT_STATUS_LABELS[order.paymentStatus as keyof typeof PAYMENT_STATUS_LABELS] ?? order.paymentStatus} ·{' '}
                Pengerjaan: {WORK_STATUS_LABELS[order.workStatus] ?? order.workStatus}
              </p>
              {order.kind === 'print' && (
                <p className="admin-card-text">
                  Ongkir: {order.shippingAmount !== null ? formatRupiah(order.shippingAmount) : 'belum ditetapkan'} ·{' '}
                  {SHIPPING_PAYMENT_LABELS[order.shippingPaymentStatus]} · Produksi:{' '}
                  {PRODUCTION_STATUS_LABELS[order.productionStatus] ?? order.productionStatus} · Pengiriman:{' '}
                  {SHIPPING_STATUS_LABELS[order.shippingStatus] ?? order.shippingStatus}
                </p>
              )}
              {order.detail && (
                <p className="admin-card-text">
                  Acara: {EVENT_TYPE_LABELS[order.detail.eventType]} — {order.detail.answers.listedName},{' '}
                  {order.detail.answers.eventDateText} {order.detail.answers.eventTimeText} ·{' '}
                  {order.detail.answers.locationText}
                  {order.detail.quantity !== null ? ` · ${order.detail.quantity} pieces` : ''}
                  {order.detail.selectedOptions.length > 0
                    ? ` · ${order.detail.selectedOptions.map((o) => o.label).join(', ')}`
                    : ''}
                  {` · revisi terpakai ${order.detail.revisionsUsed}/${order.detail.designSnapshot.revisionLimit}`}
                </p>
              )}
              {order.detail?.recipient && (
                <p className="admin-card-text">
                  Penerima: {order.detail.recipient.recipientName} — {order.detail.recipient.addressLine},{' '}
                  {order.detail.recipient.city}, {order.detail.recipient.province}{' '}
                  {order.detail.recipient.postalCode} · {order.detail.recipient.contactPhone}
                </p>
              )}
              {order.lastReviewNote && (
                <p className="admin-card-text" role="alert">
                  Catatan penolakan terakhir: {order.lastReviewNote}
                </p>
              )}
              {detail.publicSlug && (
                <p className="admin-card-text">
                  Tautan publik: <code>/undangan/{detail.publicSlug}</code>
                </p>
              )}

              <h4 className="admin-card-title">Bukti pembayaran</h4>
              {detail.proofs.length === 0 ? (
                <p className="admin-card-text">Pelanggan belum mengunggah bukti.</p>
              ) : (
                detail.proofs.map((proof) => (
                  <p key={proof.id} className="admin-card-text">
                    [{proof.kind === 'shipping' ? 'Ongkir' : 'Produk'}] {proof.fileName} ·{' '}
                    {(proof.sizeBytes / 1024).toFixed(0)} KB · status: <strong>{proof.status}</strong>
                    {proof.reviewNote ? ` · catatan: ${proof.reviewNote}` : ''}
                  </p>
                ))
              )}

              {productProof && (
                <div>
                  <h4 className="admin-card-title">Verifikasi bukti produk</h4>
                  <label>
                    Catatan (wajib bila menolak)
                    <textarea value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} rows={3} placeholder="Alasan penolakan ditampilkan ke pelanggan" />
                  </label>
                  <div className="admin-filters">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy === 'review-product'}
                      onClick={() =>
                        void run(
                          'review-product',
                          () => reviewInvitationProductProof(order.id, 'approve', reviewNote.trim() || null),
                          'Bukti produk disetujui.',
                        )
                      }
                    >
                      {busy === 'review-product' ? 'Menyimpan…' : 'Setujui Bukti Produk'}
                    </button>
                    <button
                      type="button"
                      className="admin-toggle-btn"
                      disabled={busy === 'review-product'}
                      onClick={() =>
                        void run(
                          'review-product',
                          () => reviewInvitationProductProof(order.id, 'reject', reviewNote.trim() || null),
                          'Bukti produk ditolak dengan catatan.',
                        )
                      }
                    >
                      Tolak dengan catatan
                    </button>
                  </div>
                </div>
              )}

              {order.kind === 'print' && order.paymentStatus === 'verified' && (
                <div>
                  <h4 className="admin-card-title">Tetapkan ongkir (tagihan terpisah)</h4>
                  <p className="admin-card-text">
                    Ongkir dikonfirmasi manual via WhatsApp/kurir, lalu pelanggan harus menyetujui
                    dan membayarnya sebelum preview/produksi. Jangan jadikan ongkir sebagai DP/sisa
                    harga produk.
                  </p>
                  <div className="admin-filters">
                    <label>
                      Nominal ongkir (Rp)
                      <input type="number" min={1} value={shippingAmount} onChange={(e) => setShippingAmount(e.target.value)} placeholder="Contoh: 25000" />
                    </label>
                    <label>
                      Kurir / layanan
                      <input value={shippingCourier} onChange={(e) => setShippingCourier(e.target.value)} placeholder="Contoh: JNE REG" />
                    </label>
                    <label>
                      Estimasi transit (hari)
                      <input type="number" min={0} value={shippingTransit} onChange={(e) => setShippingTransit(e.target.value)} placeholder="Opsional" />
                    </label>
                    <label>
                      Catatan ongkir
                      <input value={shippingNote} onChange={(e) => setShippingNote(e.target.value)} placeholder="Catatan untuk pelanggan (opsional)" />
                    </label>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy === 'shipping-quote'}
                      onClick={() => {
                        const amount = Number(shippingAmount)
                        if (!Number.isInteger(amount) || amount <= 0) {
                          setNotice('Nominal ongkir wajib bilangan bulat positif.')
                          return
                        }
                        void run(
                          'shipping-quote',
                          () =>
                            setAdminShippingQuote(order.id, {
                              amount,
                              courierLabel: shippingCourier.trim() || null,
                              estimatedTransitDays: shippingTransit.trim() ? Number(shippingTransit) : null,
                              adminNote: shippingNote.trim() || null,
                            }),
                          'Ongkir ditetapkan — pelanggan diminta menyetujui.',
                        )
                      }}
                    >
                      {busy === 'shipping-quote' ? 'Menyimpan…' : 'Tetapkan Ongkir'}
                    </button>
                  </div>
                  {detail.shippingQuote && (
                    <p className="admin-card-text">
                      Ongkir terakhir: {formatRupiah(detail.shippingQuote.amount)} · status pelanggan:{' '}
                      {detail.shippingQuote.status}
                    </p>
                  )}
                </div>
              )}

              {shippingProof && (
                <div>
                  <h4 className="admin-card-title">Verifikasi bukti ongkir</h4>
                  <label>
                    Catatan (wajib bila menolak)
                    <textarea value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} rows={2} placeholder="Alasan penolakan ditampilkan ke pelanggan" />
                  </label>
                  <div className="admin-filters">
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy === 'review-shipping'}
                      onClick={() =>
                        void run(
                          'review-shipping',
                          () => reviewInvitationShippingProof(order.id, 'approve', reviewNote.trim() || null),
                          'Bukti ongkir disetujui.',
                        )
                      }
                    >
                      {busy === 'review-shipping' ? 'Menyimpan…' : 'Setujui Bukti Ongkir'}
                    </button>
                    <button
                      type="button"
                      className="admin-toggle-btn"
                      disabled={busy === 'review-shipping'}
                      onClick={() =>
                        void run(
                          'review-shipping',
                          () => reviewInvitationShippingProof(order.id, 'reject', reviewNote.trim() || null),
                          'Bukti ongkir ditolak dengan catatan.',
                        )
                      }
                    >
                      Tolak dengan catatan
                    </button>
                  </div>
                </div>
              )}

              <div>
                <h4 className="admin-card-title">Kirim preview / proof final</h4>
                <p className="admin-card-text">
                  Proof final wajib persetujuan eksplisit pelanggan (versi + waktu tercatat) sebelum
                  produksi vendor. {mode === 'demo' && 'Mode demo hanya mencatat nama berkas.'}
                </p>
                <div className="admin-filters">
                  <label>
                    Berkas preview/proof
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => setPreviewFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  <label>
                    Catatan admin
                    <input value={previewNote} onChange={(e) => setPreviewNote(e.target.value)} placeholder="Opsional" />
                  </label>
                  <button type="button" className="admin-toggle-btn" disabled={busy === 'preview-preview'} onClick={() => void handleSendPreview('preview')}>
                    Kirim Preview
                  </button>
                  {order.kind === 'print' && (
                    <button type="button" className="btn-primary" disabled={busy === 'preview-proof'} onClick={() => void handleSendPreview('proof')}>
                      Kirim Proof Final
                    </button>
                  )}
                </div>
                {detail.previews.length > 0 &&
                  detail.previews.map((preview) => (
                    <p key={preview.id} className="admin-card-text">
                      {preview.kind} v{preview.version} — <strong>{preview.status}</strong>
                      {preview.revisionChargeAmount !== null
                        ? ` · biaya revisi ${formatRupiah(preview.revisionChargeAmount)} (${preview.revisionChargeApproved ? 'disetujui' : 'menunggu persetujuan'})`
                        : ''}
                      {preview.customerNote ? ` · tanggapan: ${preview.customerNote}` : ''}
                    </p>
                  ))}
              </div>

              {order.kind === 'digital' && (
                <div className="admin-filters">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={busy === 'publish'}
                    onClick={() => void run('publish', () => publishInvitation(order.id), 'Undangan digital diterbitkan.')}
                  >
                    {busy === 'publish' ? 'Menerbitkan…' : 'Terbitkan Tautan Undangan'}
                  </button>
                </div>
              )}

              {order.kind === 'print' && (
                <div>
                  <h4 className="admin-card-title">Produksi vendor &amp; pengiriman</h4>
                  <div className="admin-filters">
                    <label>
                      Label vendor
                      <input value={vendorLabel} onChange={(e) => setVendorLabel(e.target.value)} placeholder="Opsional" />
                    </label>
                    <label>
                      Kurir
                      <input value={courierLabel} onChange={(e) => setCourierLabel(e.target.value)} placeholder="Wajib saat kirim" />
                    </label>
                    <label>
                      Nomor resi
                      <input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder="Wajib saat kirim" />
                    </label>
                    <label>
                      Estimasi tiba (tanggal)
                      <input type="date" value={etaDate} onChange={(e) => setEtaDate(e.target.value)} />
                    </label>
                    <label>
                      Catatan progres
                      <input value={progressNote} onChange={(e) => setProgressNote(e.target.value)} placeholder="Opsional" />
                    </label>
                  </div>
                  <div className="admin-filters">
                    <button
                      type="button"
                      className="admin-toggle-btn"
                      disabled={busy === 'start'}
                      onClick={() =>
                        void run('start', () => updateInvitationProgress(order.id, { action: 'start', vendorLabel: vendorLabel.trim() || null, note: progressNote.trim() || null }), 'Produksi vendor dimulai.')
                      }
                    >
                      Mulai Produksi
                    </button>
                    <button
                      type="button"
                      className="admin-toggle-btn"
                      disabled={busy === 'complete'}
                      onClick={() =>
                        void run('complete', () => updateInvitationProgress(order.id, { action: 'complete', note: progressNote.trim() || null }), 'Produksi selesai — masuk QC.')
                      }
                    >
                      Selesaikan Produksi (QC)
                    </button>
                    <button
                      type="button"
                      className="admin-toggle-btn"
                      disabled={busy === 'issue'}
                      onClick={() =>
                        void run('issue', () => updateInvitationProgress(order.id, { action: 'issue', note: progressNote.trim() || null }), 'Kendala produksi dicatat.')
                      }
                    >
                      Catat Kendala
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy === 'ship'}
                      onClick={() =>
                        void run(
                          'ship',
                          () =>
                            updateInvitationProgress(order.id, {
                              action: 'ship',
                              courierLabel: courierLabel.trim(),
                              trackingNumber: trackingNumber.trim(),
                              etaDate: etaDate || null,
                              note: progressNote.trim() || null,
                            }),
                          'Pengiriman dicatat dengan resi.',
                        )
                      }
                    >
                      Kirim dengan Resi
                    </button>
                    <button
                      type="button"
                      className="admin-toggle-btn"
                      disabled={busy === 'delivered'}
                      onClick={() =>
                        void run('delivered', () => updateInvitationProgress(order.id, { action: 'delivered', note: progressNote.trim() || null }), 'Order ditandai sudah diterima.')
                      }
                    >
                      Tandai Diterima
                    </button>
                  </div>
                  {detail.shipment && (
                    <p className="admin-card-text">
                      Pengiriman: {detail.shipment.courierLabel} · {detail.shipment.trackingNumber}
                      {detail.shipment.etaDate ? ` · estimasi ${detail.shipment.etaDate}` : ''} · {detail.shipment.status}
                    </p>
                  )}
                </div>
              )}

              {order.kind === 'digital' && detail.publicSlug && (
                <div className="admin-filters">
                  <button
                    type="button"
                    className="admin-toggle-btn"
                    disabled={busy === 'manual'}
                    onClick={() =>
                      void run(
                        'manual',
                        () =>
                          updateInvitationProgress(order.id, {
                            action: 'manual_handover',
                            note: progressNote.trim() || 'Diserahkan manual ke pelanggan',
                          }),
                        'Serah terima manual dicatat.',
                      )
                    }
                  >
                    Catat Serah Terima Manual
                  </button>
                </div>
              )}

              <h4 className="admin-card-title">Notifikasi (outbox)</h4>
              {detail.outbox.length === 0 ? (
                <p className="admin-card-text">Belum ada pesan terantre.</p>
              ) : (
                detail.outbox.map((message) => (
                  <p key={message.id} className="admin-card-text">
                    {message.channel} → {message.recipient} · {message.template} ·{' '}
                    <strong>{message.status}</strong> · percobaan {message.attempts}
                    {message.lastError ? ` · error: ${message.lastError}` : ''}
                  </p>
                ))
              )}

              <h4 className="admin-card-title">Riwayat perubahan</h4>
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

      <section className="admin-card" aria-label="Konfigurasi desain undangan">
        <h3 className="admin-card-title">Konfigurasi desain undangan</h3>
        <p className="admin-card-text">
          Desain, opsi spesifikasi, tier harga, dan SLA vendor adalah data konfigurasi admin.
          Harga/SLA demo berlabel demo dan wajib diganti data pemilik sebelum produksi.
        </p>
        {designsQuery.isLoading ? (
          <p className="admin-card-text" role="status">Memuat konfigurasi desain…</p>
        ) : designsQuery.isError ? (
          <p className="admin-card-text" role="alert">Konfigurasi desain belum dapat dimuat.</p>
        ) : (designsQuery.data ?? []).length === 0 ? (
          <p className="admin-card-text">Belum ada desain terkonfigurasi.</p>
        ) : (
          (designsQuery.data ?? []).map((entry) => (
            <div key={entry.design.id}>
              <p className="admin-card-text">
                <strong>{entry.design.name}</strong> ({entry.design.kind}) ·{' '}
                {entry.design.isPublished ? 'aktif untuk pelanggan' : 'nonaktif'} · opsi:{' '}
                {entry.options.length} · tier: {entry.tiers.length} · SLA: {entry.slas.length}
                {entry.design.previewNote ? ` · ${entry.design.previewNote}` : ''}
              </p>
              <button
                type="button"
                className="admin-toggle-btn"
                disabled={busy === `design-${entry.design.id}`}
                onClick={async () => {
                  setNotice(null)
                  setBusy(`design-${entry.design.id}`)
                  try {
                    await saveAdminInvitationDesign({ ...entry.design, isPublished: !entry.design.isPublished })
                    setNotice(entry.design.isPublished ? 'Desain dinonaktifkan.' : 'Desain diaktifkan untuk pelanggan.')
                    await reloadAll()
                  } catch (error) {
                    setNotice(error instanceof Error ? error.message : 'Desain belum dapat diubah.')
                  } finally {
                    setBusy(null)
                  }
                }}
              >
                {entry.design.isPublished ? 'Nonaktifkan desain' : 'Aktifkan desain'}
              </button>
            </div>
          ))
        )}
      </section>
    </section>
  )
}

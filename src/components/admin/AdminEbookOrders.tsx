import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatRupiah } from '../../data/products'
import { useCatalogProducts } from '../../lib/catalog/hooks'
import {
  FULFILLMENT_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../lib/orders/orders'
import {
  getAdminOrderDetail,
  listAdminEbookFiles,
  listAdminOrders,
  registerAdminEbookFile,
  retryOrderDelivery,
  reviewPaymentProof,
} from '../../lib/orders/adminApi'
import { useAdminAuth } from './adminSession'
import { ErrorState } from '../ErrorBoundary'
import './Admin.css'

export function AdminEbookOrders({
  embedded = false,
  detailOnly = false,
  externalSelectedId,
  onSelectOrder,
}: {
  embedded?: boolean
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
  const [reviewNote, setReviewNote] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [fileProductId, setFileProductId] = useState('')
  const [fileToRegister, setFileToRegister] = useState<File | null>(null)

  const ordersQuery = useQuery({ queryKey: ['admin', 'orders'], queryFn: listAdminOrders })
  const ebookFilesQuery = useQuery({ queryKey: ['admin', 'ebook-files'], queryFn: listAdminEbookFiles })
  const detailQuery = useQuery({
    queryKey: ['admin', 'order', selectedId],
    queryFn: () => getAdminOrderDetail(selectedId as string),
    enabled: Boolean(selectedId),
  })

  const orders = ordersQuery.data ?? null
  const ebookFiles = ebookFilesQuery.data ?? []
  const detail = detailQuery.data ?? null
  const loadError = ordersQuery.error
    ? ordersQuery.error instanceof Error
      ? ordersQuery.error.message
      : 'Data order belum dapat dimuat.'
    : null

  const reloadAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
  }

  const ebookProductsQuery = useCatalogProducts('ebook')
  const ebookProducts = useMemo(
    () => (ebookProductsQuery.data ?? []).filter((p) => p.isActive),
    [ebookProductsQuery.data],
  )

  const awaiting = useMemo(
    () => (orders ?? []).filter((o) => o.paymentStatus === 'proof_submitted').length,
    [orders],
  )

  async function handleReview(decision: 'approve' | 'reject') {
    if (!detail) return
    const submitted = detail.proofs.find((p) => p.status === 'submitted')
    if (!submitted) return
    if (decision === 'reject' && !reviewNote.trim()) {
      setNotice('Penolakan wajib disertai catatan untuk pelanggan.')
      return
    }
    setReviewing(true)
    setNotice(null)
    try {
      const updated = await reviewPaymentProof(
        detail.order.id,
        decision,
        reviewNote.trim() || null,
      )
      queryClient.setQueryData(['admin', 'order', detail.order.id], updated)
      setReviewNote('')
      setNotice(
        decision === 'approve'
          ? 'Pembayaran disetujui. Pengiriman ebook diproses melalui outbox (email + WhatsApp).'
          : 'Bukti ditolak dengan catatan. Pelanggan diminta mengunggah ulang bukti yang benar.',
      )
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Keputusan belum dapat disimpan.')
    } finally {
      setReviewing(false)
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

  async function handleRegisterFile(event: React.FormEvent) {
    event.preventDefault()
    if (!fileProductId || !fileToRegister) {
      setNotice('Pilih produk ebook dan berkas file terlebih dahulu.')
      return
    }
    setNotice(null)
    try {
      await registerAdminEbookFile({ productId: fileProductId, file: fileToRegister })
      setFileToRegister(null)
      setNotice('File ebook terdaftar pada storage privat.')
      await reloadAll()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'File belum dapat didaftarkan.')
    }
  }

  const submittedProof = detail?.proofs.find((p) => p.status === 'submitted')
  const detailLoading = Boolean(selectedId && detail?.order.id !== selectedId)

  return (
    <section aria-labelledby={embedded ? 'admin-ebook-orders-title' : undefined}>
      {!detailOnly && (
        <>
          {embedded ? (
            <h2 id="admin-ebook-orders-title" className="admin-section-title">
              Order Ebook
            </h2>
          ) : (
            <h1 className="admin-title">Order Ebook</h1>
          )}
          <p className="admin-subtitle">
            Antrean order katalog Ebook ({mode === 'api' ? 'API' : 'demo'}). Pembayaran
            manual lunas penuh; verifikasi admin adalah satu-satunya penentu status lunas (D-27).
            {awaiting > 0 && <> Saat ini <strong>{awaiting} order</strong> menunggu verifikasi.</>}
          </p>
        </>
      )}
      {notice && (
        <>
          <p role="status" className="admin-card-text" aria-live="polite">
            {notice}
          </p>
        </>
      )}

      {!detailOnly && (loadError ? (
        <ErrorState title="Gagal Memuat Order" message={loadError} onRetry={() => void reloadAll()} />
      ) : orders === null ? (
        <p className="admin-loading" role="status">
          Memuat antrean orderâ€¦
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
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                    <span className="admin-recent-main">
                      <strong>{order.orderCode}</strong>
                      <span>
                        {order.productSnapshot.name} Â· {order.customerName} Â·{' '}
                        {formatRupiah(order.totalAmount)} via {order.paymentMethod.toUpperCase()}
                      </span>
                      <span>
                        Bayar: {PAYMENT_STATUS_LABELS[order.paymentStatus]} Â· Kirim:{' '}
                        {FULFILLMENT_STATUS_LABELS[order.fulfillmentStatus]}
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
              Memuat detail orderâ€¦
            </p>
          ) : (
            <>
              <h2 className="admin-card-title">
                {detail.order.orderCode} â€” {detail.order.productSnapshot.name}
              </h2>
              <p className="admin-card-text">
                Pelanggan: <strong>{detail.order.customerName}</strong> Â· {detail.order.customerEmail}{' '}
                Â· {detail.order.customerWhatsapp}
              </p>
              <p className="admin-card-text">
                Total (server): <strong>{formatRupiah(detail.order.totalAmount)}</strong> via{' '}
                {detail.order.paymentMethod.toUpperCase()} Â· Status:{' '}
                {ORDER_STATUS_LABELS[detail.order.status]} Â· Bayar:{' '}
                {PAYMENT_STATUS_LABELS[detail.order.paymentStatus]} Â· Kirim:{' '}
                {FULFILLMENT_STATUS_LABELS[detail.order.fulfillmentStatus]}
              </p>
              <p className="admin-card-text">
                Instruksi saat order dibuat: {detail.order.instructionSnapshot.accountLabel} â€”{' '}
                {detail.order.instructionSnapshot.accountDetail}
              </p>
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
                    {proof.fileName} Â· {(proof.sizeBytes / 1024).toFixed(0)} KB Â· {proof.contentType} Â·
                    status: <strong>{proof.status}</strong>
                    {proof.reviewNote ? ` Â· catatan: ${proof.reviewNote}` : ''}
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
                      {reviewing ? 'Menyimpanâ€¦' : 'Setujui & Kirim Ebook'}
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

              <h3 className="admin-card-title">Pengiriman &amp; notifikasi (outbox)</h3>
              {detail.outbox.length === 0 ? (
                <p className="admin-card-text">Belum ada pesan terantre.</p>
              ) : (
                detail.outbox.map((message) => (
                  <p key={message.id} className="admin-card-text">
                    {message.channel} â†’ {message.recipient} Â· {message.template} Â·{' '}
                    <strong>{message.status}</strong> Â· percobaan {message.attempts}
                    {message.lastError ? ` Â· error: ${message.lastError}` : ''}
                    {typeof message.payload.provider === 'string'
                      ? ` Â· provider: ${String(message.payload.provider)}`
                      : ''}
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
                  {retrying ? 'Memprosesâ€¦' : 'Proses / Kirim Ulang Pengiriman'}
                </button>
              )}

              <h3 className="admin-card-title">Riwayat perubahan</h3>
              {detail.events.length === 0 ? (
                <p className="admin-card-text">Belum ada perubahan tercatat.</p>
              ) : (
                detail.events.map((event) => (
                  <p key={event.id} className="admin-card-text">
                    {event.change}
                    {event.note ? ` â€” ${event.note}` : ''}
                  </p>
                ))
              )}
            </>
          )}
        </section>
      )}

      <section className="admin-card" aria-label="File ebook">
        <h2 className="admin-card-title">File ebook (storage privat)</h2>
        <p className="admin-card-text">
          File disimpan privat; pelanggan menerima tautan bertanda waktu setelah pembayaran
          terverifikasi â€” bukan URL publik permanen.
          {mode === 'demo' && ' Mode demo hanya mencatat metadata file.'}
        </p>
        {ebookFiles.length === 0 ? (
          <p className="admin-card-text">Belum ada file ebook terdaftar.</p>
        ) : (
          ebookFiles.map((file) => (
            <p key={file.id} className="admin-card-text">
              {file.productId} â€” {file.fileName}
              {file.sizeBytes ? ` Â· ${(file.sizeBytes / 1024).toFixed(0)} KB` : ''} Â·{' '}
              {file.isActive ? 'aktif' : 'nonaktif'}
            </p>
          ))
        )}
        <form onSubmit={handleRegisterFile}>
          <div className="admin-filters">
            <label>
              Produk ebook
              <select
                value={fileProductId}
                onChange={(e) => setFileProductId(e.target.value)}
                disabled={ebookProductsQuery.isLoading}
              >
                <option value="">â€” Pilih produk â€”</option>
                {ebookProducts.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Berkas ebook
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFileToRegister(e.target.files?.[0] ?? null)}
              />
            </label>
            <button type="submit" className="btn-primary" disabled={!fileProductId || !fileToRegister}>
              Daftar / Unggah File
            </button>
          </div>
          {ebookProductsQuery.isError && (
            <p className="admin-card-text" role="alert">
              Daftar produk ebook belum dapat dimuat.
            </p>
          )}
        </form>
      </section>
    </section>
  )
}

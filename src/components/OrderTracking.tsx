import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { formatRupiah } from '../data/products'
import { trackOrder, OrderApiError, type GenericOrderView as CustomerOrderView } from '../lib/orders/api'
import { ORDER_KIND_LABELS, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, WORK_STATUS_LABELS, SHIPPING_STATUS_LABELS, SHIPPING_PAYMENT_STATUS_LABELS, ORDER_KIND_HAS_PREVIEW, type OrderKind, type PaymentStatus, type OrderStatus, type WorkStatus, type ShippingStatus, type ShippingPaymentStatus, type PaymentProof, type OrderFile } from '../lib/orders/generic'
import { uploadPaymentProof, approveOffer } from '../lib/orders/api'
import { readOrderAccessToken, saveOrderAccessToken } from '../lib/orders/accessTokenStorage'
import { whatsappLink } from '../lib/config'
import './OrderTracking.css'

export function OrderTracking() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const orderCode = searchParams.get('code')
  const accessToken = orderCode ? readOrderAccessToken(orderCode) : null

  const [view, setView] = useState<CustomerOrderView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'status' | 'proof' | 'history' | 'files'>('status')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadSuccess, setUploadSuccess] = useState(false)
  const [approving, setApproving] = useState(false)
  const [approveError, setApproveError] = useState<string | null>(null)
  const [approveSuccess, setApproveSuccess] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [manualToken, setManualToken] = useState('')

  useEffect(() => {
    if (!orderCode || !accessToken) {
      setLoading(false)
      return
    }
    loadOrder()
  }, [orderCode, accessToken])

  async function loadOrder() {
    if (!orderCode || !accessToken) return
    setLoading(true)
    setError(null)
    try {
      const data = await trackOrder(orderCode.toUpperCase(), accessToken)
      setView(data)
    } catch (err) {
      if (err instanceof OrderApiError) {
        setError(err.message)
      } else {
        setError('Gagal memuat data pesanan. Coba refresh halaman.')
      }
    } finally {
      setLoading(false)
    }
  }

  function handleManualLookup() {
    if (!manualCode.trim() || !manualToken.trim()) {
      setError('Masukkan kode order dan token akses.')
      return
    }
    const normalizedCode = manualCode.trim().toUpperCase()
    saveOrderAccessToken(normalizedCode, manualToken.trim())
    navigate(`/order/track?code=${encodeURIComponent(normalizedCode)}`)
  }

  async function handleFileUpload(file: File, kind: 'product' | 'shipping') {
    if (!orderCode || !accessToken) return
    setUploading(true)
    setUploadError(null)
    setUploadSuccess(false)

    try {
      await uploadPaymentProof(orderCode.toUpperCase(), accessToken, file, kind)
      setUploadSuccess(true)
      loadOrder()
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload gagal. Coba lagi.')
    } finally {
      setUploading(false)
    }
  }

  async function handleApproveOffer() {
    if (!orderCode || !accessToken) return
    setApproving(true)
    setApproveError(null)
    setApproveSuccess(false)
    try {
      await approveOffer(orderCode.toUpperCase(), accessToken)
      setApproveSuccess(true)
      loadOrder()
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : 'Setujui penawaran gagal. Coba lagi.')
    } finally {
      setApproving(false)
    }
  }

  function formatDate(iso: string | null) {
    if (!iso) return '-'
    return new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' })
  }

  if (loading) {
    return (
      <div className="tracking-loader" role="status">
        <div className="spinner"></div>
        <p>Memuat data pesanan…</p>
      </div>
    )
  }

  /* Tidak ada parameter kode/token di URL → tampilkan formulir input manual */
  if (!orderCode || !accessToken) {
    return (
      <div className="tracking-lookup" role="main" aria-label="Lacak Pesanan">
        <div className="container">
          <h1 className="tracking-title">Lacak Pesanan Anda</h1>
          <p className="tracking-desc">
            Masukkan kode order dan token akses yang Anda simpan setelah checkout.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); handleManualLookup() }} className="lookup-form">
            <div className="lookup-fields">
              <div className="lookup-field">
                <label className="lookup-label">Kode Order</label>
                <input
                  type="text"
                  className="lookup-input"
                  placeholder="Mis. DBX-EBK-0001"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  aria-label="Kode order"
                />
              </div>
              <div className="lookup-field">
                <label className="lookup-label">Token Akses</label>
                <input
                  type="text"
                  className="lookup-input"
                  placeholder="Masukkan token akses"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  aria-label="Token akses"
                />
              </div>
            </div>
            {error && <p className="lookup-error" role="alert">{error}</p>}
            <button type="submit" className="btn-primary btn-lg lookup-btn">
              🔍 Lihat Status Pesanan
            </button>
          </form>
          <p className="tracking-hint">
            Tidak menemukan kode atau token?{' '}
            <Link to="/" className="tracking-home-link">Kembali ke Beranda</Link>
          </p>
        </div>
      </div>
    )
  }

  if (error || !view) {
    return (
      <div className="tracking-error" role="alert">
        <h2>⚠️ Tidak Dapat Memuat Pesanan</h2>
        <p>{error || 'Data pesanan tidak ditemukan.'}</p>
        <p className="error-hint">
          Pastikan kode order dan token akses benar, atau{' '}
          <a
            href={whatsappLink(`Halo admin DigitalBox, saya butuh bantuan melacak pesanan ${orderCode ?? ''}.`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            hubungi admin via WhatsApp
          </a>
          .
        </p>
        <a href="/" className="btn-primary">Kembali ke Beranda</a>
      </div>
    )
  }

  const { order, paymentProofs, events, files } = view
  const rawDeliveryUrl = view.detail?.workConfig?.deliveryUrl
  const deliveryUrl =
    typeof rawDeliveryUrl === 'string' && /^https?:\/\//i.test(rawDeliveryUrl) ? rawDeliveryUrl : null
  const kindLabel = ORDER_KIND_LABELS[order.kind as OrderKind] || order.kind
  const canUploadProof = order.paymentStatus === 'unpaid' || order.paymentStatus === 'rejected'
  const canUploadShippingProof = order.shippingPaymentStatus === 'quoted' || order.shippingPaymentStatus === 'approved_by_customer' || order.shippingPaymentStatus === 'rejected'

  return (
    <div className="order-tracking">
      <header className="tracking-header">
        <h1>Lacak Pesanan</h1>
        <div className="tracking-code">
          <span className="label">Kode Order:</span>
          <strong>{order.orderCode}</strong>
          <button
            className="copy-btn"
            onClick={() => navigator.clipboard.writeText(order.orderCode)}
            aria-label="Salin kode order"
          >
            📋
          </button>
        </div>
      </header>

      <div className="tracking-status-card">
        <div className="status-main">
          <div className={`status-badge status-${order.status}`}>
            {ORDER_STATUS_LABELS[order.status as OrderStatus]}
          </div>
          <div className="status-badges-row">
            <span className={`status-badge payment-${order.paymentStatus}`}>
              {PAYMENT_STATUS_LABELS[order.paymentStatus as PaymentStatus]}
            </span>
            {order.workStatus !== 'waiting_payment' && (
              <span className={`status-badge work-${order.workStatus}`}>
                {WORK_STATUS_LABELS[order.workStatus as WorkStatus]}
              </span>
            )}
            {order.shippingStatus !== 'none' && (
              <span className={`status-badge shipping-${order.shippingStatus}`}>
                {SHIPPING_STATUS_LABELS[order.shippingStatus as ShippingStatus]}
              </span>
            )}
          </div>
        </div>
        <div className="status-meta">
          <p><strong>Produk:</strong> {kindLabel} — {order.product.name}</p>
          {order.offerStatus === 'approved' && order.offerAmount ? (
            <>
              <p><strong>Total Awal:</strong> {formatRupiah(order.totalAmount)}</p>
              <p><strong>Penawaran Harga:</strong> {formatRupiah(order.offerAmount)}</p>
            </>
          ) : (
            <p><strong>Total:</strong> {formatRupiah(order.totalAmount)}</p>
          )}
          <p><strong>Pembayaran:</strong> {order.paymentMethod.toUpperCase()}</p>
          {order.estimatedCompletionAt && <p><strong>Estimasi selesai:</strong> {formatDate(order.estimatedCompletionAt)}</p>}
          <p><strong>Dipesan:</strong> {formatDate(order.createdAt)}</p>
        </div>
      </div>

      <nav className="tracking-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === 'status'}
          className={activeTab === 'status' ? 'active' : ''}
          onClick={() => setActiveTab('status')}
        >
          Status & Progres
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'proof'}
          className={activeTab === 'proof' ? 'active' : ''}
          onClick={() => setActiveTab('proof')}
        >
          Bukti Bayar
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'history'}
          className={activeTab === 'history' ? 'active' : ''}
          onClick={() => setActiveTab('history')}
        >
          Riwayat
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'files'}
          className={activeTab === 'files' ? 'active' : ''}
          onClick={() => setActiveTab('files')}
        >
          File Hasil
        </button>
      </nav>

      <div className="tracking-panel" role="tabpanel">
        {activeTab === 'status' && (
          <div className="status-panel">
            <section className="payment-section">
              <h3>Pembayaran Produk</h3>
              <div className="instruction-box">
                <h4>Instruksi Pembayaran</h4>
                <p><strong>Metode:</strong> {order.instruction.method.toUpperCase()}</p>
                <p><strong>Atas Nama:</strong> {order.instruction.accountLabel || '-'}</p>
                <p><strong>Nomor/Detail:</strong> {order.instruction.accountDetail || '-'}</p>
                <p><strong>Instruksi:</strong> {order.instruction.instructions || 'Ikuti petunjuk di aplikasi'}</p>
                <p className="amount-highlight">
                  <strong>
                    Jumlah yang harus dibayar:{' '}
                    {order.offerStatus === 'approved' && order.offerAmount
                      ? formatRupiah(order.offerAmount)
                      : formatRupiah(order.totalAmount)}
                  </strong>
                </p>
              </div>

              {order.offerStatus === 'pending' && !order.customerApprovedAt && (
                <div className="offer-pending-section">
                  <h4>⏳ Menunggu Persetujuan Penawaran</h4>
                  <p>
                    Admin sedang menyiapkan penawaran harga untuk pesanan Anda. Silakan tunggu hingga
                    admin memberitahukan penawaran, lalu setujui di sini sebelum melakukan pembayaran.
                  </p>
                </div>
              )}

              {order.offerStatus === 'approved' && !order.customerApprovedAt && (
                <div className="offer-approval-section">
                  <h4>✅ Penawaran Harga Siap Disetujui</h4>
                  <p>
                    Admin telah membuat penawaran sebesar{' '}
                    <strong>{formatRupiah(order.offerAmount ?? order.totalAmount)}</strong>. Silakan setujui penawaran sebelum
                    melakukan transfer dan mengunggah bukti pembayaran.
                  </p>
                  {approving ? (
                    <p className="uploading">Mengonfirmasi persetujuan…</p>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary btn-lg approve-btn"
                      onClick={handleApproveOffer}
                      disabled={approveSuccess}
                    >
                      ✅ Setujui Penawaran
                    </button>
                  )}
                  {approveSuccess && (
                    <p className="upload-success">
                      ✅ Penawaran disetujui. Silakan transfer lunas penuh dan unggah bukti transfer.
                    </p>
                  )}
                  {approveError && <p className="upload-error">{approveError}</p>}
                </div>
              )}

              {order.customerApprovedAt && (
                <div className="offer-approved-section">
                  <p className="status-success">
                    ✅ Penawaran disetujui pada {formatDate(order.customerApprovedAt)}.
                    Silakan transfer lunas penuh dan unggah bukti pembayaran di bawah.
                  </p>
                </div>
              )}

              {order.customerApprovedAt && canUploadProof && (
                <div className="upload-section">
                  <h4>Upload Bukti Pembayaran</h4>
                  <p className="upload-hint">Format: JPG, PNG, WebP, PDF. Maks 5MB.</p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], 'product')}
                    disabled={uploading}
                  />
                  {uploading && <p className="uploading">Mengunggah…</p>}
                  {uploadError && <p className="upload-error">{uploadError}</p>}
                  {uploadSuccess && (
                    <p className="upload-success">✅ Bukti terkirim. Menunggu verifikasi admin.</p>
                  )}
                </div>
              )}

              {order.paymentStatus === 'proof_submitted' && (
                <p className="status-waiting">⏳ Bukti pembayaran sudah dikirim. Menunggu verifikasi admin.</p>
              )}
              {order.paymentStatus === 'verified' && (
                <p className="status-success">✅ Pembayaran terverifikasi. Pesanan diproses.</p>
              )}
              {order.paymentStatus === 'rejected' && (
                <div className="status-rejected">
                  <p>❌ Bukti pembayaran ditolak: {order.lastReviewNote || 'Alasan tidak tersedia'}</p>
                  <p>Silakan upload bukti yang benar di atas.</p>
                </div>
              )}
            </section>

            {order.shippingAmount && order.shippingAmount > 0 && (
              <section className="shipping-section">
                <h3>Ongkir (Terpisah dari Produk)</h3>
                <p><strong>Ongkir:</strong> {formatRupiah(order.shippingAmount)}</p>
                <p><strong>Status:</strong> {SHIPPING_PAYMENT_STATUS_LABELS[order.shippingPaymentStatus as ShippingPaymentStatus]}</p>

                {canUploadShippingProof && (
                  <div className="upload-section">
                    <h4>Upload Bukti Pembayaran Ongkir</h4>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], 'shipping')}
                      disabled={uploading}
                    />
                    {uploading && <p className="uploading">Mengunggah…</p>}
                    {uploadError && <p className="upload-error">{uploadError}</p>}
                    {uploadSuccess && <p className="upload-success">✅ Bukti ongkir terkirim!</p>}
                  </div>
                )}

                {order.shippingPaymentStatus === 'proof_submitted' && <p className="status-waiting">⏳ Menunggu verifikasi ongkir.</p>}
                {order.shippingPaymentStatus === 'verified' && <p className="status-success">✅ Ongkir terverifikasi. Produksi dimulai.</p>}
                {order.shippingPaymentStatus === 'rejected' && (
                  <p className="status-rejected">❌ Bukti ongkir ditolak. Upload ulang di atas.</p>
                )}
              </section>
            )}

            <section className="progress-section">
              <h3>Progres Pengerjaan</h3>
              <div className="progress-steps">
                <div className={`step ${['waiting_payment', 'designing', 'developing', 'preview_review', 'revision', 'final_approved'].includes(order.workStatus) ? 'active' : ''} ${order.workStatus === 'waiting_payment' ? 'current' : ''}`}>
                  <span className="step-icon">1</span>
                  <span className="step-label">Menunggu Bayar</span>
                </div>
                <div className={`step ${['designing', 'developing', 'preview_review', 'revision', 'final_approved', 'in_production', 'quality_check', 'handoff', 'done'].includes(order.workStatus) ? 'active' : ''} ${['designing', 'developing'].includes(order.workStatus) ? 'current' : ''}`}>
                  <span className="step-icon">2</span>
                  <span className="step-label">Desain/Develop</span>
                </div>
                {ORDER_KIND_HAS_PREVIEW[order.kind as OrderKind] && (
                  <div className={`step ${['preview_review', 'revision', 'final_approved', 'in_production', 'quality_check', 'handoff', 'done'].includes(order.workStatus) ? 'active' : ''} ${order.workStatus === 'preview_review' ? 'current' : ''}`}>
                    <span className="step-icon">3</span>
                    <span className="step-label">Pratinjau & Revisi</span>
                  </div>
                )}
                <div className={`step ${['final_approved', 'in_production', 'quality_check', 'handoff', 'done'].includes(order.workStatus) ? 'active' : ''} ${['final_approved', 'in_production', 'quality_check'].includes(order.workStatus) ? 'current' : ''}`}>
                  <span className="step-icon">4</span>
                  <span className="step-label">Disetujui Final</span>
                </div>
                <div className={`step ${['in_production', 'quality_check', 'handoff', 'done'].includes(order.workStatus) ? 'active' : ''} ${order.workStatus === 'in_production' ? 'current' : ''}`}>
                  <span className="step-icon">5</span>
                  <span className="step-label">Produksi/QC</span>
                </div>
                <div className={`step ${['handoff', 'done'].includes(order.workStatus) ? 'active' : ''} ${order.workStatus === 'handoff' ? 'current' : ''}`}>
                  <span className="step-icon">6</span>
                  <span className="step-label">Serah Terima</span>
                </div>
                <div className={`step ${order.workStatus === 'done' ? 'active current' : ''}`}>
                  <span className="step-icon">✓</span>
                  <span className="step-label">Selesai</span>
                </div>
              </div>
            </section>

            {order.fulfillmentStatus === 'sent' && (
              <section className="delivery-section">
                <h3>🎉 Pesanan Ditandai Selesai</h3>
                <p>
                  Admin telah menandai pesanan ini selesai. Jika ada tautan hasil atau file yang diunggah,
                  tautan tersebut tersedia di bawah ini atau di tab <strong>File Hasil</strong>.
                </p>
                {deliveryUrl && (
                  <p>
                    <a href={deliveryUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
                      Buka Tautan Hasil
                    </a>
                  </p>
                )}
                {order.deliveryExpiresAt && <p><strong>Tautan berlaku sampai:</strong> {formatDate(order.deliveryExpiresAt)}</p>}
              </section>
            )}
          </div>
        )}

        {activeTab === 'proof' && (
          <div className="proof-panel">
            <h3>Bukti Pembayaran</h3>
            {paymentProofs.length === 0 ? (
              <p className="empty-state">Belum ada bukti pembayaran yang diupload.</p>
            ) : (
              <div className="proof-list">
                {paymentProofs.map((proof: PaymentProof) => (
                  <div key={proof.id} className={`proof-item ${proof.status}`}>
                    <div className="proof-info">
                      <span className="proof-kind">{proof.kind === 'shipping' ? '🚚 Ongkir' : '💰 Produk'}</span>
                      <span className="proof-file">{proof.fileName}</span>
                      <span className={`proof-status status-${proof.status}`}>
                        {proof.status === 'submitted' ? 'Menunggu verifikasi' : proof.status === 'approved' ? 'Disetujui' : 'Ditolak'}
                      </span>
                    </div>
                    {proof.reviewNote && <p className="proof-note">Catatan admin: {proof.reviewNote}</p>}
                    {proof.reviewedAt && <p className="proof-date">Ditinjau: {formatDate(proof.reviewedAt)}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="history-panel">
            <h3>Riwayat Perubahan Status</h3>
            {events.length === 0 ? (
              <p className="empty-state">Belum ada riwayat.</p>
            ) : (
              <div className="event-timeline">
                {events.map((event) => (
                  <div key={event.createdAt} className="event-item">
                    <div className="event-dot"></div>
                    <div className="event-content">
                      <p className="event-change">{event.change}</p>
                      {event.note && <p className="event-note">{event.note}</p>}
                      <time className="event-time" dateTime={event.createdAt}>{formatDate(event.createdAt)}</time>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'files' && (
          <div className="files-panel">
            <h3>File Hasil & Referensi</h3>
            {files.length === 0 ? (
              <p className="empty-state">Belum ada file hasil yang diupload admin.</p>
            ) : (
              <div className="file-grid">
                {files.map((file: OrderFile) => (
                  <div key={file.id} className="file-card">
                    <div className="file-icon">
                      {file.kind === 'result' ? '📄' : file.kind === 'mockup' ? '🖼️' : file.kind === 'document' ? '📋' : file.kind === 'video' ? '🎥' : '📎'}
                    </div>
                    <p className="file-name">{file.fileName}</p>
                    <p className="file-kind">{file.kind}</p>
                    <button
                      className="btn-secondary btn-sm"
                      onClick={() => window.open(`/api/files/${file.id}/download`, '_blank')}
                    >
                      Unduh
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="tracking-footer">
        <p>Butuh bantuan? Hubungi kami via <a href={whatsappLink(`Halo admin DigitalBox, saya butuh bantuan untuk pesanan ${order.orderCode}.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a></p>
      </footer>
    </div>
  )
}

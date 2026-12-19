import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { formatRupiah } from '../data/products'
import { trackOrder, OrderApiError, type GenericOrderView as CustomerOrderView } from '../lib/orders/api'
import { readOrderAccessToken } from '../lib/orders/accessTokenStorage'
import { whatsappLink } from '../lib/config'
import { ORDER_KIND_LABELS, PAYMENT_STATUS_LABELS, ORDER_KIND_HAS_PREVIEW, ORDER_KIND_HAS_REVISIONS, type OrderKind, type PaymentStatus } from '../lib/orders/generic'
import './OrderConfirmation.css'

export function OrderConfirmation() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const orderCode = searchParams.get('code')
  const accessToken = (location.state as { accessToken?: string } | null)?.accessToken ??
    (orderCode ? readOrderAccessToken(orderCode) : null)

  const [view, setView] = useState<CustomerOrderView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<'code' | 'token' | null>(null)

  useEffect(() => {
    if (!orderCode || !accessToken) {
      setError('Token akses tidak tersedia di sesi ini. Buka halaman Lacak Pesanan dan masukkan kode order serta token yang Anda simpan.')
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

  function copyToClipboard(text: string, type: 'code' | 'token') {
    navigator.clipboard.writeText(text)
    setCopied(type)
    setTimeout(() => setCopied(null), 2000)
  }

  function formatDate(iso: string | null) {
    if (!iso) return '-'
    return new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' })
  }

  if (loading) {
    return (
      <div className="confirmation-loader" role="status">
        <div className="spinner"></div>
        <p>Memuat detail pesanan…</p>
      </div>
    )
  }

  if (error || !view) {
    return (
      <div className="confirmation-error" role="alert">
        <h2>⚠️ Tidak Dapat Memuat Pesanan</h2>
        <p>{error || 'Data pesanan tidak ditemukan.'}</p>
        <p className="error-hint">Pastikan kode order dan token akses benar, atau hubungi kami via WhatsApp.</p>
        <a href="/" className="btn-primary">Kembali ke Beranda</a>
      </div>
    )
  }

  const { order } = view
  const kindLabel = ORDER_KIND_LABELS[order.kind as OrderKind] || order.kind
  const hasPreview = ORDER_KIND_HAS_PREVIEW[order.kind as OrderKind]
  const hasRevisions = ORDER_KIND_HAS_REVISIONS[order.kind as OrderKind]

  return (
    <div className="order-confirmation">
      <header className="confirmation-header">
        <div className="success-icon">✅</div>
        <h1>Pesanan Berhasil Dibuat</h1>
        <p className="confirmation-subtitle">Terima kasih! Pesanan <strong>{kindLabel}</strong> Anda telah kami terima.</p>
      </header>

      <div className="confirmation-card">
        <div className="order-code-section">
          <h3>Kode Order & Token Akses</h3>
          <p className="code-desc">Simpan informasi ini untuk melacak status pesanan di halaman <strong>Lacak Pesanan</strong>.</p>
          
          <div className="code-grid">
            <div className="code-item">
              <label>Kode Order</label>
              <div className="code-value">
                <code>{order.orderCode}</code>
                <button
                  className={`copy-btn ${copied === 'code' ? 'copied' : ''}`}
                  onClick={() => copyToClipboard(order.orderCode, 'code')}
                  aria-label="Salin kode order"
                >
                  {copied === 'code' ? '✅ Tersalin' : '📋 Salin'}
                </button>
              </div>
            </div>
            <div className="code-item">
              <label>Token Akses</label>
              <div className="code-value">
                <code>{accessToken}</code>
                <button
                  className={`copy-btn ${copied === 'token' ? 'copied' : ''}`}
                  onClick={() => copyToClipboard(accessToken!, 'token')}
                  aria-label="Salin token akses"
                >
                  {copied === 'token' ? '✅ Tersalin' : '📋 Salin'}
                </button>
              </div>
            </div>
          </div>

          <a
            href={`/order/track?code=${encodeURIComponent(order.orderCode)}`}
            className="btn-primary track-btn"
          >
            🔍 Lacak Pesanan Sekarang
          </a>
        </div>

        <div className="payment-section">
          {order.kind === 'ebook' ? (
            <>
              <h3>📥 Unduhan Digital Segera</h3>
              <p className="payment-note">
                Setelah pembayaran diverifikasi admin, tautan unduhan ebook akan tersedia di halaman <strong>Lacak Pesanan</strong>. Simpan kode order dan token akses Anda baik-baik.
              </p>
              <div className="instruction-card">
                <div className="instruction-row">
                  <span>Metode</span>
                  <strong>{order.instruction.method.toUpperCase()}</strong>
                </div>
                <div className="instruction-row amount-row">
                  <span>Total Bayar</span>
                  <strong className="amount">{formatRupiah(order.totalAmount)}</strong>
                </div>
              </div>
              <div className="payment-steps">
                <h4>Alur Pengiriman Ebook:</h4>
                <ol>
                  <li>Lakukan transfer sesuai metode pembayaran di atas</li>
                  <li>Upload bukti transfer di halaman <strong>Lacak Pesanan</strong></li>
                  <li>Admin memeriksa dan memverifikasi pembayaran secara manual</li>
                  <li>Tautan unduhan ebook tersedia di halaman <strong>Lacak Pesanan</strong> setelah diverifikasi</li>
                </ol>
              </div>
            </>
          ) : (
            <>
              <h3>💰 Instruksi Pembayaran</h3>
              <p className="payment-note">
                Pembayaran dilakukan dengan <strong>transfer manual penuh</strong> (DANA/OVO/QRIS).
                Instruksi pembayaran juga tersedia di halaman <strong>Lacak Pesanan</strong>.
              </p>
              
              <div className="instruction-card">
                <div className="instruction-row">
                  <span>Metode</span>
                  <strong>{order.instruction.method.toUpperCase()}</strong>
                </div>
                <div className="instruction-row">
                  <span>Atas Nama</span>
                  <strong>{order.instruction.accountLabel || '-'}</strong>
                </div>
                <div className="instruction-row">
                  <span>Nomor/Detail</span>
                  <strong>{order.instruction.accountDetail || '-'}</strong>
                </div>
                <div className="instruction-row">
                  <span>Instruksi</span>
                  <span>{order.instruction.instructions || 'Ikuti petunjuk di aplikasi'}</span>
                </div>
                <div className="instruction-row amount-row">
                  <span>Total Bayar</span>
                  <strong className="amount">
                    {order.offerStatus === 'approved' && order.offerAmount
                      ? formatRupiah(order.offerAmount)
                      : formatRupiah(order.totalAmount)}
                  </strong>
                </div>
              </div>
              <div className="payment-steps">
                <h4>Langkah Selanjutnya:</h4>
                <ol>
                  <li>Lakukan transfer ke nomor/rekening di atas</li>
                  <li>Klik tombol "Lacak Pesanan" di atas</li>
                  <li>Upload bukti transfer (screenshot/struk) di halaman pelacakan</li>
                  <li>Admin memeriksa dan memverifikasi pembayaran secara manual</li>
                  <li>Pesanan diproses setelah verifikasi</li>
                </ol>
              </div>
            </>
          )}
        </div>

        {order.offerStatus === 'pending' && order.totalAmount === 0 && (
          <div className="consultation-flow-section">
            <h3>⏳ Alur Konsultasi & Penawaran</h3>
            <ol className="consultation-steps">
              <li>
                <strong>1. Konsultasi</strong>
                <span>Pesanan Anda telah dibuat. Admin akan meninjau kebutuhan Anda dan membuat penawaran harga.</span>
              </li>
              <li>
                <strong>2. Penawaran Harga</strong>
                <span>Admin akan memberikan penawaran dengan rincian biaya dan estimasi waktu pengerjaan.</span>
              </li>
              <li>
                <strong>3. Persetujuan Pelanggan</strong>
                <span>Setelah penawaran diterima, setujui di halaman <strong>Lacak Pesanan</strong> sebelum pembayaran.</span>
              </li>
              <li>
                <strong>4. Transfer Lunas</strong>
                <span>Transfer sesuai nominal penawaran dan unggah bukti transfer untuk diverifikasi admin.</span>
              </li>
            </ol>
            <p className="consultation-note">
              Tidak ada instruksi pembayaran Rp0 pada tahap ini. Pembayaran dilakukan hanya setelah
              penawaran disetujui, dengan transfer manual lunas penuh dan bukti wajib.
            </p>
          </div>
        )}

        <div className="order-summary-section">
          <h3>📋 Ringkasan Pesanan</h3>
          <div className="summary-grid">
            <div className="summary-item">
              <label>Produk</label>
              <span>{order.product.name}</span>
            </div>
            <div className="summary-item">
              <label>Kategori</label>
              <span>{kindLabel}</span>
            </div>
            <div className="summary-item">
              <label>Total</label>
              <span className="amount">
                {order.offerStatus === 'approved' && order.offerAmount
                  ? formatRupiah(order.offerAmount)
                  : formatRupiah(order.totalAmount)}
              </span>
            </div>
            <div className="summary-item">
              <label>Pembayaran</label>
              <span>{order.paymentMethod.toUpperCase()}</span>
            </div>
            <div className="summary-item">
              <label>Status</label>
              <span className={`status-badge status-${order.paymentStatus}`}>
                {PAYMENT_STATUS_LABELS[order.paymentStatus as PaymentStatus]}
              </span>
            </div>
            <div className="summary-item">
              <label>Estimasi Selesai</label>
              <span>{order.estimatedCompletionAt ? formatDate(order.estimatedCompletionAt) : 'Belum ditentukan'}</span>
            </div>
            <div className="summary-item">
              <label>Pratinjau & Revisi</label>
              <span>{hasPreview ? 'Ada pratinjau' : 'Tidak ada pratinjau'} · {hasRevisions ? 'Revisi tersedia' : 'Tanpa revisi'}</span>
            </div>
            <div className="summary-item">
              <label>Dipesan</label>
              <span>{formatDate(order.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="contact-section">
          <h3>❓ Butuh Bantuan?</h3>
          <p>Tim kami siap membantu via WhatsApp:</p>
          <a
            href={whatsappLink(`Halo admin DigitalBox, saya butuh bantuan untuk pesanan ${order.orderCode}.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="wa-btn"
          >
            💬 Hubungi via WhatsApp
          </a>
        </div>

        {import.meta.env.DEV && (
          <p className="demo-note">Mode demo: data hanya tersimpan di mock sesi browser ini.</p>
        )}
      </div>
    </div>
  )
}

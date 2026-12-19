import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAdminInquiries, useAdminProducts } from '../../lib/api/hooks'
import { listAdminOrders } from '../../lib/orders/adminApi'
import { listAdminInvitationOrders } from '../../lib/orders/invitationAdminApi'
import { CATEGORIES } from '../../data/products'
import {
  getInquiryStatusCounts,
  getInquiryStatusLabel,
  type AdminInquiry,
} from '../../lib/admin/inquiries'
import { formatJakartaDateTime } from '../../lib/datetime'
import { useAdminAuth } from './adminSession'
import { ErrorState } from '../ErrorBoundary'
import './Admin.css'

export function AdminDashboard() {
  const { mode } = useAdminAuth()
  const productsQuery = useAdminProducts(true)
  const inquiriesQuery = useAdminInquiries(true)
  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', 'dashboard'],
    queryFn: listAdminOrders,
    retry: false,
  })
  const awaitingVerification = (ordersQuery.data ?? []).filter(
    (o) => o.paymentStatus === 'proof_submitted',
  ).length
  const deliveryFailed = (ordersQuery.data ?? []).filter(
    (o) => o.fulfillmentStatus === 'failed',
  ).length
  const invitationsQuery = useQuery({
    queryKey: ['admin', 'invitations', 'dashboard'],
    queryFn: listAdminInvitationOrders,
    retry: false,
  })
  const invitationAwaiting = [
    ...((invitationsQuery.data ?? []) as Array<{ paymentStatus: string; shippingPaymentStatus: string }>),
  ].filter((o) => o.paymentStatus === 'proof_submitted' || o.shippingPaymentStatus === 'proof_submitted')
    .length

  const products = useMemo(() => productsQuery.data?.data ?? [], [productsQuery.data])
  const inquiries = useMemo<AdminInquiry[]>(
    () => inquiriesQuery.data?.data ?? [],
    [inquiriesQuery.data],
  )

  const activeCount = products.filter((p) => p.isActive).length
  const inactiveCount = products.length - activeCount
  const inquiryCounts = useMemo(() => getInquiryStatusCounts(inquiries), [inquiries])
  const handledCount = inquiryCounts.contacted + inquiryCounts.qualified
  const recentInquiries = inquiries.slice(0, 5)

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const product of products) {
      counts.set(product.category, (counts.get(product.category) ?? 0) + 1)
    }
    return CATEGORIES.filter((c) => c.id !== 'all')
      .map((c) => ({ ...c, count: counts.get(c.id) ?? 0 }))
      .sort((a, b) => b.count - a.count)
  }, [products])

  if (productsQuery.isLoading || inquiriesQuery.isLoading) {
    return (
      <div aria-live="polite">
        <h1 className="admin-title">Dashboard</h1>
        <p className="admin-subtitle">Memuat data…</p>
      </div>
    )
  }

  if (productsQuery.isError || inquiriesQuery.isError) {
    const error = productsQuery.error ?? inquiriesQuery.error
    return (
      <ErrorState
        title="Gagal Memuat Dashboard"
        message={error instanceof Error ? error.message : 'Terjadi kesalahan.'}
        onRetry={() => {
          if (productsQuery.isError) void productsQuery.refetch()
          if (inquiriesQuery.isError) void inquiriesQuery.refetch()
        }}
      />
    )
  }

  return (
    <div>
      <h1 className="admin-title">Dashboard</h1>
      <p className="admin-subtitle">
        {mode === 'demo'
          ? 'Ringkasan katalog dan permintaan contoh (MSW). Angka ini bukan data penjualan/transaksi nyata.'
          : 'Ringkasan katalog dan permintaan dari backend Cloudflare Worker + D1. Data ditampilkan hanya untuk admin yang sudah login.'}
      </p>

      <h2 className="admin-section-title">Ringkasan Permintaan</h2>
      <div className="admin-stats" aria-label="Statistik permintaan">
        <div className="admin-stat">
          <span className="admin-stat-value">{inquiryCounts.new}</span>
          <span className="admin-stat-label">Permintaan Baru</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{handledCount}</span>
          <span className="admin-stat-label">Sedang Ditangani</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{inquiryCounts.proposal_sent}</span>
          <span className="admin-stat-label">Penawaran Terkirim</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{inquiryCounts.won}</span>
          <span className="admin-stat-label">Menang</span>
        </div>
      </div>

      <section className="admin-card" aria-labelledby="admin-recent-inquiry-title">
        <div className="admin-card-head">
          <h2 id="admin-recent-inquiry-title" className="admin-card-title">
            Permintaan Terbaru
          </h2>
          <Link to="/admin/orderan" className="admin-card-link">
            Lihat semua →
          </Link>
        </div>
        {recentInquiries.length === 0 ? (
          <p className="admin-card-text">
            Belum ada permintaan masuk. Formulir publik akan mengisi antrean ini.
          </p>
        ) : (
          <ul className="admin-recent-list">
            {recentInquiries.map((inquiry) => (
              <li key={inquiry.id}>
                <Link
                  to={`/admin/orderan?inquiry=${inquiry.id}`}
                  className="admin-recent-link"
                >
                  <span className={`admin-status admin-status-${inquiry.status}`}>
                    {getInquiryStatusLabel(inquiry.status)}
                  </span>
                  <span className="admin-recent-main">
                    <strong>{inquiry.contact_name}</strong>
                    <span>
                      {inquiry.reference_code} · {formatJakartaDateTime(inquiry.created_at)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <h2 className="admin-section-title">Ringkasan Katalog</h2>
      <div className="admin-stats" aria-label="Statistik katalog">
        <div className="admin-stat">
          <span className="admin-stat-value">{products.length}</span>
          <span className="admin-stat-label">Total Produk</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{activeCount}</span>
          <span className="admin-stat-label">Published</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{inactiveCount}</span>
          <span className="admin-stat-label">Draft/Arsip</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-value">{categoryCounts.filter((c) => c.count > 0).length}</span>
          <span className="admin-stat-label">Kategori Terisi</span>
        </div>
      </div>

      <section className="admin-card" aria-labelledby="admin-cat-title">
        <h2 id="admin-cat-title" className="admin-card-title">
          Produk per Kategori
        </h2>
        {categoryCounts.map((cat) => (
          <div key={cat.id} className="admin-cat-row">
            <span>
              <span aria-hidden="true">{cat.icon}</span> {cat.name}
            </span>
            <strong>{cat.count}</strong>
          </div>
        ))}
      </section>

      <section className="admin-card" aria-labelledby="admin-orders-title">
        <div className="admin-card-head">
          <h2 id="admin-orders-title" className="admin-card-title">
            Orderan
          </h2>
          <Link to="/admin/orderan" className="admin-card-link">
            Buka antrean order →
          </Link>
        </div>
        {ordersQuery.isError ? (
          <p className="admin-card-text" role="alert">
            Ringkasan order belum dapat dimuat.
          </p>
        ) : (
          <p className="admin-card-text">
            {awaitingVerification > 0 || invitationAwaiting > 0 ? (
              <>
                {awaitingVerification > 0 && (
                  <>
                    <strong>{awaitingVerification} order ebook</strong> menunggu verifikasi bukti pembayaran
                  </>
                )}
                {awaitingVerification > 0 && invitationAwaiting > 0 && ' · '}
                {invitationAwaiting > 0 && (
                  <>
                    <strong>{invitationAwaiting} order undangan</strong> menunggu verifikasi (produk/ongkir)
                  </>
                )}
                {deliveryFailed > 0 && (
                  <>
                    {' '}· <strong>{deliveryFailed} pengiriman gagal</strong> perlu dicoba ulang
                  </>
                )}
                .
              </>
            ) : (
              'Tidak ada order yang menunggu verifikasi saat ini.'
            )}
          </p>
        )}
      </section>

      <section className="admin-card" aria-labelledby="admin-next-title">
        <h2 id="admin-next-title" className="admin-card-title">
          Langkah Berikutnya
        </h2>
        <p className="admin-card-text">
          Workflow permintaan (status, penugasan, catatan, riwayat) tersedia di{' '}
          <Link to="/admin/orderan">halaman Orderan</Link> bagian Permintaan Masuk. Pengelolaan kategori dan formulir
          produk lengkap dikerjakan pada IMP-08. <Link to="/admin/produk">Kelola status produk</Link>.
        </p>
      </section>
    </div>
  )
}

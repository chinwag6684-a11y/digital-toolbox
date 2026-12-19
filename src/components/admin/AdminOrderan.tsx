import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CATEGORIES, formatRupiah, type Product } from '../../data/products'
import { useAdminInquiries, useAdminProducts } from '../../lib/api/hooks'
import { listAdminOrders, setOrderPipelineStatus } from '../../lib/orders/adminApi'
import { listAdminInvitationOrders, setInvitationPipelineStatus } from '../../lib/orders/invitationAdminApi'
import { listAdminOrders as listAdminGenericOrders, setOrderPipelineStatus as setGenericPipelineStatus } from '../../lib/orders/genericAdminApi'
import {
  FULFILLMENT_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../lib/orders/orders'
import { SHIPPING_PAYMENT_LABELS } from '../../lib/orders/invitations'
import {
  ORDER_STATUS_LABELS,
  ORDER_KIND_LABELS,
  type OrderStatus,
  type PaymentStatus,
  type WorkStatus,
  type FulfillmentStatus,
  type ShippingStatus,
  type ShippingPaymentStatus,
} from '../../lib/orders/generic'
import {
  PIPELINE_FILTER_OPTIONS,
  PIPELINE_STATUSES,
  countPipelineStatuses,
  getPipelineStatusLabel,
  toPipelineStatus,
  type PipelineFilter,
  type PipelineStatus,
} from '../../lib/orders/pipeline'
import { escapeCsvCell } from '../../lib/admin/exportInquiries'
import { AdminEbookOrders } from './AdminEbookOrders'
import { AdminInvitationOrders } from './AdminInvitationOrders'
import { AdminGenericOrders } from './AdminGenericOrders'
import { AdminInquiries } from './AdminInquiries'
import { useAdminAuth } from './adminSession'
import { formatJakartaDateTime } from '../../lib/datetime'
import './Admin.css'

/**
 * Halaman Orderan — SATU daftar gabungan untuk seluruh order produk
 * pelanggan dan permintaan pelanggan dari semua kategori:
 * Ebook, Undangan (digital/cetak), serta inquiry kategori lain
 * (Website, Aplikasi, Presentasi & Slide, dst. sebagai permintaan).
 *
 * Baris diidentifikasi dari kode order/referensi. Status pipeline
 * penjualan (Baru s.d. Gagal) diatur terpisah dari status D-28
 * (order/pembayaran/pengerjaan/produksi/pengiriman/fulfillment).
 * Tindakan khusus kategori tetap tersedia di panel detail.
 * Panduan pembayaran ada di menu Pengaturan.
 * Route lama /admin/inquiry dan /admin/order dialihkan ke sini.
 */

type RowType = 'ebook' | 'invitation' | 'generic' | 'inquiry'

interface UnifiedRow {
  key: string
  type: RowType
  id: string
  code: string
  typeLabel: string
  categorySlug: string
  categoryLabel: string
  productName: string
  customerName: string
  email: string
  whatsapp: string
  totalAmount: number | null
  paymentMethod: string | null
  /** Status D-28 fields for better display */
  orderStatus?: OrderStatus
  paymentStatus?: PaymentStatus
  workStatus?: WorkStatus
  fulfillmentStatus?: FulfillmentStatus
  shippingStatus?: ShippingStatus
  shippingPaymentStatus?: ShippingPaymentStatus
  /** Pipeline status for sales funnel */
  pipelineStatus: PipelineStatus
  awaitingVerification: boolean
  createdAt: string
}

// Extended work status labels including invitation-specific status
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

function categoryLabelFor(slug: string): string {
  if (slug === 'umum') return 'Umum'
  return CATEGORIES.find((category) => category.id === slug)?.name ?? slug
}

function buildUnifiedCsv(rows: UnifiedRow[]): string {
  const headers = [
    'Kode Order/Referensi',
    'Jenis',
    'Kategori',
    'Produk',
    'Pelanggan',
    'Email',
    'WhatsApp',
    'Nominal Produk (Rp)',
    'Metode Bayar',
    'Pipeline',
    'Status (D-28/Isi Permintaan)',
    'Waktu (WIB)',
  ]
  const lines = rows.map((row) => {
    const summaryParts: string[] = []
    if (row.orderStatus) summaryParts.push(ORDER_STATUS_LABELS[row.orderStatus])
    if (row.paymentStatus) summaryParts.push(`Bayar: ${PAYMENT_STATUS_LABELS[row.paymentStatus]}`)
    if (row.workStatus) summaryParts.push(WORK_STATUS_LABELS[row.workStatus])
    if (row.fulfillmentStatus) summaryParts.push(`Kirim: ${FULFILLMENT_STATUS_LABELS[row.fulfillmentStatus]}`)
    if (row.shippingStatus && row.shippingStatus !== 'none') {
      const shippingLabel = SHIPPING_PAYMENT_LABELS[row.shippingStatus as keyof typeof SHIPPING_PAYMENT_LABELS] ?? row.shippingStatus
      summaryParts.push(`Ongkir: ${shippingLabel}`)
    }
    if (row.shippingPaymentStatus && row.shippingPaymentStatus !== 'not_applicable') {
      summaryParts.push(`Ongkir Bayar: ${SHIPPING_PAYMENT_LABELS[row.shippingPaymentStatus]}`)
    }
    const summary = summaryParts.join(' · ') || (row.type === 'inquiry' ? 'Permintaan pelanggan' : '—')
    return [
      row.code,
      row.typeLabel,
      row.categoryLabel,
      row.productName,
      row.customerName,
      row.email,
      row.whatsapp,
      row.totalAmount !== null ? String(row.totalAmount) : '',
      row.paymentMethod ? row.paymentMethod.toUpperCase() : '',
      getPipelineStatusLabel(row.pipelineStatus),
      summary,
      formatJakartaDateTime(row.createdAt),
    ]
      .map((cell) => escapeCsvCell(String(cell)))
      .join(',')
  })
  return [headers.join(','), ...lines].join('\r\n')
}

function downloadUnifiedCsv(rows: UnifiedRow[]) {
  const blob = new Blob(['\ufeff' + buildUnifiedCsv(rows)], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `orderan-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function PipelineChanger({
  label,
  initial,
  onSave,
}: {
  label: string
  initial: PipelineStatus
  onSave: (status: PipelineStatus) => Promise<void>
}) {
  const [draft, setDraft] = useState<PipelineStatus>(initial)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  return (
    <div className="admin-filters" aria-label={`Status pipeline ${label}`}>
      <label>
        Pipeline penjualan
        <select
          value={draft}
          onChange={(e) => setDraft(e.target.value as PipelineStatus)}
          aria-label="Pilih status pipeline"
        >
          {PIPELINE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {getPipelineStatusLabel(status)}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="btn-primary"
        disabled={saving || draft === initial}
        onClick={() => {
          setSaving(true)
          setNotice(null)
          void onSave(draft)
            .then(() => setNotice('Status pipeline disimpan. Status pembayaran/pengerjaan tidak berubah.'))
            .catch((error) =>
              setNotice(error instanceof Error ? error.message : 'Status pipeline belum dapat disimpan.'),
            )
            .finally(() => setSaving(false))
        }}
      >
        {saving ? 'Menyimpan…' : 'Simpan Pipeline'}
      </button>
      {notice && (
        <span role="status" aria-live="polite">{notice}</span>
      )}
    </div>
  )
}

export function AdminOrderan() {
  const { mode } = useAdminAuth()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const [pipelineFilter, setPipelineFilter] = useState<PipelineFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<{ type: RowType; id: string; key: string } | null>(
    () => {
      // Deep link dari Dashboard: /admin/orderan?inquiry=<id>.
      const inquiryId = searchParams.get('inquiry')
      return inquiryId
        ? { type: 'inquiry', id: inquiryId, key: `inquiry:${inquiryId}` }
        : null
    },
  )

  const ebookQuery = useQuery({ queryKey: ['admin', 'orders'], queryFn: listAdminOrders })
  const invitationQuery = useQuery({
    queryKey: ['admin', 'invitations'],
    queryFn: listAdminInvitationOrders,
  })
  const genericQuery = useQuery({ queryKey: ['admin', 'generic-orders'], queryFn: () => listAdminGenericOrders() })
  const inquiriesQuery = useAdminInquiries(true)
  const productsQuery = useAdminProducts(true)

  const productsById = useMemo(() => {
    const map = new Map<string, Product>()
    for (const product of productsQuery.data?.data ?? []) map.set(product.id, product)
    return map
  }, [productsQuery.data])

  const allRows = useMemo<UnifiedRow[]>(() => {
    const rows: UnifiedRow[] = []
    const genericOrders = genericQuery.data ?? []
    const genericKeys = new Set<string>()
    for (const order of genericOrders) {
      genericKeys.add(order.id)
      genericKeys.add(order.orderCode)
    }
    for (const order of ebookQuery.data ?? []) {
      // Backend Cloudflare mengembalikan semua order sebagai order generik
      // (termasuk ebook). Lewati baris yang sudah muncul di daftar generik
      // agar tidak dobel, dan lewati baris ber-orderKind yang bukan bentuk ebook lama.
      if (
        Object.prototype.hasOwnProperty.call(order, 'orderKind') ||
        genericKeys.has(order.id) ||
        genericKeys.has(order.orderCode)
      ) {
        continue
      }
      rows.push({
        key: `ebook:${order.id}`,
        type: 'ebook',
        id: order.id,
        code: order.orderCode,
        typeLabel: 'Ebook',
        categorySlug: 'ebook',
        categoryLabel: categoryLabelFor('ebook'),
        productName: order.productSnapshot.name,
        customerName: order.customerName,
        email: order.customerEmail,
        whatsapp: order.customerWhatsapp,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        orderStatus: order.status,
        paymentStatus: order.paymentStatus,
        fulfillmentStatus: order.fulfillmentStatus,
        pipelineStatus: toPipelineStatus(order.pipelineStatus),
        awaitingVerification: order.paymentStatus === 'proof_submitted',
        createdAt: order.createdAt,
      })
    }
    for (const order of invitationQuery.data ?? []) {
      rows.push({
        key: `invitation:${order.id}`,
        type: 'invitation',
        id: order.id,
        code: order.orderCode,
        typeLabel: order.kind === 'print' ? 'Undangan Cetak' : 'Undangan Digital',
        categorySlug: 'undangan-desain',
        categoryLabel: categoryLabelFor('undangan-desain'),
        productName: order.productName,
        customerName: order.customerName,
        email: order.customerEmail ?? '',
        whatsapp: order.customerWhatsapp,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        orderStatus: order.status as OrderStatus,
        paymentStatus: order.paymentStatus as PaymentStatus,
        workStatus: order.workStatus as WorkStatus,
        shippingStatus: order.shippingStatus as ShippingStatus,
        shippingPaymentStatus: order.shippingPaymentStatus,
        pipelineStatus: toPipelineStatus(order.pipelineStatus),
        awaitingVerification:
          order.paymentStatus === 'proof_submitted' ||
          order.shippingPaymentStatus === 'proof_submitted',
        createdAt: order.createdAt,
      })
    }
    for (const order of genericOrders) {
      rows.push({
        key: `generic:${order.id}`,
        type: 'generic',
        id: order.id,
        code: order.orderCode,
        typeLabel: ORDER_KIND_LABELS[order.orderKind] || order.orderKind,
        categorySlug: order.orderKind,
        categoryLabel: ORDER_KIND_LABELS[order.orderKind] || order.orderKind,
        productName: order.productSnapshot.name,
        customerName: order.customerName,
        email: order.customerEmail ?? '',
        whatsapp: order.customerWhatsapp,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        orderStatus: order.status,
        paymentStatus: order.paymentStatus,
        workStatus: order.workStatus,
        fulfillmentStatus: order.fulfillmentStatus,
        shippingStatus: order.shippingStatus,
        shippingPaymentStatus: order.shippingPaymentStatus,
        pipelineStatus: toPipelineStatus(order.pipelineStatus),
        awaitingVerification: order.paymentStatus === 'proof_submitted',
        createdAt: order.createdAt,
      })
    }
    for (const inquiry of inquiriesQuery.data?.data ?? []) {
      const product = inquiry.product_id ? productsById.get(inquiry.product_id) : undefined
      rows.push({
        key: `inquiry:${inquiry.id}`,
        type: 'inquiry',
        id: inquiry.id,
        code: inquiry.reference_code,
        typeLabel: 'Permintaan',
        categorySlug: product?.category ?? 'umum',
        categoryLabel: categoryLabelFor(product?.category ?? 'umum'),
        productName: product?.name ?? 'Umum (tanpa produk)',
        customerName: inquiry.business_name
          ? `${inquiry.contact_name} · ${inquiry.business_name}`
          : inquiry.contact_name,
        email: inquiry.email,
        whatsapp: inquiry.phone ?? '',
        totalAmount: null,
        paymentMethod: null,
        pipelineStatus: toPipelineStatus(inquiry.status),
        awaitingVerification: false,
        createdAt: inquiry.created_at,
      })
    }
    rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return rows
  }, [ebookQuery.data, invitationQuery.data, genericQuery.data, inquiriesQuery.data, productsById])

  const searchFiltered = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return allRows
    return allRows.filter((row) => {
      const haystack = [
        row.code,
        row.customerName,
        row.email,
        row.whatsapp,
        row.productName,
        row.categoryLabel,
        row.categorySlug,
        row.typeLabel,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(keyword)
    })
  }, [allRows, search])

  const categoryOptions = useMemo(() => {
    const seen = new Map<string, string>()
    for (const row of searchFiltered) seen.set(row.categorySlug, row.categoryLabel)
    return Array.from(seen.entries())
      .map(([slug, label]) => ({ slug, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [searchFiltered])

  const categoryFiltered = useMemo(
    () =>
      categoryFilter === 'all'
        ? searchFiltered
        : searchFiltered.filter((row) => row.categorySlug === categoryFilter),
    [searchFiltered, categoryFilter],
  )

  // Jumlah tab pipeline dihitung dari data yang sama dengan daftar,
  // menghormati pencarian + filter kategori (bukan tab pipeline itu sendiri).
  const pipelineCounts = useMemo(() => countPipelineStatuses(categoryFiltered), [categoryFiltered])

  const visible = useMemo(
    () =>
      pipelineFilter === 'all'
        ? categoryFiltered
        : categoryFiltered.filter((row) => row.pipelineStatus === pipelineFilter),
    [categoryFiltered, pipelineFilter],
  )

  const awaitingCount = allRows.filter((row) => row.awaitingVerification).length
  const loading =
    ebookQuery.isLoading || genericQuery.isLoading || invitationQuery.isLoading || inquiriesQuery.isLoading
  const selectedRow = selected ? (allRows.find((row) => row.key === selected.key) ?? null) : null

  async function reloadAll() {
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
  }

  return (
    <div>
      <div className="admin-head-row">
        <div>
          <h1 className="admin-title">Orderan</h1>
          <p className="admin-subtitle">
            Semua order produk pelanggan dan permintaan pelanggan dari seluruh kategori
            ({mode === 'api' ? 'API' : 'demo'}) dalam satu daftar berdasarkan kode
            order/referensi. Panduan pembayaran dikelola di menu{' '}
            <Link to="/admin/pengaturan">Pengaturan</Link>.
            {awaitingCount > 0 && (
              <> Saat ini <strong>{awaitingCount} bukti pembayaran</strong> menunggu verifikasi.</>
            )}
          </p>
        </div>
        <button
          type="button"
          className="btn-outline"
          disabled={visible.length === 0}
          onClick={() => downloadUnifiedCsv(visible)}
        >
          Unduh CSV (sesuai filter)
        </button>
      </div>

      <div className="admin-filters" role="group" aria-label="Filter status pipeline">
        {PIPELINE_FILTER_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`admin-filter-chip ${pipelineFilter === option.value ? 'active' : ''}`}
            aria-pressed={pipelineFilter === option.value}
            onClick={() => setPipelineFilter(option.value)}
          >
            {option.label}
            <span className="admin-filter-count">{pipelineCounts[option.value]}</span>
          </button>
        ))}
      </div>

      <div className="admin-filters">
        <label>
          Kategori
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori produk"
          >
            <option value="all">Semua kategori</option>
            {categoryOptions.map((option) => (
              <option key={option.slug} value={option.slug}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cari kode order, pelanggan, email, WhatsApp, produk, atau kategori
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Contoh: ORD-20261213-… atau nama pelanggan"
          />
        </label>
        <span className="admin-result-count" aria-live="polite">
          {visible.length} data
        </span>
      </div>

      {ebookQuery.isError && (
        <p className="admin-card-text" role="alert">
          Order ebook belum dapat dimuat. Data lain tetap ditampilkan.{' '}
          <button type="button" className="admin-toggle-btn" onClick={() => void ebookQuery.refetch()}>
            Coba Lagi
          </button>
        </p>
      )}
      {genericQuery.isError && (
        <p className="admin-card-text" role="alert">
          Order katalog belum dapat dimuat. Data lain tetap ditampilkan.{' '}
          <button type="button" className="admin-toggle-btn" onClick={() => void genericQuery.refetch()}>
            Coba Lagi
          </button>
        </p>
      )}
      {invitationQuery.isError && (
        <p className="admin-card-text" role="alert">
          Order undangan belum dapat dimuat. Data lain tetap ditampilkan.{' '}
          <button type="button" className="admin-toggle-btn" onClick={() => void invitationQuery.refetch()}>
            Coba Lagi
          </button>
        </p>
      )}
      {inquiriesQuery.isError && (
        <p className="admin-card-text" role="alert">
          Permintaan pelanggan belum dapat dimuat. Data lain tetap ditampilkan.{' '}
          <button type="button" className="admin-toggle-btn" onClick={() => void inquiriesQuery.refetch()}>
            Coba Lagi
          </button>
        </p>
      )}

      <section className="admin-card" aria-label="Semua order dan permintaan">
        <h2 className="admin-card-title">Semua Order &amp; Permintaan</h2>
        {loading ? (
          <p className="admin-card-text" role="status">Memuat semua order dan permintaan…</p>
        ) : visible.length === 0 ? (
          <div role="status">
            <p className="admin-card-text">
              {allRows.length === 0
                ? 'Belum ada order atau permintaan pelanggan masuk.'
                : 'Tidak ada data yang cocok dengan filter/pencarian ini. Coba ubah kata kunci atau filter pipeline/kategori.'}
            </p>
          </div>
        ) : (
          <div className="admin-order-table-wrapper">
            <table className="admin-order-table" role="grid">
              <thead>
                <tr>
                  <th scope="col">Kode Order</th>
                  <th scope="col">Jenis</th>
                  <th scope="col">Kategori</th>
                  <th scope="col">Produk</th>
                  <th scope="col">Pelanggan</th>
                  <th scope="col" className="text-right">Nominal</th>
                  <th scope="col">Status Order</th>
                  <th scope="col">Status Bayar</th>
                  <th scope="col">Status Pengerjaan</th>
                  <th scope="col">Status Kirim</th>
                  <th scope="col">Pipeline</th>
                  <th scope="col">Waktu (WIB)</th>
                  <th scope="col"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.key} className={selected?.key === row.key ? 'selected' : ''}>
                    <td>
                      <button
                        type="button"
                        className="admin-order-code-btn"
                        aria-pressed={selected?.key === row.key}
                        onClick={() => setSelected({ type: row.type, id: row.id, key: row.key })}
                      >
                        {row.code}
                      </button>
                    </td>
                    <td>
                      <span className="admin-type-badge">{row.typeLabel}</span>
                    </td>
                    <td>{row.categoryLabel}</td>
                    <td>{row.productName}</td>
                    <td>
                      <div className="admin-customer-info">
                        <span className="admin-customer-name">{row.customerName}</span>
                        {row.email && <span className="admin-customer-email">{row.email}</span>}
                        {row.whatsapp && <span className="admin-customer-wa">{row.whatsapp}</span>}
                      </div>
                    </td>
                    <td className="text-right">
                      {row.totalAmount !== null
                        ? `${formatRupiah(row.totalAmount)}${row.paymentMethod ? ` <span className="admin-pay-method">via ${row.paymentMethod.toUpperCase()}</span>` : ''}`
                        : '<span className="admin-empty">—</span>'}
                    </td>
                    <td>
                      {row.orderStatus
                        ? <span className={`admin-status-badge admin-status-order admin-status-order-${row.orderStatus}`}>
                            {ORDER_STATUS_LABELS[row.orderStatus]}
                          </span>
                        : row.type === 'inquiry'
                        ? <span className="admin-empty">—</span>
                        : <span className="admin-empty">—</span>}
                    </td>
                    <td>
                      {row.paymentStatus
                        ? <span className={`admin-status-badge admin-status-payment admin-status-payment-${row.paymentStatus}`}>
                            {PAYMENT_STATUS_LABELS[row.paymentStatus]}
                          </span>
                        : row.type === 'inquiry'
                        ? <span className="admin-empty">—</span>
                        : <span className="admin-empty">—</span>}
                    </td>
                    <td>
                      {row.workStatus
                        ? <span className={`admin-status-badge admin-status-work admin-status-work-${row.workStatus}`}>
                            {WORK_STATUS_LABELS[row.workStatus]}
                          </span>
                        : row.fulfillmentStatus
                        ? <span className={`admin-status-badge admin-status-fulfillment admin-status-fulfillment-${row.fulfillmentStatus}`}>
                            {FULFILLMENT_STATUS_LABELS[row.fulfillmentStatus]}
                          </span>
                        : <span className="admin-empty">—</span>}
                    </td>
                    <td>
                      {row.shippingStatus
                        ? <span className={`admin-status-badge admin-status-shipping admin-status-shipping-${row.shippingStatus}`}>
                            {row.shippingStatus === 'none' ? 'Tidak ada' : SHIPPING_PAYMENT_LABELS[row.shippingStatus as keyof typeof SHIPPING_PAYMENT_LABELS] ?? row.shippingStatus}
                          </span>
                        : row.shippingPaymentStatus && row.shippingPaymentStatus !== 'not_applicable'
                        ? <span className={`admin-status-badge admin-status-shipping-pay admin-status-shipping-pay-${row.shippingPaymentStatus}`}>
                            {SHIPPING_PAYMENT_LABELS[row.shippingPaymentStatus]}
                          </span>
                        : <span className="admin-empty">—</span>}
                    </td>
                    <td>
                      <span className={`admin-pipeline-badge admin-pipeline-${row.pipelineStatus}`}>
                        {getPipelineStatusLabel(row.pipelineStatus)}
                      </span>
                    </td>
                    <td className="admin-date-col">{formatJakartaDateTime(row.createdAt)}</td>
                    <td>
                      {row.awaitingVerification && (
                        <span className="admin-verification-badge" aria-label="Menunggu verifikasi pembayaran">
                          ⚠ Verifikasi
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedRow ? (
        <section aria-label={`Detail ${selectedRow.code}`} aria-live="polite">
          <h2 className="admin-card-title" style={{ marginTop: '1rem' }}>
            Detail {selectedRow.code} — {selectedRow.typeLabel}
          </h2>
          <p className="admin-card-text">
            Pipeline saat ini: <strong>{getPipelineStatusLabel(selectedRow.pipelineStatus)}</strong>{' '}
            (terpisah dari status pembayaran/pengerjaan/pengiriman).
          </p>
          {selectedRow.type === 'ebook' && (
            <PipelineChanger
              key={`pipeline:${selectedRow.key}`}
              label={selectedRow.code}
              initial={selectedRow.pipelineStatus}
              onSave={async (status) => {
                await setOrderPipelineStatus(selectedRow.id, status)
                await reloadAll()
              }}
            />
          )}
          {selectedRow.type === 'invitation' && (
            <PipelineChanger
              key={`pipeline:${selectedRow.key}`}
              label={selectedRow.code}
              initial={selectedRow.pipelineStatus}
              onSave={async (status) => {
                await setInvitationPipelineStatus(selectedRow.id, status)
                await reloadAll()
              }}
            />
          )}
          {selectedRow.type === 'generic' && (
            <PipelineChanger
              key={`pipeline:${selectedRow.key}`}
              label={selectedRow.code}
              initial={selectedRow.pipelineStatus}
              onSave={async (status) => {
                await setGenericPipelineStatus(selectedRow.id, status)
                await reloadAll()
              }}
            />
          )}
          {selectedRow.type === 'inquiry' && (
            <p className="admin-card-text">
              Status pipeline permintaan diubah dari kolom status pada detail di bawah
              (nilai yang sama dengan data permintaan).
            </p>
          )}

          {selectedRow.type === 'ebook' && (
            <AdminEbookOrders
              key={`ebook:${selectedRow.id}`}
              detailOnly
              externalSelectedId={selectedRow.id}
            />
          )}
          {selectedRow.type === 'invitation' && (
            <AdminInvitationOrders
              key={`invitation:${selectedRow.id}`}
              detailOnly
              externalSelectedId={selectedRow.id}
            />
          )}
          {selectedRow.type === 'generic' && (
            <AdminGenericOrders
              key={`generic:${selectedRow.id}`}
              detailOnly
              externalSelectedId={selectedRow.id}
            />
          )}
          {selectedRow.type === 'inquiry' && (
            <AdminInquiries
              key={`inquiry:${selectedRow.id}`}
              detailOnly
              externalSelectedId={selectedRow.id}
            />
          )}
        </section>
      ) : (
        <p className="admin-card-text" role="status">
          Pilih satu order atau permintaan dari daftar di atas untuk melihat detail dan tindakannya.
        </p>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  useAdminInquiries,
  useAdminInquiryEvents,
  useAdminProducts,
  useUpdateInquiry,
} from '../../lib/api/hooks'
import {
  INQUIRY_STATUSES,
  INQUIRY_STATUS_META,
  filterAdminInquiries,
  getInquiryStatusCounts,
  getInquiryStatusLabel,
  type AdminInquiry,
  type InquiryStatus,
} from '../../lib/admin/inquiries'
import { formatJakartaDateTime } from '../../lib/datetime'
import { downloadInquiriesCsv } from '../../lib/admin/exportInquiries'
import type { Product } from '../../data/products'
import { useAdminAuth, type AdminAuthMode } from './adminSession'
import { ErrorState } from '../ErrorBoundary'
import './Admin.css'

type StatusFilter = InquiryStatus | 'all'

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  ...INQUIRY_STATUSES.map((status) => ({
    value: status,
    label: INQUIRY_STATUS_META[status].label,
  })),
]

function getProductLabel(productId: string | null, productsById: Map<string, Product>): string {
  if (!productId) return 'Umum (tanpa produk)'
  return productsById.get(productId)?.name ?? 'Produk tidak tersedia'
}

export function AdminInquiries({
  embedded = false,
  detailOnly = false,
  externalSelectedId,
}: {
  embedded?: boolean
  /** Hanya tampilkan detail permintaan terpilih (dipakai daftar gabungan Orderan). */
  detailOnly?: boolean
  externalSelectedId?: string | null
} = {}) {
  const { mode, user } = useAdminAuth()
  const inquiriesQuery = useAdminInquiries(true)
  const productsQuery = useAdminProducts(true)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchParams] = useSearchParams()
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(searchParams.get('inquiry'))
  const selectedId = detailOnly ? (externalSelectedId ?? null) : internalSelectedId
  const setSelectedId = (id: string | null) => setInternalSelectedId(id)

  const inquiries = useMemo(() => inquiriesQuery.data?.data ?? [], [inquiriesQuery.data])
  const productsById = useMemo(() => {
    const map = new Map<string, Product>()
    for (const product of productsQuery.data?.data ?? []) map.set(product.id, product)
    return map
  }, [productsQuery.data])
  const counts = useMemo(() => getInquiryStatusCounts(inquiries), [inquiries])
  const filtered = useMemo(
    () => filterAdminInquiries(inquiries, { status: statusFilter, search: searchQuery }),
    [inquiries, statusFilter, searchQuery],
  )

  const selected = detailOnly
    ? (inquiries.find((inquiry) => inquiry.id === selectedId) ?? null)
    : (filtered.find((inquiry) => inquiry.id === selectedId) ?? filtered[0] ?? null)

  if (inquiriesQuery.isLoading) {
    return (
      <div aria-live="polite">
        {!detailOnly &&
          (embedded ? (
            <h2 className="admin-section-title">Permintaan Masuk</h2>
          ) : (
            <h1 className="admin-title">Permintaan</h1>
          ))}
        <p className="admin-subtitle">Memuat permintaan…</p>
      </div>
    )
  }

  if (inquiriesQuery.isError) {
    return (
      <ErrorState
        title="Gagal Memuat Permintaan"
        message={
          inquiriesQuery.error instanceof Error
            ? inquiriesQuery.error.message
            : 'Terjadi kesalahan.'
        }
        onRetry={() => void inquiriesQuery.refetch()}
      />
    )
  }

  return (
    <div>
      {!detailOnly && (
        <>
          <div className="admin-head-row">
        <div>
          {embedded ? (
            <h2 className="admin-section-title">Permintaan Masuk</h2>
          ) : (
            <h1 className="admin-title">Permintaan</h1>
          )}
          <p className="admin-subtitle">
            {mode === 'demo'
              ? 'Workflow permintaan contoh (MSW). Perubahan hanya di memori sesi ini — hilang saat halaman dimuat ulang. Bukan data pelanggan nyata.'
              : 'Workflow permintaan dari backend Cloudflare Worker + D1. Data kontak hanya tampil untuk admin yang sudah login.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-outline"
          disabled={filtered.length === 0}
          onClick={() =>
            downloadInquiriesCsv(filtered, (productId) => getProductLabel(productId, productsById))
          }
        >
          Unduh CSV (sesuai filter)
        </button>
      </div>

      <div className="admin-filters" role="group" aria-label="Filter status permintaan">
        {FILTER_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`admin-filter-chip ${statusFilter === option.value ? 'active' : ''}`}
            aria-pressed={statusFilter === option.value}
            onClick={() => setStatusFilter(option.value)}
          >
            {option.label}
            <span className="admin-filter-count">{counts[option.value]}</span>
          </button>
        ))}
      </div>

      <div className="search-bar admin-search-bar" role="search" aria-label="Cari permintaan">
        <div className="search-wrapper">
          <span className="search-icon" aria-hidden="true">
            🔍
          </span>
          <input
            type="search"
            className="search-input"
            placeholder="Cari kode, nama, email, atau isi pesan…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Kata kunci pencarian permintaan"
          />
        </div>
        <span className="admin-result-count" aria-live="polite">
          {filtered.length} permintaan
        </span>
      </div>
        </>
      )}

      {detailOnly ? (
        selected ? (
          <InquiryDetail
            key={selected.id}
            inquiry={selected}
            productName={getProductLabel(selected.product_id, productsById)}
            mode={mode}
            currentUserId={user?.id ?? null}
          />
        ) : (
          <p className="admin-card-text" role="status">Permintaan tidak ditemukan.</p>
        )
      ) : filtered.length === 0 ? (
        <div className="empty-state" role="status">
          <span className="empty-icon" aria-hidden="true">
            📭
          </span>
          <h3>Tidak ada permintaan yang cocok</h3>
          <p>Coba ubah filter status atau kata kunci pencarian.</p>
        </div>
      ) : (
        <div className="admin-inquiry-layout">
          <div className="admin-inquiry-list" aria-label="Daftar permintaan">
            {filtered.map((inquiry) => {
              const isActive = selected?.id === inquiry.id
              return (
                <button
                  key={inquiry.id}
                  type="button"
                  className={`admin-inquiry-row${isActive ? ' active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => setSelectedId(inquiry.id)}
                >
                  <span className="admin-inquiry-row-head">
                    <span className={`admin-status admin-status-${inquiry.status}`}>
                      {getInquiryStatusLabel(inquiry.status)}
                    </span>
                    <span className="admin-inquiry-ref">{inquiry.reference_code}</span>
                  </span>
                  <span className="admin-inquiry-name">
                    {inquiry.contact_name}
                    {inquiry.business_name ? ` · ${inquiry.business_name}` : ''}
                  </span>
                  <span className="admin-inquiry-meta">
                    {getProductLabel(inquiry.product_id, productsById)} ·{' '}
                    {formatJakartaDateTime(inquiry.created_at)}
                  </span>
                  <span className="admin-inquiry-preview">{inquiry.message}</span>
                </button>
              )
            })}
          </div>

          {selected && (
            <InquiryDetail
              key={selected.id}
              inquiry={selected}
              productName={getProductLabel(selected.product_id, productsById)}
              mode={mode}
              currentUserId={user?.id ?? null}
            />
          )}
        </div>
      )}
    </div>
  )
}

interface InquiryDetailProps {
  inquiry: AdminInquiry
  productName: string
  mode: AdminAuthMode
  currentUserId: string | null
}

function InquiryDetail({ inquiry, productName, mode, currentUserId }: InquiryDetailProps) {
  const eventsQuery = useAdminInquiryEvents(inquiry.id)
  const update = useUpdateInquiry()
  const [status, setStatus] = useState<InquiryStatus>(inquiry.status)
  const [note, setNote] = useState('')
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const isAssignedToMe = Boolean(currentUserId && inquiry.assigned_to === currentUserId)
  const assignedLabel = inquiry.assigned_to
    ? isAssignedToMe
      ? 'Anda'
      : 'Admin lain'
    : 'Belum ditugaskan'

  const handleSave = async () => {
    const trimmedNote = note.trim()
    if (status === inquiry.status && !trimmedNote) {
      setActionError('Pilih status baru atau tulis catatan sebelum menyimpan.')
      return
    }
    setActionError(null)
    try {
      await update.mutateAsync({
        id: inquiry.id,
        status,
        note: trimmedNote || undefined,
      })
      setNote('')
      setSavedAt(new Date())
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Perubahan gagal disimpan.')
    }
  }

  const handleAssign = async () => {
    setActionError(null)
    try {
      await update.mutateAsync({
        id: inquiry.id,
        assigned_to: isAssignedToMe ? null : currentUserId,
      })
      setSavedAt(new Date())
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Penugasan gagal disimpan.')
    }
  }

  return (
    <section className="admin-inquiry-detail" aria-label={`Detail ${inquiry.reference_code}`}>
      <div className="admin-inquiry-detail-head">
        <div>
          <h2 className="admin-inquiry-detail-title">{inquiry.reference_code}</h2>
          <p className="admin-inquiry-detail-sub">
            {inquiry.contact_name} · {formatJakartaDateTime(inquiry.created_at)}
          </p>
        </div>
        <span className={`admin-status admin-status-${inquiry.status}`}>
          {getInquiryStatusLabel(inquiry.status)}
        </span>
      </div>

      <dl className="admin-inquiry-contact">
        <div>
          <dt>Nama</dt>
          <dd>{inquiry.contact_name}</dd>
        </div>
        <div>
          <dt>Bisnis</dt>
          <dd>{inquiry.business_name ?? '—'}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${inquiry.email}`}>{inquiry.email}</a>
          </dd>
        </div>
        <div>
          <dt>Telepon/WA</dt>
          <dd>{inquiry.phone ?? '—'}</dd>
        </div>
        <div>
          <dt>Produk</dt>
          <dd>{productName}</dd>
        </div>
        <div>
          <dt>Ditugaskan</dt>
          <dd>{assignedLabel}</dd>
        </div>
      </dl>

      <p className="admin-inquiry-message">{inquiry.message}</p>

      {mode === 'demo' && (
        <p className="admin-inquiry-demo-note">
          Mode demo: perubahan tidak disimpan ke database dan kembali ke data contoh saat halaman dimuat ulang.
        </p>
      )}

      {currentUserId && (
        <button
          type="button"
          className="btn-outline admin-inquiry-assign-btn"
          disabled={update.isPending}
          onClick={() => void handleAssign()}
        >
          {isAssignedToMe ? 'Lepas penugasan' : 'Tugaskan ke saya'}
        </button>
      )}

      <form
        className="admin-inquiry-form"
        onSubmit={(e) => {
          e.preventDefault()
          void handleSave()
        }}
      >
        <div className="admin-field">
          <label htmlFor={`inquiry-status-${inquiry.id}`}>Status</label>
          <select
            id={`inquiry-status-${inquiry.id}`}
            className="admin-input"
            value={status}
            onChange={(e) => setStatus(e.target.value as InquiryStatus)}
          >
            {INQUIRY_STATUSES.map((value) => (
              <option key={value} value={value}>
                {INQUIRY_STATUS_META[value].label}
              </option>
            ))}
          </select>
        </div>

        <div className="admin-field">
          <label htmlFor={`inquiry-note-${inquiry.id}`}>Catatan internal</label>
          <textarea
            id={`inquiry-note-${inquiry.id}`}
            className="admin-input admin-textarea"
            value={note}
            maxLength={2000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tambahkan catatan tindak lanjut (opsional)…"
          />
        </div>

        {actionError && (
          <div className="admin-error" role="alert">
            {actionError}
          </div>
        )}

        {savedAt && (
          <p className="admin-success" role="status">
            Perubahan tersimpan ·{' '}
            <time dateTime={savedAt.toISOString()}>{formatJakartaDateTime(savedAt)}</time>
          </p>
        )}

        <div className="admin-inquiry-form-actions">
          <button type="submit" className="btn-primary" disabled={update.isPending}>
            {update.isPending ? 'Menyimpan…' : 'Simpan perubahan'}
          </button>
        </div>
      </form>

      <section aria-labelledby={`inquiry-history-${inquiry.id}`}>
        <h3
          id={`inquiry-history-${inquiry.id}`}
          className="admin-inquiry-history-title"
        >
          Riwayat
        </h3>
        {eventsQuery.isLoading ? (
          <p className="admin-inquiry-history-empty">Memuat riwayat…</p>
        ) : eventsQuery.isError ? (
          <p className="admin-inquiry-history-empty">Riwayat belum dapat dimuat.</p>
        ) : (eventsQuery.data?.data.length ?? 0) === 0 ? (
          <p className="admin-inquiry-history-empty">Belum ada riwayat.</p>
        ) : (
          <ol className="admin-timeline">
            {eventsQuery.data?.data.map((event) => (
              <li key={event.id}>
                <div className="admin-timeline-head">
                  <span className={`admin-status admin-status-${event.new_status}`}>
                    {getInquiryStatusLabel(event.new_status)}
                  </span>
                  <time dateTime={event.created_at}>
                    {formatJakartaDateTime(event.created_at)}
                  </time>
                </div>
                <span className="admin-timeline-actor">
                  {event.actor_id
                    ? event.actor_id === currentUserId
                      ? 'oleh Anda'
                      : 'oleh admin'
                    : 'oleh sistem'}
                </span>
                {event.note && <p className="admin-timeline-note">{event.note}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  )
}

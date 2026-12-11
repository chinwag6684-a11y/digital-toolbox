import type { ApiResponse } from '../api/client'

/**
 * IMP-09 — workflow permintaan (inquiry) admin.
 *
 * Kontrak data mengikuti docs/DATABASE_SPECIFICATION.md §2.5–§2.6 dan
 * docs/API_CONTRACT.md §2.3. Semua waktu disimpan/dipertukarkan sebagai ISO
 * UTC; tampilan memakai `formatJakartaDateTime` (D-10).
 */

export const INQUIRY_STATUSES = [
  'new',
  'contacted',
  'qualified',
  'proposal_sent',
  'won',
  'lost',
] as const

export type InquiryStatus = (typeof INQUIRY_STATUSES)[number]

export const INQUIRY_STATUS_META: Record<InquiryStatus, { label: string; description: string }> = {
  new: { label: 'Baru', description: 'Belum ditindaklanjuti' },
  contacted: { label: 'Dihubungi', description: 'Kontak awal sudah dilakukan' },
  qualified: { label: 'Terkualifikasi', description: 'Kebutuhan dan anggaran sesuai' },
  proposal_sent: { label: 'Penawaran', description: 'Penawaran sudah dikirim' },
  won: { label: 'Menang', description: 'Permintaan menjadi kesepakatan' },
  lost: { label: 'Gagal', description: 'Tidak dilanjutkan' },
}

export interface AdminInquiry {
  id: string
  reference_code: string
  product_id: string | null
  plan_id: string | null
  contact_name: string
  business_name: string | null
  email: string
  phone: string | null
  message: string
  status: InquiryStatus
  assigned_to: string | null
  created_at: string
  updated_at: string
}

export interface InquiryEvent {
  id: string
  inquiry_id: string
  actor_id: string | null
  old_status: InquiryStatus | null
  new_status: InquiryStatus
  note: string | null
  created_at: string
}

export interface InquiryUpdateInput {
  status?: InquiryStatus
  note?: string
  /** `undefined` = tidak diubah, `null` = lepaskan, string = id admin. */
  assigned_to?: string | null
}

export interface InquiryListParams {
  status?: InquiryStatus | 'all'
  search?: string
}

export function isInquiryStatus(value: unknown): value is InquiryStatus {
  return typeof value === 'string' && (INQUIRY_STATUSES as readonly string[]).includes(value)
}

export function getInquiryStatusLabel(status: string): string {
  return isInquiryStatus(status) ? INQUIRY_STATUS_META[status].label : status
}

export function getInquiryStatusCounts(
  inquiries: readonly AdminInquiry[],
): Record<InquiryStatus | 'all', number> {
  const counts: Record<InquiryStatus | 'all', number> = {
    all: inquiries.length,
    new: 0,
    contacted: 0,
    qualified: 0,
    proposal_sent: 0,
    won: 0,
    lost: 0,
  }
  for (const inquiry of inquiries) {
    counts[inquiry.status] += 1
  }
  return counts
}

export function filterAdminInquiries(
  inquiries: readonly AdminInquiry[],
  { status = 'all', search = '' }: InquiryListParams = {},
): AdminInquiry[] {
  const q = search.trim().toLowerCase()
  return inquiries.filter((inquiry) => {
    if (status !== 'all' && inquiry.status !== status) return false
    if (!q) return true
    return (
      inquiry.reference_code.toLowerCase().includes(q) ||
      inquiry.contact_name.toLowerCase().includes(q) ||
      (inquiry.business_name ?? '').toLowerCase().includes(q) ||
      inquiry.email.toLowerCase().includes(q) ||
      inquiry.message.toLowerCase().includes(q)
    )
  })
}

const SUPABASE_INQUIRY_SELECT = [
  'id',
  'reference_code',
  'product_id',
  'plan_id',
  'contact_name',
  'business_name',
  'email',
  'phone',
  'message',
  'status',
  'assigned_to',
  'created_at',
  'updated_at',
].join(',')

const SUPABASE_EVENT_SELECT = [
  'id',
  'inquiry_id',
  'actor_id',
  'old_status',
  'new_status',
  'note',
  'created_at',
].join(',')

interface SupabaseInquiryRow {
  id: string
  reference_code: string
  product_id: string | null
  plan_id: string | null
  contact_name: string
  business_name: string | null
  email: string
  phone: string | null
  message: string
  status: string
  assigned_to: string | null
  created_at: string
  updated_at: string
}

interface SupabaseInquiryEventRow {
  id: string
  inquiry_id: string
  actor_id: string | null
  old_status: string | null
  new_status: string
  note: string | null
  created_at: string
}

async function loadClient() {
  const { getSupabaseClient } = await import('../supabase/client')
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase belum dikonfigurasi.')
  return client
}

function mapInquiryRow(row: SupabaseInquiryRow): AdminInquiry {
  return {
    ...row,
    status: isInquiryStatus(row.status) ? row.status : 'new',
  }
}

function mapEventRow(row: SupabaseInquiryEventRow): InquiryEvent {
  return {
    ...row,
    old_status: isInquiryStatus(row.old_status) ? row.old_status : null,
    new_status: isInquiryStatus(row.new_status) ? row.new_status : 'new',
  }
}

/**
 * Daftar seluruh permintaan (semua status). RLS admin adalah otorisasi
 * sebenarnya; UI hanya memfilter tampilan.
 */
export async function listAdminInquiries(): Promise<ApiResponse<AdminInquiry[]>> {
  const supabase = await loadClient()
  const { data, error } = await supabase
    .from('inquiries')
    .select(SUPABASE_INQUIRY_SELECT)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error('Daftar permintaan belum dapat dimuat. Coba lagi sebentar lagi.')
  }

  const inquiries = ((data ?? []) as unknown as SupabaseInquiryRow[]).map(mapInquiryRow)
  return { data: inquiries }
}

/** Riwayat event (append-only) untuk satu permintaan. */
export async function listAdminInquiryEvents(
  inquiryId: string,
): Promise<ApiResponse<InquiryEvent[]>> {
  const supabase = await loadClient()
  const { data, error } = await supabase
    .from('inquiry_events')
    .select(SUPABASE_EVENT_SELECT)
    .eq('inquiry_id', inquiryId)
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error('Riwayat permintaan belum dapat dimuat. Coba lagi sebentar lagi.')
  }

  const events = ((data ?? []) as unknown as SupabaseInquiryEventRow[]).map(mapEventRow)
  return { data: events }
}

/**
 * Ubah status, catatan, dan/atau penugasan dalam satu RPC atomik
 * (`admin_update_inquiry`, migration 0005). Trigger database mencatat
 * inquiry_events beserta catatan, sehingga aplikasi tidak menulis langsung
 * ke tabel event (append-only).
 */
export async function updateAdminInquiry(
  id: string,
  input: InquiryUpdateInput,
): Promise<ApiResponse<AdminInquiry>> {
  const note = input.note?.trim() || null
  const hasStatus = input.status !== undefined
  const hasAssignment = input.assigned_to !== undefined
  if (!hasStatus && !note && !hasAssignment) {
    throw new Error('Tidak ada perubahan yang dipilih.')
  }

  const supabase = await loadClient()
  const { data, error } = await supabase.rpc('admin_update_inquiry', {
    p_inquiry_id: id,
    p_status: input.status ?? null,
    p_note: note,
    p_assign_to: typeof input.assigned_to === 'string' ? input.assigned_to : null,
    p_clear_assignee: input.assigned_to === null,
  })

  if (error) {
    throw new Error('Perubahan permintaan belum bisa disimpan. Coba lagi sebentar lagi.')
  }

  const row = (Array.isArray(data) ? data[0] : data) as unknown as SupabaseInquiryRow | null
  if (!row) {
    throw new Error('Perubahan tersimpan tetapi detailnya belum dapat dibaca ulang.')
  }
  return { data: mapInquiryRow(row) }
}

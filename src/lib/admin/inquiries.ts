import type { ApiResponse } from '../api/client'

export const INQUIRY_STATUSES = [
  'new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost',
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
    all: inquiries.length, new: 0, contacted: 0, qualified: 0, proposal_sent: 0, won: 0, lost: 0,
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

function mapInquiryRow(row: any): AdminInquiry {
  return {
    id: row.id,
    reference_code: row.reference_code,
    product_id: row.product_id,
    plan_id: row.plan_id,
    contact_name: row.contact_name,
    business_name: row.business_name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: isInquiryStatus(row.status) ? row.status : 'new',
    assigned_to: row.assigned_to,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

function mapEventRow(row: any): InquiryEvent {
  return {
    id: row.id,
    inquiry_id: row.inquiry_id,
    actor_id: row.actor_id,
    old_status: isInquiryStatus(row.old_status) ? row.old_status : null,
    new_status: isInquiryStatus(row.new_status) ? row.new_status : 'new',
    note: row.note,
    created_at: row.created_at,
  }
}

/**
 * Daftar seluruh permintaan (semua status).
 */
export async function listAdminInquiries(): Promise<ApiResponse<AdminInquiry[]>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.listInquiries()
  const inquiries = (response.data as any[]).map(mapInquiryRow)
  return { data: inquiries }
}

export async function listAdminInquiryEvents(
  inquiryId: string,
): Promise<ApiResponse<InquiryEvent[]>> {
  const { adminApi } = await import('../api/client')
  const response = await adminApi.listInquiryEvents(inquiryId)
  const events = (response.data as any[]).map(mapEventRow)
  return { data: events }
}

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

  const { adminApi } = await import('../api/client')
  const response = await adminApi.updateInquiry(id, {
    status: input.status,
    note: note ?? undefined,
    assigned_to: input.assigned_to,
  })
  const row = response.data as any
  return { data: mapInquiryRow(row) }
}

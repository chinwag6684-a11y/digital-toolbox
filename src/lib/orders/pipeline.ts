import {
  INQUIRY_STATUSES,
  INQUIRY_STATUS_META,
  isInquiryStatus,
  type InquiryStatus,
} from '../admin/inquiries'

/**
 * Status pipeline penjualan pelanggan (tindak lanjut admin).
 *
 * Dipakai bersama oleh inquiry (`inquiries.status`, sudah ada) dan order
 * katalog (`orders.pipeline_status`, migration 0020). Pipeline TIDAK
 * menggantikan status pembayaran/pengerjaan/produksi/pengiriman/
 * fulfillment (D-28): keduanya disimpan dan diubah terpisah.
 * Nilai `all` adalah filter tampilan, bukan status tersimpan.
 */
export type PipelineStatus = InquiryStatus

export const PIPELINE_STATUSES = INQUIRY_STATUSES

export const PIPELINE_STATUS_META = INQUIRY_STATUS_META

export type PipelineFilter = PipelineStatus | 'all'

export const PIPELINE_FILTER_OPTIONS: Array<{ value: PipelineFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  ...PIPELINE_STATUSES.map((status) => ({
    value: status as PipelineFilter,
    label: INQUIRY_STATUS_META[status].label,
  })),
]

export function isPipelineStatus(value: unknown): value is PipelineStatus {
  return isInquiryStatus(value)
}

export function toPipelineStatus(value: unknown): PipelineStatus {
  return isPipelineStatus(value) ? value : 'new'
}

export function getPipelineStatusLabel(status: PipelineStatus): string {
  return INQUIRY_STATUS_META[status].label
}

export function countPipelineStatuses(
  rows: readonly { pipelineStatus: PipelineStatus }[],
): Record<PipelineFilter, number> {
  const counts: Record<PipelineFilter, number> = {
    all: rows.length,
    new: 0,
    contacted: 0,
    qualified: 0,
    proposal_sent: 0,
    won: 0,
    lost: 0,
  }
  for (const row of rows) {
    counts[row.pipelineStatus] += 1
  }
  return counts
}

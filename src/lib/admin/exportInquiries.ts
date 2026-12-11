import { formatJakartaDateTime } from '../datetime'
import { getInquiryStatusLabel, type AdminInquiry } from './inquiries'

const CSV_HEADERS = [
  'Kode Referensi',
  'Waktu (WIB)',
  'Nama',
  'Bisnis',
  'Email',
  'WhatsApp',
  'Produk',
  'Status',
  'Ditugaskan',
  'Pesan',
] as const

export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function buildInquiriesCsv(
  inquiries: AdminInquiry[],
  productLabelFor: (productId: string | null) => string,
): string {
  const rows = inquiries.map((inquiry) =>
    [
      inquiry.reference_code,
      formatJakartaDateTime(new Date(inquiry.created_at)),
      inquiry.contact_name,
      inquiry.business_name ?? '',
      inquiry.email,
      inquiry.phone ?? '',
      productLabelFor(inquiry.product_id),
      getInquiryStatusLabel(inquiry.status),
      inquiry.assigned_to ? 'Ya' : 'Belum',
      inquiry.message,
    ]
      .map((cell) => escapeCsvCell(String(cell)))
      .join(','),
  )
  return [CSV_HEADERS.join(','), ...rows].join('\r\n')
}

export function downloadInquiriesCsv(
  inquiries: AdminInquiry[],
  productLabelFor: (productId: string | null) => string,
): void {
  if (typeof document === 'undefined') return
  const csv = '﻿' + buildInquiriesCsv(inquiries, productLabelFor)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const date = new Date().toISOString().slice(0, 10)
  link.href = url
  link.download = `permintaan-${date}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

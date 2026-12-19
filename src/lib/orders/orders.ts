import type { EbookAccessMethod } from '../../data/products'
import type { PipelineStatus } from './pipeline'

/**
 * Domain order Ebook (Alur A katalog, D-25) — tipe bersama demo MSW,
 * client Supabase, dan Edge Function. Status disimpan terpisah sesuai D-28:
 * `status` (siklus order), `paymentStatus`, dan `fulfillmentStatus` tidak
 * pernah digabung menjadi satu kolom.
 */

export type PaymentMethod = 'dana' | 'ovo' | 'qris'

export const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'dana', label: 'DANA' },
  { value: 'ovo', label: 'OVO' },
  { value: 'qris', label: 'QRIS' },
]

export type OrderStatus = 'pending' | 'review' | 'paid' | 'completed' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'proof_submitted' | 'verified' | 'rejected'
export type FulfillmentStatus = 'pending' | 'processing' | 'sent' | 'failed'

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  review: 'Review',
  paid: 'Paid',
  completed: 'Completed',
  cancelled: 'Dibatalkan',
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Belum dibayar',
  proof_submitted: 'Bukti terkirim, menunggu verifikasi',
  verified: 'Terverifikasi',
  rejected: 'Bukti ditolak',
}

export const FULFILLMENT_STATUS_LABELS: Record<FulfillmentStatus, string> = {
  pending: 'Menunggu pengiriman',
  processing: 'Sedang dikirim',
  sent: 'Terkirim',
  failed: 'Gagal mengirim',
}

export interface PaymentInstruction {
  method: PaymentMethod
  /** Nama pemilik/label akun — data konfigurasi admin, bukan konstanta kode. */
  accountLabel: string
  /** Nomor akun (DANA/OVO) atau teks/penjelas QRIS dari admin. */
  accountDetail: string
  instructions: string
  isActive: boolean
  updatedAt: string
}

export interface EbookProductSnapshot {
  productId: string
  name: string
  slug: string
  fileFormat?: string | null
  accessMethod?: EbookAccessMethod | null
  downloadExpiryDays?: number | null
  maxDownloads?: number | null
  /** Kategori produk saat order dibuat (D-36: semua kategori memakai Alur A). */
  category?: string | null
  categoryName?: string | null
  priceLabel?: string | null
  orderFlow?: string | null
}

export interface OrderInstructionSnapshot {
  method: PaymentMethod
  accountLabel: string
  accountDetail: string
  instructions: string
}

export interface EbookOrder {
  id: string
  orderCode: string
  productId: string
  productSnapshot: EbookProductSnapshot
  customerName: string
  customerEmail: string
  customerWhatsapp: string
  paymentMethod: PaymentMethod
  instructionSnapshot: OrderInstructionSnapshot
  totalAmount: number
  currency: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  /** Pipeline penjualan (terpisah dari D-28; migration 0020). */
  pipelineStatus: PipelineStatus
  /** Token akses tamu (D-24): plaintext hanya di respons pembuatan order. */
  accessTokenHash: string
  lastReviewNote: string | null
  deliveryExpiresAt: string | null
  createdAt: string
  updatedAt: string
  /** Konsultasi: penawaran harga dari admin */
  offerAmount: number | null
  offerStatus: 'pending' | 'approved' | 'rejected'
  customerApprovedAt: string | null
}

export type PaymentProofStatus = 'submitted' | 'approved' | 'rejected'

export interface PaymentProof {
  id: string
  orderId: string
  /** Path objek pada bucket privat `payment-proofs` (Supabase) / nama file (demo). */
  storagePath: string
  fileName: string
  contentType: string
  sizeBytes: number
  status: PaymentProofStatus
  reviewNote: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  createdAt: string
}

export type OutboxChannel = 'email' | 'whatsapp'
export type OutboxStatus = 'pending' | 'sent' | 'failed'
export type OutboxTemplate =
  | 'order_created'
  | 'proof_received'
  | 'payment_rejected'
  | 'delivery_link'
  | 'delivery_resent'

export interface OutboxMessage {
  id: string
  orderId: string
  channel: OutboxChannel
  recipient: string
  template: OutboxTemplate
  /** Payload terstruktur; untuk delivery_link berisi `downloadUrl` bertanda waktu. */
  payload: Record<string, unknown>
  status: OutboxStatus
  attempts: number
  lastError: string | null
  sentAt: string | null
  createdAt: string
  updatedAt: string
}

export interface EbookFileRecord {
  id: string
  productId: string
  fileName: string
  /** Path objek pada bucket privat `ebook-files` (Supabase) / nama file (demo). */
  storagePath: string
  sizeBytes: number | null
  isActive: boolean
  createdAt: string
}

export interface OrderEvent {
  id: string
  orderId: string
  actorId: string | null
  /** Ringkasan perubahan, mis. `payment:unpaid->proof_submitted`. */
  change: string
  note: string | null
  createdAt: string
}

export interface CreateEbookOrderInput {
  productId: string
  paymentMethod: PaymentMethod
  customerName: string
  customerEmail: string
  customerWhatsapp: string
  website?: string
}

export interface CreatedOrderResult {
  order: EbookOrder
  /** Token tamu plaintext — hanya ditampilkan sekali saat order dibuat (D-24). */
  accessToken: string
}

export interface CustomerOrderView {
  orderCode: string
  productName: string
  totalAmount: number
  currency: string
  paymentMethod: PaymentMethod
  status: OrderStatus
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  lastReviewNote: string | null
  /** URL unduhan bertanda waktu; hanya terisi setelah fulfillment `sent`. */
  downloadUrl: string | null
  deliveryExpiresAt: string | null
  createdAt: string
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const WHATSAPP_RE = /^[+0-9][0-9\s\-()]{7,29}$/

export const MAX_PROOF_BYTES = 5 * 1024 * 1024
export const PROOF_ACCEPTED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return value === 'dana' || value === 'ovo' || value === 'qris'
}

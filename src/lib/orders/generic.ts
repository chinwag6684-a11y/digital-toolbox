import type { PipelineStatus as PipelineStatusType } from './pipeline'

/**
 * Domain order generik untuk 10 kategori (Alur A katalog, D-25/D-28).
 * Mengikuti pola Ebook: status terpisah, snapshot server, token tamu (D-24).
 */

export type PipelineStatus = PipelineStatusType

export type OrderKind =
  | 'ebook'
  | 'invitation_digital' | 'invitation_print'
  | 'website' | 'aplikasi' | 'ai_applications' | 'prompt_ai_tools'
  | 'konten_medsos' | 'presentasi_slide' | 'dokumen_legalitas'
  | 'identitas_mockup' | 'ai_automation' | 'analisis_strategi'
  | 'google_bisnis_maps' | 'umkm_support'

export const ORDER_KIND_LABELS: Record<OrderKind, string> = {
  ebook: 'Ebook',
  invitation_digital: 'Undangan Digital',
  invitation_print: 'Undangan Cetak',
  website: 'Website',
  aplikasi: 'Aplikasi DigitalBox',
  ai_applications: 'AI Applications',
  prompt_ai_tools: 'Prompt & AI Tools',
  konten_medsos: 'Konten Media Sosial',
  presentasi_slide: 'Presentasi & Slide',
  dokumen_legalitas: 'Dokumen & Legalitas',
  identitas_mockup: 'Identitas & Mockup',
  ai_automation: 'AI Automation',
  analisis_strategi: 'Analisis & Strategi',
  google_bisnis_maps: 'Support Bisnis & UMKM',
  umkm_support: 'UMKM & Business Support',
}

export const ORDER_KIND_HAS_PREVIEW: Record<OrderKind, boolean> = {
  ebook: false,
  invitation_digital: true,
  invitation_print: true,
  website: true,
  aplikasi: false,
  ai_applications: false,
  prompt_ai_tools: false,
  konten_medsos: true,
  presentasi_slide: true,
  dokumen_legalitas: true,
  identitas_mockup: true,
  ai_automation: false,
  analisis_strategi: true,
  google_bisnis_maps: false,
  umkm_support: true,
}

export const ORDER_KIND_HAS_REVISIONS: Record<OrderKind, boolean> = {
  ebook: false,
  invitation_digital: true,
  invitation_print: true,
  website: true,
  aplikasi: false,
  ai_applications: false,
  prompt_ai_tools: false,
  konten_medsos: true,
  presentasi_slide: true,
  dokumen_legalitas: true,
  identitas_mockup: true,
  ai_automation: true,
  analisis_strategi: true,
  google_bisnis_maps: false,
  umkm_support: true,
}

export type PaymentMethod = 'dana' | 'ovo' | 'qris'

export const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'dana', label: 'DANA' },
  { value: 'ovo', label: 'OVO' },
  { value: 'qris', label: 'QRIS' },
]

export type OrderStatus = 'pending' | 'review' | 'paid' | 'processing' | 'shipping' | 'completed' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'proof_submitted' | 'verified' | 'rejected'
export type FulfillmentStatus = 'pending' | 'processing' | 'sent' | 'failed'
export type WorkStatus = 'waiting_payment' | 'designing' | 'developing' | 'preview_review' | 'revision' | 'final_approved' | 'in_production' | 'quality_check' | 'handoff' | 'done'
export type ShippingStatus = 'none' | 'awaiting_quote' | 'awaiting_customer_approval' | 'awaiting_shipping_payment' | 'processing' | 'shipped' | 'delivered' | 'on_hold'
export type ShippingPaymentStatus = 'not_applicable' | 'pending_quote' | 'quoted' | 'approved_by_customer' | 'proof_submitted' | 'verified' | 'rejected'

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  review: 'Review',
  paid: 'Dibayar',
  processing: 'Diproses',
  shipping: 'Dikirim',
  completed: 'Selesai',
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

export const WORK_STATUS_LABELS: Record<WorkStatus, string> = {
  waiting_payment: 'Menunggu pembayaran',
  designing: 'Desain',
  developing: 'Pengembangan',
  preview_review: 'Menunggu persetujuan pratinjau',
  revision: 'Revisi',
  final_approved: 'Disetujui final',
  in_production: 'Produksi',
  quality_check: 'Quality check',
  handoff: 'Serah terima',
  done: 'Selesai',
}

export const SHIPPING_STATUS_LABELS: Record<ShippingStatus, string> = {
  none: 'Tidak ada pengiriman',
  awaiting_quote: 'Menunggu penawaran ongkir',
  awaiting_customer_approval: 'Menunggu persetujuan ongkir',
  awaiting_shipping_payment: 'Menunggu pembayaran ongkir',
  processing: 'Diproses kirim',
  shipped: 'Terkirim',
  delivered: 'Tiba',
  on_hold: 'Ditahan',
}

export const SHIPPING_PAYMENT_STATUS_LABELS: Record<ShippingPaymentStatus, string> = {
  not_applicable: 'Tidak berlaku',
  pending_quote: 'Menunggu penawaran',
  quoted: 'Ditetapkan admin',
  approved_by_customer: 'Disetujui pelanggan',
  proof_submitted: 'Bukti terkirim',
  verified: 'Terverifikasi',
  rejected: 'Ditolak',
}

export interface PaymentInstruction {
  method: PaymentMethod
  accountLabel: string
  accountDetail: string
  instructions: string
  isActive: boolean
  updatedAt: string
}

export interface GenericProductSnapshot {
  productId: string
  name: string
  slug: string
  planId?: string | null
  planName?: string | null
  planBillingType?: string | null
  category?: string | null
  categoryName?: string | null
}

export interface OrderInstructionSnapshot {
  method: PaymentMethod
  accountLabel: string
  accountDetail: string
  instructions: string
}

export interface GenericOrder {
  id: string
  orderCode: string
  orderKind: OrderKind
  productId: string
  productSnapshot: GenericProductSnapshot
  customerName: string
  customerEmail: string | null
  customerWhatsapp: string
  paymentMethod: PaymentMethod
  instructionSnapshot: OrderInstructionSnapshot
  totalAmount: number
  currency: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  workStatus: WorkStatus
  shippingStatus: ShippingStatus
  shippingPaymentStatus: ShippingPaymentStatus
  shippingAmount: number | null
  pipelineStatus: PipelineStatus
  accessTokenHash: string
  lastReviewNote: string | null
  deliveryExpiresAt: string | null
  estimatedCompletionAt: string | null
  createdAt: string
  updatedAt: string
  // Konsultasi: penawaran harga dari admin
  offerAmount: number | null
  offerStatus: 'pending' | 'approved' | 'rejected'
  customerApprovedAt: string | null
}

export interface OrderDetail {
  orderId: string
  orderKind: OrderKind
  intakeSnapshot: Record<string, unknown>
  estimateSnapshot: Record<string, unknown> | null
  workConfig: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export type PaymentProofKind = 'product' | 'shipping'

export type PaymentProofStatus = 'submitted' | 'approved' | 'rejected'

export interface PaymentProof {
  id: string
  orderId: string
  kind: PaymentProofKind
  storagePath: string
  fileName: string
  contentType: string
  sizeBytes: number
  status: PaymentProofStatus
  reviewNote: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  amount: number | null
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
  | 'shipping_quote'
  | 'preview_sent'
  | 'proof_sent'
  | 'invitation_link'
  | 'request_created'
  | 'quotation_sent'
  | 'request_rejected'

export interface OutboxMessage {
  id: string
  orderId: string
  channel: OutboxChannel
  recipient: string
  template: OutboxTemplate
  payload: Record<string, unknown>
  status: OutboxStatus
  attempts: number
  lastError: string | null
  sentAt: string | null
  createdAt: string
  updatedAt: string
}

export interface OrderEvent {
  id: string
  orderId: string
  actorId: string | null
  change: string
  note: string | null
  createdAt: string
}

export interface OrderFile {
  id: string
  orderId: string
  kind: 'photo' | 'reference' | 'proof' | 'result' | 'document' | 'mockup' | 'video' | 'other'
  storagePath: string
  fileName: string
  contentType: string
  sizeBytes: number | null
  uploadedBy: string | null
  isCustomerUpload: boolean
  createdAt: string
}

export interface CreateGenericOrderInput {
  productId: string
  planId: string
  orderKind: OrderKind
  paymentMethod: PaymentMethod
  customerName: string
  customerEmail: string | null
  customerWhatsapp: string
  intakeData: Record<string, unknown>
  estimate?: Record<string, unknown> | null
}

export interface CreatedGenericOrderResult {
  order: GenericOrder
  accessToken: string
}

export interface CustomerOrderView {
  order: {
    orderCode: string
    kind: OrderKind
    product: GenericProductSnapshot
    customerName: string
    customerEmail: string | null
    customerWhatsApp: string
    paymentMethod: PaymentMethod
    instruction: OrderInstructionSnapshot
    totalAmount: number
    currency: string
    status: OrderStatus
    paymentStatus: PaymentStatus
    workStatus: WorkStatus
    fulfillmentStatus: FulfillmentStatus
    shippingStatus: ShippingStatus
    shippingPaymentStatus: ShippingPaymentStatus
    shippingAmount: number | null
    estimatedCompletionAt: string | null
    deliveryExpiresAt: string | null
    lastReviewNote: string | null
    createdAt: string
    // Konsultasi: penawaran harga dari admin
    offerAmount: number | null
    offerStatus: 'pending' | 'approved' | 'rejected'
    customerApprovedAt: string | null
  }
  detail: OrderDetail
  paymentProofs: PaymentProof[]
  events: Array<{ change: string; note: string | null; createdAt: string }>
  files: OrderFile[]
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

export function isOrderKind(value: unknown): value is OrderKind {
  return typeof value === 'string' && value in ORDER_KIND_LABELS
}
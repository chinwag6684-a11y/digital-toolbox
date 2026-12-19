import type { PaymentMethod } from './orders'

/**
 * Domain order Undangan (kategori undangan-desain): dua jenis — digital dan
 * desain+cetak. Pembayaran produk lunas penuh (D-27); ongkir adalah tagihan
 * terpisah yang dikonfirmasi admin dan disetujui/dibayar pelanggan sebelum
 * produksi. Status tetap terpisah (D-28): status order, pembayaran produk,
 * pembayaran ongkir, pengerjaan desain, produksi vendor, dan pengiriman.
 */

export type InvitationKind = 'digital' | 'print'
export type InvitationEventType = 'pernikahan' | 'ulang_tahun' | 'lainnya'

export const EVENT_TYPE_LABELS: Record<InvitationEventType, string> = {
  pernikahan: 'Pernikahan',
  ulang_tahun: 'Ulang tahun',
  lainnya: 'Acara lainnya',
}

export type InvitationWorkStatus =
  | 'waiting_payment'
  | 'designing'
  | 'preview_review'
  | 'revision'
  | 'revision_charge_pending'
  | 'final_approved'
  | 'in_production'
  | 'quality_check'
  | 'handoff'
  | 'done'

export type InvitationProductionStatus = 'none' | 'queued' | 'in_production' | 'completed' | 'issue'
export type InvitationShippingStatus =
  | 'none'
  | 'awaiting_quote'
  | 'awaiting_customer_approval'
  | 'awaiting_shipping_payment'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'on_hold'

export type ShippingPaymentStatus =
  | 'not_applicable'
  | 'pending_quote'
  | 'quoted'
  | 'approved_by_customer'
  | 'proof_submitted'
  | 'verified'
  | 'rejected'

export const SHIPPING_PAYMENT_LABELS: Record<ShippingPaymentStatus, string> = {
  not_applicable: 'Tidak berlaku (digital)',
  pending_quote: 'Menunggu konfirmasi ongkir dari admin',
  quoted: 'Ongkir terkonfirmasi admin, menunggu persetujuan Anda',
  approved_by_customer: 'Ongkir disetujui, menunggu pembayaran ongkir',
  proof_submitted: 'Bukti ongkir terkirim, menunggu verifikasi',
  verified: 'Ongkir terverifikasi',
  rejected: 'Bukti ongkir ditolak',
}

/** Opsi desain: bahan/ukuran/finishing/bentuk (cetak). Selisih per pieces. */
export interface InvitationDesignOption {
  id: string
  designId: string
  group: 'bahan' | 'ukuran' | 'finishing' | 'bentuk'
  label: string
  priceDeltaPerPiece: number
  isActive: boolean
}

export interface InvitationPricingTier {
  id: string
  designId: string
  minQty: number
  maxQty: number | null
  pricePerPiece: number
}

/** SLA vendor per rentang kuantitas (data konfigurasi admin/pemilik). */
export interface VendorSla {
  id: string
  designId: string
  minQty: number
  maxQty: number | null
  productionWorkdays: number
  capacityQty: number | null
  bufferDays: number
  cutoffHour: number | null
  closedWeekdays: number[]
  holidays: string[]
  transitDays: number | null
  verifiedAt: string | null
  validUntil: string | null
}

export interface InvitationDesign {
  id: string
  productId: string
  kind: InvitationKind
  name: string
  templateKey: string
  shapeLabel: string | null
  packageLabel: string
  revisionLimit: number
  extraRevisionPrice: number | null
  designWorkdays: number | null
  requiresPhoto: boolean
  requiresRsvpContact: boolean
  /** Harga lunas untuk desain digital; null untuk cetak (harga dari tier). */
  priceAmount: number | null
  minQty: number | null
  orderMultiple: number | null
  isPublished: boolean
  /** Teks preview statis (demo) — bukan foto asli. */
  previewNote: string | null
}

export interface InvitationFormAnswers {
  eventType: InvitationEventType
  listedName: string
  eventDateText: string
  eventTimeText: string
  locationText: string
  mapsUrl: string | null
  invitationText: string | null
  additionalInfo: string | null
  rsvpContact: string | null
  photoNote: string | null
  photoFileName: string | null
}

export interface InvitationRecipient {
  recipientName: string
  addressLine: string
  city: string
  province: string
  postalCode: string
  contactPhone: string
}

export interface InvitationEstimate {
  previewReadyDate: string | null
  productionReadyDate: string | null
  shipDate: string | null
  arrivalFrom: string | null
  arrivalTo: string | null
  productionComplete: boolean
  transitComplete: boolean
  reasons: string[]
  assumptions: string[]
}

export interface InvitationQuote {
  kind: InvitationKind
  designId: string
  designName: string
  quantity: number
  unitPrice: number
  totalAmount: number
  currency: string
  selectedOptions: Array<{ optionId: string; group: string; label: string; priceDeltaPerPiece: number }>
  estimate: InvitationEstimate
}

export interface CreateInvitationOrderInput {
  productId: string
  designId: string
  paymentMethod: PaymentMethod
  customerName: string
  customerWhatsapp: string
  customerEmail?: string | null
  quantity: number | null
  optionIds: string[]
  answers: InvitationFormAnswers
  recipient: InvitationRecipient | null
  website?: string
}

export interface ShippingQuote {
  id: string
  orderId: string
  amount: number
  courierLabel: string | null
  estimatedTransitDays: number | null
  adminNote: string | null
  status: 'pending_customer' | 'approved' | 'paid' | 'rejected'
  createdAt: string
}

export type PreviewKind = 'preview' | 'proof'
export type PreviewStatus = 'draft' | 'sent' | 'approved' | 'changes_requested' | 'superseded'

export interface OrderPreview {
  id: string
  orderId: string
  kind: PreviewKind
  version: number
  /** Path berkas privat (Supabase) / nama berkas (demo). Untuk digital: kunci render. */
  storagePath: string
  status: PreviewStatus
  adminNote: string | null
  customerNote: string | null
  revisionChargeAmount: number | null
  revisionChargeApproved: boolean
  sentAt: string | null
  respondedAt: string | null
  createdAt: string
}

export interface InvitationOrderDetail {
  orderId: string
  kind: InvitationKind
  designId: string
  designSnapshot: {
    name: string
    templateKey: string
    revisionLimit: number
    extraRevisionPrice: number | null
  }
  eventType: InvitationEventType
  quantity: number | null
  selectedOptions: InvitationQuote['selectedOptions']
  answers: InvitationFormAnswers
  recipient: InvitationRecipient | null
  estimateSnapshot: InvitationEstimate
  revisionsUsed: number
}

export interface InvitationCustomerView {
  orderCode: string
  kind: InvitationKind
  productName: string
  designName: string
  totalAmount: number
  currency: string
  paymentMethod: PaymentMethod
  status: string
  paymentStatus: string
  shippingPaymentStatus: ShippingPaymentStatus
  shippingAmount: number | null
  workStatus: InvitationWorkStatus
  productionStatus: InvitationProductionStatus
  shippingStatus: InvitationShippingStatus
  lastReviewNote: string | null
  estimate: InvitationEstimate
  previews: OrderPreview[]
  shippingQuote: ShippingQuote | null
  /** Slug publik undangan digital; hanya ada setelah diterbitkan admin. */
  publicSlug: string | null
  publicUrl: string | null
  courierLabel: string | null
  trackingNumber: string | null
  createdAt: string
}

/** Konten publik undangan digital — hanya data acara untuk tamu, tanpa PII pemesan. */
export interface PublicInvitationContent {
  slug: string
  templateKey: string
  eventType: InvitationEventType
  listedName: string
  eventDateText: string
  eventTimeText: string
  locationText: string
  mapsUrl: string | null
  invitationText: string | null
  additionalInfo: string | null
  rsvpContact: string | null
}

import { PRODUCTS, type Product } from '../data/products'
import { DEMO_ADMIN_USER } from '../lib/demoAdmin'
import {
  EMAIL_RE,
  WHATSAPP_RE,
  isPaymentMethod,
  type OutboxMessage,
  type PaymentMethod,
} from '../lib/orders/orders'
import {
  computeInvitationEstimate,
  type EstimateInput,
} from '../lib/orders/estimates'
import type {
  CreateInvitationOrderInput,
  InvitationCustomerView,
  InvitationDesign,
  InvitationDesignOption,
  InvitationKind,
  InvitationOrderDetail,
  InvitationPricingTier,
  InvitationQuote,
  InvitationShippingStatus,
  InvitationWorkStatus,
  OrderPreview,
  PreviewKind,
  PublicInvitationContent,
  ShippingPaymentStatus,
  ShippingQuote,
  VendorSla,
} from '../lib/orders/invitations'
import {
  OrderValidationError,
  hashTokenDemo,
  listActiveInstructions,
} from './orderStore'
import { formatOrderCode, getCategoryOrderCode } from '../lib/orders/orderCodes'

export { OrderValidationError } from './orderStore'

import { isPipelineStatus, type PipelineStatus } from '../lib/orders/pipeline'

/**
 * Store order Undangan DEMO (MSW). Meniru tabel invitation_* + orders +
 * payment_proofs(kind) + order_previews + shipping_quotes + outbox pada
 * migration 0017/0018. Semua harga, tier, dan estimasi dihitung di sini
 * (server-side demo); data seed ditandai sebagai konfigurasi demo dan
 * dapat diubah admin pada halaman admin undangan.
 */

export interface InvitationProofRecord {
  id: string
  orderId: string
  kind: 'product' | 'shipping'
  shippingQuoteId: string | null
  fileName: string
  contentType: string
  sizeBytes: number
  storagePath: string
  status: 'submitted' | 'approved' | 'rejected'
  reviewNote: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  createdAt: string
}

export interface InvitationOrderRecord {
  id: string
  orderCode: string
  productId: string
  productName: string
  customerName: string
  customerEmail: string | null
  customerWhatsapp: string
  paymentMethod: PaymentMethod
  instructionSnapshot: {
    method: PaymentMethod
    accountLabel: string
    accountDetail: string
    instructions: string
  }
  totalAmount: number
  currency: string
  accessTokenHash: string
  status: 'pending' | 'review' | 'paid' | 'processing' | 'shipping' | 'completed' | 'cancelled'
  paymentStatus: 'unpaid' | 'proof_submitted' | 'verified' | 'rejected'
  shippingPaymentStatus: ShippingPaymentStatus
  shippingAmount: number | null
  workStatus: InvitationWorkStatus
  productionStatus: 'none' | 'queued' | 'in_production' | 'completed' | 'issue'
  shippingStatus: InvitationShippingStatus
  fulfillmentStatus: 'pending' | 'processing' | 'sent' | 'failed'
  /** Pipeline penjualan (terpisah dari D-28; migration 0020). */
  pipelineStatus: PipelineStatus
  lastReviewNote: string | null
  detail: InvitationOrderDetail
  estimate: InvitationQuote['estimate']
  proofs: InvitationProofRecord[]
  previews: OrderPreview[]
  shippingQuote: ShippingQuote | null
  publication: { slug: string; content: PublicInvitationContent } | null
  production: { vendorLabel: string | null; note: string | null } | null
  shipment: { courierLabel: string; trackingNumber: string; etaDate: string | null } | null
  outbox: OutboxMessage[]
  events: Array<{ id: string; actorId: string | null; change: string; note: string | null; createdAt: string }>
  createdAt: string
  updatedAt: string
}

interface Store {
  designs: InvitationDesign[]
  options: InvitationDesignOption[]
  tiers: InvitationPricingTier[]
  slas: VendorSla[]
  orders: InvitationOrderRecord[]
  /** Urutan nomor order per kode kategori (D-35). */
  codeCounters: Record<string, number>
}

function newId(prefix: string): string {
  const randomUUID = globalThis.crypto?.randomUUID
  if (typeof randomUUID === 'function') return `${prefix}-${randomUUID.call(globalThis.crypto)}`
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function makeOrderCode(category: string, counters: Record<string, number>): string {
  const code = getCategoryOrderCode(category)
  const next = (counters[code] ?? 0) + 1
  counters[code] = next
  return formatOrderCode(category, next)
}

function makeAccessToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function seedStore(): Store {
  const now = new Date().toISOString()
  const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  const designs: InvitationDesign[] = [
    {
      id: 'demo-design-digital-1',
      productId: 'undangan-1',
      kind: 'digital',
      name: 'Elegan Klasik (Demo)',
      templateKey: 'elegan-klasik',
      shapeLabel: null,
      packageLabel: 'Halaman web + RSVP + panduan bagikan (demo)',
      priceAmount: 150000,
      revisionLimit: 2,
      extraRevisionPrice: 50000,
      designWorkdays: 3,
      requiresPhoto: true,
      requiresRsvpContact: false,
      minQty: null,
      orderMultiple: null,
      isPublished: true,
      previewNote: 'Konfigurasi demo MSW — bukan katalog produksi.',
    },
    {
      id: 'demo-design-print-1',
      productId: 'undangan-2',
      kind: 'print',
      name: 'Premium A6 (Demo)',
      templateKey: 'premium-a6',
      shapeLabel: 'Persegi A6',
      packageLabel: 'Desain + amplop + stiker (demo)',
      priceAmount: null,
      revisionLimit: 3,
      extraRevisionPrice: 75000,
      designWorkdays: 4,
      requiresPhoto: false,
      requiresRsvpContact: false,
      minQty: 100,
      orderMultiple: 50,
      isPublished: true,
      previewNote: 'Konfigurasi demo MSW — harga/SLA contoh, wajib diganti data pemilik.',
    },
  ]
  const options: InvitationDesignOption[] = [
    { id: 'demo-opt-bahan-1', designId: 'demo-design-print-1', group: 'bahan', label: 'Art Carton 260gsm', priceDeltaPerPiece: 0, isActive: true },
    { id: 'demo-opt-bahan-2', designId: 'demo-design-print-1', group: 'bahan', label: 'Art Carton 310gsm', priceDeltaPerPiece: 500, isActive: true },
    { id: 'demo-opt-ukuran-1', designId: 'demo-design-print-1', group: 'ukuran', label: 'A6 (105x148mm)', priceDeltaPerPiece: 0, isActive: true },
    { id: 'demo-opt-ukuran-2', designId: 'demo-design-print-1', group: 'ukuran', label: '5x7 inch', priceDeltaPerPiece: 800, isActive: true },
    { id: 'demo-opt-finishing-1', designId: 'demo-design-print-1', group: 'finishing', label: 'Doft', priceDeltaPerPiece: 300, isActive: true },
    { id: 'demo-opt-finishing-2', designId: 'demo-design-print-1', group: 'finishing', label: 'UV Spot', priceDeltaPerPiece: 400, isActive: true },
    { id: 'demo-opt-finishing-3', designId: 'demo-design-print-1', group: 'finishing', label: 'Foil', priceDeltaPerPiece: 900, isActive: true },
  ]
  const tiers: InvitationPricingTier[] = [
    { id: 'demo-tier-1', designId: 'demo-design-print-1', minQty: 100, maxQty: 299, pricePerPiece: 3000 },
    { id: 'demo-tier-2', designId: 'demo-design-print-1', minQty: 300, maxQty: 999, pricePerPiece: 2700 },
    { id: 'demo-tier-3', designId: 'demo-design-print-1', minQty: 1000, maxQty: null, pricePerPiece: 2400 },
  ]
  const slas: VendorSla[] = [
    {
      id: 'demo-sla-1',
      designId: 'demo-design-print-1',
      minQty: 100,
      maxQty: 999,
      productionWorkdays: 5,
      capacityQty: 1000,
      bufferDays: 1,
      cutoffHour: 15,
      closedWeekdays: [7],
      holidays: [],
      transitDays: 2,
      verifiedAt: now,
      validUntil,
    },
  ]
  return { designs, options, tiers, slas, orders: [], codeCounters: {} }
}

let store: Store = seedStore()

export function resetInvitationMockStore(): void {
  store = seedStore()
}

function touch(order: InvitationOrderRecord): void {
  order.updatedAt = new Date().toISOString()
}

function addEvent(order: InvitationOrderRecord, actorId: string | null, change: string, note: string | null): void {
  order.events.push({
    id: newId('invevent'),
    actorId,
    change,
    note,
    createdAt: new Date().toISOString(),
  })
}

function enqueue(
  order: InvitationOrderRecord,
  channel: 'email' | 'whatsapp',
  template: OutboxMessage['template'] | 'shipping_quote' | 'preview_sent' | 'proof_sent' | 'invitation_link',
  payload: Record<string, unknown>,
): void {
  const now = new Date().toISOString()
  order.outbox.push({
    id: newId('invoutbox'),
    orderId: order.id,
    channel,
    recipient:
      channel === 'email'
        ? (order.customerEmail ?? '')
        : order.customerWhatsapp,
    template: template as OutboxMessage['template'],
    payload: { provider: 'demo-msw', ...payload },
    status: 'pending',
    attempts: 0,
    lastError: null,
    sentAt: null,
    createdAt: now,
    updatedAt: now,
  })
}

function markDemoSent(order: InvitationOrderRecord, templates: string[]): void {
  const now = new Date().toISOString()
  for (const message of order.outbox) {
    if (!templates.includes(message.template) || message.status === 'sent') continue
    message.status = 'sent'
    message.attempts += 1
    message.sentAt = now
    message.updatedAt = now
  }
}

// ---------------------------------------------------------------------------
// Katalog desain
// ---------------------------------------------------------------------------

export function listPublishedDesigns(productId?: string): InvitationDesign[] {
  return store.designs
    .filter((d) => d.isPublished && (!productId || d.productId === productId))
    .map((d) => ({ ...d }))
}

export function listAllDesigns(): InvitationDesign[] {
  return store.designs.map((d) => ({ ...d }))
}

export function listDesignOptions(designId: string, activeOnly = false): InvitationDesignOption[] {
  return store.options
    .filter((o) => o.designId === designId && (!activeOnly || o.isActive))
    .map((o) => ({ ...o }))
}

export function listDesignTiers(designId: string): InvitationPricingTier[] {
  return store.tiers.filter((t) => t.designId === designId).map((t) => ({ ...t }))
}

export function listDesignSlas(designId: string): VendorSla[] {
  return store.slas.filter((s) => s.designId === designId).map((s) => ({ ...s }))
}

export function upsertDesign(input: InvitationDesign): InvitationDesign {
  const index = store.designs.findIndex((d) => d.id === input.id)
  if (index >= 0) store.designs[index] = { ...input }
  else store.designs.push({ ...input })
  return { ...input }
}

export function upsertDesignOption(input: InvitationDesignOption): InvitationDesignOption {
  const index = store.options.findIndex((o) => o.id === input.id)
  if (index >= 0) store.options[index] = { ...input }
  else store.options.push({ ...input })
  return { ...input }
}

export function upsertPricingTier(input: InvitationPricingTier): InvitationPricingTier {
  const index = store.tiers.findIndex((t) => t.id === input.id)
  if (index >= 0) store.tiers[index] = { ...input }
  else store.tiers.push({ ...input })
  return { ...input }
}

export function upsertVendorSla(input: VendorSla): VendorSla {
  const index = store.slas.findIndex((s) => s.id === input.id)
  if (index >= 0) store.slas[index] = { ...input }
  else store.slas.push({ ...input })
  return { ...input }
}

// ---------------------------------------------------------------------------
// Quote & pembuatan order (validasi + harga server-side)
// ---------------------------------------------------------------------------

function findTier(designId: string, quantity: number): InvitationPricingTier | null {
  return (
    store.tiers.find(
      (t) => t.designId === designId && quantity >= t.minQty && (t.maxQty === null || quantity <= t.maxQty),
    ) ?? null
  )
}

function findSla(designId: string, quantity: number | null): VendorSla | null {
  if (quantity === null) return null
  return (
    store.slas.find(
      (s) => s.designId === designId && quantity >= s.minQty && (s.maxQty === null || quantity <= s.maxQty),
    ) ?? null
  )
}

export interface QuoteInput {
  productId: string
  designId: string
  quantity: number | null
  optionIds: string[]
}

export function quoteInvitation(input: QuoteInput): InvitationQuote {
  const fields: Record<string, string[]> = {}
  const add = (k: string, m: string) => {
    fields[k] = [...(fields[k] ?? []), m]
  }
  const product = PRODUCTS.find((p) => p.id === input.productId)
  const design = store.designs.find((d) => d.id === input.designId)
  if (!product || !product.isActive || product.category !== 'undangan-desain') {
    add('productId', 'Produk tidak ditemukan atau tidak lagi tersedia.')
  }
  if (!design || !design.isPublished || (product && design.productId !== product.id)) {
    add('designId', 'Desain tidak ditemukan untuk produk ini.')
  }
  if (Object.keys(fields).length > 0) throw new OrderValidationError(fields)
  if (!product || !design) throw new OrderValidationError({ designId: ['Desain tidak ditemukan.'] })

  const kind: InvitationKind = design.kind
  const quantity = kind === 'print' ? (input.quantity ?? 0) : 1

  if (kind === 'print') {
    if (!Number.isInteger(quantity) || quantity <= 0) add('quantity', 'Jumlah pieces wajib bilangan bulat positif.')
    else {
      if (design.minQty !== null && quantity < design.minQty) {
        add('quantity', `Jumlah minimal ${design.minQty} pieces.`)
      }
      if (design.orderMultiple !== null && design.orderMultiple > 0 && quantity % design.orderMultiple !== 0) {
        add('quantity', `Jumlah harus kelipatan ${design.orderMultiple}.`)
      }
    }
  }

  const selected: InvitationDesignOption[] = []
  if (kind === 'print') {
    const activeOptions = store.options.filter((o) => o.designId === design.id && o.isActive)
    for (const optionId of input.optionIds) {
      const option = activeOptions.find((o) => o.id === optionId)
      if (!option) add('optionIds', 'Opsi terpilih tidak dimiliki desain ini.')
      else selected.push(option)
    }
    const groups = new Set(activeOptions.map((o) => o.group))
    for (const group of groups) {
      const count = selected.filter((o) => o.group === group).length
      if (count !== 1) add('optionIds', `Pilih tepat satu opsi untuk ${group}.`)
    }
  }

  if (Object.keys(fields).length > 0) throw new OrderValidationError(fields)

  let unitPrice = 0
  let tierMatched = true
  if (kind === 'digital') {
    unitPrice = design.priceAmount ?? product.price
  } else {
    const tier = findTier(design.id, quantity)
    if (!tier) {
      throw new OrderValidationError({
        quantity: ['Jumlah berada di luar tier harga yang terkonfigurasi. Hubungi admin untuk penawaran.'],
      })
    }
    tierMatched = true
    unitPrice = tier.pricePerPiece + selected.reduce((sum, o) => sum + o.priceDeltaPerPiece, 0)
  }

  const sla = kind === 'print' ? findSla(design.id, quantity) : null
  const estimateInput: EstimateInput = {
    now: new Date(),
    kind,
    designWorkdays: design.designWorkdays,
    sla,
    quantity: kind === 'print' ? quantity : null,
    tierMatched,
  }
  const estimate = computeInvitationEstimate(estimateInput)

  return {
    kind,
    designId: design.id,
    designName: design.name,
    quantity: kind === 'print' ? quantity : 1,
    unitPrice,
    totalAmount: unitPrice * (kind === 'print' ? quantity : 1),
    currency: 'IDR',
    selectedOptions: selected.map((o) => ({
      optionId: o.id,
      group: o.group,
      label: o.label,
      priceDeltaPerPiece: o.priceDeltaPerPiece,
    })),
    estimate,
  }
}

export function validateInvitationOrderInput(input: CreateInvitationOrderInput): Record<string, string[]> {
  const fields: Record<string, string[]> = {}
  const add = (k: string, m: string) => {
    fields[k] = [...(fields[k] ?? []), m]
  }
  if (!input.customerName.trim()) add('customerName', 'Nama pemesan wajib diisi.')
  else if (input.customerName.trim().length > 100) add('customerName', 'Nama terlalu panjang (maksimal 100 karakter).')
  const whatsapp = input.customerWhatsapp.trim()
  if (!whatsapp) add('customerWhatsapp', 'Nomor WhatsApp wajib diisi sebagai kontak utama.')
  else if (!WHATSAPP_RE.test(whatsapp)) add('customerWhatsapp', 'Nomor WhatsApp belum benar.')
  const email = (input.customerEmail ?? '').trim()
  if (email && (email.length > 254 || !EMAIL_RE.test(email))) add('customerEmail', 'Format email belum benar.')
  if (!isPaymentMethod(input.paymentMethod)) add('paymentMethod', 'Metode pembayaran belum dipilih.')
  const a = input.answers
  if (!['pernikahan', 'ulang_tahun', 'lainnya'].includes(a.eventType)) add('answers.eventType', 'Pilih jenis acara.')
  if (!a.listedName.trim()) add('answers.listedName', 'Nama yang dicantumkan wajib diisi.')
  if (!a.eventDateText.trim()) add('answers.eventDateText', 'Tanggal acara wajib diisi.')
  if (!a.eventTimeText.trim()) add('answers.eventTimeText', 'Waktu acara wajib diisi.')
  if (!a.locationText.trim()) add('answers.locationText', 'Lokasi atau tautan Maps wajib diisi.')
  return fields
}

export function createInvitationOrder(
  input: CreateInvitationOrderInput,
): { order: InvitationOrderRecord; accessToken: string } {
  const fields = validateInvitationOrderInput(input)
  if (Object.keys(fields).length > 0) throw new OrderValidationError(fields)

  const quote = quoteInvitation({
    productId: input.productId,
    designId: input.designId,
    quantity: input.quantity,
    optionIds: input.optionIds,
  })
  const design = store.designs.find((d) => d.id === input.designId) as InvitationDesign
  const product = PRODUCTS.find((p) => p.id === input.productId) as Product

  if (quote.kind === 'print') {
    const r = input.recipient
    const recipientFields: Record<string, string[]> = {}
    const need = (value: string | undefined, key: string, label: string) => {
      if (!value?.trim()) recipientFields[key] = [`${label} wajib diisi.`]
    }
    need(r?.recipientName, 'recipient.recipientName', 'Nama penerima')
    need(r?.addressLine, 'recipient.addressLine', 'Alamat lengkap')
    need(r?.city, 'recipient.city', 'Kota/kabupaten')
    need(r?.province, 'recipient.province', 'Provinsi')
    need(r?.postalCode, 'recipient.postalCode', 'Kode pos')
    need(r?.contactPhone, 'recipient.contactPhone', 'Kontak pengiriman')
    if (Object.keys(recipientFields).length > 0) throw new OrderValidationError(recipientFields)
  }

  const instruction = listActiveInstructions().find((i) => i.method === input.paymentMethod)
  if (!instruction) {
    throw new OrderValidationError({
      paymentMethod: ['Instruksi pembayaran untuk metode ini belum dikonfigurasi admin.'],
    })
  }

  const accessToken = makeAccessToken()
  const now = new Date().toISOString()
  const order: InvitationOrderRecord = {
    id: newId('invitationorder'),
    orderCode: makeOrderCode('undangan-desain', store.codeCounters),
    productId: product.id,
    productName: product.name,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail?.trim() ? input.customerEmail.trim().toLowerCase() : null,
    customerWhatsapp: input.customerWhatsapp.trim(),
    paymentMethod: input.paymentMethod,
    instructionSnapshot: {
      method: instruction.method,
      accountLabel: instruction.accountLabel,
      accountDetail: instruction.accountDetail,
      instructions: instruction.instructions,
    },
    totalAmount: quote.totalAmount,
    currency: 'IDR',
    accessTokenHash: hashTokenDemo(accessToken),
    status: 'pending',
    paymentStatus: 'unpaid',
    shippingPaymentStatus: quote.kind === 'print' ? 'pending_quote' : 'not_applicable',
    shippingAmount: null,
    workStatus: 'waiting_payment',
    productionStatus: 'none',
    shippingStatus: quote.kind === 'print' ? 'awaiting_quote' : 'none',
    fulfillmentStatus: 'pending',
    pipelineStatus: 'new',
    lastReviewNote: null,
    detail: {
      orderId: '',
      kind: quote.kind,
      designId: design.id,
      designSnapshot: {
        name: design.name,
        templateKey: design.templateKey,
        revisionLimit: design.revisionLimit,
        extraRevisionPrice: design.extraRevisionPrice,
      },
      eventType: input.answers.eventType,
      quantity: quote.kind === 'print' ? quote.quantity : null,
      selectedOptions: quote.selectedOptions,
      answers: input.answers,
      recipient: quote.kind === 'print' ? input.recipient : null,
      estimateSnapshot: quote.estimate,
      revisionsUsed: 0,
    },
    estimate: quote.estimate,
    proofs: [],
    previews: [],
    shippingQuote: null,
    publication: null,
    production: null,
    shipment: null,
    outbox: [],
    events: [],
    createdAt: now,
    updatedAt: now,
  }
  order.detail.orderId = order.id
  store.orders.push(order)
  addEvent(order, null, 'order:created', null)
  enqueue(order, 'whatsapp', 'order_created', { orderCode: order.orderCode })
  if (order.customerEmail) enqueue(order, 'email', 'order_created', { orderCode: order.orderCode })
  markDemoSent(order, ['order_created'])
  return { order: cloneOrder(order), accessToken }
}

function cloneOrder(order: InvitationOrderRecord): InvitationOrderRecord {
  return JSON.parse(JSON.stringify(order)) as InvitationOrderRecord
}

function findByCode(orderCode: string): InvitationOrderRecord | null {
  return store.orders.find((o) => o.orderCode === orderCode) ?? null
}

function verifyToken(order: InvitationOrderRecord, token: string): boolean {
  return order.accessTokenHash === hashTokenDemo(token)
}

export type ProofResult = InvitationProofRecord | 'not_found' | 'forbidden' | 'conflict'

export function submitInvitationProof(
  orderCode: string,
  accessToken: string,
  kind: 'product' | 'shipping',
  file: { fileName: string; contentType: string; sizeBytes: number },
): ProofResult {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyToken(order, accessToken)) return 'forbidden'

  if (kind === 'product') {
    if (order.paymentStatus === 'verified' || order.status === 'cancelled' || order.status === 'completed') {
      return 'conflict'
    }
    if (order.proofs.some((p) => p.kind === 'product' && p.status === 'submitted')) return 'conflict'
  } else {
    if (!order.shippingQuote || order.shippingPaymentStatus !== 'approved_by_customer') return 'conflict'
    if (order.proofs.some((p) => p.kind === 'shipping' && p.status === 'submitted')) return 'conflict'
  }

  const proof: InvitationProofRecord = {
    id: newId('invproof'),
    orderId: order.id,
    kind,
    shippingQuoteId: kind === 'shipping' ? order.shippingQuote?.id ?? null : null,
    fileName: file.fileName,
    contentType: file.contentType,
    sizeBytes: file.sizeBytes,
    storagePath: `${order.id}/${file.fileName}`,
    status: 'submitted',
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date().toISOString(),
  }
  order.proofs.push(proof)
  if (kind === 'product') {
    order.paymentStatus = 'proof_submitted'
    order.status = 'review'
    order.lastReviewNote = null
    addEvent(order, null, 'payment:unpaid->proof_submitted', null)
  } else {
    order.shippingPaymentStatus = 'proof_submitted'
    addEvent(order, null, 'shipping_payment:approved_by_customer->proof_submitted', null)
  }
  touch(order)
  return { ...proof }
}

export type ReviewResult = InvitationOrderRecord | 'not_found' | 'note_required' | 'not_submitted'

function recomputeEstimateAtVerification(order: InvitationOrderRecord): void {
  const design = store.designs.find((d) => d.id === order.detail.designId)
  const sla = order.detail.kind === 'print' ? findSla(order.detail.designId, order.detail.quantity) : null
  order.estimate = computeInvitationEstimate({
    now: new Date(),
    kind: order.detail.kind,
    designWorkdays: design?.designWorkdays ?? null,
    sla,
    quantity: order.detail.quantity,
    tierMatched: order.detail.kind === 'digital' ? true : findTier(order.detail.designId, order.detail.quantity ?? 0) !== null,
  })
  order.detail.estimateSnapshot = order.estimate
}

export function reviewInvitationProductProof(
  proofId: string,
  decision: 'approve' | 'reject',
  note: string | null,
  actorId: string,
): ReviewResult {
  const order = store.orders.find((o) => o.proofs.some((p) => p.id === proofId))
  if (!order) return 'not_found'
  const proof = order.proofs.find((p) => p.id === proofId)
  if (!proof || proof.status !== 'submitted') return 'not_submitted'
  if (decision === 'reject' && !note?.trim()) return 'note_required'

  proof.reviewNote = note?.trim() || null
  proof.reviewedBy = actorId
  proof.reviewedAt = new Date().toISOString()

  if (decision === 'reject') {
    proof.status = 'rejected'
    order.paymentStatus = 'rejected'
    order.status = 'pending'
    order.lastReviewNote = proof.reviewNote
    addEvent(order, actorId, 'payment:proof_submitted->rejected', proof.reviewNote)
    enqueue(order, 'whatsapp', 'payment_rejected', { orderCode: order.orderCode, reviewNote: proof.reviewNote })
    if (order.customerEmail) enqueue(order, 'email', 'payment_rejected', { orderCode: order.orderCode, reviewNote: proof.reviewNote })
  } else {
    proof.status = 'approved'
    order.paymentStatus = 'verified'
    order.status = 'paid'
    order.lastReviewNote = null
    recomputeEstimateAtVerification(order)
    if (order.detail.kind === 'digital') {
      order.workStatus = 'designing'
    } else {
      order.shippingPaymentStatus = 'pending_quote'
      order.shippingStatus = 'awaiting_quote'
    }
    addEvent(order, actorId, 'payment:proof_submitted->verified', proof.reviewNote)
  }
  touch(order)
  markDemoSent(order, ['payment_rejected'])
  return cloneOrder(order)
}

export function setShippingQuote(
  orderId: string,
  input: { amount: number; courierLabel: string | null; estimatedTransitDays: number | null; adminNote: string | null },
  actorId: string,
): InvitationOrderRecord | 'not_found' | 'not_print' | 'not_verified' {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return 'not_found'
  if (order.detail.kind !== 'print') return 'not_print'
  if (order.paymentStatus !== 'verified') return 'not_verified'

  order.shippingQuote = {
    id: newId('shipquote'),
    orderId: order.id,
    amount: input.amount,
    courierLabel: input.courierLabel,
    estimatedTransitDays: input.estimatedTransitDays,
    adminNote: input.adminNote,
    status: 'pending_customer',
    createdAt: new Date().toISOString(),
  }
  order.shippingAmount = input.amount
  order.shippingPaymentStatus = 'quoted'
  order.shippingStatus = 'awaiting_customer_approval'
  addEvent(order, actorId, 'shipping_quote:set', `Rp${input.amount}`)
  enqueue(order, 'whatsapp', 'shipping_quote' as never, { orderCode: order.orderCode, amount: input.amount })
  if (order.customerEmail) {
    enqueue(order, 'email', 'shipping_quote' as never, { orderCode: order.orderCode, amount: input.amount })
  }
  touch(order)
  markDemoSent(order, ['shipping_quote'])
  return cloneOrder(order)
}

export function approveShippingQuote(
  orderCode: string,
  accessToken: string,
): InvitationOrderRecord | 'not_found' | 'forbidden' | 'conflict' {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyToken(order, accessToken)) return 'forbidden'
  if (!order.shippingQuote || order.shippingPaymentStatus !== 'quoted') return 'conflict'
  order.shippingQuote.status = 'approved'
  order.shippingPaymentStatus = 'approved_by_customer'
  order.shippingStatus = 'awaiting_shipping_payment'
  addEvent(order, null, 'shipping_quote:customer_approved', null)
  touch(order)
  return cloneOrder(order)
}

export function reviewInvitationShippingProof(
  proofId: string,
  decision: 'approve' | 'reject',
  note: string | null,
  actorId: string,
): ReviewResult {
  const order = store.orders.find((o) => o.proofs.some((p) => p.id === proofId))
  if (!order) return 'not_found'
  const proof = order.proofs.find((p) => p.id === proofId)
  if (!proof || proof.status !== 'submitted') return 'not_submitted'
  if (decision === 'reject' && !note?.trim()) return 'note_required'

  proof.reviewNote = note?.trim() || null
  proof.reviewedBy = actorId
  proof.reviewedAt = new Date().toISOString()

  if (decision === 'reject') {
    proof.status = 'rejected'
    order.shippingPaymentStatus = 'rejected'
    order.shippingStatus = 'on_hold'
    addEvent(order, actorId, 'shipping_payment:proof_submitted->rejected', proof.reviewNote)
  } else {
    proof.status = 'approved'
    order.shippingPaymentStatus = 'verified'
    if (order.shippingQuote) order.shippingQuote.status = 'paid'
    order.shippingStatus = 'processing'
    order.workStatus = 'designing'
    addEvent(order, actorId, 'shipping_payment:proof_submitted->verified', proof.reviewNote)
  }
  touch(order)
  return cloneOrder(order)
}

// ---------------------------------------------------------------------------
// Preview / proof & revisi
// ---------------------------------------------------------------------------

export function adminSendPreview(
  orderId: string,
  input: { kind: PreviewKind; fileName: string; adminNote: string | null },
  actorId: string,
): InvitationOrderRecord | 'not_found' | 'not_ready' {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return 'not_found'
  const ready =
    order.detail.kind === 'digital'
      ? order.paymentStatus === 'verified'
      : order.paymentStatus === 'verified' && order.shippingPaymentStatus === 'verified'
  if (!ready) return 'not_ready'

  for (const preview of order.previews) {
    if (preview.kind === input.kind && preview.status === 'sent') preview.status = 'superseded'
  }
  const version = order.previews.filter((p) => p.kind === input.kind).length + 1
  const preview: OrderPreview = {
    id: newId('preview'),
    orderId: order.id,
    kind: input.kind,
    version,
    storagePath: `${order.id}/${input.kind}-v${version}-${input.fileName}`,
    status: 'sent',
    adminNote: input.adminNote,
    customerNote: null,
    revisionChargeAmount: null,
    revisionChargeApproved: false,
    sentAt: new Date().toISOString(),
    respondedAt: null,
    createdAt: new Date().toISOString(),
  }
  order.previews.push(preview)
  order.workStatus = 'preview_review'
  addEvent(order, actorId, `${input.kind}:v${version}_sent`, input.adminNote)
  enqueue(order, 'whatsapp', (input.kind === 'proof' ? 'proof_sent' : 'preview_sent') as never, {
    orderCode: order.orderCode,
    version,
  })
  if (order.customerEmail) {
    enqueue(order, 'email', (input.kind === 'proof' ? 'proof_sent' : 'preview_sent') as never, {
      orderCode: order.orderCode,
      version,
    })
  }
  touch(order)
  markDemoSent(order, ['preview_sent', 'proof_sent'])
  return cloneOrder(order)
}

export function customerRespondPreview(
  orderCode: string,
  accessToken: string,
  input: { previewId: string; action: 'approve' | 'request_revision'; note: string | null },
): InvitationOrderRecord | 'not_found' | 'forbidden' | 'conflict' {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyToken(order, accessToken)) return 'forbidden'
  const preview = order.previews.find((p) => p.id === input.previewId)
  if (!preview || preview.status !== 'sent') return 'conflict'

  preview.respondedAt = new Date().toISOString()
  preview.customerNote = input.note?.trim() || null

  if (input.action === 'approve') {
    preview.status = 'approved'
    order.workStatus = 'final_approved'
    if (preview.kind === 'proof') order.productionStatus = 'queued'
    addEvent(order, null, `${preview.kind}:v${preview.version}_approved`, preview.customerNote)
  } else {
    preview.status = 'changes_requested'
    const used = order.detail.revisionsUsed
    const freeLeft = used < order.detail.designSnapshot.revisionLimit
    if (freeLeft) {
      order.detail.revisionsUsed = used + 1
      order.workStatus = 'revision'
      addEvent(order, null, `${preview.kind}:revision_requested_free`, preview.customerNote)
    } else if (order.detail.designSnapshot.extraRevisionPrice !== null) {
      preview.revisionChargeAmount = order.detail.designSnapshot.extraRevisionPrice
      preview.revisionChargeApproved = false
      order.workStatus = 'revision_charge_pending'
      addEvent(order, null, `${preview.kind}:revision_charge_pending`, preview.customerNote)
    } else {
      order.workStatus = 'revision'
      addEvent(order, null, `${preview.kind}:revision_requested_unpriced`, preview.customerNote)
    }
  }
  touch(order)
  return cloneOrder(order)
}

export function approveRevisionCharge(
  orderCode: string,
  accessToken: string,
  previewId: string,
): InvitationOrderRecord | 'not_found' | 'forbidden' | 'conflict' {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyToken(order, accessToken)) return 'forbidden'
  const preview = order.previews.find((p) => p.id === previewId)
  if (!preview || preview.revisionChargeAmount === null || preview.revisionChargeApproved) return 'conflict'
  preview.revisionChargeApproved = true
  order.detail.revisionsUsed += 1
  order.workStatus = 'revision'
  addEvent(order, null, 'revision:charge_approved', `Rp${preview.revisionChargeAmount}`)
  touch(order)
  return cloneOrder(order)
}

// ---------------------------------------------------------------------------
// Publikasi digital, produksi, pengiriman
// ---------------------------------------------------------------------------

function slugifySimple(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

export function publishDigitalInvitation(
  orderId: string,
  actorId: string,
): InvitationOrderRecord | 'not_found' | 'not_approved' {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return 'not_found'
  if (order.detail.kind !== 'digital') return 'not_approved'
  const approved = order.previews.some((p) => p.kind === 'preview' && p.status === 'approved')
  if (!approved) return 'not_approved'

  const slug = `${slugifySimple(order.detail.answers.listedName) || 'undangan'}-${order.orderCode.split('-').pop()?.toLowerCase() ?? 'order'}`
  const a = order.detail.answers
  order.publication = {
    slug,
    content: {
      slug,
      templateKey: order.detail.designSnapshot.templateKey,
      eventType: a.eventType,
      listedName: a.listedName,
      eventDateText: a.eventDateText,
      eventTimeText: a.eventTimeText,
      locationText: a.locationText,
      mapsUrl: a.mapsUrl,
      invitationText: a.invitationText,
      additionalInfo: a.additionalInfo,
      rsvpContact: a.rsvpContact,
    },
  }
  order.workStatus = 'handoff'
  addEvent(order, actorId, 'invitation:published', slug)
  const publicUrl = `https://demo.local/undangan/${slug}`
  enqueue(order, 'whatsapp', 'invitation_link' as never, { orderCode: order.orderCode, publicUrl })
  if (order.customerEmail) {
    enqueue(order, 'email', 'invitation_link' as never, { orderCode: order.orderCode, publicUrl })
  }
  touch(order)
  markDemoSent(order, ['invitation_link'])
  order.fulfillmentStatus = 'sent'
  order.workStatus = 'done'
  order.status = 'completed'
  touch(order)
  return cloneOrder(order)
}

export function adminUpdateProduction(
  orderId: string,
  input: { action: 'start' | 'complete' | 'issue'; vendorLabel?: string | null; note?: string | null },
  actorId: string,
): InvitationOrderRecord | 'not_found' | 'conflict' {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return 'not_found'
  if (order.detail.kind !== 'print') return 'conflict'
  if (input.action === 'start') {
    if (order.workStatus !== 'final_approved' && order.productionStatus === 'none') return 'conflict'
    order.production = { vendorLabel: input.vendorLabel ?? null, note: input.note ?? null }
    order.productionStatus = 'in_production'
    order.workStatus = 'in_production'
    order.status = 'processing'
    addEvent(order, actorId, 'production:started', input.vendorLabel ?? null)
  } else if (input.action === 'complete') {
    if (order.productionStatus !== 'in_production') return 'conflict'
    order.productionStatus = 'completed'
    order.workStatus = 'quality_check'
    addEvent(order, actorId, 'production:completed_qc', input.note ?? null)
  } else {
    order.productionStatus = 'issue'
    addEvent(order, actorId, 'production:issue', input.note ?? null)
  }
  touch(order)
  return cloneOrder(order)
}

export function adminSetShipment(
  orderId: string,
  input: { courierLabel: string; trackingNumber: string; etaDate: string | null },
  actorId: string,
): InvitationOrderRecord | 'not_found' | 'conflict' {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return 'not_found'
  if (order.detail.kind !== 'print' || order.productionStatus !== 'completed') return 'conflict'
  order.shipment = {
    courierLabel: input.courierLabel,
    trackingNumber: input.trackingNumber,
    etaDate: input.etaDate,
  }
  order.shippingStatus = 'shipped'
  order.workStatus = 'handoff'
  order.status = 'shipping'
  addEvent(order, actorId, 'shipment:shipped', `${input.courierLabel} ${input.trackingNumber}`)
  touch(order)
  return cloneOrder(order)
}

export function adminMarkDelivered(
  orderId: string,
  note: string | null,
  actorId: string,
): InvitationOrderRecord | 'not_found' | 'conflict' {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return 'not_found'
  if (order.detail.kind !== 'print' || order.shippingStatus !== 'shipped') return 'conflict'
  order.shippingStatus = 'delivered'
  order.workStatus = 'done'
  order.fulfillmentStatus = 'sent'
  order.status = 'completed'
  addEvent(order, actorId, 'shipment:delivered', note)
  touch(order)
  return cloneOrder(order)
}

export function adminManualHandover(
  orderId: string,
  note: string,
  actorId: string,
): InvitationOrderRecord | 'not_found' | 'conflict' {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return 'not_found'
  if (order.detail.kind !== 'digital' || !order.publication) return 'conflict'
  order.fulfillmentStatus = 'sent'
  order.workStatus = 'done'
  order.status = 'completed'
  addEvent(order, actorId, 'fulfillment:manual_handover', note)
  touch(order)
  return cloneOrder(order)
}

// ---------------------------------------------------------------------------
// Tampilan pelanggan/admin & publik
// ---------------------------------------------------------------------------

export function getInvitationCustomerView(
  orderCode: string,
  accessToken: string,
): InvitationCustomerView | 'not_found' | 'forbidden' {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyToken(order, accessToken)) return 'forbidden'
  return {
    orderCode: order.orderCode,
    kind: order.detail.kind,
    productName: order.productName,
    designName: order.detail.designSnapshot.name,
    totalAmount: order.totalAmount,
    currency: order.currency,
    paymentMethod: order.paymentMethod,
    status: order.status,
    paymentStatus: order.paymentStatus,
    shippingPaymentStatus: order.shippingPaymentStatus,
    shippingAmount: order.shippingAmount,
    workStatus: order.workStatus as InvitationCustomerView['workStatus'],
    productionStatus: order.productionStatus,
    shippingStatus: order.shippingStatus,
    lastReviewNote: order.lastReviewNote,
    estimate: order.estimate,
    previews: order.previews.map((p) => ({ ...p })),
    shippingQuote: order.shippingQuote ? { ...order.shippingQuote } : null,
    publicSlug: order.publication?.slug ?? null,
    publicUrl: order.publication ? `https://demo.local/undangan/${order.publication.slug}` : null,
    courierLabel: order.shipment?.courierLabel ?? order.shippingQuote?.courierLabel ?? null,
    trackingNumber: order.shipment?.trackingNumber ?? null,
    createdAt: order.createdAt,
  }
}

export function getPublicInvitation(slug: string): PublicInvitationContent | null {
  for (const order of store.orders) {
    if (order.publication?.slug === slug) return { ...order.publication.content }
  }
  return null
}

export function listAdminInvitationOrders(): InvitationOrderRecord[] {
  return store.orders.map(cloneOrder).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function getAdminInvitationDetail(orderId: string): InvitationOrderRecord | null {
  const order = store.orders.find((o) => o.id === orderId)
  return order ? cloneOrder(order) : null
}

export function demoAdminActorId(): string {
  return DEMO_ADMIN_USER.id
}

/**
 * Ubah status pipeline penjualan saja — tidak menyentuh status order,
 * pembayaran, pengerjaan, produksi, atau pengiriman (D-28).
 */
export function setDemoInvitationPipelineStatus(
  orderId: string,
  pipelineStatus: PipelineStatus,
): InvitationOrderRecord | null {
  if (!isPipelineStatus(pipelineStatus)) {
    throw new OrderValidationError({
      pipelineStatus: ['Pilih status pipeline yang valid.'],
    })
  }
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return null
  if (order.pipelineStatus !== pipelineStatus) {
    const previous = order.pipelineStatus
    order.pipelineStatus = pipelineStatus
    order.updatedAt = new Date().toISOString()
    order.events.push({
      id: newId('event'),
      actorId: DEMO_ADMIN_USER.id,
      change: `pipeline:${previous}->${pipelineStatus}`,
      note: null,
      createdAt: new Date().toISOString(),
    })
  }
  return cloneOrder(order)
}

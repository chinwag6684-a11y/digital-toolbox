import { PRODUCTS, getCategoryLabel, getProductSlug, type Product, type ProductPlan } from '../data/products'
import {
  PAYMENT_STATUS_LABELS,
  isPaymentMethod,
  isOrderKind,
  type CreateGenericOrderInput,
  type CustomerOrderView,
  type FulfillmentStatus,
  type GenericOrder,
  type GenericProductSnapshot,
  type OrderDetail,
  type OrderEvent,
  type OrderFile,
  type OrderInstructionSnapshot,
  type OrderKind,
  type OrderStatus,
  type PaymentInstruction,
  type PaymentMethod,
  type PaymentProof,
  type PaymentProofKind,
  type PipelineStatus,
  type ShippingPaymentStatus,
  type ShippingStatus,
  type WorkStatus,
} from '../lib/orders/generic'
import { PIPELINE_STATUSES, isPipelineStatus } from '../lib/orders/pipeline'
import { formatOrderCode, getCategoryOrderCode } from '../lib/orders/orderCodes'
import { EMAIL_RE, WHATSAPP_RE } from '../lib/orders/generic'
import { hashTokenDemo, listActiveInstructions, OrderValidationError } from './orderStore'

/**
 * Store order generik DEMO (MSW) untuk alur katalog semua kategori (Alur A).
 * Hanya metadata di memori browser; bukti/file tidak menyimpan berkas nyata.
 * Kontrak respons disamakan dengan Worker Cloudflare (D1) di folder `worker/`.
 */

export interface GenericOrderDetail {
  order: GenericOrder
  detail: OrderDetail
  proofs: PaymentProof[]
  outbox: never[]
  events: OrderEvent[]
  files: OrderFile[]
}

type Failure = {
  error: {
    status: number
    code: string
    message: string
    fields?: Record<string, string[]>
  }
}

function fail(status: number, code: string, message: string, fields?: Record<string, string[]>): Failure {
  return { error: { status, code, message, ...(fields ? { fields } : {}) } }
}

function newId(prefix: string): string {
  const randomUUID = globalThis.crypto?.randomUUID
  if (typeof randomUUID === 'function') return `${prefix}-${randomUUID.call(globalThis.crypto)}`
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function makeAccessToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
}

function orderKindForProduct(product: Product): OrderKind {
  switch (product.category) {
    case 'undangan-desain': {
      const fulfillment = product.undanganDesainDetails?.fulfillmentType
      return fulfillment === 'cetak' || fulfillment === 'digital-dan-cetak'
        ? 'invitation_print'
        : 'invitation_digital'
    }
    case 'website':
      return 'website'
    case 'aplikasi':
      return 'aplikasi'
    case 'ai-tools-automation':
      return 'ai_automation'
    case 'dokumen-legalitas':
      return 'dokumen_legalitas'
    case 'identitas-mockup':
      return 'identitas_mockup'
    case 'konten-medsos':
      return 'konten_medsos'
    case 'presentasi-slide':
      return 'presentasi_slide'
    case 'analisis-strategi':
      return 'analisis_strategi'
    case 'kebutuhan-usaha':
      return 'umkm_support'
    case 'ebook':
    default:
      return 'ebook'
  }
}

interface GenericStore {
  orders: GenericOrder[]
  details: Record<string, OrderDetail>
  proofs: PaymentProof[]
  files: OrderFile[]
  events: OrderEvent[]
  counters: Record<string, number>
}

function buildSeed(): GenericStore {
  return { orders: [], details: {}, proofs: [], files: [], events: [], counters: {} }
}

let store: GenericStore = buildSeed()

export function resetGenericOrderMockStore(): void {
  store = buildSeed()
}

function touch(order: GenericOrder): void {
  order.updatedAt = new Date().toISOString()
}

function addEvent(orderId: string, actorId: string | null, change: string, note: string | null): void {
  store.events.push({
    id: newId('orderevent'),
    orderId,
    actorId,
    change,
    note,
    createdAt: new Date().toISOString(),
  })
}

function findById(orderId: string): GenericOrder | undefined {
  return store.orders.find((order) => order.id === orderId)
}

function findByCode(orderCode: string): GenericOrder | undefined {
  const normalized = orderCode.trim().toUpperCase()
  return store.orders.find((order) => order.orderCode === normalized)
}

function verifyToken(order: GenericOrder, token: string): boolean {
  return Boolean(token) && order.accessTokenHash === hashTokenDemo(token)
}

function makeOrderCode(category: string): string {
  const code = getCategoryOrderCode(category)
  const next = (store.counters[code] ?? 0) + 1
  store.counters[code] = next
  return formatOrderCode(category, next)
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function viewOf(order: GenericOrder): CustomerOrderView {
  const detail = store.details[order.id] ?? {
    orderId: order.id,
    orderKind: order.orderKind,
    intakeSnapshot: {},
    estimateSnapshot: null,
    workConfig: {},
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  }
  return clone({
    order: {
      orderCode: order.orderCode,
      kind: order.orderKind,
      product: order.productSnapshot,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerWhatsApp: order.customerWhatsapp,
      paymentMethod: order.paymentMethod,
      instruction: order.instructionSnapshot,
      totalAmount: order.totalAmount,
      currency: order.currency,
      status: order.status,
      paymentStatus: order.paymentStatus,
      workStatus: order.workStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      shippingStatus: order.shippingStatus,
      shippingPaymentStatus: order.shippingPaymentStatus,
      shippingAmount: order.shippingAmount,
      estimatedCompletionAt: order.estimatedCompletionAt,
      deliveryExpiresAt: order.deliveryExpiresAt,
      lastReviewNote: order.lastReviewNote,
      createdAt: order.createdAt,
      offerAmount: order.offerAmount ?? null,
      offerStatus: order.offerStatus,
      customerApprovedAt: order.customerApprovedAt ?? null,
    },
    detail,
    paymentProofs: store.proofs.filter((proof) => proof.orderId === order.id),
    events: store.events
      .filter((event) => event.orderId === order.id)
      .map((event) => ({ change: event.change, note: event.note, createdAt: event.createdAt })),
    files: store.files.filter((file) => file.orderId === order.id),
  })
}

export function createDemoGenericOrder(
  input: Omit<CreateGenericOrderInput, 'planId' | 'orderKind' | 'intakeData' | 'estimate'> & {
    planId?: string
    orderKind?: OrderKind
    intakeData?: Record<string, unknown>
    estimate?: Record<string, unknown> | null
  },
): { order: GenericOrder; accessToken: string } {
  const fields: Record<string, string[]> = {}
  const add = (field: string, message: string) => {
    fields[field] = [...(fields[field] ?? []), message]
  }

  const product = PRODUCTS.find((p) => p.id === input.productId && p.isActive !== false)
  if (!input.productId) add('productId', 'Produk wajib dipilih.')
  else if (!product) add('productId', 'Produk tidak ditemukan atau tidak lagi tersedia.')

  if (!isPaymentMethod(input.paymentMethod)) add('paymentMethod', 'Metode pembayaran belum dipilih.')

  const customerName = (input.customerName ?? '').trim()
  const customerEmail = (input.customerEmail ?? '').trim().toLowerCase()
  const customerWhatsapp = (input.customerWhatsapp ?? '').trim()
  if (!customerName) add('customerName', 'Nama lengkap wajib diisi.')
  else if (customerName.length > 100) add('customerName', 'Nama terlalu panjang (maksimal 100 karakter).')
  if (!customerEmail) add('customerEmail', 'Alamat email wajib diisi.')
  else if (customerEmail.length > 254 || !EMAIL_RE.test(customerEmail)) add('customerEmail', 'Format email belum benar.')
  if (!customerWhatsapp) add('customerWhatsapp', 'Nomor WhatsApp wajib diisi.')
  else if (!WHATSAPP_RE.test(customerWhatsapp)) {
    add('customerWhatsapp', 'Nomor WhatsApp belum benar. Gunakan format 08xx atau +62.')
  }
  if (input.intakeData !== undefined && input.intakeData !== null) {
    if (typeof input.intakeData !== 'object' || Array.isArray(input.intakeData)) {
      add('intakeData', 'Data detail pesanan tidak valid.')
    } else if (JSON.stringify(input.intakeData).length > 20_000) {
      add('intakeData', 'Data detail pesanan terlalu panjang.')
    }
  }
  if (input.orderKind !== undefined && !isOrderKind(input.orderKind)) {
    add('orderKind', 'Jenis pesanan tidak dikenal.')
  }

  let selectedPlan: ProductPlan | null = null
  let totalAmount = 0
  if (product) {
    const plans = product.plans ?? []
    const pricedPlans = plans.filter(
      (plan) => plan.billingType !== 'custom_quote' && typeof plan.priceAmount === 'number' && plan.priceAmount > 0,
    )
    const planId = (input.planId ?? '').trim()
    if (pricedPlans.length > 0) {
      const found = pricedPlans.find((plan) => plan.id === planId)
      if (!found) add('planId', 'Paket wajib dipilih.')
      else {
        selectedPlan = found
        totalAmount = found.priceAmount ?? 0
      }
    } else if (planId) {
      const anyPlan = plans.find((plan) => plan.id === planId)
      if (anyPlan) add('planId', 'Paket ini memerlukan penawaran harga; gunakan formulir permintaan layanan.')
      else add('planId', 'Paket tidak ditemukan pada produk ini.')
    } else {
      totalAmount = product.price
    }
    if (Object.keys(fields).length === 0 && !(totalAmount > 0)) {
      add('productId', 'Produk ini memerlukan penawaran harga; gunakan formulir permintaan layanan.')
    }
  }
  if (Object.keys(fields).length > 0) throw new OrderValidationError(fields)

  const activeProduct = product as Product
  const method = input.paymentMethod as PaymentMethod
  const instruction = listActiveInstructions().find((item) => item.method === method)
  if (!instruction) {
    throw new OrderValidationError({
      paymentMethod: ['Instruksi pembayaran untuk metode ini belum dikonfigurasi admin.'],
    })
  }

  const orderKind = input.orderKind && isOrderKind(input.orderKind) ? input.orderKind : orderKindForProduct(activeProduct)
  const accessToken = makeAccessToken()
  const now = new Date().toISOString()
  const isEbook = activeProduct.category === 'ebook'
  const printedInvitation =
    activeProduct.category === 'undangan-desain' &&
    (activeProduct.undanganDesainDetails?.fulfillmentType === 'cetak' ||
      activeProduct.undanganDesainDetails?.fulfillmentType === 'digital-dan-cetak')
  const needsShipping = activeProduct.fulfillmentType === 'shipping' || printedInvitation

  const productSnapshot: GenericProductSnapshot = {
    productId: activeProduct.id,
    name: activeProduct.name,
    slug: getProductSlug(activeProduct),
    planId: selectedPlan?.id ?? null,
    planName: selectedPlan?.name ?? null,
    planBillingType: selectedPlan?.billingType ?? null,
    category: activeProduct.category,
    categoryName: getCategoryLabel(activeProduct.category),
  }
  if (isEbook) {
    Object.assign(productSnapshot, {
      fileFormat: activeProduct.ebookDetails?.fileFormat ?? 'PDF',
      accessMethod: activeProduct.ebookDetails?.accessMethod ?? 'unduhan-langsung',
      downloadExpiryDays: activeProduct.ebookDetails?.downloadExpiryDays ?? 30,
      maxDownloads: activeProduct.ebookDetails?.maxDownloads ?? 5,
    })
  }

  const instructionSnapshot: OrderInstructionSnapshot = {
    method,
    accountLabel: instruction.accountLabel,
    accountDetail: instruction.accountDetail,
    instructions: instruction.instructions,
  }

  const order: GenericOrder = {
    id: newId('order'),
    orderCode: makeOrderCode(activeProduct.category),
    orderKind,
    productId: activeProduct.id,
    productSnapshot,
    customerName,
    customerEmail,
    customerWhatsapp,
    paymentMethod: method,
    instructionSnapshot,
    totalAmount: Math.round(totalAmount),
    currency: 'IDR',
    status: 'pending',
    paymentStatus: 'unpaid',
    fulfillmentStatus: 'pending',
    workStatus: 'waiting_payment',
    shippingStatus: needsShipping ? 'awaiting_quote' : 'none',
    shippingPaymentStatus: needsShipping ? 'pending_quote' : 'not_applicable',
    shippingAmount: null,
    pipelineStatus: 'new',
    accessTokenHash: hashTokenDemo(accessToken),
    lastReviewNote: null,
    deliveryExpiresAt: null,
    estimatedCompletionAt: null,
    createdAt: now,
    updatedAt: now,
    offerAmount: null,
    offerStatus: 'pending',
    customerApprovedAt: null,
  }
  const detail: OrderDetail = {
    orderId: order.id,
    orderKind,
    intakeSnapshot: { ...(input.intakeData ?? {}) },
    estimateSnapshot: input.estimate ?? null,
    workConfig: {},
    createdAt: now,
    updatedAt: now,
  }
  store.orders.push(order)
  store.details[order.id] = detail
  addEvent(order.id, null, 'order:created', null)
  return { order: clone(order), accessToken }
}

export function trackDemoGenericOrder(
  orderCode: string,
  accessToken: string,
): CustomerOrderView | 'not_found' | 'forbidden' {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyToken(order, accessToken)) return 'forbidden'
  return viewOf(order)
}

export function submitDemoGenericProof(
  orderCode: string,
  accessToken: string,
  file: { fileName: string; contentType: string; sizeBytes: number },
  kind: PaymentProofKind = 'product',
): PaymentProof | 'not_found' | 'forbidden' | 'conflict' {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyToken(order, accessToken)) return 'forbidden'
  if (order.status === 'cancelled') return 'conflict'

  if (kind === 'product') {
    if (order.paymentStatus === 'verified') return 'conflict'
  } else {
    if (order.shippingPaymentStatus === 'verified') return 'conflict'
    if (
      order.shippingAmount === null ||
      !['quoted', 'approved_by_customer', 'rejected'].includes(order.shippingPaymentStatus)
    ) {
      return 'conflict'
    }
  }

  const now = new Date().toISOString()
  const proof: PaymentProof = {
    id: newId('proof'),
    orderId: order.id,
    kind,
    storagePath: `demo-generic/${order.id}/${file.fileName}`,
    fileName: file.fileName,
    contentType: file.contentType,
    sizeBytes: file.sizeBytes,
    status: 'submitted',
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    amount: kind === 'shipping' ? order.shippingAmount : order.totalAmount,
    createdAt: now,
  }
  store.proofs.push(proof)

  if (kind === 'product') {
    addEvent(order.id, null, `payment:${order.paymentStatus}->proof_submitted`, null)
    order.paymentStatus = 'proof_submitted'
    order.status = 'review'
    order.lastReviewNote = null
  } else {
    addEvent(order.id, null, `shipping_payment:${order.shippingPaymentStatus}->proof_submitted`, null)
    order.shippingPaymentStatus = 'proof_submitted'
  }
  touch(order)
  return clone(proof)
}

function emptyDetail(order: GenericOrder): OrderDetail {
  return (
    store.details[order.id] ?? {
      orderId: order.id,
      orderKind: order.orderKind,
      intakeSnapshot: {},
      estimateSnapshot: null,
      workConfig: {},
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    }
  )
}

function detailBundle(order: GenericOrder): GenericOrderDetail {
  return clone({
    order,
    detail: emptyDetail(order),
    proofs: store.proofs.filter((proof) => proof.orderId === order.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    outbox: [] as never[],
    events: store.events.filter((event) => event.orderId === order.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    files: store.files.filter((file) => file.orderId === order.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  })
}

export function listDemoGenericOrders(filters?: { kind?: string; status?: string }): GenericOrder[] {
  let orders = store.orders
  if (filters?.kind) orders = orders.filter((order) => order.orderKind === filters.kind || order.productSnapshot.category === filters.kind)
  if (filters?.status) orders = orders.filter((order) => order.status === filters.status)
  return orders
    .map((order) => clone(order))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function getDemoGenericOrderDetail(orderId: string): GenericOrderDetail | null {
  const order = findById(orderId)
  return order ? detailBundle(order) : null
}

export function getDemoGenericProof(proofId: string): PaymentProof | null {
  const proof = store.proofs.find((item) => item.id === proofId)
  return proof ? clone(proof) : null
}

export function getDemoGenericFile(fileId: string): OrderFile | null {
  const file = store.files.find((item) => item.id === fileId)
  return file ? clone(file) : null
}

export function reviewDemoGenericOrder(
  orderId: string,
  decision: 'approve' | 'reject',
  note: string | null,
  actorId: string,
): GenericOrderDetail | Failure {
  const order = findById(orderId)
  if (!order) return fail(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  if (!decision) return fail(400, 'VALIDATION_ERROR', 'Keputusan verifikasi belum dipilih.')
  const trimmedNote = note?.trim() ? note.trim().slice(0, 1000) : null
  if (decision === 'reject' && !trimmedNote) {
    return fail(400, 'VALIDATION_ERROR', 'Penolakan wajib disertai catatan untuk pelanggan.', {
      note: ['Catatan penolakan wajib diisi.'],
    })
  }
  const proof = store.proofs
    .filter((item) => item.orderId === orderId && item.status === 'submitted')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  if (!proof) return fail(409, 'CONFLICT', 'Tidak ada bukti yang menunggu verifikasi.')

  const now = new Date().toISOString()
  proof.status = decision === 'approve' ? 'approved' : 'rejected'
  proof.reviewNote = trimmedNote
  proof.reviewedBy = actorId
  proof.reviewedAt = now

  if (proof.kind === 'shipping') {
    if (decision === 'approve') {
      if (order.shippingStatus === 'awaiting_shipping_payment') order.shippingStatus = 'processing'
      order.shippingPaymentStatus = 'verified'
      addEvent(orderId, actorId, 'shipping_payment:proof_submitted->verified', trimmedNote)
    } else {
      order.shippingPaymentStatus = 'rejected'
      addEvent(orderId, actorId, 'shipping_payment:proof_submitted->rejected', trimmedNote)
    }
  } else if (decision === 'approve') {
    order.paymentStatus = 'verified'
    order.status = 'paid'
    order.fulfillmentStatus = 'processing'
    order.lastReviewNote = null
    addEvent(orderId, actorId, 'payment:proof_submitted->verified', trimmedNote)
  } else {
    order.paymentStatus = 'rejected'
    order.status = 'pending'
    order.lastReviewNote = trimmedNote
    addEvent(orderId, actorId, 'payment:proof_submitted->rejected', trimmedNote)
  }
  touch(order)
  return detailBundle(order)
}

export function progressDemoGenericOrder(
  orderId: string,
  updates: {
    workStatus?: WorkStatus
    fulfillmentStatus?: FulfillmentStatus
    deliveryUrl?: string
    note?: string
  },
  actorId: string,
): GenericOrderDetail | Failure {
  const order = findById(orderId)
  if (!order) return fail(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const fields: Record<string, string[]> = {}
  const changes: string[] = []
  const now = new Date().toISOString()
  const detail = emptyDetail(order)
  const note = typeof updates.note === 'string' && updates.note.trim() ? updates.note.trim().slice(0, 1000) : null

  if (updates.workStatus !== undefined) {
    const validWork: WorkStatus[] = [
      'waiting_payment', 'designing', 'developing', 'preview_review', 'revision',
      'final_approved', 'in_production', 'quality_check', 'handoff', 'done',
    ]
    if (!validWork.includes(updates.workStatus)) fields.workStatus = ['Status pengerjaan tidak dikenal.']
    else if (updates.workStatus !== order.workStatus) {
      changes.push(`work:${order.workStatus}->${updates.workStatus}`)
      order.workStatus = updates.workStatus
    }
  }
  if (updates.fulfillmentStatus !== undefined) {
    const validFulfillment: FulfillmentStatus[] = ['pending', 'processing', 'sent', 'failed']
    if (!validFulfillment.includes(updates.fulfillmentStatus)) {
      fields.fulfillmentStatus = ['Status pengiriman hasil tidak dikenal.']
    } else if (updates.fulfillmentStatus !== order.fulfillmentStatus) {
      changes.push(`fulfillment:${order.fulfillmentStatus}->${updates.fulfillmentStatus}`)
      order.fulfillmentStatus = updates.fulfillmentStatus
    }
  }
  if (updates.deliveryUrl !== undefined) {
    const url = updates.deliveryUrl.trim()
    if (url && !/^https?:\/\/\S+$/i.test(url)) fields.deliveryUrl = ['URL pengiriman harus diawali http:// atau https://.']
    else if (url.length > 1000) fields.deliveryUrl = ['URL pengiriman terlalu panjang.']
    else {
      const current = typeof detail.workConfig.deliveryUrl === 'string' ? detail.workConfig.deliveryUrl : ''
      if (url) detail.workConfig.deliveryUrl = url
      else delete detail.workConfig.deliveryUrl
      if (url !== current) changes.push('delivery_url:updated')
    }
  }
  if (Object.keys(fields).length > 0) return fail(400, 'VALIDATION_ERROR', Object.values(fields)[0][0], fields)
  if (changes.length === 0 && !note) {
    return fail(400, 'VALIDATION_ERROR', 'Pilih setidaknya satu field untuk diperbarui.', {
      note: ['Pilih setidaknya satu field untuk diperbarui.'],
    })
  }

  if (order.fulfillmentStatus === 'sent') {
    order.status = 'completed'
    if (!order.deliveryExpiresAt) order.deliveryExpiresAt = daysFromNow(30)
  }
  detail.updatedAt = now
  store.details[order.id] = detail
  touch(order)
  addEvent(order.id, actorId, changes.join(', ') || 'progress:note', note)
  return detailBundle(order)
}

export function setDemoGenericShippingQuote(
  orderId: string,
  input: { amount: number; courierLabel?: string | null; transitDays?: number | null; note?: string | null },
  actorId: string,
): GenericOrderDetail | Failure {
  const order = findById(orderId)
  if (!order) return fail(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const amount = typeof input.amount === 'number' ? Math.round(input.amount) : Number.NaN
  if (!Number.isFinite(amount) || amount <= 0) {
    return fail(400, 'VALIDATION_ERROR', 'Nominal ongkir harus lebih dari 0.', { amount: ['Nominal ongkir harus lebih dari 0.'] })
  }
  const detail = emptyDetail(order)
  const now = new Date().toISOString()
  detail.workConfig.shippingQuote = {
    amount,
    courierLabel: input.courierLabel?.trim().slice(0, 200) || null,
    transitDays: typeof input.transitDays === 'number' ? Math.max(0, Math.round(input.transitDays)) : null,
    quotedAt: now,
  }
  detail.updatedAt = now
  store.details[order.id] = detail
  order.shippingAmount = amount
  order.shippingStatus = 'awaiting_customer_approval'
  order.shippingPaymentStatus = 'quoted'
  touch(order)
  addEvent(order.id, actorId, 'shipping:quote_set', input.note?.trim().slice(0, 1000) || `Ongkir ${amount}`)
  return detailBundle(order)
}

export function recordDemoGenericPreview(
  orderId: string,
  kind: 'preview' | 'proof',
  storagePath: string,
  note: string | null,
  actorId: string,
): GenericOrderDetail | Failure {
  const order = findById(orderId)
  if (!order) return fail(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  if (!storagePath.trim()) {
    return fail(400, 'VALIDATION_ERROR', 'Tautan/berkas pratinjau wajib diisi.', {
      storagePath: ['Tautan/berkas pratinjau wajib diisi.'],
    })
  }
  const detail = emptyDetail(order)
  const now = new Date().toISOString()
  detail.workConfig[`last_${kind}`] = { storagePath: storagePath.trim().slice(0, 1000), note: note?.trim() || null, createdAt: now }
  detail.updatedAt = now
  store.details[order.id] = detail
  touch(order)
  addEvent(order.id, actorId, `${kind}:recorded`, note?.trim() || null)
  return detailBundle(order)
}

export function publishDemoGenericOrder(orderId: string, actorId: string): GenericOrderDetail | Failure {
  const order = findById(orderId)
  if (!order) return fail(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  touch(order)
  addEvent(order.id, actorId, 'publish:recorded', null)
  return detailBundle(order)
}

export function retryDemoGenericDelivery(orderId: string, actorId: string): GenericOrderDetail | Failure {
  const order = findById(orderId)
  if (!order) return fail(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  if (order.paymentStatus !== 'verified') {
    return fail(409, 'CONFLICT', 'Pengiriman hanya dapat diulangi setelah pembayaran terverifikasi.')
  }
  const detail = emptyDetail(order)
  const url = typeof detail.workConfig.deliveryUrl === 'string' ? detail.workConfig.deliveryUrl : ''
  if (/^https?:\/\//i.test(url)) {
    order.fulfillmentStatus = 'sent'
    order.status = 'completed'
    order.deliveryExpiresAt = daysFromNow(30)
    addEvent(order.id, actorId, 'fulfillment:retry_sent', 'Tautan pengiriman tersedia untuk pelanggan')
  } else {
    order.fulfillmentStatus = 'failed'
    addEvent(order.id, actorId, 'fulfillment:retry_failed', 'Tautan pengiriman belum diisi admin')
  }
  touch(order)
  return detailBundle(order)
}

export function setDemoGenericPipelineStatus(
  orderId: string,
  pipelineStatus: PipelineStatus,
  actorId: string,
): GenericOrderDetail | Failure {
  const order = findById(orderId)
  if (!order) return fail(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  if (!isPipelineStatus(pipelineStatus)) {
    return fail(400, 'VALIDATION_ERROR', 'Status pipeline tidak dikenal.', {
      pipelineStatus: ['Status pipeline tidak dikenal.'],
    })
  }
  if (order.pipelineStatus !== pipelineStatus) {
    const previous = order.pipelineStatus
    order.pipelineStatus = pipelineStatus
    touch(order)
    addEvent(order.id, actorId, `pipeline:${previous}->${pipelineStatus}`, null)
  }
  return detailBundle(order)
}

export function addDemoGenericOrderFile(
  orderId: string,
  input: { kind: OrderFile['kind']; fileName: string; sizeBytes?: number | null },
  actorId: string,
): OrderFile | Failure {
  const order = findById(orderId)
  if (!order) return fail(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  if (!input.fileName.trim()) {
    return fail(400, 'VALIDATION_ERROR', 'Nama berkas wajib diisi.', { fileName: ['Nama berkas wajib diisi.'] })
  }
  const now = new Date().toISOString()
  const record: OrderFile = {
    id: newId('file'),
    orderId,
    kind: input.kind,
    storagePath: `demo-generic/${orderId}/${input.fileName}`,
    fileName: input.fileName.trim().slice(0, 200),
    contentType: 'application/octet-stream',
    sizeBytes: input.sizeBytes ?? null,
    uploadedBy: actorId,
    isCustomerUpload: false,
    createdAt: now,
  }
  store.files.push(record)
  addEvent(orderId, actorId, 'file:uploaded', `${input.kind}: ${record.fileName}`)
  return clone(record)
}

export type { OrderStatus, ShippingPaymentStatus, ShippingStatus, PaymentInstruction, PaymentMethod }
export { PAYMENT_STATUS_LABELS, PIPELINE_STATUSES }

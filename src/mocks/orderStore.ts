import { PRODUCTS, type Product } from '../data/products'
import { DEMO_ADMIN_USER } from '../lib/demoAdmin'
import {
  EMAIL_RE,
  WHATSAPP_RE,
  isPaymentMethod,
  type CreateEbookOrderInput,
  type CreatedOrderResult,
  type CustomerOrderView,
  type EbookFileRecord,
  type EbookOrder,
  type OutboxChannel,
  type OutboxMessage,
  type OutboxTemplate,
  type OrderEvent,
  type PaymentInstruction,
  type PaymentMethod,
  type PaymentProof,
} from '../lib/orders/orders'
import { isPipelineStatus, type PipelineStatus } from '../lib/orders/pipeline'
import { formatOrderCode, getCategoryOrderCode } from '../lib/orders/orderCodes'

/**
 * Store order DEMO (MSW) — meniru tabel orders/payment_proofs/ebook_files/
 * notification_outbox/order_events/payment_instructions agar seluruh alur
 * Ebook dapat diuji lokal tanpa Supabase. Harga selalu dari data produk
 * server-side (PRODUCTS), tidak pernah dari payload klien.
 * Adapter pengiriman demo menandai pesan secara eksplisit sebagai
 * `demo-msw` — tidak ada pesan nyata yang terkirim dari mode ini.
 */

function newId(prefix: string): string {
  const randomUUID = globalThis.crypto?.randomUUID
  if (typeof randomUUID === 'function') return `${prefix}-${randomUUID.call(globalThis.crypto)}`
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/** Hash sinkron khusus demo (bukan kriptografis); Supabase memakai pgcrypto SHA-256. */
export function hashTokenDemo(token: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < token.length; i += 1) {
    const ch = token.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return `demo-${(h2 >>> 0).toString(16)}${(h1 >>> 0).toString(16)}`
}

/**
 * Nomor order demo dengan urutan per kategori (D-35). Store demo meniru
 * sequence database sehingga nomor tetap mudah dibaca: DBX-EBK-0003.
 */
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

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
}

function seedInstructions(): PaymentInstruction[] {
  const now = new Date().toISOString()
  const mk = (method: PaymentMethod): PaymentInstruction => ({
    method,
    accountLabel: 'Contoh Demo (bukan data nyata)',
    accountDetail: 'DEMO-0000 — pemilik wajib mengganti dengan nomor asli sebelum produksi',
    instructions:
      'Mode demo: instruksi ini contoh tampilan saja. Pada mode Supabase, teks diisi admin dari data pembayaran pemilik.',
    isActive: true,
    updatedAt: now,
  })
  return [mk('dana'), mk('ovo'), mk('qris')]
}

interface Store {
  orders: EbookOrder[]
  proofs: PaymentProof[]
  outbox: OutboxMessage[]
  events: OrderEvent[]
  instructions: PaymentInstruction[]
  ebookFiles: EbookFileRecord[]
  /** Urutan nomor order per kode kategori (D-35). */
  codeCounters: Record<string, number>
}

function buildSeed(): Store {
  const now = new Date().toISOString()
  const ebook1 = PRODUCTS.find((p) => p.id === 'ebook-1') as Product
  const ebook2 = PRODUCTS.find((p) => p.id === 'ebook-2') as Product
  const snapshot = (p: Product) => ({
    productId: p.id,
    name: p.name,
    slug: p.id,
    fileFormat: p.ebookDetails?.fileFormat ?? 'PDF',
    accessMethod: p.ebookDetails?.accessMethod ?? 'unduhan-langsung',
    downloadExpiryDays: p.ebookDetails?.downloadExpiryDays ?? 30,
    maxDownloads: p.ebookDetails?.maxDownloads ?? 5,
  })
  const instructionSnapshot = {
    method: 'dana' as PaymentMethod,
    accountLabel: 'Contoh Demo (bukan data nyata)',
    accountDetail: 'DEMO-0000 — pemilik wajib mengganti dengan nomor asli sebelum produksi',
    instructions:
      'Mode demo: instruksi ini contoh tampilan saja. Pada mode Supabase, teks diisi admin dari data pembayaran pemilik.',
  }

  const orders: EbookOrder[] = [
    {
      id: 'demo-order-1',
      orderCode: 'DBX-EBK-0001',
      productId: 'ebook-1',
      productSnapshot: snapshot(ebook1),
      customerName: 'Rina Kartika',
      customerEmail: 'rina@kopisenja.id',
      customerWhatsapp: '+62 812-1111-2222',
      paymentMethod: 'dana',
      instructionSnapshot,
      totalAmount: ebook1.price,
      currency: 'IDR',
      status: 'review',
      paymentStatus: 'proof_submitted',
      fulfillmentStatus: 'pending',
      pipelineStatus: 'new',
      accessTokenHash: hashTokenDemo('demo-token-order-1'),
      lastReviewNote: null,
      deliveryExpiresAt: null,
      createdAt: now,
      updatedAt: now,
      offerAmount: null,
      offerStatus: 'pending',
      customerApprovedAt: null,
    },
    {
      id: 'demo-order-2',
      orderCode: 'DBX-EBK-0002',
      productId: 'ebook-2',
      productSnapshot: snapshot(ebook2),
      customerName: 'Budi Santoso',
      customerEmail: 'budi@tokobangunanjaya.co.id',
      customerWhatsapp: '+62 813-3333-4444',
      paymentMethod: 'qris',
      instructionSnapshot: { ...instructionSnapshot, method: 'qris' },
      totalAmount: ebook2.price,
      currency: 'IDR',
      status: 'completed',
      paymentStatus: 'verified',
      fulfillmentStatus: 'sent',
      pipelineStatus: 'won',
      accessTokenHash: hashTokenDemo('demo-token-order-2'),
      lastReviewNote: null,
      deliveryExpiresAt: daysFromNow(30),
      createdAt: now,
      updatedAt: now,
      offerAmount: null,
      offerStatus: 'pending',
      customerApprovedAt: null,
    },
  ]

  const proofs: PaymentProof[] = [
    {
      id: 'demo-proof-1',
      orderId: 'demo-order-1',
      storagePath: 'demo-order-1/bukti-transfer-seed.jpg',
      fileName: 'bukti-transfer-seed.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 184320,
      status: 'submitted',
      reviewNote: null,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: now,
    },
    {
      id: 'demo-proof-2',
      orderId: 'demo-order-2',
      storagePath: 'demo-order-2/bukti-transfer-seed.jpg',
      fileName: 'bukti-transfer-seed.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 152064,
      status: 'approved',
      reviewNote: null,
      reviewedBy: DEMO_ADMIN_USER.id,
      reviewedAt: now,
      createdAt: now,
    },
  ]

  const outbox: OutboxMessage[] = [
    {
      id: 'demo-outbox-2a',
      orderId: 'demo-order-2',
      channel: 'email',
      recipient: 'budi@tokobangunanjaya.co.id',
      template: 'delivery_link',
      payload: {
        provider: 'demo-msw',
        downloadUrl: 'https://demo.local/ebook/demo-token-order-2',
        expiresAt: daysFromNow(30),
      },
      status: 'sent',
      attempts: 1,
      lastError: null,
      sentAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-outbox-2b',
      orderId: 'demo-order-2',
      channel: 'whatsapp',
      recipient: '+62 813-3333-4444',
      template: 'delivery_link',
      payload: {
        provider: 'demo-msw',
        downloadUrl: 'https://demo.local/ebook/demo-token-order-2',
        expiresAt: daysFromNow(30),
      },
      status: 'sent',
      attempts: 1,
      lastError: null,
      sentAt: now,
      createdAt: now,
      updatedAt: now,
    },
  ]

  return {
    orders,
    proofs,
    outbox,
    events: [],
    instructions: seedInstructions(),
    ebookFiles: [
      {
        id: 'demo-ebook-file-1',
        productId: 'ebook-1',
        fileName: 'panduan-digital-marketing-umkm.pdf',
        storagePath: 'ebook-1/panduan-digital-marketing-umkm.pdf',
        sizeBytes: 4_194_304,
        isActive: true,
        createdAt: now,
      },
    ],
    // Dua seed order ebook di atas sudah memakai nomor 1 dan 2.
    codeCounters: { EBK: 2 },
  }
}

let store: Store = buildSeed()

export function resetOrderMockStore(): void {
  store = buildSeed()
}

function touch(order: EbookOrder): void {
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

function enqueue(
  order: EbookOrder,
  channel: OutboxChannel,
  template: OutboxTemplate,
  payload: Record<string, unknown>,
): OutboxMessage {
  const now = new Date().toISOString()
  const message: OutboxMessage = {
    id: newId('outbox'),
    orderId: order.id,
    channel,
    recipient: channel === 'email' ? order.customerEmail : order.customerWhatsapp,
    template,
    payload,
    status: 'pending',
    attempts: 0,
    lastError: null,
    sentAt: null,
    createdAt: now,
    updatedAt: now,
  }
  store.outbox.push(message)
  return message
}

export function listActiveInstructions(): PaymentInstruction[] {
  return store.instructions.filter((i) => i.isActive).map((i) => ({ ...i }))
}

export function listAllInstructions(): PaymentInstruction[] {
  return store.instructions.map((i) => ({ ...i }))
}

export function upsertInstruction(
  method: PaymentMethod,
  patch: Partial<Pick<PaymentInstruction, 'accountLabel' | 'accountDetail' | 'instructions' | 'isActive'>>,
): PaymentInstruction {
  const found = store.instructions.find((i) => i.method === method)
  const next: PaymentInstruction = {
    method,
    accountLabel: patch.accountLabel ?? found?.accountLabel ?? '',
    accountDetail: patch.accountDetail ?? found?.accountDetail ?? '',
    instructions: patch.instructions ?? found?.instructions ?? '',
    isActive: patch.isActive ?? found?.isActive ?? true,
    updatedAt: new Date().toISOString(),
  }
  if (found) {
    Object.assign(found, next)
  } else {
    store.instructions.push(next)
  }
  return { ...next }
}

export function listEbookFiles(): EbookFileRecord[] {
  return store.ebookFiles.map((f) => ({ ...f }))
}

export function registerEbookFile(input: {
  productId: string
  fileName: string
  sizeBytes?: number | null
}): EbookFileRecord | null {
  const product = PRODUCTS.find((p) => p.id === input.productId)
  if (!product || product.category !== 'ebook') return null
  const record: EbookFileRecord = {
    id: newId('ebookfile'),
    productId: input.productId,
    fileName: input.fileName,
    storagePath: `${input.productId}/${input.fileName}`,
    sizeBytes: input.sizeBytes ?? null,
    isActive: true,
    createdAt: new Date().toISOString(),
  }
  store.ebookFiles.push(record)
  return { ...record }
}

export class OrderValidationError extends Error {
  fields: Record<string, string[]>
  constructor(fields: Record<string, string[]>) {
    super('Validasi order gagal')
    this.fields = fields
  }
}

export function validateCreateOrderInput(input: CreateEbookOrderInput): Record<string, string[]> {
  const fields: Record<string, string[]> = {}
  const add = (k: string, m: string) => {
    fields[k] = [...(fields[k] ?? []), m]
  }
  const name = input.customerName.trim()
  const email = input.customerEmail.trim().toLowerCase()
  const whatsapp = input.customerWhatsapp.trim()
  if (!name) add('customerName', 'Nama lengkap wajib diisi.')
  else if (name.length > 100) add('customerName', 'Nama terlalu panjang (maksimal 100 karakter).')
  if (!email) add('customerEmail', 'Alamat email wajib diisi.')
  else if (email.length > 254 || !EMAIL_RE.test(email)) add('customerEmail', 'Format email belum benar.')
  if (!whatsapp) add('customerWhatsapp', 'Nomor WhatsApp wajib diisi.')
  else if (!WHATSAPP_RE.test(whatsapp)) add('customerWhatsapp', 'Nomor WhatsApp belum benar. Gunakan format 08xx atau +62.')
  if (!isPaymentMethod(input.paymentMethod)) add('paymentMethod', 'Metode pembayaran belum dipilih.')
  const product = PRODUCTS.find((p) => p.id === input.productId)
  if (!product || !product.isActive) {
    add('productId', 'Produk tidak ditemukan atau tidak lagi tersedia.')
  } else if (product.category !== 'ebook') {
    add('productId', 'Produk ini bukan ebook. Gunakan formulir konsultasi untuk produk non-ebook.')
  } else if (product.price <= 0) {
    add('productId', 'Produk ini memerlukan penawaran. Gunakan formulir permintaan layanan.')
  }
  return fields
}

export function createDemoOrder(input: CreateEbookOrderInput): CreatedOrderResult {
  const fields = validateCreateOrderInput(input)
  if (Object.keys(fields).length > 0) throw new OrderValidationError(fields)

  const product = PRODUCTS.find((p) => p.id === input.productId) as Product
  const instruction = store.instructions.find(
    (i) => i.method === input.paymentMethod && i.isActive,
  )
  if (!instruction) {
    throw new OrderValidationError({
      paymentMethod: ['Instruksi pembayaran untuk metode ini belum dikonfigurasi admin.'],
    })
  }

  const accessToken = makeAccessToken()
  const now = new Date().toISOString()
  const isEbook = product.category === 'ebook'
  const order: EbookOrder = {
    id: newId('order'),
    orderCode: makeOrderCode(product.category, store.codeCounters),
    productId: product.id,
    productSnapshot: {
      productId: product.id,
      name: product.name,
      slug: product.slug ?? product.id,
      category: product.category,
      categoryName: product.categoryName ?? undefined,
      priceLabel: product.priceLabel,
      orderFlow: product.orderFlow,
      ...(isEbook
        ? {
            fileFormat: product.ebookDetails?.fileFormat ?? 'PDF',
            accessMethod: product.ebookDetails?.accessMethod ?? 'unduhan-langsung',
            downloadExpiryDays: product.ebookDetails?.downloadExpiryDays ?? 30,
            maxDownloads: product.ebookDetails?.maxDownloads ?? 5,
          }
        : {}),
    },
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerWhatsapp: input.customerWhatsapp.trim(),
    paymentMethod: input.paymentMethod,
    instructionSnapshot: {
      method: instruction.method,
      accountLabel: instruction.accountLabel,
      accountDetail: instruction.accountDetail,
      instructions: instruction.instructions,
    },
    totalAmount: product.price,
    currency: 'IDR',
    status: 'pending',
    paymentStatus: 'unpaid',
    fulfillmentStatus: 'pending',
    pipelineStatus: 'new',
    accessTokenHash: hashTokenDemo(accessToken),
    lastReviewNote: null,
    deliveryExpiresAt: null,
    createdAt: now,
    updatedAt: now,
    offerAmount: null,
    offerStatus: 'pending',
    customerApprovedAt: null,
  }
  store.orders.push(order)
  addEvent(order.id, null, 'order:created', null)
  enqueue(order, 'email', 'order_created', { provider: 'demo-msw', orderCode: order.orderCode })
  return { order: { ...order }, accessToken }
}

function findByCode(orderCode: string): EbookOrder | null {
  return store.orders.find((o) => o.orderCode === orderCode) ?? null
}

export function verifyOrderToken(order: EbookOrder, accessToken: string): boolean {
  return order.accessTokenHash === hashTokenDemo(accessToken)
}

export function submitDemoProof(
  orderCode: string,
  accessToken: string,
  file: { fileName: string; contentType: string; sizeBytes: number },
): PaymentProof | 'not_found' | 'forbidden' | 'already_verified' {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyOrderToken(order, accessToken)) return 'forbidden'
  if (order.paymentStatus === 'verified') return 'already_verified'
  if (order.status === 'cancelled') return 'already_verified'

  const message: PaymentProof = {
    id: newId('proof'),
    orderId: order.id,
    storagePath: `${order.id}/${file.fileName}`,
    fileName: file.fileName,
    contentType: file.contentType,
    sizeBytes: file.sizeBytes,
    status: 'submitted',
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date().toISOString(),
  }
  store.proofs.push(message)
  const previous = `${order.paymentStatus}->proof_submitted`
  order.paymentStatus = 'proof_submitted'
  order.status = 'review'
  order.lastReviewNote = null
  touch(order)
  addEvent(order.id, null, `payment:${previous}`, null)
  enqueue(order, 'email', 'proof_received', { provider: 'demo-msw', orderCode: order.orderCode })
  return { ...message }
}

/** Adapter demo: menandai pengiriman sebagai provider `demo-msw` (jelas bukan nyata). */
export function processDemoDelivery(orderId: string): EbookOrder | null {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return null
  const pending = store.outbox.filter(
    (m) => m.orderId === orderId && m.template.startsWith('delivery_') && m.status !== 'sent',
  )
  if (pending.length === 0) return { ...order }

  const isEbook = order.productSnapshot.category === undefined || order.productSnapshot.category === 'ebook'
  const file = isEbook
    ? store.ebookFiles.find((f) => f.productId === order.productId && f.isActive)
    : null
  const now = new Date().toISOString()
  if (isEbook && !file) {
    for (const message of pending) {
      message.status = 'failed'
      message.attempts += 1
      message.lastError = 'file_ebook_belum_terdaftar'
      message.updatedAt = now
    }
    order.fulfillmentStatus = 'failed'
    touch(order)
    addEvent(order.id, null, 'fulfillment:->failed', 'File ebook belum terdaftar admin')
    return { ...order }
  }

  const expiryDays = order.productSnapshot.downloadExpiryDays ?? 30
  const expiresAt = isEbook ? daysFromNow(expiryDays) : null
  const token = makeAccessToken().slice(0, 24)
  for (const message of pending) {
    message.payload = isEbook && file
      ? {
          provider: 'demo-msw',
          fileName: file.fileName,
          downloadUrl: `https://demo.local/ebook/${token}`,
          expiresAt,
        }
      : {
          provider: 'demo-msw',
          productName: order.productSnapshot.name,
          note: 'Layanan diproses manual; admin menghubungi pelanggan melalui WhatsApp/email.',
        }
    message.status = 'sent'
    message.attempts += 1
    message.lastError = null
    message.sentAt = now
    message.updatedAt = now
  }
  order.fulfillmentStatus = 'sent'
  order.status = 'completed'
  order.deliveryExpiresAt = expiresAt
  touch(order)
  addEvent(order.id, null, 'fulfillment:->sent', null)
  return { ...order }
}

export type ReviewDecision = 'approve' | 'reject'

export function reviewDemoProof(
  proofId: string,
  decision: ReviewDecision,
  note: string | null,
  actorId: string,
): PaymentProof | 'not_found' | 'not_submitted' | 'note_required' | null {
  const proof = store.proofs.find((p) => p.id === proofId)
  if (!proof) return 'not_found'
  if (proof.status !== 'submitted') return 'not_submitted'
  if (decision === 'reject' && !note?.trim()) return 'note_required'

  const order = store.orders.find((o) => o.id === proof.orderId)
  if (!order) return null

  const now = new Date().toISOString()
  proof.reviewNote = note?.trim() || null
  proof.reviewedBy = actorId
  proof.reviewedAt = now

  if (decision === 'reject') {
    proof.status = 'rejected'
    order.paymentStatus = 'rejected'
    order.status = 'pending'
    order.lastReviewNote = proof.reviewNote
    touch(order)
    addEvent(order.id, actorId, 'payment:proof_submitted->rejected', proof.reviewNote)
    enqueue(order, 'email', 'payment_rejected', {
      provider: 'demo-msw',
      orderCode: order.orderCode,
      reviewNote: proof.reviewNote,
    })
    enqueue(order, 'whatsapp', 'payment_rejected', {
      provider: 'demo-msw',
      orderCode: order.orderCode,
      reviewNote: proof.reviewNote,
    })
    return { ...proof }
  }

  proof.status = 'approved'
  order.paymentStatus = 'verified'
  order.status = 'paid'
  order.fulfillmentStatus = 'processing'
  order.lastReviewNote = null
  touch(order)
  addEvent(order.id, actorId, 'payment:proof_submitted->verified', proof.reviewNote)
  enqueue(order, 'email', 'delivery_link', { provider: 'demo-msw' })
  enqueue(order, 'whatsapp', 'delivery_link', { provider: 'demo-msw' })
  processDemoDelivery(order.id)
  return { ...proof }
}

export function retryDemoDelivery(orderId: string, actorId: string): EbookOrder | 'not_found' | 'not_paid' {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return 'not_found'
  if (order.paymentStatus !== 'verified') return 'not_paid'
  const unsent = store.outbox.some(
    (m) => m.orderId === orderId && m.template === 'delivery_link' && m.status !== 'sent',
  )
  if (!unsent) {
    enqueue(order, 'email', 'delivery_resent', { provider: 'demo-msw' })
    enqueue(order, 'whatsapp', 'delivery_resent', { provider: 'demo-msw' })
  }
  addEvent(order.id, actorId, 'fulfillment:retry_requested', null)
  return processDemoDelivery(orderId) ?? 'not_found'
}

export function getCustomerOrderView(orderCode: string, accessToken: string): CustomerOrderView | 'not_found' | 'forbidden' {
  const order = findByCode(orderCode)
  if (!order) return 'not_found'
  if (!verifyOrderToken(order, accessToken)) return 'forbidden'
  const sent = store.outbox
    .filter((m) => m.orderId === order.id && m.status === 'sent' && m.template.startsWith('delivery_'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const downloadUrl =
    typeof sent[0]?.payload.downloadUrl === 'string' ? (sent[0].payload.downloadUrl as string) : null
  return {
    orderCode: order.orderCode,
    productName: order.productSnapshot.name,
    totalAmount: order.totalAmount,
    currency: order.currency,
    paymentMethod: order.paymentMethod,
    status: order.status,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    lastReviewNote: order.lastReviewNote,
    downloadUrl: order.fulfillmentStatus === 'sent' ? downloadUrl : null,
    deliveryExpiresAt: order.deliveryExpiresAt,
    createdAt: order.createdAt,
  }
}

export function listDemoOrders(): EbookOrder[] {
  return store.orders
    .map((o) => ({ ...o }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function getDemoOrderDetail(orderId: string) {
  const order = store.orders.find((o) => o.id === orderId)
  if (!order) return null
  return {
    order: { ...order },
    proofs: store.proofs.filter((p) => p.orderId === orderId).map((p) => ({ ...p })),
    outbox: store.outbox.filter((m) => m.orderId === orderId).map((m) => ({ ...m })),
    events: store.events.filter((e) => e.orderId === orderId).map((e) => ({ ...e })),
  }
}

export function getOrderById(orderId: string): EbookOrder | null {
  const order = store.orders.find((o) => o.id === orderId)
  return order ? { ...order } : null
}

/**
 * Ubah status pipeline penjualan saja — tidak menyentuh status order,
 * pembayaran, atau fulfillment (D-28). Mengembalikan null bila order
 * tidak ditemukan; melempar OrderValidationError bila nilai tidak valid.
 */
export function setDemoOrderPipelineStatus(
  orderId: string,
  pipelineStatus: PipelineStatus,
): EbookOrder | null {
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
    addEvent(order.id, DEMO_ADMIN_USER.id, `pipeline:${previous}->${pipelineStatus}`, null)
  }
  return { ...order }
}

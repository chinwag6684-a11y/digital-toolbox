import {
  PRODUCTS,
  formatRupiah,
  getCategoryLabel,
  getProductPriceLabel,
  getProductSlug,
  type Product,
  type ProductPlan,
} from '../../src/data/products'
import { getCategoryOrderCode } from '../../src/lib/orders/orderCodes'
import {
  MAX_PROOF_BYTES,
  PROOF_ACCEPTED_TYPES,
  isPaymentMethod,
  type CustomerOrderView,
  type FulfillmentStatus,
  type GenericProductSnapshot,
  type OrderFile,
  type OrderInstructionSnapshot,
  type OrderKind,
  type OrderStatus,
  type PaymentMethod,
  type PaymentProof,
  type PaymentProofKind,
  type PipelineStatus,
  type ShippingPaymentStatus,
  type ShippingStatus,
  type WorkStatus,
} from '../../src/lib/orders/generic'
import type { AdminUser } from './auth'
import {
  EMPTY_OUTBOX,
  ensureSchema,
  nextOrderCode,
  readBlob,
  storeBlob,
  toEbookFile,
  toGenericOrder,
  toInstruction,
  toOrderDetail,
  toOrderEvent,
  toOrderFile,
  toPaymentProof,
  type EbookFileRow,
  type EventRow,
  type FileRow,
  type InstructionRow,
  type OrderRow,
  type ProofRow,
} from './db'
import {
  addDaysIso,
  apiError,
  isEmail,
  isPlainObject,
  isWhatsapp,
  json,
  parseJson,
  nowIso,
  randomId,
  readJson,
  str,
  validationError,
} from './http'

const WORK_STATUSES: WorkStatus[] = [
  'waiting_payment',
  'designing',
  'developing',
  'preview_review',
  'revision',
  'final_approved',
  'in_production',
  'quality_check',
  'handoff',
  'done',
]

const PIPELINE_STATUS_VALUES: readonly PipelineStatus[] = [
  'new',
  'contacted',
  'qualified',
  'proposal_sent',
  'won',
  'lost',
]

function isPipelineStatusValue(value: unknown): value is PipelineStatus {
  return typeof value === 'string' && (PIPELINE_STATUS_VALUES as readonly string[]).includes(value)
}

const FULFILLMENT_STATUSES: FulfillmentStatus[] = ['pending', 'processing', 'sent', 'failed']
const ORDER_FILE_KINDS: OrderFile['kind'][] = [
  'photo',
  'reference',
  'proof',
  'result',
  'document',
  'mockup',
  'video',
  'other',
]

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

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function makeAccessToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function verifyOrderAccess(order: OrderRow, token: string): Promise<boolean> {
  if (!token) return false
  return (await sha256Hex(token)) === order.access_token_hash
}

async function findOrderByCode(env: Env, code: string): Promise<OrderRow | null> {
  const normalized = code.trim().toUpperCase()
  return env.DB.prepare('SELECT * FROM orders WHERE order_code = ?').bind(normalized).first<OrderRow>()
}

async function findOrderById(env: Env, id: string): Promise<OrderRow | null> {
  return env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>()
}

async function getOrderBundle(env: Env, orderId: string) {
  const row = await findOrderById(env, orderId)
  if (!row) return null
  const [proofsResult, eventsResult, filesResult] = await Promise.all([
    env.DB.prepare('SELECT * FROM payment_proofs WHERE order_id = ? ORDER BY created_at DESC')
      .bind(orderId)
      .all<ProofRow>(),
    env.DB.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at DESC')
      .bind(orderId)
      .all<EventRow>(),
    env.DB.prepare('SELECT * FROM order_files WHERE order_id = ? ORDER BY created_at DESC')
      .bind(orderId)
      .all<FileRow>(),
  ])
  return {
    order: toGenericOrder(row),
    detail: toOrderDetail(row),
    proofs: (proofsResult.results ?? []).map(toPaymentProof),
    outbox: EMPTY_OUTBOX,
    events: (eventsResult.results ?? []).map(toOrderEvent),
    files: (filesResult.results ?? []).map(toOrderFile),
  }
}

function publicTrackView(
  row: OrderRow,
  proofs: ProofRow[],
  events: EventRow[],
  files: FileRow[],
): CustomerOrderView {
  const order = toGenericOrder(row)
  const detail = toOrderDetail(row)
  return {
    order: {
      orderCode: row.order_code,
      kind: row.order_kind as OrderKind,
      product: order.productSnapshot,
      customerName: row.customer_name,
      customerEmail: row.customer_email,
      customerWhatsApp: row.customer_whatsapp,
      paymentMethod: row.payment_method as PaymentMethod,
      instruction: order.instructionSnapshot,
      totalAmount: row.total_amount,
      currency: row.currency,
      status: row.status as OrderStatus,
      paymentStatus: order.paymentStatus,
      workStatus: row.work_status as WorkStatus,
      fulfillmentStatus: row.fulfillment_status as FulfillmentStatus,
      shippingStatus: row.shipping_status as ShippingStatus,
      shippingPaymentStatus: row.shipping_payment_status as ShippingPaymentStatus,
      shippingAmount: row.shipping_amount,
      estimatedCompletionAt: row.estimated_completion_at,
      deliveryExpiresAt: row.delivery_expires_at,
      lastReviewNote: row.last_review_note,
      createdAt: row.created_at,
      offerAmount: row.offer_amount,
      offerStatus: row.offer_status as 'pending' | 'approved' | 'rejected',
      customerApprovedAt: row.customer_approved_at,
    },
    detail,
    paymentProofs: proofs.map(toPaymentProof),
    events: events.map((event) => ({ change: event.change, note: event.note, createdAt: event.created_at })),
    files: files.map(toOrderFile),
  }
}

// ===== Payment instructions =====

export async function handleGetPaymentInstructions(env: Env): Promise<Response> {
  await ensureSchema(env.DB)
  const result = await env.DB.prepare(
    'SELECT * FROM payment_instructions WHERE is_active = 1 ORDER BY method ASC',
  ).all<InstructionRow>()
  return json({ data: (result.results ?? []).map(toInstruction) })
}

export async function handleAdminListInstructions(env: Env): Promise<Response> {
  await ensureSchema(env.DB)
  const result = await env.DB.prepare('SELECT * FROM payment_instructions ORDER BY method ASC').all<InstructionRow>()
  return json({ data: (result.results ?? []).map(toInstruction) })
}

export async function handleAdminUpdateInstruction(env: Env, method: string, request: Request): Promise<Response> {
  await ensureSchema(env.DB)
  if (!isPaymentMethod(method)) return validationError({ method: ['Metode pembayaran tidak dikenal.'] })
  const body = (await readJson(request)) ?? {}
  const existing = await env.DB.prepare('SELECT * FROM payment_instructions WHERE method = ?')
    .bind(method)
    .first<InstructionRow>()
  const fields: Record<string, string[]> = {}
  const nextLabel = typeof body.accountLabel === 'string' ? body.accountLabel.trim() : existing?.account_label ?? ''
  const nextDetail = typeof body.accountDetail === 'string' ? body.accountDetail.trim() : existing?.account_detail ?? ''
  const nextInstructions =
    typeof body.instructions === 'string' ? body.instructions.trim() : existing?.instructions ?? ''
  const nextActive =
    typeof body.isActive === 'boolean' ? (body.isActive ? 1 : 0) : existing?.is_active ?? 1
  if (nextLabel.length > 120) fields.accountLabel = ['Label akun maksimal 120 karakter.']
  if (nextDetail.length > 300) fields.accountDetail = ['Detail akun maksimal 300 karakter.']
  if (nextInstructions.length > 5000) fields.instructions = ['Instruksi maksimal 5000 karakter.']
  if (Object.keys(fields).length > 0) return validationError(fields)

  const now = nowIso()
  if (existing) {
    await env.DB.prepare(
      `UPDATE payment_instructions
       SET account_label = ?, account_detail = ?, instructions = ?, is_active = ?, updated_at = ?
       WHERE method = ?`,
    )
      .bind(nextLabel, nextDetail, nextInstructions, nextActive, now, method)
      .run()
  } else {
    await env.DB.prepare(
      `INSERT INTO payment_instructions (method, account_label, account_detail, instructions, is_active, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(method, nextLabel, nextDetail, nextInstructions, nextActive, now)
      .run()
  }
  const saved = await env.DB.prepare('SELECT * FROM payment_instructions WHERE method = ?')
    .bind(method)
    .first<InstructionRow>()
  return json({ data: saved ? toInstruction(saved) : null })
}

// ===== Public order endpoints =====

export async function handleCreateOrder(env: Env, request: Request): Promise<Response> {
  await ensureSchema(env.DB)
  const body = (await readJson(request)) ?? {}
  if (str(body.website).trim() !== '') {
    return validationError({ website: ['Permintaan tidak valid.'] })
  }

  const fields: Record<string, string[]> = {}
  const add = (field: string, message: string) => {
    fields[field] = [...(fields[field] ?? []), message]
  }

  const productId = str(body.productId).trim()
  const product = PRODUCTS.find((p) => p.id === productId && p.isActive !== false)
  if (!productId) add('productId', 'Produk wajib dipilih.')
  else if (!product) add('productId', 'Produk tidak ditemukan atau tidak lagi tersedia.')

  const paymentMethod = body.paymentMethod
  if (!isPaymentMethod(paymentMethod)) add('paymentMethod', 'Metode pembayaran belum dipilih.')

  const customerName = str(body.customerName).trim()
  const customerEmail = str(body.customerEmail).trim().toLowerCase()
  const customerWhatsapp = str(body.customerWhatsapp).trim()
  if (!customerName) add('customerName', 'Nama lengkap wajib diisi.')
  else if (customerName.length > 100) add('customerName', 'Nama terlalu panjang (maksimal 100 karakter).')
  if (!customerEmail) add('customerEmail', 'Alamat email wajib diisi.')
  else if (customerEmail.length > 254 || !isEmail(customerEmail)) add('customerEmail', 'Format email belum benar.')
  if (!customerWhatsapp) add('customerWhatsapp', 'Nomor WhatsApp wajib diisi.')
  else if (!isWhatsapp(customerWhatsapp)) add('customerWhatsapp', 'Nomor WhatsApp belum benar. Gunakan format 08xx atau +62.')

  const intakeRaw = body.intakeData
  const intakeData = isPlainObject(intakeRaw) ? intakeRaw : {}
  if (intakeRaw !== undefined && intakeRaw !== null && !isPlainObject(intakeRaw)) {
    add('intakeData', 'Data detail pesanan tidak valid.')
  } else if (JSON.stringify(intakeData).length > 20_000) {
    add('intakeData', 'Data detail pesanan terlalu panjang.')
  }

  let selectedPlan: ProductPlan | null = null
  let totalAmount = 0
  if (product) {
    const plans = product.plans ?? []
    const pricedPlans = plans.filter(
      (plan) => plan.billingType !== 'custom_quote' && typeof plan.priceAmount === 'number' && plan.priceAmount > 0,
    )
    const planId = str(body.planId).trim()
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

  if (Object.keys(fields).length > 0) return validationError(fields)

  const method = paymentMethod as PaymentMethod
  const instructionRow = await env.DB.prepare(
    'SELECT * FROM payment_instructions WHERE method = ? AND is_active = 1',
  )
    .bind(method)
    .first<InstructionRow>()
  if (!instructionRow) {
    return validationError({
      paymentMethod: ['Instruksi pembayaran untuk metode ini belum dikonfigurasi admin.'],
    })
  }

  const activeProduct = product as Product
  const orderKind = orderKindForProduct(activeProduct)
  const instructionSnapshot: OrderInstructionSnapshot = {
    method,
    accountLabel: instructionRow.account_label,
    accountDetail: instructionRow.account_detail,
    instructions: instructionRow.instructions,
  }
  const isEbook = activeProduct.category === 'ebook'
  const productSnapshot: GenericProductSnapshot & Record<string, unknown> = {
    productId: activeProduct.id,
    name: activeProduct.name,
    slug: getProductSlug(activeProduct),
    planId: selectedPlan?.id ?? null,
    planName: selectedPlan?.name ?? null,
    planBillingType: selectedPlan?.billingType ?? null,
    category: activeProduct.category,
    categoryName: getCategoryLabel(activeProduct.category),
    priceLabel: getProductPriceLabel(activeProduct),
    orderFlow: activeProduct.orderFlow,
    ...(isEbook
      ? {
          fileFormat: activeProduct.ebookDetails?.fileFormat ?? 'PDF',
          accessMethod: activeProduct.ebookDetails?.accessMethod ?? 'undangan-langsung',
          downloadExpiryDays: activeProduct.ebookDetails?.downloadExpiryDays ?? 30,
          maxDownloads: activeProduct.ebookDetails?.maxDownloads ?? 5,
        }
      : {}),
  }

  const printedInvitation =
    activeProduct.category === 'undangan-desain' &&
    (activeProduct.undanganDesainDetails?.fulfillmentType === 'cetak' ||
      activeProduct.undanganDesainDetails?.fulfillmentType === 'digital-dan-cetak')
  const needsShipping = activeProduct.fulfillmentType === 'shipping' || printedInvitation
  const shippingStatus: ShippingStatus = needsShipping ? 'awaiting_quote' : 'none'
  const shippingPaymentStatus: ShippingPaymentStatus = needsShipping ? 'pending_quote' : 'not_applicable'

  const id = randomId('ord')
  const prefix = getCategoryOrderCode(activeProduct.category)
  const orderCode = await nextOrderCode(env.DB, prefix)
  const accessToken = makeAccessToken()
  const accessTokenHash = await sha256Hex(accessToken)
  const now = nowIso()

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO orders (
        id, order_code, order_kind, category, product_id, product_snapshot,
        customer_name, customer_email, customer_whatsapp, payment_method, instruction_snapshot,
        total_amount, currency, status, payment_status, fulfillment_status, work_status,
        shipping_status, shipping_payment_status, shipping_amount, pipeline_status,
        access_token_hash, last_review_note, delivery_url, delivery_expires_at,
        estimated_completion_at, intake_snapshot, estimate_snapshot, work_config,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'IDR', 'pending', 'unpaid', 'pending', 'waiting_payment',
        ?, ?, NULL, 'new', ?, NULL, NULL, NULL, NULL, ?, ?, '{}', ?, ?)`,
    ).bind(
      id,
      orderCode,
      orderKind,
      activeProduct.category,
      activeProduct.id,
      JSON.stringify(productSnapshot),
      customerName,
      customerEmail,
      customerWhatsapp,
      method,
      JSON.stringify(instructionSnapshot),
      Math.round(totalAmount),
      shippingStatus,
      shippingPaymentStatus,
      accessTokenHash,
      JSON.stringify(intakeData),
      body.estimate && isPlainObject(body.estimate) ? JSON.stringify(body.estimate) : null,
      now,
      now,
    ),
    env.DB.prepare(
      `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
       VALUES (?, ?, NULL, 'order:created', NULL, ?)`,
    ).bind(randomId('evt'), id, now),
  ])

  const row = await findOrderById(env, id)
  if (!row) return apiError(500, 'ORDER_CREATE_FAILED', 'Pesanan belum dapat dibuat. Coba lagi.')
  return json({ data: { order: toGenericOrder(row), accessToken } }, 201)
}

export async function handleTrackOrder(env: Env, code: string, url: URL): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderByCode(env, code)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const token = url.searchParams.get('token') ?? ''
  if (!(await verifyOrderAccess(row, token))) {
    return apiError(403, 'FORBIDDEN', 'Kode order atau token akses tidak cocok.')
  }
  const [proofsResult, eventsResult, filesResult] = await Promise.all([
    env.DB.prepare('SELECT * FROM payment_proofs WHERE order_id = ? ORDER BY created_at DESC')
      .bind(row.id)
      .all<ProofRow>(),
    env.DB.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at DESC')
      .bind(row.id)
      .all<EventRow>(),
    env.DB.prepare('SELECT * FROM order_files WHERE order_id = ? ORDER BY created_at DESC')
      .bind(row.id)
      .all<FileRow>(),
  ])
  return json({
    data: publicTrackView(row, proofsResult.results ?? [], eventsResult.results ?? [], filesResult.results ?? []),
  })
}

export async function handleGetOrderByCode(env: Env, code: string, url: URL): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderByCode(env, code)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const token = url.searchParams.get('token') ?? url.searchParams.get('accessToken') ?? ''
  if (!(await verifyOrderAccess(row, token))) {
    return apiError(403, 'FORBIDDEN', 'Kode order atau token akses tidak cocok.')
  }
  const productSnapshot = parseJson<GenericProductSnapshot>(row.product_snapshot, {
    productId: row.product_id,
    name: row.product_id,
    slug: row.product_id,
  })
  const canDownload = row.payment_status === 'verified' || row.fulfillment_status === 'sent'
  return json({
    data: {
      orderCode: row.order_code,
      productName: productSnapshot.name,
      totalAmount: row.total_amount,
      currency: row.currency,
      paymentMethod: row.payment_method,
      status: row.status,
      paymentStatus: row.payment_status,
      fulfillmentStatus: row.fulfillment_status,
      lastReviewNote: row.last_review_note,
      downloadUrl: canDownload ? row.delivery_url : null,
      deliveryExpiresAt: row.delivery_expires_at,
      createdAt: row.created_at,
    },
  })
}

function isUploadFile(value: unknown): value is File {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { arrayBuffer?: unknown }).arrayBuffer === 'function' &&
    typeof (value as { size?: unknown }).size === 'number'
  )
}

export async function handleUploadProof(env: Env, code: string, request: Request): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderByCode(env, code)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')

  const form = await request.formData().catch(() => null)
  if (!form) return validationError({ proof: ['Unggahan bukti tidak terbaca.'] })
  const token = String(form.get('accessToken') ?? '')
  const file = form.get('proof')
  const kindRaw = String(form.get('kind') ?? 'product')
  const kind: PaymentProofKind = kindRaw === 'shipping' ? 'shipping' : 'product'

  if (!(await verifyOrderAccess(row, token))) {
    return apiError(403, 'FORBIDDEN', 'Kode order atau token akses tidak cocok.')
  }
  if (!isUploadFile(file)) {
    return validationError({ proof: ['Berkas bukti wajib diunggah.'] })
  }
  if (!(PROOF_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return validationError({ proof: ['Gunakan berkas JPG, PNG, WebP, atau PDF.'] })
  }
  if (file.size === 0) return validationError({ proof: ['Berkas kosong tidak dapat diterima.'] })
  if (file.size > MAX_PROOF_BYTES) return validationError({ proof: ['Ukuran maksimal bukti 5 MB.'] })

  if (row.status === 'cancelled') {
    return apiError(409, 'CONFLICT', 'Order sudah ditutup atau dibatalkan.')
  }
  if (kind === 'product') {
    if (row.payment_status === 'verified') {
      return apiError(409, 'CONFLICT', 'Pembayaran order ini sudah terverifikasi atau order sudah ditutup.')
    }
  } else {
    if (row.shipping_payment_status === 'verified') {
      return apiError(409, 'CONFLICT', 'Pembayaran ongkir sudah terverifikasi.')
    }
    const shippingOpen =
      row.shipping_amount !== null &&
      ['quoted', 'approved_by_customer', 'rejected'].includes(row.shipping_payment_status)
    if (!shippingOpen) {
      return apiError(409, 'CONFLICT', 'Ongkir belum ditetapkan admin atau tidak berlaku untuk order ini.')
    }
  }

  const proofId = randomId('prf')
  const now = nowIso()
  const bytes = new Uint8Array(await file.arrayBuffer())
  await storeBlob(env.DB, 'proof_blobs', 'proof_id', proofId, bytes)

  const fileName = (file.name || 'bukti').replace(/[\\/\0]/g, '_').slice(0, 200)
  const amount = kind === 'shipping' ? row.shipping_amount : row.total_amount
  const proof: PaymentProof = {
    id: proofId,
    orderId: row.id,
    kind,
    storagePath: `d1://payment-proofs/${proofId}`,
    fileName,
    contentType: file.type,
    sizeBytes: file.size,
    status: 'submitted',
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    amount,
    createdAt: now,
  }

  const statements = [
    env.DB.prepare(
      `INSERT INTO payment_proofs (
        id, order_id, kind, storage_path, file_name, content_type, size_bytes,
        status, review_note, reviewed_by, reviewed_at, amount, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted', NULL, NULL, NULL, ?, ?)`,
    ).bind(
      proof.id,
      proof.orderId,
      proof.kind,
      proof.storagePath,
      proof.fileName,
      proof.contentType,
      proof.sizeBytes,
      proof.amount,
      now,
    ),
  ]

  if (kind === 'product') {
    statements.push(
      env.DB.prepare(
        `UPDATE orders SET payment_status = 'proof_submitted', status = 'review',
         last_review_note = NULL, updated_at = ? WHERE id = ?`,
      ).bind(now, row.id),
    )
    statements.push(
      env.DB.prepare(
        `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
         VALUES (?, ?, NULL, ?, NULL, ?)`,
      ).bind(randomId('evt'), row.id, `payment:${row.payment_status}->proof_submitted`, now),
    )
  } else {
    statements.push(
      env.DB.prepare(
        `UPDATE orders SET shipping_payment_status = 'proof_submitted', updated_at = ? WHERE id = ?`,
      ).bind(now, row.id),
    )
    statements.push(
      env.DB.prepare(
        `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
         VALUES (?, ?, NULL, ?, NULL, ?)`,
      ).bind(randomId('evt'), row.id, `shipping_payment:${row.shipping_payment_status}->proof_submitted`, now),
    )
  }
  await env.DB.batch(statements)
  return json({ data: proof }, 201)
}

// ===== Admin order endpoints =====

export async function handleAdminListOrders(env: Env, url: URL): Promise<Response> {
  await ensureSchema(env.DB)
  const kind = url.searchParams.get('kind')?.trim()
  const status = url.searchParams.get('status')?.trim()
  const result = await env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC').all<OrderRow>()
  let rows = result.results ?? []
  if (kind) rows = rows.filter((row) => row.order_kind === kind || row.category === kind)
  if (status) rows = rows.filter((row) => row.status === status)
  return json({ data: rows.map(toGenericOrder) })
}

export async function handleAdminGetOrder(env: Env, orderId: string): Promise<Response> {
  await ensureSchema(env.DB)
  const bundle = await getOrderBundle(env, orderId)
  if (!bundle) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  return json({ data: bundle })
}

export async function handleAdminReview(
  env: Env,
  orderId: string,
  request: Request,
  admin: AdminUser,
): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderById(env, orderId)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const body = (await readJson(request)) ?? {}
  const decision = body.decision === 'approve' || body.decision === 'reject' ? body.decision : null
  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null
  if (!decision) return validationError({ decision: ['Keputusan verifikasi belum dipilih.'] })

  const proof = await env.DB.prepare(
    `SELECT * FROM payment_proofs WHERE order_id = ? AND status = 'submitted'
     ORDER BY created_at DESC LIMIT 1`,
  )
    .bind(orderId)
    .first<ProofRow>()
  if (!proof) return apiError(409, 'CONFLICT', 'Tidak ada bukti yang menunggu verifikasi.')
  if (decision === 'reject' && !note) {
    return validationError({ note: ['Catatan penolakan wajib diisi.'] })
  }

  const now = nowIso()
  const nextProofStatus = decision === 'approve' ? 'approved' : 'rejected'
  const statements = [
    env.DB.prepare(
      `UPDATE payment_proofs SET status = ?, review_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?`,
    ).bind(nextProofStatus, note, admin.id, now, proof.id),
  ]

  if (proof.kind === 'shipping') {
    if (decision === 'approve') {
      const nextShippingStatus = row.shipping_status === 'awaiting_shipping_payment' ? 'processing' : row.shipping_status
      statements.push(
        env.DB.prepare(
          `UPDATE orders SET shipping_payment_status = 'verified', shipping_status = ?, updated_at = ? WHERE id = ?`,
        ).bind(nextShippingStatus, now, orderId),
      )
      statements.push(
        env.DB.prepare(
          `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
           VALUES (?, ?, ?, 'shipping_payment:proof_submitted->verified', ?, ?)`,
        ).bind(randomId('evt'), orderId, admin.id, note, now),
      )
    } else {
      statements.push(
        env.DB.prepare(`UPDATE orders SET shipping_payment_status = 'rejected', updated_at = ? WHERE id = ?`).bind(
          now,
          orderId,
        ),
      )
      statements.push(
        env.DB.prepare(
          `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
           VALUES (?, ?, ?, 'shipping_payment:proof_submitted->rejected', ?, ?)`,
        ).bind(randomId('evt'), orderId, admin.id, note, now),
      )
    }
  } else if (decision === 'approve') {
    statements.push(
      env.DB.prepare(
        `UPDATE orders SET payment_status = 'verified', status = 'paid',
         fulfillment_status = 'processing', last_review_note = NULL, updated_at = ? WHERE id = ?`,
      ).bind(now, orderId),
    )
    statements.push(
      env.DB.prepare(
        `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
         VALUES (?, ?, ?, 'payment:proof_submitted->verified', ?, ?)`,
      ).bind(randomId('evt'), orderId, admin.id, note, now),
    )
  } else {
    statements.push(
      env.DB.prepare(
        `UPDATE orders SET payment_status = 'rejected', status = 'pending',
         last_review_note = ?, updated_at = ? WHERE id = ?`,
      ).bind(note, now, orderId),
    )
    statements.push(
      env.DB.prepare(
        `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
         VALUES (?, ?, ?, 'payment:proof_submitted->rejected', ?, ?)`,
      ).bind(randomId('evt'), orderId, admin.id, note, now),
    )
  }

  await env.DB.batch(statements)
  const bundle = await getOrderBundle(env, orderId)
  return json({ data: bundle })
}

export async function handleAdminProgress(
  env: Env,
  orderId: string,
  request: Request,
  admin: AdminUser,
): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderById(env, orderId)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const body = (await readJson(request)) ?? {}
  const fields: Record<string, string[]> = {}
  const add = (field: string, message: string) => {
    fields[field] = [...(fields[field] ?? []), message]
  }

  let workStatus = row.work_status as WorkStatus
  let fulfillmentStatus = row.fulfillment_status as FulfillmentStatus
  let shippingStatus = row.shipping_status as ShippingStatus
  let deliveryUrl = row.delivery_url
  let orderStatus = row.status as OrderStatus
  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null
  const changes: string[] = []

  if (body.workStatus !== undefined) {
    if (!WORK_STATUSES.includes(body.workStatus as WorkStatus)) add('workStatus', 'Status pengerjaan tidak dikenal.')
    else if (body.workStatus !== workStatus) {
      changes.push(`work:${workStatus}->${body.workStatus}`)
      workStatus = body.workStatus as WorkStatus
    }
  }
  if (body.fulfillmentStatus !== undefined) {
    if (!FULFILLMENT_STATUSES.includes(body.fulfillmentStatus as FulfillmentStatus)) {
      add('fulfillmentStatus', 'Status pengiriman hasil tidak dikenal.')
    } else if (body.fulfillmentStatus !== fulfillmentStatus) {
      changes.push(`fulfillment:${fulfillmentStatus}->${body.fulfillmentStatus}`)
      fulfillmentStatus = body.fulfillmentStatus as FulfillmentStatus
    }
  }
  if (body.deliveryUrl !== undefined) {
    const url = str(body.deliveryUrl).trim()
    if (url && !/^https?:\/\/\S+$/i.test(url)) add('deliveryUrl', 'URL pengiriman harus diawali http:// atau https://.')
    else if (url && url.length > 1000) add('deliveryUrl', 'URL pengiriman terlalu panjang.')
    else if (url || deliveryUrl) {
      if (url !== (deliveryUrl ?? '')) changes.push('delivery_url:updated')
      deliveryUrl = url || null
    }
  }

  // Kompatibilitas aksi alur undangan (frontend lama).
  if (body.action !== undefined) {
    const action = str(body.action)
    if (action === 'start_production' && workStatus !== 'in_production') {
      changes.push(`work:${workStatus}->in_production`)
      workStatus = 'in_production'
    } else if (action === 'complete_production' && workStatus !== 'done') {
      changes.push(`work:${workStatus}->done`)
      workStatus = 'done'
    } else if (action === 'production_issue' && workStatus !== 'revision') {
      changes.push(`work:${workStatus}->revision`)
      workStatus = 'revision'
    } else if (action === 'ship' && shippingStatus !== 'shipped') {
      changes.push(`shipping:${shippingStatus}->shipped`)
      shippingStatus = 'shipped'
    } else if (action === 'delivered' || action === 'manual_handover') {
      if (action === 'delivered' && shippingStatus !== 'delivered') {
        changes.push(`shipping:${shippingStatus}->delivered`)
        shippingStatus = 'delivered'
      }
      if (fulfillmentStatus !== 'sent') {
        changes.push(`fulfillment:${fulfillmentStatus}->sent`)
        fulfillmentStatus = 'sent'
      }
    }
  }

  if (Object.keys(fields).length > 0) return validationError(fields)
  if (changes.length === 0 && !note) {
    return validationError({ note: ['Pilih setidaknya satu field untuk diperbarui.'] })
  }

  const now = nowIso()
  let deliveryExpiresAt = row.delivery_expires_at
  if (fulfillmentStatus === 'sent') {
    if (!deliveryExpiresAt) deliveryExpiresAt = addDaysIso(30)
    orderStatus = 'completed'
  }
  const workConfig = parseJson<Record<string, unknown>>(row.work_config, {})
  if (deliveryUrl) workConfig.deliveryUrl = deliveryUrl
  if (typeof body.vendorLabel === 'string' && body.vendorLabel.trim()) {
    workConfig.vendorLabel = body.vendorLabel.trim().slice(0, 200)
  }
  if (typeof body.courierLabel === 'string' && body.courierLabel.trim()) {
    workConfig.courierLabel = body.courierLabel.trim().slice(0, 200)
  }
  if (typeof body.trackingNumber === 'string' && body.trackingNumber.trim()) {
    workConfig.trackingNumber = body.trackingNumber.trim().slice(0, 200)
  }
  if (typeof body.etaDate === 'string' && body.etaDate.trim()) {
    workConfig.etaDate = body.etaDate.trim().slice(0, 100)
  }

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE orders SET status = ?, work_status = ?, fulfillment_status = ?, shipping_status = ?,
       delivery_url = ?, delivery_expires_at = ?, work_config = ?, updated_at = ? WHERE id = ?`,
    ).bind(
      orderStatus,
      workStatus,
      fulfillmentStatus,
      shippingStatus,
      deliveryUrl,
      deliveryExpiresAt,
      JSON.stringify(workConfig),
      now,
      orderId,
    ),
    env.DB.prepare(
      `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).bind(randomId('evt'), orderId, admin.id, changes.join(', ') || 'progress:note', note, now),
  ])

  const bundle = await getOrderBundle(env, orderId)
  return json({ data: bundle })
}

export async function handleAdminShippingQuote(env: Env, orderId: string, request: Request, admin: AdminUser): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderById(env, orderId)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const body = (await readJson(request)) ?? {}
  const amount = typeof body.amount === 'number' ? Math.round(body.amount) : Number.NaN
  const fields: Record<string, string[]> = {}
  if (!Number.isFinite(amount) || amount <= 0) fields.amount = ['Nominal ongkir harus lebih dari 0.']
  if (amount > 100_000_000) fields.amount = ['Nominal ongkir terlalu besar.']
  const courierLabel = typeof body.courierLabel === 'string' ? body.courierLabel.trim().slice(0, 200) : null
  const transitDays =
    typeof body.transitDays === 'number' && Number.isFinite(body.transitDays)
      ? Math.max(0, Math.round(body.transitDays))
      : null
  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null
  if (Object.keys(fields).length > 0) return validationError(fields)

  const now = nowIso()
  const workConfig = parseJson<Record<string, unknown>>(row.work_config, {})
  workConfig.shippingQuote = { amount, courierLabel, transitDays, quotedAt: now }
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE orders SET shipping_amount = ?, shipping_status = 'awaiting_customer_approval',
       shipping_payment_status = 'quoted', work_config = ?, updated_at = ? WHERE id = ?`,
    ).bind(amount, JSON.stringify(workConfig), now, orderId),
    env.DB.prepare(
      `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
       VALUES (?, ?, ?, 'shipping:quote_set', ?, ?)`,
    ).bind(randomId('evt'), orderId, admin.id, note ?? `${formatRupiah(amount)}${courierLabel ? ` via ${courierLabel}` : ''}`, now),
  ])
  return json({ data: await getOrderBundle(env, orderId) })
}

export async function handleAdminPreview(env: Env, orderId: string, request: Request, admin: AdminUser): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderById(env, orderId)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const body = (await readJson(request)) ?? {}
  const kind = body.kind === 'proof' ? 'proof' : 'preview'
  const storagePath = str(body.storagePath).trim()
  if (!storagePath) return validationError({ storagePath: ['Tautan/berkas pratinjau wajib diisi.'] })
  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 1000) : null
  const now = nowIso()
  const workConfig = parseJson<Record<string, unknown>>(row.work_config, {})
  workConfig[`last_${kind}`] = { storagePath: storagePath.slice(0, 1000), note, createdAt: now }
  await env.DB.batch([
    env.DB.prepare('UPDATE orders SET work_config = ?, updated_at = ? WHERE id = ?').bind(
      JSON.stringify(workConfig),
      now,
      orderId,
    ),
    env.DB.prepare(
      `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).bind(randomId('evt'), orderId, admin.id, `${kind}:recorded`, note, now),
  ])
  return json({ data: await getOrderBundle(env, orderId) })
}

export async function handleAdminPublish(env: Env, orderId: string, admin: AdminUser): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderById(env, orderId)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const now = nowIso()
  await env.DB.batch([
    env.DB.prepare('UPDATE orders SET updated_at = ? WHERE id = ?').bind(now, orderId),
    env.DB.prepare(
      `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
       VALUES (?, ?, ?, 'publish:recorded', NULL, ?)`,
    ).bind(randomId('evt'), orderId, admin.id, now),
  ])
  return json({ data: await getOrderBundle(env, orderId) })
}

export async function handleAdminRetryDelivery(env: Env, orderId: string, admin: AdminUser): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderById(env, orderId)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  if (row.payment_status !== 'verified') {
    return apiError(409, 'CONFLICT', 'Pengiriman hanya dapat diulangi setelah pembayaran terverifikasi.')
  }
  const now = nowIso()
  const hasDeliveryUrl = Boolean(row.delivery_url && /^https?:\/\//i.test(row.delivery_url))
  if (hasDeliveryUrl) {
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE orders SET fulfillment_status = 'sent', status = 'completed',
         delivery_expires_at = ?, updated_at = ? WHERE id = ?`,
      ).bind(addDaysIso(30), now, orderId),
      env.DB.prepare(
        `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
         VALUES (?, ?, ?, 'fulfillment:retry_sent', 'Tautan pengiriman tersedia untuk pelanggan', ?)`,
      ).bind(randomId('evt'), orderId, admin.id, now),
    ])
  } else {
    await env.DB.batch([
      env.DB.prepare(`UPDATE orders SET fulfillment_status = 'failed', updated_at = ? WHERE id = ?`).bind(now, orderId),
      env.DB.prepare(
        `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
         VALUES (?, ?, ?, 'fulfillment:retry_failed', 'Tautan pengiriman belum diisi admin', ?)`,
      ).bind(randomId('evt'), orderId, admin.id, now),
    ])
  }
  const bundle = await getOrderBundle(env, orderId)
  return json({ data: bundle })
}

export async function handleAdminPipeline(env: Env, orderId: string, request: Request, admin: AdminUser): Promise<Response> {
  await ensureSchema(env.DB)
  const row = await findOrderById(env, orderId)
  if (!row) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const body = (await readJson(request)) ?? {}
  if (!isPipelineStatusValue(body.pipelineStatus)) {
    return validationError({ pipelineStatus: ['Status pipeline tidak dikenal.'] })
  }
  const next = body.pipelineStatus as PipelineStatus
  const now = nowIso()
  await env.DB.batch([
    env.DB.prepare('UPDATE orders SET pipeline_status = ?, updated_at = ? WHERE id = ?').bind(next, now, orderId),
    env.DB.prepare(
      `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
       VALUES (?, ?, ?, ?, NULL, ?)`,
    ).bind(randomId('evt'), orderId, admin.id, `pipeline:${row.pipeline_status}->${next}`, now),
  ])
  return json({ data: await getOrderBundle(env, orderId) })
}

// ===== File uploads & downloads =====

export async function handleAdminCreateOrderFile(env: Env, request: Request, admin: AdminUser): Promise<Response> {
  await ensureSchema(env.DB)
  const contentTypeHeader = request.headers.get('content-type') ?? ''
  let orderId = ''
  let kindRaw = 'other'
  let fileName = ''
  let fileContentType = 'application/octet-stream'
  let sizeBytes: number | null = null
  let bytes: Uint8Array | null = null

  if (contentTypeHeader.includes('multipart/form-data')) {
    const form = await request.formData().catch(() => null)
    if (!form) return validationError({ file: ['Form unggahan tidak terbaca.'] })
    orderId = str(form.get('orderId')).trim()
    kindRaw = str(form.get('kind')).trim() || 'other'
    const file = form.get('file')
    if (!isUploadFile(file)) return validationError({ file: ['Pilih berkas yang akan diunggah.'] })
    if (file.size <= 0) return validationError({ file: ['Berkas kosong tidak dapat diterima.'] })
    if (file.size > 25 * 1024 * 1024) return validationError({ file: ['Ukuran berkas maksimal 25 MB.'] })
    fileName = (file.name || 'berkas').replace(/[\\/\0]/g, '_').slice(0, 200)
    fileContentType = file.type || 'application/octet-stream'
    sizeBytes = file.size
    bytes = new Uint8Array(await file.arrayBuffer())
  } else {
    const body = (await readJson(request)) ?? {}
    orderId = str(body.orderId).trim()
    kindRaw = str(body.kind).trim() || 'other'
    fileName = str(body.fileName).trim().slice(0, 200)
    sizeBytes = typeof body.sizeBytes === 'number' && Number.isFinite(body.sizeBytes) ? Math.max(0, Math.round(body.sizeBytes)) : null
    if (!fileName) return validationError({ fileName: ['Nama berkas wajib diisi.'] })
  }

  if (!orderId) return validationError({ orderId: ['Order wajib dipilih.'] })
  const order = await findOrderById(env, orderId)
  if (!order) return apiError(404, 'NOT_FOUND', 'Order tidak ditemukan.')
  const kind = (ORDER_FILE_KINDS.includes(kindRaw as OrderFile['kind']) ? kindRaw : 'other') as OrderFile['kind']

  const id = randomId('fil')
  const now = nowIso()
  if (bytes) await storeBlob(env.DB, 'file_blobs', 'file_id', id, bytes)
  const record: OrderFile = {
    id,
    orderId,
    kind,
    storagePath: `d1://order-files/${id}`,
    fileName,
    contentType: fileContentType,
    sizeBytes,
    uploadedBy: admin.id,
    isCustomerUpload: false,
    createdAt: now,
  }
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO order_files (
        id, order_id, kind, storage_path, file_name, content_type, size_bytes,
        uploaded_by, is_customer_upload, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    ).bind(id, orderId, kind, record.storagePath, fileName, fileContentType, sizeBytes, admin.id, now),
    env.DB.prepare(
      `INSERT INTO order_events (id, order_id, actor_id, change, note, created_at)
       VALUES (?, ?, ?, 'file:uploaded', ?, ?)`,
    ).bind(randomId('evt'), orderId, admin.id, `${kind}: ${fileName}`, now),
  ])
  return json({ data: record }, 201)
}

function contentDisposition(mode: 'inline' | 'attachment', fileName: string): string {
  const safe = fileName.replace(/["\\\r\n]/g, '_')
  return `${mode}; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}

export async function handleAdminProofFile(env: Env, proofId: string, url: URL): Promise<Response> {
  await ensureSchema(env.DB)
  const proof = await env.DB.prepare('SELECT * FROM payment_proofs WHERE id = ?').bind(proofId).first<ProofRow>()
  if (!proof) return apiError(404, 'NOT_FOUND', 'Bukti pembayaran tidak ditemukan.')
  const bytes = await readBlob(env.DB, 'proof_blobs', 'proof_id', proofId)
  if (!bytes) return apiError(404, 'NOT_FOUND', 'Berkas bukti belum tersedia di penyimpanan.')
  const mode = url.searchParams.get('download') === '1' ? 'attachment' : 'inline'
  const body = bytes.slice().buffer
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': proof.content_type,
      'content-length': String(bytes.length),
      'content-disposition': contentDisposition(mode, proof.file_name),
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

export async function handlePublicFileDownload(env: Env, fileId: string): Promise<Response> {
  await ensureSchema(env.DB)
  const file = await env.DB.prepare('SELECT * FROM order_files WHERE id = ?').bind(fileId).first<FileRow>()
  if (!file) return apiError(404, 'NOT_FOUND', 'File tidak ditemukan.')
  const bytes = await readBlob(env.DB, 'file_blobs', 'file_id', fileId)
  if (!bytes) return apiError(404, 'NOT_FOUND', 'Berkas hanya tersimpan sebagai metadata atau belum diunggah.')
  const body = bytes.slice().buffer
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': file.content_type || 'application/octet-stream',
      'content-length': String(bytes.length),
      'content-disposition': contentDisposition('attachment', file.file_name),
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

// ===== Ebook files =====

export async function handleAdminEbookFiles(env: Env, request?: Request): Promise<Response> {
  await ensureSchema(env.DB)
  if (!request || request.method === 'GET') {
    const result = await env.DB.prepare('SELECT * FROM ebook_files ORDER BY created_at DESC').all<EbookFileRow>()
    return json({ data: (result.results ?? []).map(toEbookFile) })
  }
  const body = (await readJson(request)) ?? {}
  const productId = str(body.productId).trim()
  const fileName = str(body.fileName).trim()
  const product = PRODUCTS.find((p) => p.id === productId)
  const fields: Record<string, string[]> = {}
  if (!product || product.category !== 'ebook') fields.productId = ['Produk tidak ditemukan atau bukan Ebook.']
  if (!fileName) fields.fileName = ['Nama berkas wajib diisi.']
  if (fileName.length > 200) fields.fileName = ['Nama berkas terlalu panjang.']
  if (Object.keys(fields).length > 0) return validationError(fields)
  const id = randomId('ebf')
  const now = nowIso()
  const sizeBytes =
    typeof body.sizeBytes === 'number' && Number.isFinite(body.sizeBytes) && body.sizeBytes >= 0
      ? Math.round(body.sizeBytes)
      : null
  const safeName = fileName.replace(/[\\/\0]/g, '_')
  await env.DB.prepare(
    `INSERT INTO ebook_files (id, product_id, file_name, storage_path, size_bytes, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
  )
    .bind(id, productId, safeName, `${productId}/${safeName}`, sizeBytes, now)
    .run()
  const row = await env.DB.prepare('SELECT * FROM ebook_files WHERE id = ?').bind(id).first<EbookFileRow>()
  return json({ data: row ? toEbookFile(row) : null }, 201)
}

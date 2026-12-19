import { PAYMENT_INSTRUCTIONS } from '../../src/lib/orders/paymentFlow'
import type {
  FulfillmentStatus,
  GenericOrder,
  GenericProductSnapshot,
  OrderDetail,
  OrderEvent,
  OrderFile,
  OrderInstructionSnapshot,
  OrderKind,
  OrderStatus,
  OutboxMessage,
  PaymentInstruction,
  PaymentMethod,
  PaymentProof,
  PaymentProofKind,
  PaymentProofStatus,
  PipelineStatus,
  ShippingPaymentStatus,
  ShippingStatus,
  WorkStatus,
} from '../../src/lib/orders/generic'
import { parseJson } from './http'

/** Ukuran chunk BLOB bukti/file agar aman di bawah batas baris D1. */
export const BLOB_CHUNK_SIZE = 400_000

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS payment_instructions (
    method TEXT PRIMARY KEY,
    account_label TEXT NOT NULL,
    account_detail TEXT NOT NULL,
    instructions TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS order_counters (
    prefix TEXT PRIMARY KEY,
    seq INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_code TEXT NOT NULL UNIQUE,
    order_kind TEXT NOT NULL,
    category TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_snapshot TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT,
    customer_whatsapp TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    instruction_snapshot TEXT NOT NULL,
    total_amount INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'IDR',
    status TEXT NOT NULL DEFAULT 'pending',
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    fulfillment_status TEXT NOT NULL DEFAULT 'pending',
    work_status TEXT NOT NULL DEFAULT 'waiting_payment',
    shipping_status TEXT NOT NULL DEFAULT 'none',
    shipping_payment_status TEXT NOT NULL DEFAULT 'not_applicable',
    shipping_amount INTEGER,
    pipeline_status TEXT NOT NULL DEFAULT 'new',
    access_token_hash TEXT NOT NULL,
    last_review_note TEXT,
    delivery_url TEXT,
    delivery_expires_at TEXT,
    estimated_completion_at TEXT,
    intake_snapshot TEXT NOT NULL DEFAULT '{}',
    estimate_snapshot TEXT,
    work_config TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_code ON orders(order_code)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at)`,
  `CREATE TABLE IF NOT EXISTS order_events (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    actor_id TEXT,
    change TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS payment_proofs (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'product',
    storage_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    content_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'submitted',
    review_note TEXT,
    reviewed_by TEXT,
    reviewed_at TEXT,
    amount INTEGER,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_payment_proofs_order ON payment_proofs(order_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS proof_blobs (
    proof_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    data BLOB NOT NULL,
    PRIMARY KEY (proof_id, chunk_index)
  )`,
  `CREATE TABLE IF NOT EXISTS order_files (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'other',
    storage_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    size_bytes INTEGER,
    uploaded_by TEXT,
    is_customer_upload INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_order_files_order ON order_files(order_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS file_blobs (
    file_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    data BLOB NOT NULL,
    PRIMARY KEY (file_id, chunk_index)
  )`,
  `CREATE TABLE IF NOT EXISTS ebook_files (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    size_bytes INTEGER,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS inquiries (
    id TEXT PRIMARY KEY,
    reference_code TEXT NOT NULL UNIQUE,
    product_id TEXT,
    plan_id TEXT,
    contact_name TEXT NOT NULL,
    business_name TEXT,
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    assigned_to TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at)`,
  `CREATE TABLE IF NOT EXISTS inquiry_events (
    id TEXT PRIMARY KEY,
    inquiry_id TEXT NOT NULL,
    actor_id TEXT,
    old_status TEXT,
    new_status TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_inquiry_events_inquiry ON inquiry_events(inquiry_id, created_at)`,
]

const SEED_INSTRUCTIONS = (Object.keys(PAYMENT_INSTRUCTIONS) as PaymentMethod[]).map((method) => {
  const config = PAYMENT_INSTRUCTIONS[method]
  return {
    method,
    accountLabel: config.accountLabel,
    accountDetail: config.accountDetail,
    instructions: config.instructions.join('\n'),
    isActive: 1,
  }
})

let schemaPromise: Promise<void> | null = null

/** Membuat skema D1 secara lazy (idempoten) + mengisi instruksi pembayaran awal. */
export async function ensureSchema(db: D1Database): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const now = new Date().toISOString()
      const statements = [
        ...SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)),
        ...SEED_INSTRUCTIONS.map((seed) =>
          db
            .prepare(
              `INSERT OR IGNORE INTO payment_instructions
                (method, account_label, account_detail, instructions, is_active, updated_at)
               VALUES (?, ?, ?, ?, ?, ?)`,
            )
            .bind(
              seed.method,
              seed.accountLabel,
              seed.accountDetail,
              seed.instructions,
              seed.isActive,
              now,
            ),
        ),
      ]
      await db.batch(statements)
    })().catch((error) => {
      schemaPromise = null
      throw error
    })
  }
  return schemaPromise
}

// ===== Row types =====

export interface OrderRow {
  id: string
  order_code: string
  order_kind: string
  category: string
  product_id: string
  product_snapshot: string
  customer_name: string
  customer_email: string | null
  customer_whatsapp: string
  payment_method: string
  instruction_snapshot: string
  total_amount: number
  currency: string
  status: string
  payment_status: string
  fulfillment_status: string
  work_status: string
  shipping_status: string
  shipping_payment_status: string
  shipping_amount: number | null
  pipeline_status: string
  access_token_hash: string
  last_review_note: string | null
  delivery_url: string | null
  delivery_expires_at: string | null
  estimated_completion_at: string | null
  intake_snapshot: string
  estimate_snapshot: string | null
  work_config: string
  offer_amount: number | null
  offer_status: string
  customer_approved_at: string | null
  created_at: string
  updated_at: string
}

export interface ProofRow {
  id: string
  order_id: string
  kind: string
  storage_path: string
  file_name: string
  content_type: string
  size_bytes: number
  status: string
  review_note: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  amount: number | null
  created_at: string
}

export interface EventRow {
  id: string
  order_id: string
  actor_id: string | null
  change: string
  note: string | null
  created_at: string
}

export interface FileRow {
  id: string
  order_id: string
  kind: string
  storage_path: string
  file_name: string
  content_type: string
  size_bytes: number | null
  uploaded_by: string | null
  is_customer_upload: number
  created_at: string
}

export interface InstructionRow {
  method: string
  account_label: string
  account_detail: string
  instructions: string
  is_active: number
  updated_at: string
}

export interface InquiryRow {
  id: string
  reference_code: string
  product_id: string | null
  plan_id: string | null
  contact_name: string
  business_name: string | null
  email: string
  phone: string | null
  message: string
  status: string
  assigned_to: string | null
  created_at: string
  updated_at: string
}

export interface InquiryEventRow {
  id: string
  inquiry_id: string
  actor_id: string | null
  old_status: string | null
  new_status: string
  note: string | null
  created_at: string
}

export interface EbookFileRow {
  id: string
  product_id: string
  file_name: string
  storage_path: string
  size_bytes: number | null
  is_active: number
  created_at: string
}

// ===== Mappers =====

export function toGenericOrder(row: OrderRow): GenericOrder {
  return {
    id: row.id,
    orderCode: row.order_code,
    orderKind: row.order_kind as OrderKind,
    productId: row.product_id,
    productSnapshot: parseJson<GenericProductSnapshot>(row.product_snapshot, {
      productId: row.product_id,
      name: row.product_id,
      slug: row.product_id,
    }),
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerWhatsapp: row.customer_whatsapp,
    paymentMethod: row.payment_method as PaymentMethod,
    instructionSnapshot: parseJson<OrderInstructionSnapshot>(row.instruction_snapshot, {
      method: row.payment_method as PaymentMethod,
      accountLabel: '',
      accountDetail: '',
      instructions: '',
    }),
    totalAmount: row.total_amount,
    currency: row.currency,
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as GenericOrder['paymentStatus'],
    fulfillmentStatus: row.fulfillment_status as FulfillmentStatus,
    workStatus: row.work_status as WorkStatus,
    shippingStatus: row.shipping_status as ShippingStatus,
    shippingPaymentStatus: row.shipping_payment_status as ShippingPaymentStatus,
    shippingAmount: row.shipping_amount,
    pipelineStatus: row.pipeline_status as PipelineStatus,
    accessTokenHash: row.access_token_hash,
    lastReviewNote: row.last_review_note,
    deliveryExpiresAt: row.delivery_expires_at,
    estimatedCompletionAt: row.estimated_completion_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    offerAmount: row.offer_amount,
    offerStatus: row.offer_status as 'pending' | 'approved' | 'rejected',
    customerApprovedAt: row.customer_approved_at,
  }
}

export function toOrderDetail(row: OrderRow): OrderDetail {
  return {
    orderId: row.id,
    orderKind: row.order_kind as OrderKind,
    intakeSnapshot: parseJson<Record<string, unknown>>(row.intake_snapshot, {}),
    estimateSnapshot: row.estimate_snapshot
      ? parseJson<Record<string, unknown> | null>(row.estimate_snapshot, null)
      : null,
    workConfig: parseJson<Record<string, unknown>>(row.work_config, {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toPaymentProof(row: ProofRow): PaymentProof {
  return {
    id: row.id,
    orderId: row.order_id,
    kind: row.kind as PaymentProofKind,
    storagePath: row.storage_path,
    fileName: row.file_name,
    contentType: row.content_type,
    sizeBytes: row.size_bytes,
    status: row.status as PaymentProofStatus,
    reviewNote: row.review_note,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    amount: row.amount,
    createdAt: row.created_at,
  }
}

export function toOrderEvent(row: EventRow): OrderEvent {
  return {
    id: row.id,
    orderId: row.order_id,
    actorId: row.actor_id,
    change: row.change,
    note: row.note,
    createdAt: row.created_at,
  }
}

export function toOrderFile(row: FileRow): OrderFile {
  return {
    id: row.id,
    orderId: row.order_id,
    kind: row.kind as OrderFile['kind'],
    storagePath: row.storage_path,
    fileName: row.file_name,
    contentType: row.content_type,
    sizeBytes: row.size_bytes,
    uploadedBy: row.uploaded_by,
    isCustomerUpload: row.is_customer_upload === 1,
    createdAt: row.created_at,
  }
}

export function toInstruction(row: InstructionRow): PaymentInstruction {
  return {
    method: row.method as PaymentMethod,
    accountLabel: row.account_label,
    accountDetail: row.account_detail,
    instructions: row.instructions,
    isActive: row.is_active === 1,
    updatedAt: row.updated_at,
  }
}

export function toEbookFile(row: EbookFileRow) {
  return {
    id: row.id,
    productId: row.product_id,
    fileName: row.file_name,
    storagePath: row.storage_path,
    sizeBytes: row.size_bytes,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  }
}

export const EMPTY_OUTBOX: OutboxMessage[] = []

export async function nextOrderCode(db: D1Database, prefix: string): Promise<string> {
  const row = await db
    .prepare(
      `INSERT INTO order_counters (prefix, seq) VALUES (?, 1)
       ON CONFLICT(prefix) DO UPDATE SET seq = seq + 1
       RETURNING seq`,
    )
    .bind(prefix)
    .first<{ seq: number }>()
  const seq = Number(row?.seq ?? 1)
  return `DBX-${prefix}-${String(seq).padStart(4, '0')}`
}

// ===== BLOB helpers =====

function toUint8Array(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  }
  if (Array.isArray(value)) return Uint8Array.from(value as number[])
  if (typeof value === 'string') {
    const bytes = new Uint8Array(value.length)
    for (let i = 0; i < value.length; i += 1) bytes[i] = value.charCodeAt(i) & 0xff
    return bytes
  }
  return new Uint8Array(0)
}

export async function storeBlob(
  db: D1Database,
  table: 'proof_blobs' | 'file_blobs',
  idColumn: 'proof_id' | 'file_id',
  id: string,
  bytes: Uint8Array,
): Promise<void> {
  const statements = []
  for (let offset = 0, index = 0; offset < bytes.length; offset += BLOB_CHUNK_SIZE, index += 1) {
    const chunk = bytes.slice(offset, offset + BLOB_CHUNK_SIZE)
    statements.push(
      db
        .prepare(`INSERT INTO ${table} (${idColumn}, chunk_index, data) VALUES (?, ?, ?)`)
        .bind(id, index, chunk),
    )
  }
  if (statements.length > 0) await db.batch(statements)
}

export async function readBlob(
  db: D1Database,
  table: 'proof_blobs' | 'file_blobs',
  idColumn: 'proof_id' | 'file_id',
  id: string,
): Promise<Uint8Array | null> {
  const result = await db
    .prepare(`SELECT data FROM ${table} WHERE ${idColumn} = ? ORDER BY chunk_index ASC`)
    .bind(id)
    .all<{ data: unknown }>()
  const rows = result.results ?? []
  if (rows.length === 0) return null
  const chunks = rows.map((row) => toUint8Array(row.data))
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

import { API_BASE } from '../api/client'
import type {
  GenericOrder,
  OrderDetail,
  PaymentProof,
  OutboxMessage,
  OrderEvent,
  OrderFile,
  PaymentInstruction,
  PaymentMethod,
  WorkStatus,
  FulfillmentStatus,
  PipelineStatus,
} from './generic'

export interface AdminOrderDetail {
  order: GenericOrder
  detail: OrderDetail | null
  proofs: PaymentProof[]
  outbox: OutboxMessage[]
  events: OrderEvent[]
  files: OrderFile[]
}

function fail(message: string): never {
  throw new Error(message)
}

function toGenericOrder(row: Record<string, unknown>): GenericOrder {
  return {
    id: String(row.id ?? ''),
    orderCode: String(row.orderCode ?? row.order_code ?? ''),
    orderKind: (row.orderKind ?? row.kind ?? 'product') as GenericOrder['orderKind'],
    productId: String(row.productId ?? row.product_id ?? ''),
    productSnapshot: {
      productId: String(row.productId ?? row.product_id ?? ''),
      name: String(row.productName ?? row.name ?? ''),
      slug: String(row.productSlug ?? row.slug ?? ''),
      category: String(row.category ?? ''),
      categoryName: row.categoryName ? String(row.categoryName) : undefined,
    },
    customerName: String(row.customerName ?? row.customer_name ?? ''),
    customerEmail: row.customerEmail ? String(row.customerEmail) : null,
    customerWhatsapp: String(row.customerWhatsapp ?? row.customer_whatsapp ?? ''),
    paymentMethod: (row.paymentMethod ?? row.payment_method ?? 'transfer') as GenericOrder['paymentMethod'],
    instructionSnapshot: {
      method: (row.paymentMethod ?? row.payment_method ?? 'transfer') as PaymentMethod,
      accountLabel: String(row.accountLabel ?? ''),
      accountDetail: String(row.accountDetail ?? ''),
      instructions: String(row.instructions ?? ''),
    },
    totalAmount: Number(row.totalAmount ?? row.total_amount ?? 0),
    currency: String(row.currency ?? 'IDR'),
    status: (row.status ?? 'pending') as GenericOrder['status'],
    paymentStatus: (row.paymentStatus ?? row.payment_status ?? 'pending') as GenericOrder['paymentStatus'],
    fulfillmentStatus: (row.fulfillmentStatus ?? row.fulfillment_status ?? 'pending') as GenericOrder['fulfillmentStatus'],
    workStatus: (row.workStatus ?? row.work_status ?? 'waiting_payment') as GenericOrder['workStatus'],
    shippingStatus: (row.shippingStatus ?? row.shipping_status ?? 'none') as GenericOrder['shippingStatus'],
    shippingPaymentStatus: (row.shippingPaymentStatus ?? row.shipping_payment_status ?? 'not_applicable') as GenericOrder['shippingPaymentStatus'],
    shippingAmount: row.shippingAmount != null ? Number(row.shippingAmount) : null,
    pipelineStatus: (row.pipelineStatus ?? row.pipeline_status ?? 'new') as GenericOrder['pipelineStatus'],
    accessTokenHash: '',
    lastReviewNote: row.lastReviewNote ? String(row.lastReviewNote) : null,
    deliveryExpiresAt: row.deliveryExpiresAt ? String(row.deliveryExpiresAt) : null,
    estimatedCompletionAt: row.estimatedCompletionAt ? String(row.estimatedCompletionAt) : null,
    createdAt: String(row.createdAt ?? ''),
    updatedAt: String(row.updatedAt ?? ''),
    offerAmount: row.offerAmount != null ? Number(row.offerAmount) : null,
    offerStatus: (row.offerStatus ?? 'pending') as GenericOrder['offerStatus'],
    customerApprovedAt: row.customerApprovedAt ? String(row.customerApprovedAt) : null,
  }
}

function toPaymentProof(row: Record<string, unknown>): PaymentProof {
  return {
    id: String(row.proofId ?? row.id ?? ''),
    orderId: String(row.orderId ?? row.order_id ?? ''),
    kind: (row.proofKind ?? row.kind ?? 'product') as PaymentProof['kind'],
    storagePath: String(row.proofStoragePath ?? row.storage_path ?? ''),
    fileName: String(row.proofFileName ?? row.file_name ?? ''),
    contentType: String(row.proofContentType ?? row.content_type ?? 'application/octet-stream'),
    sizeBytes: Number(row.proofSizeBytes ?? row.size_bytes ?? 0),
    status: (row.proofStatus ?? row.status ?? 'submitted') as PaymentProof['status'],
    reviewNote: row.reviewNote ? String(row.reviewNote) : null,
    reviewedBy: row.reviewedBy ? String(row.reviewedBy) : null,
    reviewedAt: row.reviewedAt ? String(row.reviewedAt) : null,
    amount: null,
    createdAt: String(row.proofCreatedAt ?? row.created_at ?? ''),
  }
}

function toAdminOrderDetail(row: Record<string, unknown>): AdminOrderDetail {
  const order = toGenericOrder(row)
  const proofs: PaymentProof[] = []
  if (row.proofId || row.proofFileName) {
    proofs.push(toPaymentProof(row))
  }
  const intakeSnapshot = row.intakeSnapshot
    ? typeof row.intakeSnapshot === 'string'
      ? JSON.parse(row.intakeSnapshot)
      : row.intakeSnapshot
    : {}
  const estimateSnapshot = row.estimateSnapshot
    ? typeof row.estimateSnapshot === 'string'
      ? JSON.parse(row.estimateSnapshot)
      : row.estimateSnapshot
    : null
  const workConfig = row.workConfig
    ? typeof row.workConfig === 'string'
      ? JSON.parse(row.workConfig)
      : row.workConfig
    : {}
  return {
    order,
    detail: {
      orderId: order.id,
      orderKind: order.orderKind,
      intakeSnapshot,
      estimateSnapshot,
      workConfig,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
    proofs,
    outbox: [],
    events: [],
    files: [],
  }
}

async function demoFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { ...(isFormData ? {} : { 'Content-Type': 'application/json' }), ...(init?.headers ?? {}) },
    credentials: 'include',
    ...init,
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: { message?: string } | string }
      | null
    const message =
      typeof body?.error === 'string' ? body.error : body?.error?.message
    fail(message ?? 'Permintaan admin belum dapat diproses. Coba lagi.')
  }
  const body = (await response.json()) as { data: T }
  return body.data
}

export async function listAdminOrders(filters?: { kind?: string; status?: string }): Promise<GenericOrder[]> {
  let path = '/admin/orders'
  const params = new URLSearchParams()
  params.set('scope', 'generic')
  if (filters?.kind) params.set('kind', filters.kind)
  if (filters?.status) params.set('status', filters.status)
  path += '?' + params.toString()
  const rows = await demoFetch<Record<string, unknown>[]>(path)
  return rows.map(toGenericOrder)
}

export async function getAdminOrderDetail(orderId: string): Promise<AdminOrderDetail> {
  const row = await demoFetch<Record<string, unknown>>(`/admin/orders/${orderId}`)
  return toAdminOrderDetail(row)
}

export interface ProofReviewResult {
  orderId: string
  orderCode: string
  paymentStatus: string
  proofStatus: string
  verifiedBy: string | null
  reviewedAt: string
  reviewNote: string | null
}

export async function verifyPaymentProof(
  orderId: string,
  decision: 'approve' | 'reject',
  note: string | null,
): Promise<ProofReviewResult> {
  return demoFetch<ProofReviewResult>(`/admin/orders/${orderId}/review`, {
    method: 'POST',
    body: JSON.stringify({ decision, note }),
  })
}

export async function updateOrderProgress(
  orderId: string,
  updates: {
    workStatus?: WorkStatus
    fulfillmentStatus?: FulfillmentStatus
    deliveryUrl?: string
    note?: string
  },
): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}/progress`, {
    method: 'POST',
    body: JSON.stringify(updates),
  })
}

export async function setShippingQuote(
  orderId: string,
  amount: number,
  courierLabel: string | null,
  transitDays: number | null,
  note: string | null,
): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}/shipping-quote`, {
    method: 'POST',
    body: JSON.stringify({ amount, courierLabel, transitDays, note }),
  })
}

export async function sendInvitationPreview(
  orderId: string,
  kind: 'preview' | 'proof',
  storagePath: string,
  note: string | null,
): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}/preview`, {
    method: 'POST',
    body: JSON.stringify({ kind, storagePath, note }),
  })
}

export async function publishInvitation(orderId: string): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}/publish`, { method: 'POST' })
}

export async function updateInvitationProgress(
  orderId: string,
  action: 'start_production' | 'complete_production' | 'production_issue' | 'ship' | 'delivered' | 'manual_handover',
  params: {
    vendorLabel?: string
    courierLabel?: string
    trackingNumber?: string
    etaDate?: string
    note?: string
  },
): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}/progress`, {
    method: 'POST',
    body: JSON.stringify({ action, ...params }),
  })
}

export async function retryOrderDelivery(orderId: string): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}/retry-delivery`, { method: 'POST' })
}

export async function setOrderPipelineStatus(
  orderId: string,
  pipelineStatus: PipelineStatus,
): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}/pipeline`, {
    method: 'POST',
    body: JSON.stringify({ pipelineStatus }),
  })
}

export async function createConsultationOffer(
  orderCode: string,
  offerAmount: number,
  offerStatus: 'pending' | 'approved' | 'rejected',
  reviewNote?: string | null,
): Promise<GenericOrder> {
  return demoFetch<GenericOrder>(`/admin/orders/${encodeURIComponent(orderCode)}/offer`, {
    method: 'POST',
    body: JSON.stringify({ offerAmount, offerStatus, reviewNote: reviewNote ?? null }),
  })
}

export async function listAdminInstructions(): Promise<PaymentInstruction[]> {
  return demoFetch<PaymentInstruction[]>('/admin/payment-instructions')
}

export async function saveAdminInstruction(
  method: PaymentMethod,
  patch: Pick<PaymentInstruction, 'accountLabel' | 'accountDetail' | 'instructions' | 'isActive'>,
): Promise<PaymentInstruction> {
  return demoFetch<PaymentInstruction>(`/admin/payment-instructions/${method}`, {
    method: 'PUT',
    body: JSON.stringify(patch),
  })
}

export async function uploadOrderFile(input: {
  orderId: string
  kind: OrderFile['kind']
  file: File
}): Promise<OrderFile> {
  const form = new FormData()
  form.append('orderId', input.orderId)
  form.append('kind', input.kind)
  form.append('file', input.file)
  return demoFetch<OrderFile>('/admin/order-files', {
    method: 'POST',
    body: form,
  })
}

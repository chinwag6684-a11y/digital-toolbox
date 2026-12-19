import { API_BASE, safeFetch } from '../api/client'
import type {
  CreateEbookOrderInput,
  CreatedOrderResult,
  CustomerOrderView as EbookCustomerOrderView,
  PaymentInstruction,
  PaymentProof,
} from './orders'
import type {
  CreateGenericOrderInput,
  CreatedGenericOrderResult,
  CustomerOrderView as GenericCustomerOrderView,
  GenericProductSnapshot,
  OrderInstructionSnapshot,
  OrderKind,
  OrderStatus,
  PaymentStatus,
  WorkStatus,
  FulfillmentStatus,
  ShippingStatus,
  ShippingPaymentStatus,
} from './generic'

/**
 * Client publik order (Ebook + Generic) — pola yang sama dengan `submitInquiry`:
 * - Supabase terkonfigurasi → Edge Functions (create-order,
 *   submit-payment-proof, get-order, payment-instructions via tabel publik
 *   yang hanya memuat instruksi aktif).
 * - Selain itu → endpoint demo MSW dengan kontrak respons yang sama.
 * Harga dan snapshot selalu ditentukan server; payload klien tidak membawa
 * nominal.
 */

export class OrderApiError extends Error {
  code?: string
  status?: number
  fields?: Record<string, string[]>

  constructor(message: string, options?: { code?: string; status?: number; fields?: Record<string, string[]> }) {
    super(message)
    this.name = 'OrderApiError'
    this.code = options?.code
    this.status = options?.status
    this.fields = options?.fields
  }
}

async function parseError(response: Response): Promise<OrderApiError> {
  const body = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; fields?: Record<string, string[]> } }
    | null
  const apiError = body?.error
  return new OrderApiError(apiError?.message ?? 'Permintaan belum bisa diproses. Coba lagi sebentar lagi.', {
    code: apiError?.code,
    status: response.status,
    fields: apiError?.fields,
  })
}

export async function fetchPaymentInstructions(): Promise<PaymentInstruction[]> {
  const response = await safeFetch(`${API_BASE}/payment-instructions`)
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: PaymentInstruction[] }
  return body.data
}

// ===== Ebook Order (existing) =====

export async function createEbookOrder(input: CreateEbookOrderInput): Promise<CreatedOrderResult> {
  const response = await safeFetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: CreatedOrderResult }
  return body.data
}

export async function submitPaymentProof(
  orderCode: string,
  accessToken: string,
  file: File,
): Promise<PaymentProof> {
  const form = new FormData()
  form.append('proof', file)

  const response = await safeFetch(`${API_BASE}/orders/${encodeURIComponent(orderCode)}/payment-proof`, {
    method: 'POST',
    headers: { 'X-Order-Access-Token': accessToken },
    credentials: 'include',
    body: form,
  })
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: PaymentProof }
  return body.data
}

export async function fetchEbookOrder(orderCode: string, accessToken: string): Promise<EbookCustomerOrderView> {
  const response = await safeFetch(
    `${API_BASE}/orders/${encodeURIComponent(orderCode)}`,
    { credentials: 'include', headers: { 'X-Order-Access-Token': accessToken } },
  )
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: EbookCustomerOrderView }
  return body.data
}

// ===== Generic Order (10 kategori) =====

export async function createGenericOrder(input: CreateGenericOrderInput): Promise<CreatedGenericOrderResult> {
  const response = await safeFetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      ...input,
      answers: input.intakeData,
      recipient: input.estimate,
    }),
  })
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: CreatedGenericOrderResult }
  return body.data
}

function toCustomerOrderView(row: Record<string, unknown>): GenericCustomerOrderView {
  const productSnapshot: GenericProductSnapshot = {
    productId: String(row.productId ?? row.product_id ?? ''),
    name: String(row.productName ?? row.name ?? ''),
    slug: String(row.productSlug ?? row.slug ?? ''),
    category: String(row.category ?? ''),
    categoryName: row.categoryName ? String(row.categoryName) : undefined,
  }
  const instructionSnapshot: OrderInstructionSnapshot = {
    method: (row.paymentMethod ?? row.payment_method ?? 'transfer') as GenericCustomerOrderView['order']['paymentMethod'],
    accountLabel: String(row.accountLabel ?? ''),
    accountDetail: String(row.accountDetail ?? ''),
    instructions: String(row.instructions ?? ''),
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

  return {
    order: {
      orderCode: String(row.orderCode ?? row.order_code ?? ''),
      kind: (row.kind ?? row.orderKind ?? 'product') as GenericCustomerOrderView['order']['kind'],
      product: productSnapshot,
      customerName: String(row.customerName ?? row.customer_name ?? ''),
      customerEmail: row.customerEmail ? String(row.customerEmail) : null,
      customerWhatsApp: String(row.customerWhatsapp ?? row.customer_whatsapp ?? ''),
      paymentMethod: (row.paymentMethod ?? row.payment_method ?? 'transfer') as GenericCustomerOrderView['order']['paymentMethod'],
      instruction: instructionSnapshot,
      totalAmount: Number(row.totalAmount ?? row.total_amount ?? 0),
      currency: String(row.currency ?? 'IDR'),
      status: (row.status ?? 'pending') as GenericCustomerOrderView['order']['status'],
      paymentStatus: (row.paymentStatus ?? row.payment_status ?? 'pending') as GenericCustomerOrderView['order']['paymentStatus'],
      workStatus: (row.workStatus ?? row.work_status ?? 'waiting_payment') as GenericCustomerOrderView['order']['workStatus'],
      fulfillmentStatus: (row.fulfillmentStatus ?? row.fulfillment_status ?? 'pending') as GenericCustomerOrderView['order']['fulfillmentStatus'],
      shippingStatus: (row.shippingStatus ?? row.shipping_status ?? 'none') as GenericCustomerOrderView['order']['shippingStatus'],
      shippingPaymentStatus: (row.shippingPaymentStatus ?? row.shipping_payment_status ?? 'not_applicable') as GenericCustomerOrderView['order']['shippingPaymentStatus'],
      shippingAmount: row.shippingAmount != null ? Number(row.shippingAmount) : null,
      estimatedCompletionAt: row.estimatedCompletionAt ? String(row.estimatedCompletionAt) : null,
      deliveryExpiresAt: row.deliveryExpiresAt ? String(row.deliveryExpiresAt) : null,
      lastReviewNote: row.lastReviewNote ? String(row.lastReviewNote) : null,
      createdAt: String(row.createdAt ?? ''),
      offerAmount: row.offerAmount != null ? Number(row.offerAmount) : null,
      offerStatus: (row.offerStatus ?? 'pending') as GenericCustomerOrderView['order']['offerStatus'],
      customerApprovedAt: row.customerApprovedAt ? String(row.customerApprovedAt) : null,
    },
    detail: {
      orderId: String(row.id ?? row.order_id ?? ''),
      orderKind: (row.kind ?? row.orderKind ?? 'product') as GenericCustomerOrderView['order']['kind'],
      intakeSnapshot,
      estimateSnapshot,
      workConfig: {},
      createdAt: String(row.createdAt ?? ''),
      updatedAt: String(row.updatedAt ?? ''),
    },
    paymentProofs: [],
    events: [],
    files: [],
  }
}

export async function trackOrder(orderCode: string, accessToken: string): Promise<GenericCustomerOrderView> {
  const response = await safeFetch(
    `${API_BASE}/orders/${encodeURIComponent(orderCode)}/track`,
    { credentials: 'include', headers: { 'X-Order-Access-Token': accessToken } },
  )
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: Record<string, unknown> }
  return toCustomerOrderView(body.data)
}

// Konsultasi: pelanggan menyetujui penawaran harga dari admin
export async function approveOffer(
  orderCode: string,
  accessToken: string,
): Promise<{ orderCode: string; customerApprovedAt: string; message: string }> {
  const response = await safeFetch(
    `${API_BASE}/orders/${encodeURIComponent(orderCode)}/approve-offer`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Order-Access-Token': accessToken },
      credentials: 'include',
      body: JSON.stringify({}),
    },
  )
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: { orderCode: string; customerApprovedAt: string; message: string } }
  return body.data
}

export async function uploadPaymentProof(
  orderCode: string,
  accessToken: string,
  file: File,
  kind: 'product' | 'shipping' = 'product',
): Promise<PaymentProof> {
  const form = new FormData()
  form.append('proof', file)
  form.append('kind', kind)

  const response = await safeFetch(`${API_BASE}/orders/${encodeURIComponent(orderCode)}/payment-proof`, {
    method: 'POST',
    headers: { 'X-Order-Access-Token': accessToken },
    credentials: 'include',
    body: form,
  })
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: PaymentProof }
  return body.data
}

// Re-export types for convenience
export type {
  CreateEbookOrderInput,
  CreatedOrderResult,
  EbookCustomerOrderView as EbookOrderView,
  EbookCustomerOrderView as CustomerOrderView,
  CreateGenericOrderInput,
  CreatedGenericOrderResult,
  GenericCustomerOrderView as GenericOrderView,
  OrderKind,
  OrderStatus,
  PaymentStatus,
  WorkStatus,
  FulfillmentStatus,
  ShippingStatus,
  ShippingPaymentStatus,
}

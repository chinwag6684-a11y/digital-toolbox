import { API_BASE } from '../api/client'
import type {
  EbookFileRecord,
  EbookOrder,
  OutboxMessage,
  PaymentInstruction,
  PaymentMethod,
  PaymentProof,
  OrderEvent,
} from './orders'
import type { PipelineStatus } from './pipeline'

export interface AdminOrderDetail {
  order: EbookOrder
  proofs: PaymentProof[]
  outbox: OutboxMessage[]
  events: OrderEvent[]
}

function fail(message: string): never {
  throw new Error(message)
}

async function demoFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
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

export async function listAdminOrders(): Promise<EbookOrder[]> {
  return demoFetch<EbookOrder[]>('/admin/orders')
}

export async function getAdminOrderDetail(orderId: string): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}`)
}

export async function reviewPaymentProof(
  orderId: string,
  decision: 'approve' | 'reject',
  note: string | null,
): Promise<AdminOrderDetail> {
  return demoFetch<AdminOrderDetail>(`/admin/orders/${orderId}/review`, {
    method: 'POST',
    body: JSON.stringify({ decision, note }),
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

export async function listAdminEbookFiles(): Promise<EbookFileRecord[]> {
  return demoFetch<EbookFileRecord[]>('/admin/ebook-files')
}

export async function registerAdminEbookFile(input: {
  productId: string
  file: File
}): Promise<EbookFileRecord> {
  return demoFetch<EbookFileRecord>('/admin/ebook-files', {
    method: 'POST',
    body: JSON.stringify({
      productId: input.productId,
      fileName: input.file.name,
      sizeBytes: input.file.size,
    }),
  })
}

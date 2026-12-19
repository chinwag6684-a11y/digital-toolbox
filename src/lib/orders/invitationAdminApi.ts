import { API_BASE } from '../api/client'
import type {
  InvitationDesign,
  InvitationDesignOption,
  InvitationEstimate,
  InvitationKind,
  InvitationOrderDetail,
  InvitationPricingTier,
  InvitationProductionStatus,
  InvitationShippingStatus,
  InvitationWorkStatus,
  OrderPreview,
  PreviewKind,
  ShippingPaymentStatus,
  ShippingQuote,
  VendorSla,
} from './invitations'
import type { OrderEvent, OutboxMessage, PaymentMethod } from './orders'
import type { PipelineStatus } from './pipeline'

export type AdminProofKind = 'product' | 'shipping'

export interface AdminInvitationProof {
  id: string
  orderId: string
  kind: AdminProofKind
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

export interface AdminInvitationOrder {
  id: string
  orderCode: string
  kind: InvitationKind
  productId: string
  productName: string
  customerName: string
  customerEmail: string | null
  customerWhatsapp: string
  paymentMethod: PaymentMethod
  totalAmount: number
  currency: string
  status: string
  paymentStatus: string
  shippingPaymentStatus: ShippingPaymentStatus
  shippingAmount: number | null
  workStatus: InvitationWorkStatus
  productionStatus: InvitationProductionStatus
  shippingStatus: InvitationShippingStatus
  fulfillmentStatus: string
  pipelineStatus: PipelineStatus
  lastReviewNote: string | null
  detail: InvitationOrderDetail | null
  estimate: InvitationEstimate | null
  createdAt: string
  updatedAt: string
}

export interface AdminInvitationDetail {
  order: AdminInvitationOrder
  proofs: AdminInvitationProof[]
  previews: OrderPreview[]
  shippingQuote: ShippingQuote | null
  outbox: OutboxMessage[]
  events: OrderEvent[]
  publicSlug: string | null
  shipment: { courierLabel: string; trackingNumber: string; etaDate: string | null; status: string } | null
  production: { vendorLabel: string | null; status: string; note: string | null } | null
}

export interface AdminDesignCatalogEntry {
  design: InvitationDesign
  options: InvitationDesignOption[]
  tiers: InvitationPricingTier[]
  slas: VendorSla[]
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
      | { error?: { message?: string; fields?: Record<string, string[]> } | string }
      | null
    const fields = typeof body?.error === 'object' ? body.error?.fields : undefined
    const firstField = fields ? Object.values(fields)[0]?.[0] : undefined
    const message =
      (typeof body?.error === 'string' ? body.error : body?.error?.message) ?? firstField
    fail(message ?? 'Permintaan admin belum dapat diproses. Coba lagi.')
  }
  const body = (await response.json()) as { data: T }
  return body.data
}

export async function listAdminInvitationOrders(): Promise<AdminInvitationOrder[]> {
  return demoFetch<AdminInvitationOrder[]>('/admin/invitations')
}

export async function getAdminInvitationDetail(orderId: string): Promise<AdminInvitationDetail> {
  return demoFetch<AdminInvitationDetail>(`/admin/invitations/${orderId}`)
}

export async function reviewInvitationProductProof(
  orderId: string,
  decision: 'approve' | 'reject',
  note: string | null,
): Promise<AdminInvitationDetail> {
  await demoFetch<unknown>(`/admin/invitations/${orderId}/review-product`, {
    method: 'POST',
    body: JSON.stringify({ decision, note }),
  })
  return getAdminInvitationDetail(orderId)
}

export async function setAdminShippingQuote(
  orderId: string,
  input: { amount: number; courierLabel: string | null; estimatedTransitDays: number | null; adminNote: string | null },
): Promise<AdminInvitationDetail> {
  await demoFetch<unknown>(`/admin/invitations/${orderId}/shipping-quote`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return getAdminInvitationDetail(orderId)
}

export async function reviewInvitationShippingProof(
  orderId: string,
  decision: 'approve' | 'reject',
  note: string | null,
): Promise<AdminInvitationDetail> {
  await demoFetch<unknown>(`/admin/invitations/${orderId}/review-shipping`, {
    method: 'POST',
    body: JSON.stringify({ decision, note }),
  })
  return getAdminInvitationDetail(orderId)
}

export async function sendInvitationPreview(
  orderId: string,
  input: { kind: PreviewKind; file: File | null; fileName?: string; adminNote: string | null },
): Promise<AdminInvitationDetail> {
  await demoFetch<unknown>(`/admin/invitations/${orderId}/previews`, {
    method: 'POST',
    body: JSON.stringify({
      kind: input.kind,
      fileName: input.file?.name ?? input.fileName ?? `${input.kind}.pdf`,
      adminNote: input.adminNote,
    }),
  })
  return getAdminInvitationDetail(orderId)
}

export async function publishInvitation(orderId: string): Promise<AdminInvitationDetail> {
  await demoFetch<unknown>(`/admin/invitations/${orderId}/publish`, { method: 'POST' })
  return getAdminInvitationDetail(orderId)
}

type ProgressAction = 'start' | 'complete' | 'issue' | 'ship' | 'delivered' | 'manual_handover'

export async function updateInvitationProgress(
  orderId: string,
  input: {
    action: ProgressAction
    vendorLabel?: string | null
    courierLabel?: string | null
    trackingNumber?: string | null
    etaDate?: string | null
    note?: string | null
  },
): Promise<AdminInvitationDetail> {
  if (input.action === 'ship') {
    await demoFetch<unknown>(`/admin/invitations/${orderId}/shipment`, {
      method: 'POST',
      body: JSON.stringify({
        courierLabel: input.courierLabel ?? '',
        trackingNumber: input.trackingNumber ?? '',
        etaDate: input.etaDate ?? null,
      }),
    })
  } else if (input.action === 'delivered') {
    await demoFetch<unknown>(`/admin/invitations/${orderId}/delivered`, {
      method: 'POST',
      body: JSON.stringify({ note: input.note ?? null }),
    })
  } else if (input.action === 'manual_handover') {
    await demoFetch<unknown>(`/admin/invitations/${orderId}/manual-handover`, {
      method: 'POST',
      body: JSON.stringify({ note: input.note ?? 'Diserahkan manual ke pelanggan' }),
    })
  } else {
    await demoFetch<unknown>(`/admin/invitations/${orderId}/production`, {
      method: 'POST',
      body: JSON.stringify({
        action: input.action,
        vendorLabel: input.vendorLabel ?? null,
        note: input.note ?? null,
      }),
    })
  }
  return getAdminInvitationDetail(orderId)
}

export async function setInvitationPipelineStatus(
  orderId: string,
  pipelineStatus: PipelineStatus,
): Promise<AdminInvitationDetail> {
  await demoFetch<unknown>(`/admin/invitations/${orderId}/pipeline`, {
    method: 'POST',
    body: JSON.stringify({ pipelineStatus }),
  })
  return getAdminInvitationDetail(orderId)
}

export async function listAdminInvitationDesigns(): Promise<AdminDesignCatalogEntry[]> {
  return demoFetch<AdminDesignCatalogEntry[]>('/admin/invitation-designs')
}

export async function saveAdminInvitationDesign(design: InvitationDesign): Promise<InvitationDesign> {
  return demoFetch<InvitationDesign>('/admin/invitation-designs', {
    method: 'POST',
    body: JSON.stringify(design),
  })
}

export async function saveAdminInvitationOption(
  designId: string,
  option: InvitationDesignOption,
): Promise<InvitationDesignOption> {
  return demoFetch<never>(`/admin/invitation-designs/${designId}/options`, {
    method: 'POST',
    body: JSON.stringify(option),
  })
}

export async function saveAdminInvitationTier(
  designId: string,
  tier: InvitationPricingTier,
): Promise<InvitationPricingTier> {
  return demoFetch<InvitationPricingTier>(`/admin/invitation-designs/${designId}/tiers`, {
    method: 'POST',
    body: JSON.stringify(tier),
  })
}

export async function saveAdminVendorSla(designId: string, sla: VendorSla): Promise<VendorSla> {
  return demoFetch<VendorSla>(`/admin/invitation-designs/${designId}/slas`, {
    method: 'POST',
    body: JSON.stringify(sla),
  })
}

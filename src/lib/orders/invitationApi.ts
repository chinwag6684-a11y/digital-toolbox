import { API_BASE } from '../api/client'
import { OrderApiError } from './api'
import type {
  CreateInvitationOrderInput,
  InvitationCustomerView,
  InvitationDesign,
  InvitationDesignOption,
  InvitationOrderDetail,
  InvitationPricingTier,
  InvitationQuote,
  PublicInvitationContent,
} from './invitations'
import type { PaymentProof } from './orders'
import type { PaymentMethod } from './orders'

/**
 * Client publik undangan — pola yang sama dengan order Ebook:
 * Supabase → Edge Functions (create-invitation-order, get-invitation-order,
 * submit-payment-proof), selain itu → MSW dengan kontrak yang sama.
 * Harga/estimasi dihitung server; email opsional, WhatsApp wajib.
 */

export interface DesignCatalogEntry {
  design: InvitationDesign
  options: InvitationDesignOption[]
  tiers: InvitationPricingTier[]
}

export interface CreatedInvitationOrder {
  orderCode: string
  accessToken: string
  totalAmount: number
  kind: 'digital' | 'print'
  instructionSnapshot: {
    method: PaymentMethod
    accountLabel: string
    accountDetail: string
    instructions: string
  }
  estimate: InvitationQuote['estimate']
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

function fnUrl(_name: string): string | null {
  return null
}

function fnHeaders(): Record<string, string> {
  return {}
}

export async function fetchInvitationDesigns(productId: string): Promise<DesignCatalogEntry[]> {
  const response = await fetch(`${API_BASE}/invitation-designs?productId=${encodeURIComponent(productId)}`)
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: DesignCatalogEntry[] }
  return body.data
}

export function mapDesign(row: Record<string, unknown>): InvitationDesign {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    kind: row.kind as InvitationDesign['kind'],
    name: String(row.name),
    templateKey: String(row.template_key),
    shapeLabel: typeof row.shape_label === 'string' ? row.shape_label : null,
    packageLabel: String(row.package_label ?? ''),
    priceAmount: typeof row.price_amount === 'number' ? row.price_amount : null,
    revisionLimit: Number(row.revision_limit ?? 0),
    extraRevisionPrice: typeof row.extra_revision_price === 'number' ? row.extra_revision_price : null,
    designWorkdays: typeof row.design_workdays === 'number' ? row.design_workdays : null,
    requiresPhoto: row.requires_photo === true,
    requiresRsvpContact: row.requires_rsvp_contact === true,
    minQty: typeof row.min_qty === 'number' ? row.min_qty : null,
    orderMultiple: typeof row.order_multiple === 'number' ? row.order_multiple : null,
    isPublished: row.is_published === true,
    previewNote: typeof row.preview_note === 'string' ? row.preview_note : null,
  }
}

export function mapOption(row: Record<string, unknown>): InvitationDesignOption {
  return {
    id: String(row.id),
    designId: String(row.design_id),
    group: row.group_key as InvitationDesignOption['group'],
    label: String(row.label),
    priceDeltaPerPiece: Number(row.price_delta_per_piece ?? 0),
    isActive: row.is_active === true,
  }
}

export function mapTier(row: Record<string, unknown>): InvitationPricingTier {
  return {
    id: String(row.id),
    designId: String(row.design_id),
    minQty: Number(row.min_qty),
    maxQty: typeof row.max_qty === 'number' ? row.max_qty : null,
    pricePerPiece: Number(row.price_per_piece),
  }
}

export async function quoteInvitationOrder(input: {
  productId: string
  designId: string
  quantity: number | null
  optionIds: string[]
}): Promise<InvitationQuote> {
  const url = fnUrl('create-invitation-order')
  if (url) {
    const response = await fetch(url, {
      method: 'POST',
      headers: fnHeaders(),
      body: JSON.stringify({ action: 'quote', ...input }),
    })
    if (!response.ok) throw await parseError(response)
    return ((await response.json()) as { data: InvitationQuote }).data
  }
  const response = await fetch(`${API_BASE}/invitations/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })
  if (!response.ok) throw await parseError(response)
  return ((await response.json()) as { data: InvitationQuote }).data
}

export async function createInvitationOrder(
  input: CreateInvitationOrderInput,
): Promise<CreatedInvitationOrder> {
  const url = fnUrl('create-invitation-order')
  if (url) {
    const response = await fetch(url, {
      method: 'POST',
      headers: fnHeaders(),
      body: JSON.stringify({ action: 'create', ...input }),
    })
    if (!response.ok) throw await parseError(response)
    return ((await response.json()) as { data: CreatedInvitationOrder }).data
  }
  const response = await fetch(`${API_BASE}/invitations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as {
    data: {
      order: {
        orderCode: string
        totalAmount: number
        instructionSnapshot: CreatedInvitationOrder['instructionSnapshot']
        estimate: CreatedInvitationOrder['estimate']
        detail: InvitationOrderDetail
      }
      accessToken: string
    }
  }
  return {
    orderCode: body.data.order.orderCode,
    accessToken: body.data.accessToken,
    totalAmount: body.data.order.totalAmount,
    kind: body.data.order.detail.kind,
    instructionSnapshot: body.data.order.instructionSnapshot,
    estimate: body.data.order.estimate,
  }
}

export async function submitInvitationProof(
  orderCode: string,
  accessToken: string,
  kind: 'product' | 'shipping',
  file: File,
): Promise<PaymentProof> {
  const form = new FormData()
  form.append('proof', file)
  form.append('kind', kind)

  const endpoint = kind === 'shipping' ? 'shipping-proof' : 'payment-proof'
  const response = await fetch(`${API_BASE}/invitations/${encodeURIComponent(orderCode)}/${endpoint}`, {
    method: 'POST',
    headers: { 'X-Order-Access-Token': accessToken },
    credentials: 'include',
    body: form,
  })
  if (!response.ok) throw await parseError(response)
  const raw = ((await response.json()) as { data: Record<string, unknown> }).data
  return {
    id: String(raw.id),
    orderId: String(raw.orderId),
    storagePath: String(raw.storagePath),
    fileName: String(raw.fileName),
    contentType: String(raw.contentType),
    sizeBytes: Number(raw.sizeBytes),
    status: raw.status as PaymentProof['status'],
    reviewNote: typeof raw.reviewNote === 'string' ? raw.reviewNote : null,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : null,
    reviewedAt: typeof raw.reviewedAt === 'string' ? raw.reviewedAt : null,
    createdAt: String(raw.createdAt),
  }
}

export async function fetchInvitationCustomerOrder(
  orderCode: string,
  accessToken: string,
): Promise<InvitationCustomerView> {
  const url = fnUrl('get-invitation-order')
  if (url) {
    const response = await fetch(url, {
      method: 'POST',
      headers: fnHeaders(),
      body: JSON.stringify({ orderCode, accessToken }),
    })
    if (!response.ok) throw await parseError(response)
    return ((await response.json()) as { data: InvitationCustomerView }).data
  }
  const response = await fetch(
    `${API_BASE}/invitations/${encodeURIComponent(orderCode)}`,
    { credentials: 'include', headers: { 'X-Order-Access-Token': accessToken } },
  )
  if (!response.ok) throw await parseError(response)
  return ((await response.json()) as { data: InvitationCustomerView }).data
}

export async function invitationCustomerAction(
  orderCode: string,
  accessToken: string,
  action: 'approve_shipping' | 'approve_preview' | 'request_revision' | 'approve_revision_charge',
  options: { previewId?: string; note?: string | null } = {},
): Promise<InvitationCustomerView> {
  const url = fnUrl('get-invitation-order')
  if (url) {
    const response = await fetch(url, {
      method: 'POST',
      headers: fnHeaders(),
      body: JSON.stringify({ orderCode, accessToken, action, ...options }),
    })
    if (!response.ok) throw await parseError(response)
    return ((await response.json()) as { data: InvitationCustomerView }).data
  }
  if (action === 'approve_shipping') {
    const response = await fetch(`${API_BASE}/invitations/${encodeURIComponent(orderCode)}/shipping-approval`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ accessToken }),
    })
    if (!response.ok) throw await parseError(response)
    return ((await response.json()) as { data: InvitationCustomerView }).data
  }
  if (action === 'approve_revision_charge') {
    const response = await fetch(
      `${API_BASE}/invitations/${encodeURIComponent(orderCode)}/revision-charge-approval`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ accessToken, previewId: options.previewId ?? '' }),
      },
    )
    if (!response.ok) throw await parseError(response)
    return ((await response.json()) as { data: InvitationCustomerView }).data
  }
  const response = await fetch(`${API_BASE}/invitations/${encodeURIComponent(orderCode)}/preview-response`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      accessToken,
      previewId: options.previewId ?? '',
      action: action === 'approve_preview' ? 'approve' : 'request_revision',
      note: options.note ?? null,
    }),
  })
  if (!response.ok) throw await parseError(response)
  return ((await response.json()) as { data: InvitationCustomerView }).data
}

export async function fetchPublicInvitation(slug: string): Promise<PublicInvitationContent> {
  const response = await fetch(`${API_BASE}/public-invitations/${encodeURIComponent(slug)}`)
  if (!response.ok) throw await parseError(response)
  return ((await response.json()) as { data: PublicInvitationContent }).data
}

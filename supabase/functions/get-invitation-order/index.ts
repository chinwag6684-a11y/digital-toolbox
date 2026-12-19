// Edge Function: get-invitation-order
// Pelacakan & aksi pelanggan undangan (D-24): POST JSON
// { orderCode, accessToken, action?, previewId?, note? }.
// Token diverifikasi terhadap hash SHA-256; aksi memakai RPC
// invitation_customer_action (migration 0018, service_role).
// Deploy: supabase functions deploy get-invitation-order

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ORDER_CODE_RE = /^ORD-[0-9]{8}-[A-Z0-9]{6}$/

function resolveAllowedOrigin(req: Request): string {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  const origin = req.headers.get('origin') ?? ''
  if (configured.length === 0) {
    if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin
    return 'http://localhost:5174'
  }
  if (origin && configured.includes(origin)) return origin
  return configured[0]
}

function corsHeaders(req: Request): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': resolveAllowedOrigin(req),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function jsonResponse(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(req) },
  })
}

function apiError(req: Request, code: string, message: string, status: number) {
  return jsonResponse(req, { error: { code, message } }, status)
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

type Row = Record<string, unknown>

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) })
  if (req.method !== 'POST') return apiError(req, 'METHOD_NOT_ALLOWED', 'Metode tidak diizinkan.', 405)

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const orderCode = typeof body.orderCode === 'string' ? body.orderCode.trim() : ''
  const accessToken = typeof body.accessToken === 'string' ? body.accessToken : ''
  const action = typeof body.action === 'string' ? body.action : null
  if (!ORDER_CODE_RE.test(orderCode)) {
    return apiError(req, 'NOT_FOUND', 'Order tidak ditemukan.', 404)
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  )

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('order_code', orderCode)
    .maybeSingle()
  if (error || !order) return apiError(req, 'NOT_FOUND', 'Order tidak ditemukan.', 404)

  const tokenHash = await sha256Hex(accessToken)
  if (!accessToken || tokenHash !== order.access_token_hash) {
    return apiError(req, 'FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
  }

  if (action) {
    const allowed = ['approve_shipping', 'approve_preview', 'request_revision', 'approve_revision_charge']
    if (!allowed.includes(action)) {
      return apiError(req, 'VALIDATION_ERROR', 'Aksi pelanggan tidak dikenal.', 400)
    }
    const { error: rpcError } = await supabase.rpc('invitation_customer_action', {
      p_order_code: orderCode,
      p_access_token: accessToken,
      p_action: action,
      p_preview_id: typeof body.previewId === 'string' && body.previewId ? body.previewId : null,
      p_note: typeof body.note === 'string' ? body.note : null,
    })
    if (rpcError) {
      const code = (rpcError as { code?: string }).code
      const message = rpcError.message || 'Tanggapan belum dapat disimpan.'
      if (code === '42501') return apiError(req, 'FORBIDDEN', message, 403)
      if (code === '22023') return apiError(req, 'CONFLICT', message, 409)
      return apiError(req, 'INTERNAL', 'Tanggapan belum dapat disimpan. Coba lagi sebentar lagi.', 500)
    }
  }

  const orderId = order.id as string
  const [detailRes, previewsRes, quotesRes, shipmentRes, pubRes] = await Promise.all([
    supabase.from('invitation_order_details').select('*').eq('order_id', orderId).maybeSingle(),
    supabase.from('order_previews').select('*').eq('order_id', orderId).order('created_at', { ascending: true }),
    supabase.from('shipping_quotes').select('*').eq('order_id', orderId).order('created_at', { ascending: false }).limit(1),
    supabase.from('shipments').select('*').eq('order_id', orderId).maybeSingle(),
    supabase.from('invitation_publications').select('slug').eq('order_id', orderId).maybeSingle(),
  ])

  const detail = (detailRes.data ?? null) as Row | null
  const snapshot = (order.product_snapshot ?? {}) as Row
  const designSnapshot = (detail?.design_snapshot ?? {}) as Row
  const estimate = (detail?.estimate_snapshot ?? {
    previewReadyDate: null, productionReadyDate: null, shipDate: null,
    arrivalFrom: null, arrivalTo: null, productionComplete: false,
    transitComplete: false, reasons: [], assumptions: [],
  }) as Row
  const quoteRow = ((quotesRes.data ?? [])[0] ?? null) as Row | null
  const shipment = (shipmentRes.data ?? null) as Row | null
  const slug = pubRes.data ? String((pubRes.data as Row).slug ?? '') : ''
  const baseOrigin = resolveAllowedOrigin(req)

  return jsonResponse(req, {
    data: {
      orderCode: order.order_code,
      kind: order.order_kind === 'invitation_print' ? 'print' : 'digital',
      productName: typeof snapshot.name === 'string' ? snapshot.name : '',
      designName: typeof designSnapshot.name === 'string' ? designSnapshot.name : '',
      totalAmount: Number(order.total_amount),
      currency: order.currency,
      paymentMethod: order.payment_method,
      status: order.status,
      paymentStatus: order.payment_status,
      shippingPaymentStatus: order.shipping_payment_status,
      shippingAmount: order.shipping_amount === null ? null : Number(order.shipping_amount),
      workStatus: order.work_status,
      productionStatus: order.production_status,
      shippingStatus: order.shipping_status,
      lastReviewNote: order.last_review_note,
      estimate,
      previews: ((previewsRes.data ?? []) as Row[]).map((row) => ({
        id: String(row.id),
        orderId: String(row.order_id),
        kind: row.kind,
        version: Number(row.version),
        storagePath: String(row.storage_path),
        status: row.status,
        adminNote: row.admin_note ?? null,
        customerNote: row.customer_note ?? null,
        revisionChargeAmount: row.revision_charge_amount === null ? null : Number(row.revision_charge_amount),
        revisionChargeApproved: row.revision_charge_approved === true,
        sentAt: row.sent_at ?? null,
        respondedAt: row.responded_at ?? null,
        createdAt: String(row.created_at),
      })),
      shippingQuote: quoteRow
        ? {
            id: String(quoteRow.id),
            orderId: String(quoteRow.order_id),
            amount: Number(quoteRow.amount),
            courierLabel: quoteRow.courier_label ?? null,
            estimatedTransitDays: quoteRow.estimated_transit_days ?? null,
            adminNote: quoteRow.admin_note ?? null,
            status: quoteRow.status,
            createdAt: String(quoteRow.created_at),
          }
        : null,
      publicSlug: slug || null,
      publicUrl: slug ? `${baseOrigin}/undangan/${slug}` : null,
      courierLabel: shipment
        ? String(shipment.courier_label ?? '')
        : (quoteRow?.courier_label as string | null | undefined) ?? null,
      trackingNumber: shipment ? String(shipment.tracking_number ?? '') : null,
      createdAt: String(order.created_at),
    },
  })
})

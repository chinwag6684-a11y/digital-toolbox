// Edge Function: get-order
// Pelacakan order tamu (D-24): POST JSON { orderCode, accessToken }.
// Token diverifikasi terhadap hash SHA-256 yang tersimpan; respons hanya
// berisi status pelanggan dan tautan unduh bila fulfillment sudah `sent`.
// Deploy: supabase functions deploy get-order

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) })
  if (req.method !== 'POST') return apiError(req, 'METHOD_NOT_ALLOWED', 'Metode tidak diizinkan.', 405)

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const orderCode = typeof body.orderCode === 'string' ? body.orderCode.trim() : ''
  const accessToken = typeof body.accessToken === 'string' ? body.accessToken : ''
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

  let downloadUrl: string | null = null
  if (order.fulfillment_status === 'sent') {
    const { data: sent } = await supabase
      .from('notification_outbox')
      .select('payload')
      .eq('order_id', order.id)
      .eq('status', 'sent')
      .in('template', ['delivery_link', 'delivery_resent'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    const url = (sent?.payload as Record<string, unknown> | undefined)?.downloadUrl
    downloadUrl = typeof url === 'string' ? url : null
  }

  const snapshot = (order.product_snapshot ?? {}) as Record<string, unknown>

  return jsonResponse(req, {
    data: {
      orderCode: order.order_code,
      productName: typeof snapshot.name === 'string' ? snapshot.name : '',
      totalAmount: Number(order.total_amount),
      currency: order.currency,
      paymentMethod: order.payment_method,
      status: order.status,
      paymentStatus: order.payment_status,
      fulfillmentStatus: order.fulfillment_status,
      lastReviewNote: order.last_review_note,
      downloadUrl,
      deliveryExpiresAt: order.delivery_expires_at,
      createdAt: order.created_at,
    },
  })
})

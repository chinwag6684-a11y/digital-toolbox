// Edge Function: submit-payment-proof
// Unggahan bukti tamu (produk Ebook/undangan, atau ongkir undangan cetak):
// POST /submit-payment-proof/:orderCode/payment-proof
// (multipart: proof, accessToken, kind=product|shipping).
// Bukti produk di bucket privat `payment-proofs`, bukti ongkir di bucket
// privat `invitation-proofs`; kepemilikan diverifikasi dari hash token (D-24).
// Ongkir memerlukan persetujuan pelanggan sebelumnya
// (shipping_payment_status = approved_by_customer).
// Deploy: supabase functions deploy submit-payment-proof

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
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

function apiError(req: Request, code: string, message: string, status: number, fields?: Record<string, string[]>) {
  return jsonResponse(req, { error: fields ? { code, message, fields } : { code, message } }, status)
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function safeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+/, '')
  return cleaned || 'bukti-transfer'
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) })
  if (req.method !== 'POST') return apiError(req, 'METHOD_NOT_ALLOWED', 'Metode tidak diizinkan.', 405)

  const segments = new URL(req.url).pathname.split('/').filter(Boolean)
  const orderCode = decodeURIComponent(segments[segments.length - 2] ?? '')
  if (!ORDER_CODE_RE.test(orderCode)) {
    return apiError(req, 'NOT_FOUND', 'Order tidak ditemukan.', 404)
  }

  const form = await req.formData().catch(() => null)
  if (!form) return apiError(req, 'VALIDATION_ERROR', 'Unggahan bukti tidak terbaca.', 400)
  const accessToken = String(form.get('accessToken') ?? '')
  const kindRaw = String(form.get('kind') ?? 'product')
  const kind = kindRaw === 'shipping' ? 'shipping' : 'product'
  const file = form.get('proof')
  if (!(file instanceof File)) {
    return apiError(req, 'VALIDATION_ERROR', kind === 'shipping' ? 'Unggah bukti pembayaran ongkir terlebih dahulu.' : 'Unggah bukti transfer terlebih dahulu.', 400, {
      proof: ['Berkas bukti wajib diunggah.'],
    })
  }
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return apiError(req, 'VALIDATION_ERROR', 'Format bukti belum didukung.', 400, {
      proof: ['Gunakan berkas JPG, PNG, WebP, atau PDF.'],
    })
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return apiError(req, 'VALIDATION_ERROR', 'Ukuran berkas bukti tidak valid.', 400, {
      proof: ['Berkas tidak boleh kosong dan maksimal 5 MB.'],
    })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  )

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id, order_code, order_kind, customer_email, customer_whatsapp, status, payment_status, shipping_payment_status, shipping_amount, access_token_hash')
    .eq('order_code', orderCode)
    .maybeSingle()

  if (orderError || !order) return apiError(req, 'NOT_FOUND', 'Order tidak ditemukan.', 404)

  const tokenHash = await sha256Hex(accessToken)
  if (!accessToken || tokenHash !== order.access_token_hash) {
    return apiError(req, 'FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
  }
  if (kind === 'shipping') {
    if (order.order_kind !== 'invitation_print' || order.shipping_payment_status !== 'approved_by_customer') {
      return apiError(req, 'CONFLICT', 'Ongkir belum disetujui atau bukti sebelumnya masih menunggu verifikasi.', 409)
    }
  } else if (order.payment_status === 'verified' || order.status === 'cancelled' || order.status === 'completed') {
    return apiError(req, 'CONFLICT', 'Pembayaran order ini sudah terverifikasi atau order sudah ditutup.', 409)
  }

  const bucket = kind === 'shipping' ? 'invitation-proofs' : 'payment-proofs'
  const storagePath = `${order.id}/${Date.now()}-${safeFileName(file.name)}`
  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(storagePath, file, { contentType: file.type, upsert: false })
  if (uploadError) {
    return apiError(req, 'INTERNAL', 'Bukti belum dapat disimpan. Coba lagi sebentar lagi.', 500)
  }

  const { data: proof, error: proofError } = await supabase
    .from('payment_proofs')
    .insert({
      order_id: order.id,
      kind,
      amount: kind === 'shipping' ? order.shipping_amount : null,
      storage_path: storagePath,
      file_name: file.name,
      content_type: file.type,
      size_bytes: file.size,
      status: 'submitted',
    })
    .select('*')
    .single()

  if (proofError) {
    await supabase.storage.from(bucket).remove([storagePath])
    const code = (proofError as { code?: string }).code
    if (code === '23505') {
      return apiError(req, 'CONFLICT', 'Bukti sebelumnya masih menunggu verifikasi admin.', 409)
    }
    return apiError(req, 'INTERNAL', 'Bukti belum dapat disimpan. Coba lagi sebentar lagi.', 500)
  }

  if (kind === 'shipping') {
    const { error: updateError } = await supabase
      .from('orders')
      .update({ shipping_payment_status: 'proof_submitted' })
      .eq('id', order.id)
    if (updateError) {
      return apiError(req, 'INTERNAL', 'Bukti ongkir tersimpan tetapi status belum terbarui. Hubungi admin dengan kode order Anda.', 500)
    }
    await supabase.from('order_events').insert({
      order_id: order.id,
      actor_id: null,
      change: 'shipping_payment:approved_by_customer->proof_submitted',
      note: null,
    })
    await supabase.from('notification_outbox').insert([
      {
        order_id: order.id,
        channel: 'whatsapp',
        recipient: order.customer_whatsapp,
        template: 'proof_received',
        payload: { orderCode: order.order_code, kind: 'shipping' },
        status: 'pending',
      },
      ...(order.customer_email
        ? [{
            order_id: order.id,
            channel: 'email',
            recipient: order.customer_email,
            template: 'proof_received',
            payload: { orderCode: order.order_code, kind: 'shipping' },
            status: 'pending' as const,
          }]
        : []),
    ])
  } else {
    const { error: updateError } = await supabase
      .from('orders')
      .update({ payment_status: 'proof_submitted', status: 'review', last_review_note: null })
      .eq('id', order.id)
    if (updateError) {
      return apiError(req, 'INTERNAL', 'Bukti tersimpan tetapi status order belum terbarui. Hubungi admin dengan kode order Anda.', 500)
    }

    await supabase.from('order_events').insert({
      order_id: order.id,
      actor_id: null,
      change: 'payment:->proof_submitted',
      note: null,
    })
    if (order.customer_email) {
      await supabase.from('notification_outbox').insert({
        order_id: order.id,
        channel: 'email',
        recipient: order.customer_email,
        template: 'proof_received',
        payload: { orderCode: order.order_code },
        status: 'pending',
      })
    }
  }

  return jsonResponse(
    req,
    {
      data: {
        id: proof.id,
        orderId: proof.order_id,
        storagePath: proof.storage_path,
        fileName: proof.file_name,
        contentType: proof.content_type,
        sizeBytes: Number(proof.size_bytes),
        status: proof.status,
        reviewNote: proof.review_note,
        reviewedBy: proof.reviewed_by,
        reviewedAt: proof.reviewed_at,
        createdAt: proof.created_at,
      },
    },
    201,
  )
})

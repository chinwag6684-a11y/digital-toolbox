// Edge Function: deliver-order
// Memproses antrean pengiriman sebuah order yang pembayarannya sudah
// terverifikasi admin: membuat signed URL bucket privat `ebook-files`
// lalu mengirimnya lewat adapter provider (Resend untuk email, Meta
// WhatsApp Cloud API untuk WhatsApp). Bila kredensial provider belum
// dikonfigurasi, baris outbox ditandai `failed` dengan alasan eksplisit —
// tidak pernah berpura-pura terkirim. Hanya admin (JWT terverifikasi +
// profiles.role = 'admin') yang boleh memanggil.
// Deploy: supabase functions deploy deliver-order
// Secret tambahan: RESEND_API_KEY, MAIL_FROM, WHATSAPP_TOKEN,
// WHATSAPP_PHONE_NUMBER_ID.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DELIVERY_TEMPLATES = ['delivery_link', 'delivery_resent']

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

async function sendEmail(to: string, subject: string, text: string): Promise<string> {
  const apiKey = Deno.env.get('RESEND_API_KEY') ?? ''
  const from = Deno.env.get('MAIL_FROM') ?? ''
  if (!apiKey || !from) throw new Error('email_provider_not_configured')
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`email_provider_error_${response.status}:${detail.slice(0, 160)}`)
  }
  return 'resend'
}

async function sendWhatsapp(to: string, text: string): Promise<string> {
  const token = Deno.env.get('WHATSAPP_TOKEN') ?? ''
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') ?? ''
  if (!token || !phoneNumberId) throw new Error('whatsapp_provider_not_configured')
  const normalized = to.replace(/[^\d+]/g, '').replace(/^0/, '62')
  const response = await fetch(
    `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalized,
        type: 'text',
        text: { body: text },
      }),
    },
  )
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`whatsapp_provider_error_${response.status}:${detail.slice(0, 160)}`)
  }
  return 'meta-whatsapp-cloud'
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) })
  if (req.method !== 'POST') return apiError(req, 'METHOD_NOT_ALLOWED', 'Metode tidak diizinkan.', 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const service = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')

  // Verifikasi JWT admin pemanggil.
  const authHeader = req.headers.get('Authorization') ?? ''
  const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user) {
    return apiError(req, 'UNAUTHORIZED', 'Sesi admin tidak aktif. Silakan login kembali.', 401)
  }
  const { data: profile } = await service
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle()
  if (!profile || profile.role !== 'admin') {
    return apiError(req, 'FORBIDDEN', 'Hanya admin yang dapat menjalankan pengiriman.', 403)
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const orderId = typeof body.orderId === 'string' ? body.orderId : ''
  if (!UUID_RE.test(orderId)) return apiError(req, 'VALIDATION_ERROR', 'orderId tidak valid.', 400)

  const { data: order, error: orderError } = await service
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle()
  if (orderError || !order) return apiError(req, 'NOT_FOUND', 'Order tidak ditemukan.', 404)
  if (order.payment_status !== 'verified') {
    return apiError(req, 'CONFLICT', 'Pengiriman hanya dapat dijalankan setelah pembayaran terverifikasi.', 409)
  }

  // Ambil baris pengiriman yang belum terkirim; bila semua sudah terkirim,
  // buat pasangan delivery_resent baru (kirim ulang tautan).
  let { data: pending } = await service
    .from('notification_outbox')
    .select('*')
    .eq('order_id', order.id)
    .in('template', DELIVERY_TEMPLATES)
    .neq('status', 'sent')
    .order('created_at', { ascending: true })

  if (!pending || pending.length === 0) {
    const pair = [
      {
        order_id: order.id,
        channel: 'email',
        recipient: order.customer_email,
        template: 'delivery_resent',
        payload: {},
        status: 'pending',
      },
      {
        order_id: order.id,
        channel: 'whatsapp',
        recipient: order.customer_whatsapp,
        template: 'delivery_resent',
        payload: {},
        status: 'pending',
      },
    ]
    const { data: inserted, error: insertError } = await service
      .from('notification_outbox')
      .insert(pair)
      .select('*')
    if (insertError || !inserted) {
      return apiError(req, 'INTERNAL', 'Antrean pengiriman belum dapat dibuat.', 500)
    }
    pending = inserted
  }

  const snapshot = (order.product_snapshot ?? {}) as Record<string, unknown>
  const expiryDays =
    typeof snapshot.downloadExpiryDays === 'number' && snapshot.downloadExpiryDays > 0
      ? snapshot.downloadExpiryDays
      : 30
  const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString()

  const { data: ebookFile } = await service
    .from('ebook_files')
    .select('storage_path, file_name')
    .eq('product_id', order.product_id)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const markFailed = async (rows: Array<{ id: string; attempts: number }>, reason: string) => {
    for (const row of rows) {
      await service
        .from('notification_outbox')
        .update({ status: 'failed', attempts: row.attempts + 1, last_error: reason.slice(0, 500) })
        .eq('id', row.id)
    }
    await service
      .from('orders')
      .update({ fulfillment_status: 'failed' })
      .eq('id', order.id)
    await service.from('order_events').insert({
      order_id: order.id,
      actor_id: userData.user.id,
      change: 'fulfillment:->failed',
      note: reason.slice(0, 500),
    })
  }

  if (!ebookFile) {
    await markFailed(pending, 'file_ebook_belum_terdaftar')
    return jsonResponse(req, {
      data: { orderId: order.id, fulfillmentStatus: 'failed', reason: 'file_ebook_belum_terdaftar' },
    })
  }

  const { data: signed, error: signedError } = await service.storage
    .from('ebook-files')
    .createSignedUrl(ebookFile.storage_path, expiryDays * 24 * 60 * 60)
  if (signedError || !signed?.signedUrl) {
    await markFailed(pending, 'signed_url_gagal_dibuat')
    return jsonResponse(req, {
      data: { orderId: order.id, fulfillmentStatus: 'failed', reason: 'signed_url_gagal_dibuat' },
    })
  }

  const downloadUrl = signed.signedUrl
  const productName = typeof snapshot.name === 'string' ? snapshot.name : 'Ebook Anda'
  const messageText = [
    `Pembayaran terverifikasi. Berikut tautan unduhan ${productName}:`,
    downloadUrl,
    `Tautan berlaku sampai ${expiresAt}. Simpan kode order ${order.order_code} bila perlu bantuan.`,
  ].join('\n')

  for (const row of pending) {
    const payload = (row.payload ?? {}) as Record<string, unknown>
    try {
      const provider =
        row.channel === 'email'
          ? await sendEmail(
              row.recipient,
              `Ebook Anda siap diunduh — ${order.order_code}`,
              messageText,
            )
          : await sendWhatsapp(row.recipient, messageText)
      await service
        .from('notification_outbox')
        .update({
          status: 'sent',
          attempts: row.attempts + 1,
          last_error: null,
          sent_at: new Date().toISOString(),
          payload: { ...payload, provider, downloadUrl, expiresAt },
        })
        .eq('id', row.id)
    } catch (sendError) {
      const reason = sendError instanceof Error ? sendError.message : 'provider_error'
      await service
        .from('notification_outbox')
        .update({ status: 'failed', attempts: row.attempts + 1, last_error: reason.slice(0, 500) })
        .eq('id', row.id)
    }
  }

  const { data: remaining } = await service
    .from('notification_outbox')
    .select('id')
    .eq('order_id', order.id)
    .in('template', DELIVERY_TEMPLATES)
    .neq('status', 'sent')
    .limit(1)

  if (!remaining || remaining.length === 0) {
    await service
      .from('orders')
      .update({
        fulfillment_status: 'sent',
        status: 'completed',
        delivery_expires_at: expiresAt,
      })
      .eq('id', order.id)
    await service.from('order_events').insert({
      order_id: order.id,
      actor_id: userData.user.id,
      change: 'fulfillment:->sent',
      note: null,
    })
    return jsonResponse(req, { data: { orderId: order.id, fulfillmentStatus: 'sent' } })
  }

  await service
    .from('orders')
    .update({ fulfillment_status: 'failed' })
    .eq('id', order.id)
  await service.from('order_events').insert({
    order_id: order.id,
    actor_id: userData.user.id,
    change: 'fulfillment:->failed',
    note: 'Sebagian kanal pengiriman gagal; gunakan tombol kirim ulang.',
  })
  return jsonResponse(req, { data: { orderId: order.id, fulfillmentStatus: 'failed' } })
})

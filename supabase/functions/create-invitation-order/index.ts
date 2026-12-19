// Edge Function: create-invitation-order
// Jalur publik order Undangan (digital + cetak): action "quote" menghitung
// harga+tier+estimasi dari data konfigurasi server; action "create"
// memanggil RPC create_invitation_order (migration 0018) yang menghitung
// ulang harga & snapshot pesanan. Payload klien tidak membawa nominal.
// Deploy: supabase functions deploy create-invitation-order

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^[+0-9][0-9\s\-()]{4,29}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

// --- Estimasi (port dari src/lib/orders/estimates.ts; D-23) ----------------

function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
}

function formatYmd(date: Date): string {
  return toYmd(new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

function addCalendarDays(ymd: string, days: number): string {
  const date = parseYmd(ymd)
  date.setUTCDate(date.getUTCDate() + days)
  return formatYmd(date)
}

function isoWeekday(ymd: string): number {
  return ((parseYmd(ymd).getUTCDay() + 6) % 7) + 1
}

function isWorkday(ymd: string, closedWeekdays: number[], holidays: Set<string>): boolean {
  return !closedWeekdays.includes(isoWeekday(ymd)) && !holidays.has(ymd)
}

function addWorkdays(startYmd: string, workdays: number, closedWeekdays: number[], holidays: string[]): string {
  const holidaySet = new Set(holidays)
  let current = startYmd
  let remaining = Math.max(0, Math.floor(workdays))
  while (!isWorkday(current, closedWeekdays, holidaySet)) current = addCalendarDays(current, 1)
  while (remaining > 0) {
    current = addCalendarDays(current, 1)
    if (isWorkday(current, closedWeekdays, holidaySet)) remaining -= 1
  }
  return current
}

interface SlaRow {
  min_qty: number
  max_qty: number | null
  production_workdays: number
  capacity_qty: number | null
  buffer_days: number
  cutoff_hour: number | null
  closed_weekdays: number[] | null
  holidays: string[] | null
  transit_days: number | null
  verified_at: string | null
  valid_until: string | null
}

function computeEstimate(input: {
  now: Date
  kind: 'digital' | 'print'
  designWorkdays: number | null
  sla: SlaRow | null
  quantity: number | null
  tierMatched: boolean
}) {
  const reasons: string[] = []
  const assumptions: string[] = [
    'Dihitung sejak pembayaran produk terverifikasi dan data pesanan lengkap.',
    'Waktu menunggu balasan atau persetujuan Anda tidak dihitung sebagai waktu pengerjaan.',
  ]
  const sla = input.sla
  const closedWeekdays = sla?.closed_weekdays ?? []
  const holidays = sla?.holidays ?? []
  let startYmd = toYmd(input.now)
  if (sla?.cutoff_hour != null) {
    assumptions.push(
      `Pemesanan melewati cutoff pukul ${String(sla.cutoff_hour).padStart(2, '0')}.00 dihitung mulai hari kerja berikutnya.`,
    )
    if (input.now.getHours() >= sla.cutoff_hour) startYmd = addCalendarDays(startYmd, 1)
  }
  let previewReadyDate: string | null = null
  if (input.designWorkdays == null || input.designWorkdays < 0) {
    reasons.push('Estimasi preview desain belum dikonfigurasi admin.')
  } else {
    previewReadyDate = addWorkdays(startYmd, input.designWorkdays, closedWeekdays, holidays)
  }
  let productionReadyDate: string | null = null
  let shipDate: string | null = null
  let arrivalFrom: string | null = null
  let arrivalTo: string | null = null
  let productionComplete = false
  let transitComplete = false
  if (input.kind === 'print') {
    if (!input.tierMatched) {
      reasons.push('Jumlah pesanan berada di luar tier harga/SLA yang terkonfigurasi — admin perlu mengonfirmasi jadwal produksi.')
    }
    if (!sla) {
      reasons.push('Data SLA vendor untuk kuantitas ini belum tersedia — admin perlu mengonfirmasi jadwal produksi.')
    } else {
      if (!sla.verified_at || !sla.valid_until) {
        reasons.push('SLA vendor belum diverifikasi pemilik — admin perlu mengonfirmasi jadwal produksi.')
      } else if (input.now.getTime() > new Date(sla.valid_until).getTime()) {
        reasons.push('SLA vendor sudah kedaluwarsa — admin perlu memverifikasi ulang jadwal produksi.')
      }
      if (sla.capacity_qty != null && input.quantity != null && input.quantity > sla.capacity_qty) {
        reasons.push(`Jumlah pesanan melewati kapasitas vendor terkonfigurasi (${sla.capacity_qty} pieces) — admin perlu mengonfirmasi jadwal.`)
      }
    }
    if (
      previewReadyDate && sla && input.tierMatched && sla.verified_at && sla.valid_until &&
      input.now.getTime() <= new Date(sla.valid_until).getTime() &&
      (sla.capacity_qty == null || input.quantity == null || input.quantity <= sla.capacity_qty)
    ) {
      productionComplete = true
      productionReadyDate = addWorkdays(previewReadyDate, sla.production_workdays + sla.buffer_days, closedWeekdays, holidays)
      shipDate = productionReadyDate
      assumptions.push('Estimasi produksi mengasumsikan proof final disetujui pada hari preview siap.')
      if (sla.transit_days != null) {
        transitComplete = true
        arrivalFrom = addCalendarDays(shipDate, sla.transit_days)
        arrivalTo = addCalendarDays(shipDate, sla.transit_days + 2)
        assumptions.push('Rentang tiba memakai estimasi transit kurir terkonfigurasi (hari kalender).')
      } else {
        reasons.push('Estimasi transit kurir belum tersedia untuk wilayah Anda — admin akan mengonfirmasi setelah ongkir ditetapkan.')
      }
    }
  }
  return { previewReadyDate, productionReadyDate, shipDate, arrivalFrom, arrivalTo, productionComplete, transitComplete, reasons, assumptions }
}

// ----------------------------------------------------------------------------

type SupabaseClient = ReturnType<typeof createClient>

async function buildQuote(
  supabase: SupabaseClient,
  input: { productId: string; designId: string; quantity: number | null; optionIds: string[] },
) {
  const fields: Record<string, string[]> = {}
  const add = (key: string, message: string) => {
    fields[key] = [...(fields[key] ?? []), message]
  }
  if (!UUID_RE.test(input.productId)) add('productId', 'Produk tidak ditemukan.')
  if (!UUID_RE.test(input.designId)) add('designId', 'Desain tidak ditemukan untuk produk ini.')

  const { data: product } = UUID_RE.test(input.productId)
    ? await supabase.from('products').select('id, name, status, category_id, price_amount').eq('id', input.productId).maybeSingle()
    : { data: null }
  const categorySlug = product?.category_id
    ? (await supabase.from('categories').select('slug, is_active').eq('id', product.category_id).maybeSingle()).data
    : null
  if (!product || product.status !== 'published' || categorySlug?.slug !== 'undangan-desain' || categorySlug?.is_active !== true) {
    add('productId', 'Produk tidak ditemukan atau tidak lagi tersedia.')
  }

  const { data: design } = UUID_RE.test(input.designId)
    ? await supabase.from('invitation_designs').select('*').eq('id', input.designId).maybeSingle()
    : { data: null }
  if (!design || !design.is_published || (product && design.product_id !== product.id)) {
    add('designId', 'Desain tidak ditemukan untuk produk ini.')
  }
  if (Object.keys(fields).length > 0 || !product || !design) return { fields }

  const kind = design.kind as 'digital' | 'print'
  let quantity = 1
  if (kind === 'print') {
    quantity = input.quantity ?? 0
    if (!Number.isInteger(quantity) || quantity <= 0) add('quantity', 'Jumlah pieces wajib bilangan bulat positif.')
    else {
      if (design.min_qty !== null && quantity < design.min_qty) add('quantity', `Jumlah minimal ${design.min_qty} pieces.`)
      if (design.order_multiple !== null && design.order_multiple > 1 && quantity % design.order_multiple !== 0) {
        add('quantity', `Jumlah harus kelipatan ${design.order_multiple}.`)
      }
    }
  }

  const selected: Array<{ id: string; group_key: string; label: string; price_delta_per_piece: number }> = []
  if (kind === 'print') {
    const { data: options } = await supabase
      .from('invitation_design_options')
      .select('*')
      .eq('design_id', design.id)
      .eq('is_active', true)
    const active = options ?? []
    for (const optionId of input.optionIds) {
      const option = active.find((o: Row) => o.id === optionId)
      if (!option) add('optionIds', 'Opsi terpilih tidak dimiliki desain ini.')
      else selected.push(option as never)
    }
    const groups = new Set(active.map((o: Row) => o.group_key as string))
    for (const group of groups) {
      if (selected.filter((o) => o.group_key === group).length !== 1) {
        add('optionIds', `Pilih tepat satu opsi untuk ${group}.`)
      }
    }
  }
  if (Object.keys(fields).length > 0) return { fields }

  let unitPrice = 0
  let tierMatched = true
  if (kind === 'digital') {
    if (design.price_amount !== null) unitPrice = Number(design.price_amount)
    else {
      const { data: plan } = await supabase
        .from('product_plans')
        .select('price_amount')
        .eq('product_id', product.id)
        .eq('is_active', true)
        .eq('billing_type', 'one_time')
        .order('price_amount', { ascending: true })
        .limit(1)
        .maybeSingle()
      if (!plan) add('designId', 'Harga desain belum dapat ditentukan server.')
      else unitPrice = Number(plan.price_amount)
    }
  } else {
    const { data: tiers } = await supabase
      .from('invitation_pricing_tiers')
      .select('*')
      .eq('design_id', design.id)
    const tier = (tiers ?? []).find(
      (t: Row) => quantity >= Number(t.min_qty) && (t.max_qty === null || quantity <= Number(t.max_qty)),
    )
    if (!tier) {
      add('quantity', 'Jumlah berada di luar tier harga yang terkonfigurasi. Hubungi admin untuk penawaran.')
      tierMatched = false
    } else {
      unitPrice = Number(tier.price_per_piece) + selected.reduce((sum, o) => sum + Number(o.price_delta_per_piece), 0)
    }
  }
  if (Object.keys(fields).length > 0) return { fields }

  let sla: SlaRow | null = null
  if (kind === 'print') {
    const { data: slas } = await supabase.from('vendor_slas').select('*').eq('design_id', design.id)
    sla = ((slas ?? []).find(
      (s: Row) => quantity >= Number(s.min_qty) && (s.max_qty === null || quantity <= Number(s.max_qty)),
    ) ?? null) as SlaRow | null
  }

  const estimate = computeEstimate({
    now: new Date(),
    kind,
    designWorkdays: design.design_workdays,
    sla,
    quantity: kind === 'print' ? quantity : null,
    tierMatched,
  })

  return {
    quote: {
      kind,
      designId: design.id,
      designName: design.name,
      quantity: kind === 'print' ? quantity : 1,
      unitPrice,
      totalAmount: unitPrice * (kind === 'print' ? quantity : 1),
      currency: 'IDR',
      selectedOptions: selected.map((o) => ({
        optionId: o.id,
        group: o.group_key,
        label: o.label,
        priceDeltaPerPiece: Number(o.price_delta_per_piece),
      })),
      estimate,
    },
    design,
  }
}

type Row = Record<string, unknown>

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) })
  if (req.method !== 'POST') return apiError(req, 'METHOD_NOT_ALLOWED', 'Metode tidak diizinkan.', 405)

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const action = body.action === 'create' ? 'create' : 'quote'
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return apiError(req, 'VALIDATION_ERROR', 'Permintaan tidak valid.', 400)
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  )

  const productId = typeof body.productId === 'string' ? body.productId : ''
  const designId = typeof body.designId === 'string' ? body.designId : ''
  const quantity = typeof body.quantity === 'number' ? body.quantity : null
  const optionIds = Array.isArray(body.optionIds) ? body.optionIds.map(String) : []

  const built = await buildQuote(supabase as never, { productId, designId, quantity, optionIds })
  if ('fields' in built && built.fields && Object.keys(built.fields).length > 0) {
    return apiError(req, 'VALIDATION_ERROR', 'Periksa kembali pilihan Anda, lalu kirim ulang.', 400, built.fields)
  }
  if (!('quote' in built) || !built.quote) {
    return apiError(req, 'VALIDATION_ERROR', 'Periksa kembali pilihan Anda, lalu kirim ulang.', 400)
  }
  const quote = built.quote

  if (action === 'quote') {
    return jsonResponse(req, { data: quote })
  }

  // Validasi pembuatan order (RPC memvalidasi ulang di SQL).
  const fields: Record<string, string[]> = {}
  const add = (key: string, message: string) => {
    fields[key] = [...(fields[key] ?? []), message]
  }
  const paymentMethod = typeof body.paymentMethod === 'string' ? body.paymentMethod : ''
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : ''
  const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase() : ''
  const customerWhatsapp = typeof body.customerWhatsapp === 'string' ? body.customerWhatsapp.trim() : ''
  const answers = (body.answers ?? {}) as Record<string, unknown>
  if (!['dana', 'ovo', 'qris'].includes(paymentMethod)) add('paymentMethod', 'Metode pembayaran belum dipilih.')
  if (!customerName) add('customerName', 'Nama pemesan wajib diisi.')
  else if (customerName.length > 100) add('customerName', 'Nama terlalu panjang (maksimal 100 karakter).')
  if (customerEmail && (customerEmail.length > 254 || !EMAIL_RE.test(customerEmail))) add('customerEmail', 'Format email belum benar.')
  if (!customerWhatsapp || !PHONE_RE.test(customerWhatsapp)) add('customerWhatsapp', 'Nomor WhatsApp belum benar.')
  if (!['pernikahan', 'ulang_tahun', 'lainnya'].includes(String(answers.eventType ?? ''))) add('answers.eventType', 'Pilih jenis acara.')
  for (const [key, label] of [['listedName', 'Nama yang dicantumkan'], ['eventDateText', 'Tanggal acara'], ['eventTimeText', 'Waktu acara'], ['locationText', 'Lokasi acara']] as const) {
    if (typeof answers[key] !== 'string' || !(answers[key] as string).trim()) add(`answers.${key}`, `${label} wajib diisi.`)
  }
  if (quote.kind === 'print') {
    const recipient = (body.recipient ?? {}) as Record<string, unknown>
    for (const [key, label] of [['recipientName', 'Nama penerima'], ['addressLine', 'Alamat lengkap'], ['city', 'Kota/kabupaten'], ['province', 'Provinsi'], ['postalCode', 'Kode pos'], ['contactPhone', 'Kontak pengiriman']] as const) {
      if (typeof recipient[key] !== 'string' || !(recipient[key] as string).trim()) add(`recipient.${key}`, `${label} wajib diisi.`)
    }
  }
  if (Object.keys(fields).length > 0) {
    return apiError(req, 'VALIDATION_ERROR', 'Periksa kembali isian Anda, lalu kirim ulang.', 400, fields)
  }

  const { data, error } = await supabase.rpc('create_invitation_order', {
    p_product_id: productId,
    p_design_id: designId,
    p_payment_method: paymentMethod,
    p_customer_name: customerName,
    p_customer_email: customerEmail || null,
    p_customer_whatsapp: customerWhatsapp,
    p_quantity: quote.kind === 'print' ? quantity : null,
    p_option_ids: optionIds.filter((id) => UUID_RE.test(id)),
    p_answers: answers,
    p_recipient: quote.kind === 'print' ? body.recipient : null,
    p_estimate: quote.estimate,
  })

  if (error) {
    const code = (error as { code?: string }).code
    const message = error.message || 'Order belum dapat dibuat.'
    if (code === 'P0002') return apiError(req, 'NOT_FOUND', message, 404)
    if (code === '22023') return apiError(req, 'VALIDATION_ERROR', message, 400)
    return apiError(req, 'INTERNAL', 'Order belum dapat dibuat. Coba lagi sebentar lagi.', 500)
  }

  const result = data as { order: Row; access_token: string }
  const instruction = (result.order.instruction_snapshot ?? {}) as Row
  return jsonResponse(
    req,
    {
      data: {
        orderCode: String(result.order.order_code),
        accessToken: result.access_token,
        totalAmount: Number(result.order.total_amount),
        kind: quote.kind,
        instructionSnapshot: {
          method: String(instruction.method ?? paymentMethod),
          accountLabel: String(instruction.accountLabel ?? ''),
          accountDetail: String(instruction.accountDetail ?? ''),
          instructions: String(instruction.instructions ?? ''),
        },
        estimate: quote.estimate,
      },
    },
    201,
  )
})

// Edge Function: create-inquiry
// Satu-satunya jalur tulis publik untuk inquiry (lihat docs/API_CONTRACT.md Â§2.4).
// Deploy: supabase functions deploy create-inquiry
// Env yang disediakan runtime Supabase: SUPABASE_URL, SUPABASE_ANON_KEY,
// SUPABASE_SERVICE_ROLE_KEY. Service role hanya dipakai di file ini.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^[+0-9][0-9\s\-()]{4,29}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Origin allowlist. Set `ALLOWED_ORIGINS` (comma-separated) pada secret
 * Edge Function sebelum deploy production/staging. Tanpa secret tersebut,
 * hanya localhost yang diizinkan agar pengembangan lokal tetap berjalan.
 */
function resolveAllowedOrigin(req: Request): string {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  const origin = req.headers.get('origin') ?? ''

  if (configured.length === 0) {
    if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return origin
    }
    return 'http://localhost:5174'
  }
  if (origin && configured.includes(origin)) return origin
  return configured[0]
}

function buildCorsHeaders(req: Request): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': resolveAllowedOrigin(req),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

interface InquiryPayload {
  product_id?: string | null
  plan_id?: string | null
  contact_name?: unknown
  business_name?: unknown
  email?: unknown
  phone?: unknown
  message?: unknown
  website?: unknown
  answers?: unknown
}

interface SnapshotField {
  key: string
  label: string
  type: string
  required?: boolean
  options?: string[]
  minLength?: number
  maxLength?: number
  minValue?: number
  maxValue?: number
}

interface SnapshotCondition {
  sourceFieldKey: string
  operator: string
  compareValue?: string
  targetFieldKey: string
}

function answerText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

function evaluateSnapshotCondition(condition: SnapshotCondition, answers: Record<string, unknown>): boolean {
  const text = answerText(answers[condition.sourceFieldKey])
  const compare = condition.compareValue ?? ''
  switch (condition.operator) {
    case 'eq': return text === compare
    case 'neq': return text !== compare
    case 'contains': return text.toLowerCase().includes(compare.toLowerCase())
    case 'gt': return Number(text) > Number(compare)
    case 'lt': return Number(text) < Number(compare)
    case 'is_empty': return text.trim() === ''
    case 'is_not_empty': return text.trim() !== ''
    default: return false
  }
}

function validateSnapshotAnswers(
  fields: SnapshotField[],
  conditions: SnapshotCondition[],
  answers: Record<string, unknown>,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  const add = (key: string, message: string) => {
    errors[key] = [...(errors[key] ?? []), message]
  }
  const conditionallyRequired = new Set<string>()
  for (const condition of conditions) {
    if (evaluateSnapshotCondition(condition, answers)) conditionallyRequired.add(condition.targetFieldKey)
  }
  for (const field of fields) {
    const text = answerText(answers[field.key]).trim()
    const required = field.required === true || conditionallyRequired.has(field.key)
    if (text === '') {
      if (required) add(`answers.${field.key}`, `${field.label} wajib diisi.`)
      continue
    }
    if (field.minLength !== undefined && text.length < field.minLength) add(`answers.${field.key}`, `Minimal ${field.minLength} karakter.`)
    if (field.maxLength !== undefined && text.length > field.maxLength) add(`answers.${field.key}`, `Maksimal ${field.maxLength} karakter.`)
    if (field.type === 'number') {
      const numeric = Number(text)
      if (!Number.isFinite(numeric)) add(`answers.${field.key}`, 'Harus berupa angka.')
      else {
        if (field.minValue !== undefined && numeric < field.minValue) add(`answers.${field.key}`, `Minimal ${field.minValue}.`)
        if (field.maxValue !== undefined && numeric > field.maxValue) add(`answers.${field.key}`, `Maksimal ${field.maxValue}.`)
      }
    }
    if (field.type === 'email' && !EMAIL_RE.test(text)) add(`answers.${field.key}`, 'Format email belum benar.')
    if ((field.type === 'dropdown' || field.type === 'radio') && field.options && field.options.length > 0 && !field.options.includes(text)) {
      add(`answers.${field.key}`, 'Pilihan tidak tersedia.')
    }
    if (field.type === 'file' || field.type === 'image') {
      add(`answers.${field.key}`, 'Unggahan berkas belum tersedia; kirim tautan referensi pada kolom teks.')
    }
  }
  return errors
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req)
  const jsonResponse = (status: number, body: unknown): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  const errorResponse = (
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string[]>,
  ): Response => {
    const error: Record<string, unknown> = { code, message }
    if (fields) error.fields = fields
    return jsonResponse(status, { error })
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return errorResponse(405, 'VALIDATION_ERROR', 'Metode tidak diizinkan.')
  }

  let payload: InquiryPayload
  try {
    payload = (await req.json()) as InquiryPayload
  } catch {
    return errorResponse(400, 'VALIDATION_ERROR', 'Format pengiriman tidak valid.')
  }

  // Honeypot: bot yang mengisi field tersembunyi dijawab seolah berhasil,
  // tanpa menyimpan data apa pun.
  if (typeof payload.website === 'string' && payload.website.trim() !== '') {
    return jsonResponse(201, { reference_code: null, status: 'new' })
  }

  const fields: Record<string, string[]> = {}
  const addFieldError = (field: string, message: string) => {
    fields[field] = [...(fields[field] ?? []), message]
  }

  const contactName = typeof payload.contact_name === 'string' ? payload.contact_name.trim() : ''
  const businessName =
    typeof payload.business_name === 'string' && payload.business_name.trim() !== ''
      ? payload.business_name.trim()
      : null
  const email =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
  const phone =
    typeof payload.phone === 'string' && payload.phone.trim() !== ''
      ? payload.phone.trim()
      : null
  const message = typeof payload.message === 'string' ? payload.message.trim() : ''
  const productId =
    typeof payload.product_id === 'string' && payload.product_id !== ''
      ? payload.product_id
      : null
  const planId =
    typeof payload.plan_id === 'string' && payload.plan_id !== '' ? payload.plan_id : null
  const answers =
    typeof payload.answers === 'object' && payload.answers !== null && !Array.isArray(payload.answers)
      ? (payload.answers as Record<string, unknown>)
      : null

  if (!contactName) addFieldError('contact_name', 'Nama lengkap wajib diisi.')
  else if (contactName.length > 100) addFieldError('contact_name', 'Nama terlalu panjang (maksimal 100 karakter).')

  if (!email) addFieldError('email', 'Alamat email wajib diisi.')
  else if (email.length > 254 || !EMAIL_RE.test(email)) addFieldError('email', 'Format email belum benar. Contoh: nama@bisnis.id.')

  if (businessName && businessName.length > 150) addFieldError('business_name', 'Nama bisnis terlalu panjang (maksimal 150 karakter).')

  if (phone && !PHONE_RE.test(phone)) addFieldError('phone', 'Nomor HP/WhatsApp belum benar. Gunakan angka, spasi, tanda -, atau awalan +.')

  if (!message) addFieldError('message', 'Ceritakan kebutuhan Anda terlebih dahulu.')
  else if (message.length < 10) addFieldError('message', 'Ceritakan kebutuhan Anda minimal 10 karakter agar kami bisa membantu dengan tepat.')
  else if (message.length > 2000) addFieldError('message', 'Pesan terlalu panjang (maksimal 2000 karakter). Ringkas lagi ya.')

  if (productId && !UUID_RE.test(productId)) addFieldError('product_id', 'Produk tidak ditemukan.')
  if (planId && !UUID_RE.test(planId)) addFieldError('plan_id', 'Paket tidak ditemukan.')
  if (planId && !productId) addFieldError('plan_id', 'Pilih produk terlebih dahulu sebelum memilih paket.')

  if (Object.keys(fields).length > 0) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Periksa kembali isian Anda, lalu kirim ulang.', fields)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !serviceRoleKey) {
    return errorResponse(500, 'INTERNAL_ERROR', 'Layanan belum terkonfigurasi.')
  }
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  })

  // Verifikasi produk/paket: hanya produk published pada kategori aktif,
  // dan paket aktif milik produk tersebut.
  let resolvedTemplateVersionId: string | null = null
  let resolvedSnapshotFields: SnapshotField[] = []
  if (productId) {
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, status, category_id, form_template_id, form_template_version')
      .eq('id', productId)
      .maybeSingle()
    if (productError || !product || product.status !== 'published') {
      return errorResponse(400, 'VALIDATION_ERROR', 'Periksa kembali isian Anda, lalu kirim ulang.', {
        product_id: ['Produk tidak ditemukan atau tidak lagi tersedia.'],
      })
    }
    const { data: category } = await supabase
      .from('categories')
      .select('is_active')
      .eq('id', product.category_id)
      .maybeSingle()
    if (!category?.is_active) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Periksa kembali isian Anda, lalu kirim ulang.', {
        product_id: ['Kategori produk ini sedang tidak aktif.'],
      })
    }

    if (answers && product.form_template_id && product.form_template_version) {
      const { data: version } = await supabase
        .from('form_template_versions')
        .select('id, status, snapshot')
        .eq('template_id', product.form_template_id)
        .eq('version', product.form_template_version)
        .maybeSingle()
      if (version?.status === 'published') {
        const snapshot = (version.snapshot ?? {}) as { fields?: SnapshotField[]; conditions?: SnapshotCondition[] }
        resolvedTemplateVersionId = version.id
        resolvedSnapshotFields = Array.isArray(snapshot.fields) ? snapshot.fields : []
        const answerErrors = validateSnapshotAnswers(
          resolvedSnapshotFields,
          Array.isArray(snapshot.conditions) ? snapshot.conditions : [],
          answers,
        )
        if (Object.keys(answerErrors).length > 0) {
          return errorResponse(400, 'VALIDATION_ERROR', 'Periksa kembali isian Anda, lalu kirim ulang.', answerErrors)
        }
      }
    }
  }

  if (planId && productId) {
    const { data: plan, error: planError } = await supabase
      .from('product_plans')
      .select('id, product_id, is_active')
      .eq('id', planId)
      .maybeSingle()
    if (planError || !plan || !plan.is_active || plan.product_id !== productId) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Periksa kembali isian Anda, lalu kirim ulang.', {
        plan_id: ['Paket tidak cocok dengan produk yang dipilih.'],
      })
    }
  }

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()

  // Deduplikasi konten dalam jendela 5 menit (dobel klik/retry jaringan):
  // email + produk + pesan sama â†’ kembalikan inquiry yang sudah ada.
  let duplicateQuery = supabase
    .from('inquiries')
    .select('reference_code, status')
    .eq('email', email)
    .eq('message', message)
    .gte('created_at', fiveMinutesAgo)
    .order('created_at', { ascending: false })
    .limit(1)
  duplicateQuery = productId
    ? duplicateQuery.eq('product_id', productId)
    : duplicateQuery.is('product_id', null)
  const { data: duplicate } = await duplicateQuery.maybeSingle()
  if (duplicate) {
    return jsonResponse(200, {
      reference_code: duplicate.reference_code,
      status: duplicate.status,
      deduplicated: true,
    })
  }

  // Rate limit per email: maksimal 5 inquiry baru per jam.
  const { count, error: countError } = await supabase
    .from('inquiries')
    .select('id', { count: 'exact', head: true })
    .eq('email', email)
    .gte('created_at', oneHourAgo)
  if (!countError && (count ?? 0) >= 5) {
    return errorResponse(429, 'RATE_LIMITED', 'Terlalu banyak percobaan pengiriman. Coba lagi sebentar lagi.')
  }


  const answersJson = answers && resolvedTemplateVersionId
    ? Object.entries(answers)
        .filter(([key]) => resolvedSnapshotFields.some((f) => f.key === key))
        .map(([key, value]) => {
          const field = resolvedSnapshotFields.find((f) => f.key === key) as SnapshotField
          const numeric = field.type === 'number' ? Number(answerText(value)) : NaN
          return {
            field_key: key,
            field_type: field.type,
            value_text: field.type === 'number' ? null : answerText(value),
            value_number: Number.isFinite(numeric) ? numeric : null,
            value_json: null,
          }
        })
    : []

  const { data: submitted, error: submitError } = await supabase.rpc('submit_inquiry_atomic', {
    p_product_id: productId,
    p_plan_id: planId,
    p_contact_name: contactName,
    p_business_name: businessName,
    p_email: email,
    p_phone: phone,
    p_message: message,
    p_form_template_version_id: resolvedTemplateVersionId,
    p_answers: answersJson,
  })
  const row = Array.isArray(submitted) ? submitted[0] : submitted
  if (submitError || !row?.reference_code) {
    return errorResponse(500, 'INTERNAL_ERROR', 'Permintaan belum bisa disimpan. Coba lagi sebentar lagi.')
  }

  return jsonResponse(201, { reference_code: row.reference_code, status: 'new' })
})

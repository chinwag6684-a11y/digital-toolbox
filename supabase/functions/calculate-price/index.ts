// Edge Function: calculate-price
// Kalkulasi harga SATU-SATUNYA di server (Phase 1). Klien hanya mengirim ID
// produk/paket, plan, opsi variasi, dan jumlah — total dari klien tidak diterima.
// Pajak/diskon hanya diterapkan bila pricing_rules.params secara eksplisit
// memuat tax_percent/discount_percent yang ditetapkan pemilik di database.
// Deploy: supabase functions deploy calculate-price (setelah Gerbang 0 + persetujuan).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function resolveAllowedOrigin(req: Request): string {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',').map((value) => value.trim()).filter(Boolean)
  const origin = req.headers.get('origin') ?? ''
  if (configured.length === 0) {
    if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin
    return 'http://localhost:5174'
  }
  if (origin && configured.includes(origin)) return origin
  return configured[0]
}

interface PricePayload {
  product_id?: unknown
  plan_id?: unknown
  package_id?: unknown
  variant_option_ids?: unknown
  quantity?: unknown
}

interface Line { key: string; label: string; amount: number }

Deno.serve(async (req: Request) => {
  const origin = resolveAllowedOrigin(req)
  const corsHeaders = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  const jsonResponse = (status: number, body: unknown): Response =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  const errorResponse = (status: number, code: string, message: string): Response =>
    jsonResponse(status, { error: { code, message } })

  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return errorResponse(405, 'VALIDATION_ERROR', 'Metode tidak diizinkan.')

  let payload: PricePayload
  try {
    payload = (await req.json()) as PricePayload
  } catch {
    return errorResponse(400, 'VALIDATION_ERROR', 'Format permintaan tidak valid.')
  }

  const productId = typeof payload.product_id === 'string' ? payload.product_id : null
  const packageId = typeof payload.package_id === 'string' ? payload.package_id : null
  const planId = typeof payload.plan_id === 'string' ? payload.plan_id : null
  const quantityRaw = typeof payload.quantity === 'number' ? payload.quantity : 1
  const optionIds = Array.isArray(payload.variant_option_ids)
    ? payload.variant_option_ids.filter((value): value is string => typeof value === 'string' && UUID_RE.test(value))
    : []

  if (!Number.isInteger(quantityRaw) || quantityRaw < 1) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Jumlah harus bilangan bulat minimal 1.')
  }
  if (!productId && !packageId) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Pilih produk atau paket terlebih dahulu.')
  }
  if (productId && !UUID_RE.test(productId)) return errorResponse(400, 'VALIDATION_ERROR', 'Produk tidak ditemukan.')
  if (packageId && !UUID_RE.test(packageId)) return errorResponse(400, 'VALIDATION_ERROR', 'Paket tidak ditemukan.')
  if (planId && !UUID_RE.test(planId)) return errorResponse(400, 'VALIDATION_ERROR', 'Paket produk tidak ditemukan.')

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !serviceRoleKey) return errorResponse(500, 'INTERNAL_ERROR', 'Layanan belum terkonfigurasi.')
  const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })

  const lines: Line[] = []
  let pricingVersion = 1
  let discountPercent: number | undefined
  let taxPercent: number | undefined

  async function lowestPlanPrice(targetProductId: string): Promise<number | null> {
    const { data } = await supabase
      .from('product_plans')
      .select('price_amount')
      .eq('product_id', targetProductId)
      .eq('is_active', true)
      .order('price_amount', { ascending: true })
      .limit(1)
      .maybeSingle()
    return typeof data?.price_amount === 'number' ? data.price_amount : null
  }

  if (packageId) {
    const { data: pkg } = await supabase
      .from('packages').select('id, status, price_amount').eq('id', packageId).maybeSingle()
    if (!pkg || pkg.status !== 'published') return errorResponse(400, 'VALIDATION_ERROR', 'Paket tidak ditemukan atau tidak lagi tersedia.')
    const { data: items } = await supabase.from('package_items').select('product_id, qty').eq('package_id', packageId)
    const { data: addons } = await supabase.from('package_addons').select('product_id, add_amount').eq('package_id', packageId)
    let computed = 0
    for (const item of items ?? []) {
      const { data: component } = await supabase.from('products').select('status').eq('id', item.product_id).maybeSingle()
      if (!component || component.status !== 'published') {
        return errorResponse(400, 'VALIDATION_ERROR', 'Komponen paket tidak lagi tersedia.')
      }
      const unit = await lowestPlanPrice(item.product_id)
      if (unit === null) return errorResponse(400, 'VALIDATION_ERROR', 'Harga komponen paket tidak tersedia.')
      computed += unit * item.qty
    }
    for (const addon of addons ?? []) {
      const { data: component } = await supabase.from('products').select('status').eq('id', addon.product_id).maybeSingle()
      if (!component || component.status !== 'published') {
        return errorResponse(400, 'VALIDATION_ERROR', 'Add-on paket tidak lagi tersedia.')
      }
      computed += addon.add_amount
    }
    const packageTotal = typeof pkg.price_amount === 'number' ? pkg.price_amount : computed
    lines.push({ key: 'package', label: 'Paket', amount: packageTotal * quantityRaw })
  } else if (productId) {
    const { data: product } = await supabase
      .from('products').select('id, status').eq('id', productId).maybeSingle()
    if (!product || product.status !== 'published') {
      return errorResponse(400, 'VALIDATION_ERROR', 'Produk tidak ditemukan atau tidak lagi tersedia.')
    }

    let baseAmount: number | null = null
    if (planId) {
      const { data: plan } = await supabase
        .from('product_plans').select('id, product_id, is_active, price_amount')
        .eq('id', planId).maybeSingle()
      if (!plan || !plan.is_active || plan.product_id !== productId) {
        return errorResponse(400, 'VALIDATION_ERROR', 'Paket tidak cocok dengan produk yang dipilih.')
      }
      baseAmount = typeof plan.price_amount === 'number' ? plan.price_amount : null
    } else {
      baseAmount = await lowestPlanPrice(productId)
    }
    if (baseAmount === null) return errorResponse(400, 'VALIDATION_ERROR', 'Harga produk tidak tersedia.')

    const { data: rule } = await supabase
      .from('pricing_rules').select('version, params')
      .eq('product_id', productId).eq('is_active', true)
      .order('valid_from', { ascending: false }).limit(1).maybeSingle()
    if (rule) {
      pricingVersion = rule.version
      const params = (rule.params ?? {}) as Record<string, unknown>
      const minQty = typeof params.min_quantity === 'number' ? params.min_quantity : undefined
      const maxQty = typeof params.max_quantity === 'number' ? params.max_quantity : undefined
      if (minQty !== undefined && quantityRaw < minQty) return errorResponse(400, 'VALIDATION_ERROR', `Jumlah minimal ${minQty}.`)
      if (maxQty !== undefined && quantityRaw > maxQty) return errorResponse(400, 'VALIDATION_ERROR', `Jumlah maksimal ${maxQty}.`)
      if (typeof params.discount_percent === 'number') discountPercent = params.discount_percent
      if (typeof params.tax_percent === 'number') taxPercent = params.tax_percent
    }

    lines.push({ key: 'base', label: 'Harga dasar × jumlah', amount: baseAmount * quantityRaw })

    if (optionIds.length > 0) {
      const { data: options } = await supabase
        .from('product_variant_options')
        .select('id, label, price_delta_amount, is_active, variant_id')
        .in('id', optionIds)
      if (!options || options.length !== optionIds.length) {
        return errorResponse(400, 'VALIDATION_ERROR', 'Pilihan variasi tidak ditemukan.')
      }
      const variantIds = [...new Set(options.map((option) => option.variant_id))]
      const { data: variants } = await supabase
        .from('product_variants').select('id, product_id, is_active').in('id', variantIds)
      const ownedVariantIds = new Set(
        (variants ?? []).filter((variant) => variant.product_id === productId && variant.is_active).map((variant) => variant.id),
      )
      let deltaSum = 0
      for (const option of options) {
        if (!option.is_active || !ownedVariantIds.has(option.variant_id)) {
          return errorResponse(400, 'VALIDATION_ERROR', 'Pilihan variasi tidak cocok dengan produk yang dipilih.')
        }
        deltaSum += option.price_delta_amount ?? 0
      }
      if (deltaSum > 0) lines.push({ key: 'variant', label: 'Variasi', amount: deltaSum * quantityRaw })
    }
  }

  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0)
  const discountAmount = discountPercent ? Math.round((subtotal * discountPercent) / 100) : 0
  const afterDiscount = subtotal - discountAmount
  const taxAmount = taxPercent ? Math.round((afterDiscount * taxPercent) / 100) : 0

  return jsonResponse(200, {
    data: {
      lines,
      subtotal,
      discount_amount: discountAmount,
      tax_amount: taxAmount,
      total: afterDiscount + taxAmount,
      pricing_version: pricingVersion,
    },
  })
})

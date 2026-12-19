import { http, HttpResponse } from 'msw'
import { DEMO_ADMIN_USER } from '../../lib/demoAdmin'
import {
  MAX_PROOF_BYTES,
  PROOF_ACCEPTED_TYPES,
  isOrderKind,
  isPaymentMethod,
  type CustomerOrderView as GenericCustomerOrderView,
  type OrderFile,
  type PaymentMethod,
  type PaymentProof,
  type PaymentProofKind,
  type WorkStatus,
  type FulfillmentStatus,
} from '../../lib/orders/generic'
import type { EbookOrder, PaymentProof as LegacyPaymentProof } from '../../lib/orders/orders'
import {
  addDemoGenericOrderFile,
  createDemoGenericOrder,
  getDemoGenericFile,
  getDemoGenericOrderDetail,
  getDemoGenericProof,
  listDemoGenericOrders,
  progressDemoGenericOrder,
  publishDemoGenericOrder,
  recordDemoGenericPreview,
  retryDemoGenericDelivery,
  reviewDemoGenericOrder,
  setDemoGenericPipelineStatus,
  setDemoGenericShippingQuote,
  submitDemoGenericProof,
  trackDemoGenericOrder,
  type GenericOrderDetail,
} from '../genericOrderStore'
import {
  OrderValidationError,
  createDemoOrder,
  getCustomerOrderView,
  getDemoOrderDetail,
  listActiveInstructions,
  listAllInstructions,
  listDemoOrders,
  listEbookFiles,
  registerEbookFile,
  retryDemoDelivery,
  reviewDemoProof,
  setDemoOrderPipelineStatus,
  submitDemoProof,
  upsertInstruction,
  type ReviewDecision,
} from '../orderStore'
import { isDemoAdminLoggedIn } from './admin'

/**
 * Handler MSW demo untuk alur order (Ebook legacy + order generik semua
 * kategori) dan endpoint admin terkait — khusus development lokal.
 * Meniru kontrak Worker Cloudflare (`worker/lib/orders.ts`) termasuk
 * validasi server-side, kepemilikan token tamu, dan transisi status terpisah.
 * Bukti pembayaran dan file hasil pada mode demo hanya disimpan sebagai
 * metadata (nama/ukuran/tipe), bukan berkas nyata.
 */

const API_BASE = '/api/v1'
const ORDER_FILE_KINDS: OrderFile['kind'][] = [
  'photo',
  'reference',
  'proof',
  'result',
  'document',
  'mockup',
  'video',
  'other',
]

type GenericFailure = {
  error: { status: number; code: string; message: string; fields?: Record<string, string[]> }
}

function isFailure(value: unknown): value is GenericFailure {
  return typeof value === 'object' && value !== null && 'error' in value
}

function apiError(code: string, message: string, status: number, fields?: Record<string, string[]>) {
  return HttpResponse.json(
    { error: fields ? { code, message, fields } : { code, message } },
    { status },
  )
}

function failureResponse(failure: GenericFailure) {
  return apiError(failure.error.code, failure.error.message, failure.error.status, failure.error.fields)
}

function unauthorized() {
  return HttpResponse.json({ error: 'Sesi demo tidak aktif. Silakan login.' }, { status: 401 })
}

function validateProofFile(file: File): Response | null {
  if (!(PROOF_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return apiError('VALIDATION_ERROR', 'Format bukti belum didukung.', 400, {
      proof: ['Gunakan berkas JPG, PNG, WebP, atau PDF.'],
    })
  }
  if (file.size === 0) {
    return apiError('VALIDATION_ERROR', 'Berkas bukti kosong.', 400, {
      proof: ['Berkas kosong tidak dapat diterima.'],
    })
  }
  if (file.size > MAX_PROOF_BYTES) {
    return apiError('VALIDATION_ERROR', 'Berkas bukti terlalu besar.', 400, {
      proof: ['Ukuran maksimal bukti 5 MB.'],
    })
  }
  return null
}

/** Order ebook legacy (store lama) diadaptasi ke bentuk view generik agar halaman pelacakan tetap terbaca. */
function legacyToGenericView(order: EbookOrder, flat: unknown): GenericCustomerOrderView {
  const legacyDetail = getDemoOrderDetail(order.id)
  const downloadUrl =
    typeof (flat as { downloadUrl?: unknown } | null)?.downloadUrl === 'string'
      ? ((flat as { downloadUrl: string }).downloadUrl)
      : null
  const workStatus: WorkStatus =
    order.paymentStatus === 'verified'
      ? order.fulfillmentStatus === 'sent'
        ? 'done'
        : 'handoff'
      : 'waiting_payment'
  const proofs: PaymentProof[] = (legacyDetail?.proofs ?? []).map((proof: LegacyPaymentProof) => ({
    ...proof,
    kind: 'product' as const,
    amount: order.totalAmount,
  }))
  return {
    order: {
      orderCode: order.orderCode,
      kind: 'ebook',
      product: { ...order.productSnapshot },
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerWhatsApp: order.customerWhatsapp,
      paymentMethod: order.paymentMethod,
      instruction: { ...order.instructionSnapshot },
      totalAmount: order.totalAmount,
      currency: order.currency,
      status: order.status as GenericCustomerOrderView['order']['status'],
      paymentStatus: order.paymentStatus as GenericCustomerOrderView['order']['paymentStatus'],
      workStatus,
      fulfillmentStatus: order.fulfillmentStatus as GenericCustomerOrderView['order']['fulfillmentStatus'],
      shippingStatus: 'none',
      shippingPaymentStatus: 'not_applicable',
      shippingAmount: null,
      estimatedCompletionAt: null,
      deliveryExpiresAt: order.deliveryExpiresAt,
      lastReviewNote: order.lastReviewNote,
      createdAt: order.createdAt,
      offerAmount: order.offerAmount ?? null,
      offerStatus: order.offerStatus,
      customerApprovedAt: order.customerApprovedAt ?? null,
    },
    detail: {
      orderId: order.id,
      orderKind: 'ebook',
      intakeSnapshot: {},
      estimateSnapshot: null,
      workConfig: downloadUrl ? { deliveryUrl: downloadUrl } : {},
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
    paymentProofs: proofs,
    events: (legacyDetail?.events ?? []).map((event) => ({
      change: event.change,
      note: event.note,
      createdAt: event.createdAt,
    })),
    files: [],
  }
}

function findLegacyProof(proofId: string): { order: EbookOrder; proof: LegacyPaymentProof } | null {
  for (const order of listDemoOrders()) {
    const detail = getDemoOrderDetail(order.id)
    const proof = detail?.proofs.find((item) => item.id === proofId)
    if (proof) return { order, proof }
  }
  return null
}

function legacyAdminDetail(orderId: string) {
  const detail = getDemoOrderDetail(orderId)
  if (!detail) return null
  return { ...detail, detail: null, files: [] as OrderFile[] }
}

export const orderHandlers = [
  http.get(`${API_BASE}/health`, () =>
    HttpResponse.json({
      data: {
        status: 'ok',
        service: 'digitalbox-mock',
        backend: 'msw-demo',
        dbConfigured: false,
        aiConfigured: false,
      },
    }),
  ),

  http.post(`${API_BASE}/chat`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      messages?: Array<{ role?: string; content?: string }>
    }
    const lastUser = Array.isArray(body.messages)
      ? [...body.messages].reverse().find((item) => item && item.role === 'user' && typeof item.content === 'string')
      : undefined
    const text = (lastUser?.content ?? '').toLowerCase()
    let reply =
      'Mode demo: saya asisten DigitalBox. Kamu bisa bertanya tentang produk, harga, cara pesan, pembayaran manual, ongkir, atau cara melacak pesanan. Untuk bantuan langsung, hubungi admin lewat WhatsApp.'
    if (/lacak|track|status|token|kode order/.test(text)) {
      reply =
        'Untuk melacak pesanan, buka halaman "Lacak Pesanan" lalu masukkan kode order (contoh DBX-EBK-0001) dan token akses yang tampil setelah pesanan dibuat. Simpan token itu baik-baik.'
    } else if (/bayar|transfer|dana|ovo|qris|bukti|rekening/.test(text)) {
      reply =
        'Pembayaran dilakukan manual penuh melalui DANA, OVO, atau QRIS. Instruksi tampil saat checkout dan di halaman Lacak Pesanan. Setelah transfer, unggah bukti (JPG/PNG/WebP/PDF, maks. 5 MB) agar diperiksa admin.'
    } else if (/ongkir|kirim|cetak|ekspedisi/.test(text)) {
      reply =
        'Untuk produk cetak atau pengiriman fisik, ongkir dihitung terpisah setelah admin memeriksa alamat tujuan. Status dan pembayaran ongkir dikelola terpisah di halaman Lacak Pesanan.'
    } else if (/harga|biaya|berapa|produk|katalog|ebook|paket|layanan/.test(text)) {
      reply =
        'Harga tiap produk tercantum di halaman katalog/produk. Produk berlabel "Konsultasi" perlu diskusi kebutuhan dulu. Sebutkan nama produk atau kategori yang diminati kalau ingin info lebih spesifik.'
    }
    return HttpResponse.json({ data: { reply, source: 'fallback' } })
  }),

  http.get(`${API_BASE}/payment-instructions`, () =>
    HttpResponse.json({ data: listActiveInstructions() }),
  ),

  http.post(`${API_BASE}/orders`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      return apiError('VALIDATION_ERROR', 'Permintaan tidak valid.', 400)
    }
    const isGeneric = 'orderKind' in body || 'intakeData' in body || 'planId' in body
    try {
      if (isGeneric) {
        const result = createDemoGenericOrder({
          productId: typeof body.productId === 'string' ? body.productId : '',
          planId: typeof body.planId === 'string' ? body.planId : '',
          orderKind:
            isOrderKind(body.orderKind) ? body.orderKind : undefined,
          paymentMethod: body.paymentMethod as PaymentMethod,
          customerName: typeof body.customerName === 'string' ? body.customerName : '',
          customerEmail: typeof body.customerEmail === 'string' ? body.customerEmail : null,
          customerWhatsapp: typeof body.customerWhatsapp === 'string' ? body.customerWhatsapp : '',
          intakeData:
            body.intakeData && typeof body.intakeData === 'object' && !Array.isArray(body.intakeData)
              ? (body.intakeData as Record<string, unknown>)
              : {},
          estimate: null,
        })
        return HttpResponse.json({ data: result }, { status: 201 })
      }
      const result = createDemoOrder({
        productId: typeof body.productId === 'string' ? body.productId : '',
        paymentMethod: body.paymentMethod as PaymentMethod,
        customerName: typeof body.customerName === 'string' ? body.customerName : '',
        customerEmail: typeof body.customerEmail === 'string' ? body.customerEmail : '',
        customerWhatsapp: typeof body.customerWhatsapp === 'string' ? body.customerWhatsapp : '',
      })
      return HttpResponse.json({ data: result }, { status: 201 })
    } catch (error) {
      if (error instanceof OrderValidationError) {
        const firstField = Object.values(error.fields)[0]?.[0]
        return apiError('VALIDATION_ERROR', firstField ?? 'Periksa kembali isian Anda.', 400, error.fields)
      }
      throw error
    }
  }),

  http.get(`${API_BASE}/orders/:orderCode/track`, ({ params, request }) => {
    const orderCode = String(params.orderCode).toUpperCase()
    const token = request.headers.get('X-Order-Access-Token') ?? ''
    const genericView = trackDemoGenericOrder(orderCode, token)
    if (genericView !== 'not_found') {
      if (genericView === 'forbidden') {
        return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
      }
      return HttpResponse.json({ data: genericView })
    }
    const flat = getCustomerOrderView(orderCode, token)
    if (flat === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (flat === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    const legacyOrder = listDemoOrders().find((order) => order.orderCode === orderCode)
    if (!legacyOrder) return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    return HttpResponse.json({ data: legacyToGenericView(legacyOrder, flat) })
  }),

  http.get(`${API_BASE}/orders/:orderCode`, ({ params, request }) => {
    const token = request.headers.get('X-Order-Access-Token') ?? ''
    const view = getCustomerOrderView(String(params.orderCode), token)
    if (view === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (view === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    return HttpResponse.json({ data: view })
  }),

  http.post(`${API_BASE}/orders/:orderCode/payment-proof`, async ({ params, request }) => {
    const orderCode = String(params.orderCode).toUpperCase()
    const form = await request.formData().catch(() => null)
    if (!form) return apiError('VALIDATION_ERROR', 'Unggahan bukti tidak terbaca.', 400)
    const token = request.headers.get('X-Order-Access-Token') ?? ''
    const kind: PaymentProofKind = String(form.get('kind') ?? 'product') === 'shipping' ? 'shipping' : 'product'
    const file = form.get('proof')
    if (!(file instanceof File)) {
      return apiError('VALIDATION_ERROR', 'Unggah bukti transfer terlebih dahulu.', 400, {
        proof: ['Berkas bukti wajib diunggah.'],
      })
    }
    const fileError = validateProofFile(file)
    if (fileError) return fileError
    const meta = { fileName: file.name, contentType: file.type, sizeBytes: file.size }

    const generic = submitDemoGenericProof(orderCode, token, meta, kind)
    if (generic === 'not_found') {
      const legacy = submitDemoProof(orderCode, token, meta)
      if (legacy === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
      if (legacy === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
      if (legacy === 'already_verified') {
        return apiError('CONFLICT', 'Pembayaran order ini sudah terverifikasi atau order sudah ditutup.', 409)
      }
      return HttpResponse.json({ data: legacy }, { status: 201 })
    }
    if (generic === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    if (generic === 'conflict') {
      return apiError(
        'CONFLICT',
        kind === 'shipping'
          ? 'Pembayaran ongkir tidak dapat diunggah untuk status pesanan ini.'
          : 'Pembayaran order ini sudah terverifikasi atau order sudah ditutup.',
        409,
      )
    }
    return HttpResponse.json({ data: generic }, { status: 201 })
  }),

  // ===== Admin: daftar & detail order =====

  http.get(`${API_BASE}/admin/orders`, ({ request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const url = new URL(request.url)
    const scope = url.searchParams.get('scope')
    const kind = url.searchParams.get('kind')?.trim() || undefined
    const status = url.searchParams.get('status')?.trim() || undefined
    const generic = listDemoGenericOrders({ kind, status })
    if (scope === 'generic') return HttpResponse.json({ data: generic })
    const legacy = listDemoOrders().filter((order) => {
      if (kind && order.productSnapshot.category !== kind) return false
      if (status && order.status !== status) return false
      return true
    })
    const combined = [...legacy, ...generic].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return HttpResponse.json({ data: combined })
  }),

  http.get(`${API_BASE}/admin/orders/:id`, ({ params }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const orderId = String(params.id)
    const genericDetail: GenericOrderDetail | null = getDemoGenericOrderDetail(orderId)
    if (genericDetail) return HttpResponse.json({ data: genericDetail })
    const legacy = legacyAdminDetail(orderId)
    if (!legacy) return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    return HttpResponse.json({ data: legacy })
  }),

  http.post(`${API_BASE}/admin/orders/:id/review`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const orderId = String(params.id)
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const decision: ReviewDecision | null =
      body.decision === 'approve' || body.decision === 'reject' ? body.decision : null
    const note = typeof body.note === 'string' ? body.note : null
    if (!decision) return apiError('VALIDATION_ERROR', 'Keputusan verifikasi belum dipilih.', 400)

    const genericDetail = getDemoGenericOrderDetail(orderId)
    if (genericDetail) {
      const result = reviewDemoGenericOrder(orderId, decision, note, DEMO_ADMIN_USER.id)
      if (isFailure(result)) return failureResponse(result)
      return HttpResponse.json({ data: result })
    }

    const detail = getDemoOrderDetail(orderId)
    if (!detail) return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    const submitted = detail.proofs.find((proof) => proof.status === 'submitted')
    if (!submitted) return apiError('CONFLICT', 'Tidak ada bukti yang menunggu verifikasi.', 409)
    const result = reviewDemoProof(submitted.id, decision, note, DEMO_ADMIN_USER.id)
    if (result === 'note_required') {
      return apiError('VALIDATION_ERROR', 'Penolakan wajib disertai catatan untuk pelanggan.', 400, {
        note: ['Catatan penolakan wajib diisi.'],
      })
    }
    if (result === 'not_submitted') return apiError('CONFLICT', 'Bukti sudah pernah ditinjau.', 409)
    if (result === 'not_found' || result === null) return apiError('NOT_FOUND', 'Bukti tidak ditemukan.', 404)
    return HttpResponse.json({ data: legacyAdminDetail(orderId) })
  }),

  http.post(`${API_BASE}/admin/orders/:id/progress`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const orderId = String(params.id)
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = progressDemoGenericOrder(
      orderId,
      {
        workStatus: body.workStatus as WorkStatus | undefined,
        fulfillmentStatus: body.fulfillmentStatus as FulfillmentStatus | undefined,
        deliveryUrl: typeof body.deliveryUrl === 'string' ? body.deliveryUrl : undefined,
        note: typeof body.note === 'string' ? body.note : undefined,
      },
      DEMO_ADMIN_USER.id,
    )
    if (isFailure(result)) return failureResponse(result)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/orders/:id/shipping-quote`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const orderId = String(params.id)
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = setDemoGenericShippingQuote(
      orderId,
      {
        amount: typeof body.amount === 'number' ? body.amount : Number.NaN,
        courierLabel: typeof body.courierLabel === 'string' ? body.courierLabel : null,
        transitDays: typeof body.transitDays === 'number' ? body.transitDays : null,
        note: typeof body.note === 'string' ? body.note : null,
      },
      DEMO_ADMIN_USER.id,
    )
    if (isFailure(result)) return failureResponse(result)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/orders/:id/preview`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const orderId = String(params.id)
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const kind = body.kind === 'proof' ? 'proof' : 'preview'
    const result = recordDemoGenericPreview(
      orderId,
      kind,
      typeof body.storagePath === 'string' ? body.storagePath : '',
      typeof body.note === 'string' ? body.note : null,
      DEMO_ADMIN_USER.id,
    )
    if (isFailure(result)) return failureResponse(result)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/orders/:id/publish`, ({ params }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const result = publishDemoGenericOrder(String(params.id), DEMO_ADMIN_USER.id)
    if (isFailure(result)) return failureResponse(result)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/orders/:id/retry-delivery`, ({ params }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const orderId = String(params.id)
    if (getDemoGenericOrderDetail(orderId)) {
      const result = retryDemoGenericDelivery(orderId, DEMO_ADMIN_USER.id)
      if (isFailure(result)) return failureResponse(result)
      return HttpResponse.json({ data: result })
    }
    const legacy = retryDemoDelivery(orderId, DEMO_ADMIN_USER.id)
    if (legacy === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (legacy === 'not_paid') {
      return apiError('CONFLICT', 'Pengiriman hanya dapat diulangi setelah pembayaran terverifikasi.', 409)
    }
    return HttpResponse.json({ data: legacyAdminDetail(orderId) })
  }),

  http.post(`${API_BASE}/admin/orders/:id/pipeline`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const orderId = String(params.id)
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    if (getDemoGenericOrderDetail(orderId)) {
      const result = setDemoGenericPipelineStatus(orderId, body.pipelineStatus as never, DEMO_ADMIN_USER.id)
      if (isFailure(result)) return failureResponse(result)
      return HttpResponse.json({ data: result })
    }
    try {
      const updated = setDemoOrderPipelineStatus(orderId, body.pipelineStatus as never)
      if (!updated) return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
      return HttpResponse.json({ data: legacyAdminDetail(orderId) })
    } catch (error) {
      if (error instanceof OrderValidationError) {
        return apiError('VALIDATION_ERROR', error.message, 400, error.fields)
      }
      throw error
    }
  }),

  // ===== Admin: file order & bukti pembayaran =====

  http.post(`${API_BASE}/admin/order-files`, async ({ request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const contentType = request.headers.get('content-type') ?? ''
    let orderId = ''
    let kindRaw = 'other'
    let fileName = ''
    let sizeBytes: number | null = null
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData().catch(() => null)
      if (!form) return apiError('VALIDATION_ERROR', 'Form unggahan tidak terbaca.', 400)
      orderId = String(form.get('orderId') ?? '').trim()
      kindRaw = String(form.get('kind') ?? 'other').trim() || 'other'
      const file = form.get('file')
      if (!(file instanceof File)) {
        return apiError('VALIDATION_ERROR', 'Pilih berkas yang akan diunggah.', 400, {
          file: ['Berkas wajib dipilih.'],
        })
      }
      if (file.size <= 0) {
        return apiError('VALIDATION_ERROR', 'Berkas kosong tidak dapat diterima.', 400, {
          file: ['Berkas kosong tidak dapat diterima.'],
        })
      }
      fileName = (file.name || 'berkas').slice(0, 200)
      sizeBytes = file.size
    } else {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
      orderId = typeof body.orderId === 'string' ? body.orderId.trim() : ''
      kindRaw = typeof body.kind === 'string' ? body.kind.trim() : 'other'
      fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 200) : ''
      sizeBytes = typeof body.sizeBytes === 'number' ? Math.max(0, Math.round(body.sizeBytes)) : null
    }
    if (!orderId) {
      return apiError('VALIDATION_ERROR', 'Order wajib dipilih.', 400, {
        orderId: ['Order wajib dipilih.'],
      })
    }
    if (!fileName) {
      return apiError('VALIDATION_ERROR', 'Nama berkas wajib diisi.', 400, {
        fileName: ['Nama berkas wajib diisi.'],
      })
    }
    const kind = (ORDER_FILE_KINDS.includes(kindRaw as OrderFile['kind']) ? kindRaw : 'other') as OrderFile['kind']
    const result = addDemoGenericOrderFile(orderId, { kind, fileName, sizeBytes }, DEMO_ADMIN_USER.id)
    if (isFailure(result)) return failureResponse(result)
    return HttpResponse.json({ data: result }, { status: 201 })
  }),

  http.get(`${API_BASE}/admin/payment-proofs/:id/file`, ({ params }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const proofId = String(params.id)
    const genericProof = getDemoGenericProof(proofId)
    if (genericProof) {
      return new HttpResponse(
        `Mode demo: berkas bukti "${genericProof.fileName}" tidak disimpan di browser.`,
        { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } },
      )
    }
    const legacy = findLegacyProof(proofId)
    if (!legacy) return apiError('NOT_FOUND', 'Bukti pembayaran tidak ditemukan.', 404)
    return new HttpResponse(
      `Mode demo: berkas bukti "${legacy.proof.fileName}" tidak disimpan di browser.`,
      { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    )
  }),

  http.get('/api/files/:id/download', ({ params }) => {
    const file = getDemoGenericFile(String(params.id))
    if (!file) {
      return HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'File tidak ditemukan.' } },
        { status: 404 },
      )
    }
    return new HttpResponse(
      `Mode demo: berkas "${file.fileName}" tidak disimpan di penyimpanan browser.`,
      { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    )
  }),

  // ===== Admin: instruksi pembayaran & file ebook =====

  http.get(`${API_BASE}/admin/payment-instructions`, () => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    return HttpResponse.json({ data: listAllInstructions() })
  }),

  http.put(`${API_BASE}/admin/payment-instructions/:method`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    if (!isPaymentMethod(params.method)) return apiError('VALIDATION_ERROR', 'Metode tidak dikenal.', 400)
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const saved = upsertInstruction(params.method, {
      accountLabel: typeof body.accountLabel === 'string' ? body.accountLabel : undefined,
      accountDetail: typeof body.accountDetail === 'string' ? body.accountDetail : undefined,
      instructions: typeof body.instructions === 'string' ? body.instructions : undefined,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
    })
    return HttpResponse.json({ data: saved })
  }),

  http.get(`${API_BASE}/admin/ebook-files`, () => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    return HttpResponse.json({ data: listEbookFiles() })
  }),

  http.post(`${API_BASE}/admin/ebook-files`, async ({ request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const record = registerEbookFile({
      productId: typeof body.productId === 'string' ? body.productId : '',
      fileName: typeof body.fileName === 'string' ? body.fileName.trim() : '',
      sizeBytes: typeof body.sizeBytes === 'number' ? body.sizeBytes : null,
    })
    if (!record) return apiError('VALIDATION_ERROR', 'Produk tidak ditemukan atau bukan Ebook.', 400)
    return HttpResponse.json({ data: record }, { status: 201 })
  }),
]

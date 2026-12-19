import { http, HttpResponse } from 'msw'
import { DEMO_ADMIN_USER } from '../../lib/demoAdmin'
import {
  MAX_PROOF_BYTES,
  PROOF_ACCEPTED_TYPES,
} from '../../lib/orders/orders'
import type {
  CreateInvitationOrderInput,
  InvitationDesign,
  InvitationDesignOption,
  InvitationPricingTier,
  VendorSla,
} from '../../lib/orders/invitations'
import {
  OrderValidationError,
  adminManualHandover,
  adminMarkDelivered,
  adminSendPreview,
  adminSetShipment,
  adminUpdateProduction,
  approveRevisionCharge,
  approveShippingQuote,
  createInvitationOrder,
  customerRespondPreview,
  getAdminInvitationDetail,
  getInvitationCustomerView,
  getPublicInvitation,
  listAdminInvitationOrders,
  listAllDesigns,
  listDesignOptions,
  listDesignSlas,
  listDesignTiers,
  listPublishedDesigns,
  publishDigitalInvitation,
  quoteInvitation,
  reviewInvitationProductProof,
  reviewInvitationShippingProof,
  setDemoInvitationPipelineStatus,
  setShippingQuote,
  submitInvitationProof,
  upsertDesign,
  upsertDesignOption,
  upsertPricingTier,
  upsertVendorSla,
} from '../invitationStore'
import { isDemoAdminLoggedIn } from './admin'

/**
 * Handler MSW demo untuk alur Undangan & Desain — development lokal SAJA.
 * Meniru kontrak tabel/RPC invitation_* (migration 0018) dan Edge
 * Functions: harga/tier/estimasi selalu dihitung store (server-side demo),
 * ongkir adalah tagihan terpisah, bukti hanya metadata pada mode ini.
 */

const API_BASE = '/api/v1'

function apiError(code: string, message: string, status: number, fields?: Record<string, string[]>) {
  return HttpResponse.json(
    { error: fields ? { code, message, fields } : { code, message } },
    { status },
  )
}

function unauthorized() {
  return HttpResponse.json({ error: 'Sesi demo tidak aktif. Silakan login.' }, { status: 401 })
}

function validationFailure(error: unknown) {
  if (error instanceof OrderValidationError) {
    const first = Object.values(error.fields)[0]?.[0]
    return apiError('VALIDATION_ERROR', first ?? 'Periksa kembali isian Anda.', 400, error.fields)
  }
  throw error
}

function fileMeta(file: File) {
  return { fileName: file.name, contentType: file.type, sizeBytes: file.size }
}

function checkProofFile(file: File) {
  if (!(PROOF_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return apiError('VALIDATION_ERROR', 'Format bukti belum didukung.', 400, {
      proof: ['Gunakan berkas JPG, PNG, WebP, atau PDF.'],
    })
  }
  if (file.size === 0 || file.size > MAX_PROOF_BYTES) {
    return apiError('VALIDATION_ERROR', 'Ukuran berkas bukti tidak valid.', 400, {
      proof: ['Berkas tidak boleh kosong dan maksimal 5 MB.'],
    })
  }
  return null
}

export const invitationHandlers = [
  http.get(`${API_BASE}/invitation-designs`, ({ request }) => {
    const productId = new URL(request.url).searchParams.get('productId') ?? undefined
    const designs = listPublishedDesigns(productId)
    return HttpResponse.json({
      data: designs.map((design) => ({
        design,
        options: listDesignOptions(design.id, true),
        tiers: listDesignTiers(design.id),
      })),
    })
  }),

  http.post(`${API_BASE}/invitations/quote`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    try {
      const quote = quoteInvitation({
        productId: String(body.productId ?? ''),
        designId: String(body.designId ?? ''),
        quantity: typeof body.quantity === 'number' ? body.quantity : null,
        optionIds: Array.isArray(body.optionIds) ? body.optionIds.map(String) : [],
      })
      return HttpResponse.json({ data: quote })
    } catch (error) {
      return validationFailure(error)
    }
  }),

  http.post(`${API_BASE}/invitations`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      return apiError('VALIDATION_ERROR', 'Permintaan tidak valid.', 400)
    }
    try {
      const result = createInvitationOrder(body as unknown as CreateInvitationOrderInput)
      return HttpResponse.json({ data: result }, { status: 201 })
    } catch (error) {
      return validationFailure(error)
    }
  }),

  http.get(`${API_BASE}/invitations/:orderCode`, ({ params, request }) => {
    const token = request.headers.get('X-Order-Access-Token') ?? ''
    const view = getInvitationCustomerView(String(params.orderCode), token)
    if (view === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (view === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    return HttpResponse.json({ data: view })
  }),

  http.post(`${API_BASE}/invitations/:orderCode/payment-proof`, async ({ params, request }) => {
    const form = await request.formData().catch(() => null)
    if (!form) return apiError('VALIDATION_ERROR', 'Unggahan bukti tidak terbaca.', 400)
    const file = form.get('proof')
    if (!(file instanceof File)) {
      return apiError('VALIDATION_ERROR', 'Unggah bukti transfer terlebih dahulu.', 400, {
        proof: ['Berkas bukti wajib diunggah.'],
      })
    }
    const invalid = checkProofFile(file)
    if (invalid) return invalid
    const result = submitInvitationProof(String(params.orderCode), request.headers.get('X-Order-Access-Token') ?? '', 'product', fileMeta(file))
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    if (result === 'conflict') return apiError('CONFLICT', 'Bukti tidak dapat dikirim pada status order saat ini.', 409)
    return HttpResponse.json({ data: result }, { status: 201 })
  }),

  http.post(`${API_BASE}/invitations/:orderCode/shipping-proof`, async ({ params, request }) => {
    const form = await request.formData().catch(() => null)
    if (!form) return apiError('VALIDATION_ERROR', 'Unggahan bukti tidak terbaca.', 400)
    const file = form.get('proof')
    if (!(file instanceof File)) {
      return apiError('VALIDATION_ERROR', 'Unggah bukti pembayaran ongkir terlebih dahulu.', 400, {
        proof: ['Berkas bukti wajib diunggah.'],
      })
    }
    const invalid = checkProofFile(file)
    if (invalid) return invalid
    const result = submitInvitationProof(String(params.orderCode), String(form.get('accessToken') ?? ''), 'shipping', fileMeta(file))
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    if (result === 'conflict') {
      return apiError('CONFLICT', 'Ongkir belum disetujui atau bukti sebelumnya masih menunggu verifikasi.', 409)
    }
    return HttpResponse.json({ data: result }, { status: 201 })
  }),

  http.post(`${API_BASE}/invitations/:orderCode/shipping-approval`, async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = approveShippingQuote(String(params.orderCode), String(body.accessToken ?? ''))
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    if (result === 'conflict') return apiError('CONFLICT', 'Ongkir belum ditetapkan admin.', 409)
    return HttpResponse.json({ data: getInvitationCustomerView(String(params.orderCode), String(body.accessToken ?? '')) })
  }),

  http.post(`${API_BASE}/invitations/:orderCode/preview-response`, async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = customerRespondPreview(String(params.orderCode), String(body.accessToken ?? ''), {
      previewId: String(body.previewId ?? ''),
      action: body.action === 'approve' ? 'approve' : 'request_revision',
      note: typeof body.note === 'string' ? body.note : null,
    })
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    if (result === 'conflict') return apiError('CONFLICT', 'Preview tidak sedang menunggu tanggapan.', 409)
    return HttpResponse.json({ data: getInvitationCustomerView(String(params.orderCode), String(body.accessToken ?? '')) })
  }),

  http.post(`${API_BASE}/invitations/:orderCode/revision-charge-approval`, async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = approveRevisionCharge(
      String(params.orderCode),
      String(body.accessToken ?? ''),
      String(body.previewId ?? ''),
    )
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'forbidden') return apiError('FORBIDDEN', 'Kode order atau token akses tidak cocok.', 403)
    if (result === 'conflict') return apiError('CONFLICT', 'Tidak ada biaya revisi yang menunggu persetujuan.', 409)
    return HttpResponse.json({ data: getInvitationCustomerView(String(params.orderCode), String(body.accessToken ?? '')) })
  }),

  http.get(`${API_BASE}/public-invitations/:slug`, ({ params }) => {
    const content = getPublicInvitation(String(params.slug))
    if (!content) return apiError('NOT_FOUND', 'Undangan tidak ditemukan.', 404)
    return HttpResponse.json({ data: content })
  }),

  // --- Admin ---
  http.get(`${API_BASE}/admin/invitations`, () => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    return HttpResponse.json({ data: listAdminInvitationOrders() })
  }),

  http.get(`${API_BASE}/admin/invitations/:id`, ({ params }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const detail = getAdminInvitationDetail(String(params.id))
    if (!detail) return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    return HttpResponse.json({ data: detail })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/pipeline`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    try {
      const updated = setDemoInvitationPipelineStatus(
        String(params.id),
        body.pipelineStatus as never,
      )
      if (!updated) return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
      return HttpResponse.json({ data: updated })
    } catch (error) {
      if (error instanceof OrderValidationError) {
        return apiError('VALIDATION_ERROR', error.message, 400, error.fields)
      }
      throw error
    }
  }),

  http.post(`${API_BASE}/admin/invitations/:id/review-product`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const detail = getAdminInvitationDetail(String(params.id))
    if (!detail) return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    const submitted = detail.proofs.find((p) => p.kind === 'product' && p.status === 'submitted')
    if (!submitted) return apiError('CONFLICT', 'Tidak ada bukti produk yang menunggu verifikasi.', 409)
    const decision = body.decision === 'approve' ? 'approve' : 'reject'
    const result = reviewInvitationProductProof(
      submitted.id,
      decision,
      typeof body.note === 'string' ? body.note : null,
      DEMO_ADMIN_USER.id,
    )
    if (result === 'note_required') {
      return apiError('VALIDATION_ERROR', 'Penolakan wajib disertai catatan untuk pelanggan.', 400, {
        note: ['Catatan penolakan wajib diisi.'],
      })
    }
    if (result === 'not_submitted') return apiError('CONFLICT', 'Bukti sudah pernah ditinjau.', 409)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/shipping-quote`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const amount = typeof body.amount === 'number' ? body.amount : Number(body.amount ?? 0)
    if (!Number.isInteger(amount) || amount <= 0) {
      return apiError('VALIDATION_ERROR', 'Nominal ongkir wajib bilangan bulat positif.', 400, {
        amount: ['Nominal ongkir belum valid.'],
      })
    }
    const result = setShippingQuote(
      String(params.id),
      {
        amount,
        courierLabel: typeof body.courierLabel === 'string' ? body.courierLabel : null,
        estimatedTransitDays: typeof body.estimatedTransitDays === 'number' ? body.estimatedTransitDays : null,
        adminNote: typeof body.adminNote === 'string' ? body.adminNote : null,
      },
      DEMO_ADMIN_USER.id,
    )
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'not_print') return apiError('CONFLICT', 'Ongkir hanya berlaku untuk undangan cetak.', 409)
    if (result === 'not_verified') return apiError('CONFLICT', 'Pembayaran produk belum terverifikasi.', 409)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/review-shipping`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const detail = getAdminInvitationDetail(String(params.id))
    if (!detail) return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    const submitted = detail.proofs.find((p) => p.kind === 'shipping' && p.status === 'submitted')
    if (!submitted) return apiError('CONFLICT', 'Tidak ada bukti ongkir yang menunggu verifikasi.', 409)
    const decision = body.decision === 'approve' ? 'approve' : 'reject'
    const result = reviewInvitationShippingProof(
      submitted.id,
      decision,
      typeof body.note === 'string' ? body.note : null,
      DEMO_ADMIN_USER.id,
    )
    if (result === 'note_required') {
      return apiError('VALIDATION_ERROR', 'Penolakan wajib disertai catatan untuk pelanggan.', 400, {
        note: ['Catatan penolakan wajib diisi.'],
      })
    }
    if (result === 'not_submitted') return apiError('CONFLICT', 'Bukti sudah pernah ditinjau.', 409)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/previews`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const kind = body.kind === 'proof' ? 'proof' : 'preview'
    const result = adminSendPreview(
      String(params.id),
      {
        kind,
        fileName: typeof body.fileName === 'string' && body.fileName.trim() ? body.fileName : `${kind}.pdf`,
        adminNote: typeof body.adminNote === 'string' ? body.adminNote : null,
      },
      DEMO_ADMIN_USER.id,
    )
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'not_ready') {
      return apiError('CONFLICT', 'Pembayaran produk (dan ongkir untuk cetak) harus terverifikasi lebih dulu.', 409)
    }
    return HttpResponse.json({ data: result }, { status: 201 })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/publish`, ({ params }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const result = publishDigitalInvitation(String(params.id), DEMO_ADMIN_USER.id)
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'not_approved') {
      return apiError('CONFLICT', 'Preview digital belum disetujui pelanggan atau order bukan digital.', 409)
    }
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/production`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const action = body.action === 'complete' || body.action === 'issue' ? body.action : 'start'
    const result = adminUpdateProduction(
      String(params.id),
      {
        action,
        vendorLabel: typeof body.vendorLabel === 'string' ? body.vendorLabel : null,
        note: typeof body.note === 'string' ? body.note : null,
      },
      DEMO_ADMIN_USER.id,
    )
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'conflict') return apiError('CONFLICT', 'Tahap produksi tidak valid untuk status order saat ini.', 409)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/shipment`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = adminSetShipment(
      String(params.id),
      {
        courierLabel: typeof body.courierLabel === 'string' ? body.courierLabel : '',
        trackingNumber: typeof body.trackingNumber === 'string' ? body.trackingNumber : '',
        etaDate: typeof body.etaDate === 'string' ? body.etaDate : null,
      },
      DEMO_ADMIN_USER.id,
    )
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'conflict') return apiError('CONFLICT', 'Produksi belum selesai atau order bukan cetak.', 409)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/delivered`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = adminMarkDelivered(
      String(params.id),
      typeof body.note === 'string' ? body.note : null,
      DEMO_ADMIN_USER.id,
    )
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'conflict') return apiError('CONFLICT', 'Order belum berstatus terkirim.', 409)
    return HttpResponse.json({ data: result })
  }),

  http.post(`${API_BASE}/admin/invitations/:id/manual-handover`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = adminManualHandover(
      String(params.id),
      typeof body.note === 'string' ? body.note : 'Diserahkan manual ke pelanggan',
      DEMO_ADMIN_USER.id,
    )
    if (result === 'not_found') return apiError('NOT_FOUND', 'Order tidak ditemukan.', 404)
    if (result === 'conflict') return apiError('CONFLICT', 'Undangan digital belum diterbitkan.', 409)
    return HttpResponse.json({ data: result })
  }),

  http.get(`${API_BASE}/admin/invitation-designs`, () => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    return HttpResponse.json({
      data: listAllDesigns().map((design) => ({
        design,
        options: listDesignOptions(design.id),
        tiers: listDesignTiers(design.id),
        slas: listDesignSlas(design.id),
      })),
    })
  }),

  http.post(`${API_BASE}/admin/invitation-designs`, async ({ request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as InvitationDesign
    return HttpResponse.json({ data: upsertDesign(body) }, { status: 201 })
  }),

  http.post(`${API_BASE}/admin/invitation-designs/:designId/options`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as InvitationDesignOption
    return HttpResponse.json(
      { data: upsertDesignOption({ ...body, designId: String(params.designId) }) },
      { status: 201 },
    )
  }),

  http.post(`${API_BASE}/admin/invitation-designs/:designId/tiers`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as InvitationPricingTier
    return HttpResponse.json(
      { data: upsertPricingTier({ ...body, designId: String(params.designId) }) },
      { status: 201 },
    )
  }),

  http.post(`${API_BASE}/admin/invitation-designs/:designId/slas`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    const body = (await request.json().catch(() => ({}))) as VendorSla
    return HttpResponse.json(
      { data: upsertVendorSla({ ...body, designId: String(params.designId) }) },
      { status: 201 },
    )
  }),
]

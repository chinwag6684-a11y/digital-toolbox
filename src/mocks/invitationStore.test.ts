import { beforeEach, describe, expect, it } from 'vitest'
import type { CreateInvitationOrderInput } from '../lib/orders/invitations'
import {
  OrderValidationError,
  adminSendPreview,
  adminSetShipment,
  adminUpdateProduction,
  adminMarkDelivered,
  approveShippingQuote,
  createInvitationOrder,
  customerRespondPreview,
  getAdminInvitationDetail,
  getInvitationCustomerView,
  quoteInvitation,
  publishDigitalInvitation,
  resetInvitationMockStore,
  reviewInvitationProductProof,
  reviewInvitationShippingProof,
  setShippingQuote,
  submitInvitationProof,
} from './invitationStore'

const ACTOR = 'test-admin'

function digitalInput(overrides: Partial<CreateInvitationOrderInput> = {}): CreateInvitationOrderInput {
  return {
    productId: 'undangan-1',
    designId: 'demo-design-digital-1',
    paymentMethod: 'dana',
    customerName: 'Akmal',
    customerWhatsapp: '081234567890',
    customerEmail: null,
    quantity: null,
    optionIds: [],
    answers: {
      eventType: 'pernikahan',
      listedName: 'Akmal & Sinta',
      eventDateText: 'Sabtu, 14 Februari 2027',
      eventTimeText: '10.00 WIB',
      locationText: 'Gedung Melati, Bandung',
      mapsUrl: null,
      invitationText: null,
      additionalInfo: null,
      rsvpContact: null,
      photoNote: null,
      photoFileName: null,
    },
    recipient: null,
    ...overrides,
  }
}

function printInput(overrides: Partial<CreateInvitationOrderInput> = {}): CreateInvitationOrderInput {
  return digitalInput({
    productId: 'undangan-2',
    designId: 'demo-design-print-1',
    quantity: 300,
    optionIds: ['demo-opt-bahan-1', 'demo-opt-ukuran-1', 'demo-opt-finishing-1'],
    recipient: {
      recipientName: 'Akmal',
      addressLine: 'Jl. Merdeka No. 1',
      city: 'Bandung',
      province: 'Jawa Barat',
      postalCode: '40115',
      contactPhone: '081234567890',
    },
    ...overrides,
  })
}

function proof(orderCode: string, token: string, kind: 'product' | 'shipping' = 'product') {
  const result = submitInvitationProof(orderCode, token, kind, {
    fileName: 'bukti.jpg',
    contentType: 'image/jpeg',
    sizeBytes: 2048,
  })
  if (typeof result !== 'object') throw new Error(`proof ${kind} harus dibuat, dapat: ${result}`)
  return result
}

beforeEach(() => {
  resetInvitationMockStore()
})

describe('quoteInvitation', () => {
  it('cetak: harga dari tier × jumlah + selisih opsi, ongkir tidak termasuk', () => {
    const quote = quoteInvitation({
      productId: 'undangan-2',
      designId: 'demo-design-print-1',
      quantity: 300,
      optionIds: ['demo-opt-bahan-2', 'demo-opt-ukuran-1', 'demo-opt-finishing-3'],
    })
    // tier 300 → 2700 + 500 (bahan 310) + 0 + 900 (foil) = 4100/pcs
    expect(quote.unitPrice).toBe(4100)
    expect(quote.totalAmount).toBe(4100 * 300)
    expect(quote.estimate.productionComplete).toBe(true)
    expect(quote.estimate.arrivalFrom).toBeTruthy()
  })

  it('menolak jumlah di bawah minimum, di luar kelipatan, dan opsi milik desain lain', () => {
    expect(() =>
      quoteInvitation({ productId: 'undangan-2', designId: 'demo-design-print-1', quantity: 90, optionIds: [] }),
    ).toThrow(OrderValidationError)
    expect(() =>
      quoteInvitation({
        productId: 'undangan-2',
        designId: 'demo-design-print-1',
        quantity: 310,
        optionIds: ['demo-opt-bahan-1', 'demo-opt-ukuran-1', 'demo-opt-finishing-1'],
      }),
    ).toThrow(OrderValidationError)
    expect(() =>
      quoteInvitation({
        productId: 'undangan-2',
        designId: 'demo-design-print-1',
        quantity: 300,
        optionIds: ['demo-opt-bahan-1', 'demo-opt-ukuran-1'],
      }),
    ).toThrow(OrderValidationError)
  })
})

describe('alur digital', () => {
  it('order → bukti → verifikasi → preview → approve → publish → completed', () => {
    const { order, accessToken } = createInvitationOrder(digitalInput())
    expect(order.totalAmount).toBe(150000)
    expect(order.shippingPaymentStatus).toBe('not_applicable')

    const p = proof(order.orderCode, accessToken)
    reviewInvitationProductProof(p.id, 'approve', null, ACTOR)
    let detail = getAdminInvitationDetail(order.id)
    expect(detail?.workStatus).toBe('designing')

    const withPreview = adminSendPreview(order.id, { kind: 'preview', fileName: 'preview-v1.pdf', adminNote: 'Periksa ejaan' }, ACTOR)
    if (typeof withPreview !== 'object') throw new Error('preview harus terkirim')
    const preview = withPreview.previews[0]
    const responded = customerRespondPreview(order.orderCode, accessToken, {
      previewId: preview.id,
      action: 'approve',
      note: 'Sudah benar',
    })
    if (typeof responded !== 'object') throw new Error('approve preview harus berhasil')

    const published = publishDigitalInvitation(order.id, ACTOR)
    if (typeof published !== 'object') throw new Error('publish harus berhasil')
    expect(published.publication?.slug).toBeTruthy()
    expect(published.status).toBe('completed')

    const view = getInvitationCustomerView(order.orderCode, accessToken)
    if (typeof view !== 'object') throw new Error('view harus ditemukan')
    expect(view.publicUrl).toBe(`https://demo.local/undangan/${published.publication?.slug}`)
  })

  it('wa wajib dan email boleh kosong', () => {
    expect(() => createInvitationOrder(digitalInput({ customerWhatsapp: '' }))).toThrow(OrderValidationError)
    const { order } = createInvitationOrder(digitalInput({ customerEmail: null }))
    expect(order.customerEmail).toBeNull()
  })
})

describe('alur cetak dengan ongkir terpisah', () => {
  it('preview/produksi tertahan sampai ongkir disetujui + dibayar + terverifikasi', () => {
    const { order, accessToken } = createInvitationOrder(printInput())
    const p = proof(order.orderCode, accessToken)
    reviewInvitationProductProof(p.id, 'approve', null, ACTOR)

    expect(adminSendPreview(order.id, { kind: 'proof', fileName: 'proof.pdf', adminNote: null }, ACTOR)).toBe('not_ready')

    const quotedResult = setShippingQuote(
      order.id,
      { amount: 25000, courierLabel: 'JNE (demo)', estimatedTransitDays: 2, adminNote: 'Ongkir final ke Bandung' },
      ACTOR,
    )
    if (typeof quotedResult !== 'object') throw new Error('quote harus tercatat')
    expect(quotedResult.shippingAmount).toBe(25000)
    expect(quotedResult.totalAmount).toBe(order.totalAmount)

    expect(approveShippingQuote(order.orderCode, accessToken)).not.toBe('conflict')
    const sp = proof(order.orderCode, accessToken, 'shipping')
    reviewInvitationShippingProof(sp.id, 'approve', null, ACTOR)

    const withProof = adminSendPreview(order.id, { kind: 'proof', fileName: 'proof-v1.pdf', adminNote: null }, ACTOR)
    if (typeof withProof !== 'object') throw new Error('proof harus dapat dikirim')
    const proofRow = withProof.previews.find((x) => x.kind === 'proof')
    if (!proofRow) throw new Error('proof v1 tidak ditemukan')
    customerRespondPreview(order.orderCode, accessToken, {
      previewId: proofRow.id,
      action: 'approve',
      note: 'Siap cetak',
    })

    const started = adminUpdateProduction(order.id, { action: 'start', vendorLabel: 'Vendor Demo' }, ACTOR)
    if (typeof started !== 'object') throw new Error('produksi harus dimulai')
    expect(started.status).toBe('processing')
    adminUpdateProduction(order.id, { action: 'complete' }, ACTOR)
    const shipped = adminSetShipment(
      order.id,
      { courierLabel: 'JNE (demo)', trackingNumber: 'RESI-DEMO-1', etaDate: '2027-02-20' },
      ACTOR,
    )
    if (typeof shipped !== 'object') throw new Error('resi harus tercatat')
    expect(shipped.status).toBe('shipping')
    const done = adminMarkDelivered(order.id, 'Diterima pemesan', ACTOR)
    if (typeof done !== 'object') throw new Error('delivered harus tercatat')
    expect(done.status).toBe('completed')
    expect(done.shippingAmount).toBe(25000)
  })

  it('estimasi jujur tanpa janji tanggal bila SLA tidak mencakup kuantitas', () => {
    const quote = quoteInvitation({
      productId: 'undangan-2',
      designId: 'demo-design-print-1',
      quantity: 1500,
      optionIds: ['demo-opt-bahan-1', 'demo-opt-ukuran-1', 'demo-opt-finishing-1'],
    })
    expect(quote.estimate.productionComplete).toBe(false)
    expect(quote.estimate.productionReadyDate).toBeNull()
    expect(quote.estimate.reasons.join(' ')).toContain('mengonfirmasi')
  })
})

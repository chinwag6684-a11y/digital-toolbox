import { beforeEach, describe, expect, it } from 'vitest'
import { PRODUCTS } from '../data/products'
import {
  OrderValidationError,
  createDemoOrder,
  getCustomerOrderView,
  getDemoOrderDetail,
  registerEbookFile,
  resetOrderMockStore,
  retryDemoDelivery,
  reviewDemoProof,
  submitDemoProof,
  upsertInstruction,
} from './orderStore'

const ACTOR = 'test-admin'

function makeOrder(overrides: Partial<Parameters<typeof createDemoOrder>[0]> = {}) {
  return createDemoOrder({
    productId: 'ebook-1',
    paymentMethod: 'dana',
    customerName: 'Uji Pembeli',
    customerEmail: 'uji@contoh.id',
    customerWhatsapp: '081234567890',
    ...overrides,
  })
}

function submitProof(orderCode: string, token: string) {
  return submitDemoProof(orderCode, token, {
    fileName: 'bukti.jpg',
    contentType: 'image/jpeg',
    sizeBytes: 1024,
  })
}

beforeEach(() => {
  resetOrderMockStore()
})

describe('createDemoOrder', () => {
  it('mengambil harga dari data produk server dan membuat snapshot status terpisah', () => {
    const product = PRODUCTS.find((p) => p.id === 'ebook-1')
    const { order, accessToken } = makeOrder()
    expect(order.totalAmount).toBe(product?.price)
    expect(order.orderCode).toMatch(/^DBX-EBK-\d{4}$/)
    expect(accessToken.length).toBeGreaterThanOrEqual(32)
    expect(order.accessTokenHash).not.toBe(accessToken)
    expect(order.status).toBe('pending')
    expect(order.paymentStatus).toBe('unpaid')
    expect(order.fulfillmentStatus).toBe('pending')
    expect(order.instructionSnapshot.method).toBe('dana')
  })

  it('menolak produk non-ebook dan metode tanpa instruksi aktif', () => {
    expect(() => makeOrder({ productId: 'undangan-1' })).toThrow(OrderValidationError)
    upsertInstruction('ovo', { isActive: false })
    expect(() => makeOrder({ paymentMethod: 'ovo' })).toThrow(OrderValidationError)
  })

  it('menolak isian tidak valid', () => {
    expect(() => makeOrder({ customerEmail: 'bukan-email' })).toThrow(OrderValidationError)
    expect(() => makeOrder({ customerWhatsapp: '' })).toThrow(OrderValidationError)
    expect(() => makeOrder({ customerName: ' ' })).toThrow(OrderValidationError)
  })
})

describe('aliran bukti dan verifikasi', () => {
  it('token salah ditolak; token benar mengubah status ke review', () => {
    const { order, accessToken } = makeOrder()
    expect(submitProof(order.orderCode, 'token-salah')).toBe('forbidden')
    const proof = submitProof(order.orderCode, accessToken)
    if (typeof proof !== 'object') throw new Error('proof harus dibuat')
    expect(proof.status).toBe('submitted')
    const detail = getDemoOrderDetail(order.id)
    expect(detail?.order.paymentStatus).toBe('proof_submitted')
    expect(detail?.order.status).toBe('review')
  })

  it('approve memverifikasi pembayaran dan menyelesaikan fulfillment lewat outbox demo', () => {
    const { order, accessToken } = makeOrder()
    const proof = submitProof(order.orderCode, accessToken)
    if (typeof proof !== 'object') throw new Error('proof harus dibuat')
    const reviewed = reviewDemoProof(proof.id, 'approve', null, ACTOR)
    if (typeof reviewed !== 'object' || reviewed === null) throw new Error('review harus berhasil')
    const detail = getDemoOrderDetail(order.id)
    expect(detail?.order.paymentStatus).toBe('verified')
    expect(detail?.order.status).toBe('completed')
    expect(detail?.order.fulfillmentStatus).toBe('sent')
    const delivery = detail?.outbox.filter((m) => m.template === 'delivery_link') ?? []
    expect(delivery).toHaveLength(2)
    expect(delivery.every((m) => m.status === 'sent')).toBe(true)

    const view = getCustomerOrderView(order.orderCode, accessToken)
    if (typeof view !== 'object') throw new Error('view harus ditemukan')
    expect(view.status).toBe('completed')
    expect(view.downloadUrl).toBeTruthy()
  })

  it('reject wajib catatan; pelanggan dapat mengunggah bukti ulang', () => {
    const { order, accessToken } = makeOrder()
    const proof = submitProof(order.orderCode, accessToken)
    if (typeof proof !== 'object') throw new Error('proof harus dibuat')
    expect(reviewDemoProof(proof.id, 'reject', null, ACTOR)).toBe('note_required')
    expect(reviewDemoProof(proof.id, 'reject', '   ', ACTOR)).toBe('note_required')

    const reviewed = reviewDemoProof(proof.id, 'reject', 'Nominal belum sesuai, cek kembali.', ACTOR)
    if (typeof reviewed !== 'object' || reviewed === null) throw new Error('review harus berhasil')
    let detail = getDemoOrderDetail(order.id)
    expect(detail?.order.paymentStatus).toBe('rejected')
    expect(detail?.order.status).toBe('pending')

    const second = submitProof(order.orderCode, accessToken)
    if (typeof second !== 'object') throw new Error('proof kedua harus dibuat')
    detail = getDemoOrderDetail(order.id)
    expect(detail?.order.paymentStatus).toBe('proof_submitted')
  })

  it('fulfillment gagal jujur bila file ebook belum terdaftar, lalu retry berhasil setelah file ada', () => {
    const { order, accessToken } = makeOrder({ productId: 'ebook-2' })
    const proof = submitProof(order.orderCode, accessToken)
    if (typeof proof !== 'object') throw new Error('proof harus dibuat')
    reviewDemoProof(proof.id, 'approve', null, ACTOR)
    let detail = getDemoOrderDetail(order.id)
    expect(detail?.order.fulfillmentStatus).toBe('failed')
    expect(detail?.order.status).toBe('paid')

    const view = getCustomerOrderView(order.orderCode, accessToken)
    if (typeof view !== 'object') throw new Error('view harus ditemukan')
    expect(view.downloadUrl).toBeNull()

    registerEbookFile({ productId: 'ebook-2', fileName: 'keuangan-usaha.pdf' })
    const retried = retryDemoDelivery(order.id, ACTOR)
    if (typeof retried !== 'object' || retried === null) throw new Error('retry harus menghasilkan order')
    detail = getDemoOrderDetail(order.id)
    expect(detail?.order.fulfillmentStatus).toBe('sent')
    expect(detail?.order.status).toBe('completed')
  })

  it('retry sebelum pembayaran terverifikasi ditolak', () => {
    const { order } = makeOrder()
    expect(retryDemoDelivery(order.id, ACTOR)).toBe('not_paid')
  })
})

import { beforeEach, describe, expect, it } from 'vitest'
import {
  countPipelineStatuses,
  isPipelineStatus,
  toPipelineStatus,
  type PipelineStatus,
} from './pipeline'
import {
  createDemoOrder,
  getDemoOrderDetail,
  resetOrderMockStore,
  setDemoOrderPipelineStatus,
} from '../../mocks/orderStore'
import { OrderValidationError } from '../../mocks/orderStore'

beforeEach(() => {
  resetOrderMockStore()
})

describe('pipeline helpers', () => {
  it('memvalidasi nilai pipeline dan memetakan nilai asing ke new', () => {
    expect(isPipelineStatus('proposal_sent')).toBe(true)
    expect(isPipelineStatus('paid')).toBe(false)
    expect(toPipelineStatus('won')).toBe('won')
    expect(toPipelineStatus('apa')).toBe('new')
    expect(toPipelineStatus(undefined)).toBe('new')
  })

  it('menghitung jumlah per tab dari data yang sama', () => {
    const rows: Array<{ pipelineStatus: PipelineStatus }> = [
      { pipelineStatus: 'new' },
      { pipelineStatus: 'new' },
      { pipelineStatus: 'won' },
      { pipelineStatus: 'lost' },
    ]
    expect(countPipelineStatuses(rows)).toEqual({
      all: 4,
      new: 2,
      contacted: 0,
      qualified: 0,
      proposal_sent: 0,
      won: 1,
      lost: 1,
    })
  })
})

describe('setDemoOrderPipelineStatus', () => {
  it('mengubah pipeline tanpa menyentuh status pembayaran/fulfillment D-28', () => {
    const { order } = createDemoOrder({
      productId: 'ebook-1',
      paymentMethod: 'dana',
      customerName: 'Uji Pipeline',
      customerEmail: 'pipeline@contoh.id',
      customerWhatsapp: '081234567890',
    })
    expect(order.pipelineStatus).toBe('new')
    const updated = setDemoOrderPipelineStatus(order.id, 'qualified')
    expect(updated?.pipelineStatus).toBe('qualified')
    expect(updated?.status).toBe('pending')
    expect(updated?.paymentStatus).toBe('unpaid')
    expect(updated?.fulfillmentStatus).toBe('pending')
    const detail = getDemoOrderDetail(order.id)
    expect(detail?.order.pipelineStatus).toBe('qualified')
    expect(
      detail?.events.some((event) => event.change === 'pipeline:new->qualified'),
    ).toBe(true)
  })

  it('menolak nilai pipeline tidak dikenal dan mengembalikan null untuk order asing', () => {
    const { order } = createDemoOrder({
      productId: 'ebook-1',
      paymentMethod: 'ovo',
      customerName: 'Uji Pipeline Dua',
      customerEmail: 'pipeline2@contoh.id',
      customerWhatsapp: '081234567891',
    })
    expect(() =>
      setDemoOrderPipelineStatus(order.id, 'paid' as never),
    ).toThrow(OrderValidationError)
    expect(setDemoOrderPipelineStatus('tidak-ada', 'won')).toBeNull()
  })
})

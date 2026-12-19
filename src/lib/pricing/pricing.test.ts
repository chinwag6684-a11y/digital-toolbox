import { describe, expect, it } from 'vitest'
import { calculatePackageTotal, calculatePrice } from './pricing'

describe('calculatePrice', () => {
  it('fixed price with quantity', () => {
    const result = calculatePrice({ baseAmount: 79000, quantity: 2 })
    expect(result.subtotal).toBe(158000)
    expect(result.total).toBe(158000)
    expect(result.discountAmount).toBe(0)
    expect(result.taxAmount).toBe(0)
  })

  it('adds variant delta and addons', () => {
    const result = calculatePrice({
      baseAmount: 150000,
      quantity: 1,
      variantDeltaAmount: 25000,
      addons: [{ label: 'Cetak fisik', amount: 50000 }],
    })
    expect(result.total).toBe(225000)
  })

  it('applies explicit tier discount and tax only when provided', () => {
    const result = calculatePrice({ baseAmount: 200000, tierDiscountPercent: 10, taxPercent: 11 })
    expect(result.discountAmount).toBe(20000)
    expect(result.taxAmount).toBe(19800)
    expect(result.total).toBe(199800)
  })

  it('rejects invalid quantity and non-integer rupiah', () => {
    expect(() => calculatePrice({ baseAmount: 1000, quantity: 0 })).toThrow()
    expect(() => calculatePrice({ baseAmount: 1000.5 })).toThrow()
    expect(() => calculatePrice({ baseAmount: 1000, quantity: 5, maxQuantity: 3 })).toThrow()
  })
})

describe('calculatePackageTotal', () => {
  it('sums components and required addons on server data', () => {
    const prices = new Map([['a', 100000], ['b', 50000]])
    const result = calculatePackageTotal(
      [
        { productId: 'a', qty: 1, required: true },
        { productId: 'b', qty: 2, required: true },
      ],
      [{ productId: 'b', amount: 10000, required: false }],
      prices,
    )
    expect(result.normalTotal).toBe(200000)
    expect(result.selectedTotal).toBe(210000)
  })

  it('throws when a component price is missing', () => {
    expect(() =>
      calculatePackageTotal([{ productId: 'x', qty: 1, required: true }], [], new Map()),
    ).toThrow()
  })
})

export interface PriceAddonInput {
  label: string
  amount: number
}

export interface PriceCalculationInput {
  baseAmount: number
  quantity?: number
  minQuantity?: number
  maxQuantity?: number
  variantDeltaAmount?: number
  addons?: PriceAddonInput[]
  tierDiscountPercent?: number
  taxPercent?: number
  pricingVersion?: number
}

export interface PriceLine {
  key: string
  label: string
  amount: number
}

export interface PriceCalculation {
  lines: PriceLine[]
  subtotal: number
  discountAmount: number
  taxAmount: number
  total: number
  pricingVersion: number
}

function assertRupiah(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} harus bilangan bulat rupiah >= 0`)
  }
}

function assertPercent(value: number | undefined, label: string): void {
  if (value === undefined) return
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error(`${label} harus antara 0 dan 100`)
  }
}

export function calculatePrice(input: PriceCalculationInput): PriceCalculation {
  assertRupiah(input.baseAmount, 'Harga dasar')
  const quantity = input.quantity ?? 1
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Jumlah harus bilangan bulat >= 1')
  }
  if (input.minQuantity !== undefined && quantity < input.minQuantity) {
    throw new Error(`Jumlah minimal ${input.minQuantity}`)
  }
  if (input.maxQuantity !== undefined && quantity > input.maxQuantity) {
    throw new Error(`Jumlah maksimal ${input.maxQuantity}`)
  }
  const variantDelta = input.variantDeltaAmount ?? 0
  assertRupiah(variantDelta, 'Selisih variasi')
  assertPercent(input.tierDiscountPercent, 'Diskon')
  assertPercent(input.taxPercent, 'Pajak')

  const lines: PriceLine[] = [
    { key: 'base', label: 'Harga dasar × jumlah', amount: input.baseAmount * quantity },
  ]
  if (variantDelta > 0) {
    lines.push({ key: 'variant', label: 'Variasi', amount: variantDelta * quantity })
  }
  for (const [index, addon] of (input.addons ?? []).entries()) {
    assertRupiah(addon.amount, `Add-on ${addon.label || index + 1}`)
    if (addon.amount > 0) lines.push({ key: `addon-${index}`, label: addon.label, amount: addon.amount })
  }

  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0)
  const discountAmount = input.tierDiscountPercent
    ? Math.round((subtotal * input.tierDiscountPercent) / 100)
    : 0
  const afterDiscount = subtotal - discountAmount
  const taxAmount = input.taxPercent ? Math.round((afterDiscount * input.taxPercent) / 100) : 0

  return {
    lines,
    subtotal,
    discountAmount,
    taxAmount,
    total: afterDiscount + taxAmount,
    pricingVersion: input.pricingVersion ?? 1,
  }
}

export interface ProductVariantOption {
  id: string
  label: string
  code?: string | null
  priceDeltaAmount?: number | null
  isActive: boolean
}

export interface ProductVariant {
  id: string
  name: string
  selectionType: 'single' | 'multiple'
  required: boolean
  options: ProductVariantOption[]
}

export type PricingModel =
  | 'fixed' | 'quantity' | 'size' | 'variation' | 'addon'
  | 'tiered' | 'subscription' | 'usage' | 'quotation'

export interface PricingRule {
  id: string
  productId?: string | null
  packageId?: string | null
  model: PricingModel
  params: Record<string, unknown>
  version: number
  isActive: boolean
}

export interface PackageComponent {
  productId: string
  qty: number
  required: boolean
}

export interface PackageAddonComponent {
  productId: string
  amount: number
  required: boolean
}

export function calculatePackageTotal(
  components: PackageComponent[],
  addons: PackageAddonComponent[],
  unitPriceByProductId: ReadonlyMap<string, number>,
): { normalTotal: number; selectedTotal: number } {
  let normalTotal = 0
  for (const component of components) {
    const unit = unitPriceByProductId.get(component.productId)
    if (unit === undefined) throw new Error(`Harga komponen ${component.productId} tidak ditemukan`)
    assertRupiah(unit, 'Harga komponen')
    if (!Number.isInteger(component.qty) || component.qty < 1) throw new Error('Qty komponen harus >= 1')
    normalTotal += unit * component.qty
  }
  let selectedTotal = normalTotal
  for (const addon of addons) {
    assertRupiah(addon.amount, 'Harga add-on paket')
    selectedTotal += addon.amount
  }
  return { normalTotal, selectedTotal }
}

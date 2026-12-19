/**
 * @deprecated Phase 1 Supabase modul belum bermigrasi ke REST API MySQL.
 * Semua ekspor di bawah ini adalah stub yang melempar error bila dipanggil.
 */
import type { FormConditionDef, FormFieldDef } from '../forms/formTemplates'
import type { PricingModel } from '../pricing/pricing'

export interface VariantRow {
  id: string
  name: string
  sku: string | null
  price_amount: number | null
  is_active: boolean
  options: Array<{ id: string; label: string; price_delta_amount: number; is_active: boolean }>
}

function notImplemented(..._args: any[]): never {
  throw new Error('Phase 1 modul belum bermigrasi ke REST API MySQL.')
}

export const createFormDraft = notImplemented
export const createFormTemplate = notImplemented
export const createPackage = notImplemented
export const createPricingRuleAtomic = notImplemented
export const createProductTemplate = notImplemented
export const createProductTemplateDraft = notImplemented
export const createVariant = notImplemented
export const createVariantOption = notImplemented
export const deleteVariant = notImplemented
export const deleteVariantOption = notImplemented
export const listFormTemplateVersions = notImplemented
export const listFormTemplates = notImplemented
export const listFormVersionFields = notImplemented
export const listPackages = notImplemented
export const listPhase1Products = notImplemented
export const listPriceHistory = notImplemented
export const listPricingRules = notImplemented
export const listProductTemplateVersions = notImplemented
export const listProductTemplates = notImplemented
export const listVariants = notImplemented
export const publishFormTemplateVersion = notImplemented
export const publishPackage = notImplemented
export const publishProductTemplateVersion = notImplemented
export const replacePackageComponents = notImplemented
export const setVariantOptionActive = notImplemented

export type { FormConditionDef, FormFieldDef, PricingModel }

import type { FormConditionDef, FormFieldDef } from '../forms/formTemplates'
import type { AdminAuthMode } from '../../components/admin/adminSession'
import { adminApi, type DemoPackageSummary, type DemoPriceHistory, type DemoPricingRule } from '../api/client'
import type { VariantRow } from './supabase'

export interface Phase1ProductRef {
  id: string
  name: string
}

export interface Phase1Package {
  id: string
  name: string
  slug: string
  status: string
  version: number
  components: Array<{ productId: string; qty: number; required: boolean }>
  addons: Array<{ productId: string; amount: number; required: boolean }>
  priceAmount: number | null
}

export interface Phase1Adapter {
  listProducts(): Promise<Phase1ProductRef[]>
  listProductTemplates(): Promise<Array<{ ref: string; name: string }>>
  createProductTemplate(name: string): Promise<void>
  listProductTemplateVersions(ref: string): Promise<Array<{ ref: string; version: number; status: string }>>
  createProductTemplateDraft(ref: string): Promise<void>
  publishProductTemplateVersion(ref: string): Promise<void>
  listFormTemplates(): Promise<Array<{ ref: string; name: string; key: string }>>
  createFormTemplate(name: string, key: string): Promise<void>
  listFormVersions(ref: string): Promise<Array<{ ref: string; version: number; status: string }>>
  getEditableFields(templateRef: string, versionRef?: string): Promise<FormFieldDef[]>
  createFormDraft(templateRef: string, fields: FormFieldDef[], conditions?: FormConditionDef[]): Promise<void>
  publishFormVersion(templateRef: string, versionRef: string): Promise<void>
  listVariants(productRef: string): Promise<VariantRow[]>
  createVariant(productRef: string, input: { name: string }): Promise<void>
  createVariantOption(variantRef: string, input: { label: string; priceDeltaAmount?: number | null }): Promise<void>
  deleteVariant(variantRef: string): Promise<void>
  deleteVariantOption(variantRef: string, optionRef: string): Promise<void>
  setVariantOptionActive(variantRef: string, optionRef: string, isActive: boolean): Promise<void>
  listPackages(): Promise<Phase1Package[]>
  createPackage(name: string, slug: string): Promise<void>
  replacePackageComponents(id: string, items: Phase1Package['components'], addons: Phase1Package['addons']): Promise<void>
  publishPackage(id: string): Promise<void>
  listPricingRules(): Promise<Array<{ ref: string; productRef: string | null; version: number; isActive: boolean; baseAmount: number | null }>>
  createPricingRule(productRef: string, baseAmount: number, reason?: string): Promise<void>
  listPriceHistory(): Promise<Array<{ productRef: string | null; reason: string; createdAt: string; newVersion: number }>>
}

export function getPhase1Adapter(_mode: AdminAuthMode): Phase1Adapter {
  const demoPackages = async (): Promise<Phase1Package[]> =>
    ((await adminApi.listPackages()).data as DemoPackageSummary[]).map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      slug: pkg.slug,
      status: pkg.status,
      version: pkg.version,
      components: pkg.components,
      addons: pkg.addons,
      priceAmount: pkg.totals ? pkg.totals.selectedTotal : null,
    }))

  return {
    listProducts: async () => {
      const { PRODUCTS } = await import('../../data/products')
      return PRODUCTS.filter((p) => p.isActive).map((p) => ({ id: p.id, name: p.name }))
    },
    listProductTemplates: async () => {
      const res = await fetch('/api/v1/admin/product-templates')
      const json = (await res.json()) as { data: Array<{ id: string; name: string }> }
      return json.data.map((t) => ({ ref: t.id, name: t.name }))
    },
    createProductTemplate: async (name) => {
      await fetch('/api/v1/admin/product-templates', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
      })
    },
    listProductTemplateVersions: async (ref) => {
      const res = await fetch(`/api/v1/admin/product-templates/${ref}/versions`)
      const json = (await res.json()) as { data: Array<{ id: string; version: number; status: string }> }
      return json.data.map((v) => ({ ref: v.id, version: v.version, status: v.status }))
    },
    createProductTemplateDraft: async (ref) => {
      await fetch(`/api/v1/admin/product-templates/${ref}/versions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
      })
    },
    publishProductTemplateVersion: async (ref) => {
      await fetch(`/api/v1/admin/product-templates/${ref}/publish`, { method: 'POST' })
    },
    listFormTemplates: async () => {
      const res = await adminApi.listFormTemplates()
      return res.data.map((t) => ({ ref: t.key, name: t.name, key: t.key }))
    },
    createFormTemplate: async () => {
      throw new Error('Pembuatan template form baru hanya tersedia pada mode Supabase; mode demo memakai template bawaan dari field berjalan.')
    },
    listFormVersions: async (ref) => {
      const res = await adminApi.listFormTemplates()
      const tpl = res.data.find((t) => t.key === ref)
      return (tpl?.versions ?? []).map((v) => ({ ref: String(v.version), version: v.version, status: v.status }))
    },
    getEditableFields: async (templateRef) => {
      const res = await adminApi.getFormTemplateDraft(templateRef)
      return res.data.fields
    },
    createFormDraft: async (ref, fields) => { await adminApi.saveFormTemplateDraft(ref, fields) },
    publishFormVersion: async (templateRef) => { await adminApi.publishFormTemplate(templateRef) },
    listVariants: async (productRef) => {
      const res = await fetch(`/api/v1/admin/products/${productRef}/variants`)
      const json = (await res.json()) as { data: VariantRow[] }
      return json.data
    },
    createVariant: async (productRef, input) => {
      await fetch(`/api/v1/admin/products/${productRef}/variants`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: input.name, selection_type: 'single', required: true }),
      })
    },
    createVariantOption: async (variantRef, input) => {
      await fetch(`/api/v1/admin/variants/${variantRef}/options`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: input.label, price_delta_amount: input.priceDeltaAmount ?? null }),
      })
    },
    deleteVariant: async (ref) => { await fetch(`/api/v1/admin/variants/${ref}`, { method: 'DELETE' }) },
    deleteVariantOption: async (variantRef, optionRef) => {
      await fetch(`/api/v1/admin/variants/${variantRef}/options/${optionRef}`, { method: 'DELETE' })
    },
    setVariantOptionActive: async (variantRef, optionRef, isActive) => {
      await fetch(`/api/v1/admin/variants/${variantRef}/options/${optionRef}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: isActive }),
      })
    },
    listPackages: demoPackages,
    createPackage: async (name, slug) => {
      await fetch('/api/v1/admin/packages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, slug }),
      })
    },
    replacePackageComponents: async (id, items, addons) => {
      await fetch(`/api/v1/admin/packages/${id}/components`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, addons }),
      })
    },
    publishPackage: async (id) => { await adminApi.publishPackage(id) },
    listPricingRules: async () =>
      ((await adminApi.listPricingRules()).data as DemoPricingRule[]).map((rule) => ({
        ref: rule.id,
        productRef: rule.productId,
        version: rule.version,
        isActive: rule.isActive,
        baseAmount: typeof rule.params.base_amount === 'number' ? rule.params.base_amount : null,
      })),
    createPricingRule: async (productRef, baseAmount, reason) => {
      await adminApi.createPricingRule({ productId: productRef, baseAmount, reason })
    },
    listPriceHistory: async () =>
      ((await adminApi.listPriceHistory()).data as DemoPriceHistory[]).map((entry) => ({
        productRef: entry.productId,
        reason: entry.reason,
        createdAt: entry.createdAt,
        newVersion: entry.newRule.version,
      })),
  }
}

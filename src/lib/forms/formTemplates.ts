import type { InquiryCategoryField } from '../../components/inquiryFields'

export type FormFieldType =
  | 'text' | 'textarea' | 'number' | 'email' | 'phone' | 'dropdown' | 'radio'
  | 'checkbox' | 'date' | 'address' | 'repeater' | 'url' | 'hidden' | 'file' | 'image'

export interface FormFieldDef {
  key: string
  label: string
  type: FormFieldType
  required: boolean
  placeholder?: string
  helpText?: string
  options?: string[]
  minLength?: number
  maxLength?: number
  minValue?: number
  maxValue?: number
  displayOrder: number
}

export type FormConditionOperator = 'eq' | 'neq' | 'contains' | 'gt' | 'lt' | 'is_empty' | 'is_not_empty'

export interface FormConditionDef {
  sourceFieldKey: string
  operator: FormConditionOperator
  compareValue?: string
  targetFieldKey: string
  logic: 'and' | 'or'
}

export type FormTemplateVersionStatus = 'draft' | 'published' | 'archived'

export interface FormTemplateVersionSummary {
  version: number
  status: FormTemplateVersionStatus
  fieldCount: number
}

export interface FormTemplateSummary {
  key: string
  name: string
  versions: FormTemplateVersionSummary[]
}

export interface FormTemplateVersion {
  key: string
  name: string
  version: number
  status: FormTemplateVersionStatus
  fields: FormFieldDef[]
  conditions: FormConditionDef[]
}

const FIELD_TYPES: FormFieldType[] = [
  'text', 'textarea', 'number', 'email', 'phone', 'dropdown', 'radio',
  'checkbox', 'date', 'address', 'repeater', 'url', 'hidden', 'file', 'image',
]

const LEGACY_TYPE_MAP: Record<string, FormFieldType> = {
  select: 'dropdown',
  radio: 'radio',
  checkbox: 'checkbox',
}

function normalizeFieldType(value: unknown): FormFieldType | null {
  if (typeof value !== 'string') return null
  if (LEGACY_TYPE_MAP[value]) return LEGACY_TYPE_MAP[value]
  return FIELD_TYPES.includes(value as FormFieldType) ? (value as FormFieldType) : null
}

function cleanString(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().slice(0, max)
  return trimmed === '' ? undefined : trimmed
}

function cleanPositiveInt(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : undefined
}

export function normalizeFormFields(value: unknown): FormFieldDef[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: FormFieldDef[] = []
  for (const raw of value) {
    if (typeof raw !== 'object' || raw === null) continue
    const item = raw as Record<string, unknown>
    const key = cleanString(item.key ?? item.field_key, 80)
    const label = cleanString(item.label, 150)
    const type = normalizeFieldType(item.type ?? item.field_type)
    if (!key || !label || !type || seen.has(key)) continue
    seen.add(key)
    const options = Array.isArray(item.options)
      ? item.options.filter((o): o is string => typeof o === 'string' && o.trim() !== '').slice(0, 100)
      : undefined
    result.push({
      key,
      label,
      type,
      required: item.required === true,
      placeholder: cleanString(item.placeholder, 200),
      helpText: cleanString(item.helpText ?? item.help_text, 300),
      options: options && options.length > 0 ? options : undefined,
      minLength: cleanPositiveInt(item.minLength ?? item.min_length),
      maxLength: cleanPositiveInt(item.maxLength ?? item.max_length),
      minValue: typeof item.minValue === 'number' ? item.minValue : undefined,
      maxValue: typeof item.maxValue === 'number' ? item.maxValue : undefined,
      displayOrder: typeof item.displayOrder === 'number' ? item.displayOrder : result.length,
    })
  }
  return result.sort((a, b) => a.displayOrder - b.displayOrder)
}

export function buildTemplateFromLegacyFields(
  key: string,
  name: string,
  fields: InquiryCategoryField[],
): FormTemplateVersion {
  return {
    key,
    name,
    version: 1,
    status: 'draft',
    fields: normalizeFormFields(
      fields.map((field, index) => ({ ...field, displayOrder: index })),
    ),
    conditions: [],
  }
}

function answerToString(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

export function evaluateCondition(
  condition: FormConditionDef,
  answers: Record<string, unknown>,
): boolean {
  const raw = answers[condition.sourceFieldKey]
  const text = answerToString(raw)
  switch (condition.operator) {
    case 'eq': return text === (condition.compareValue ?? '')
    case 'neq': return text !== (condition.compareValue ?? '')
    case 'contains': return text.toLowerCase().includes((condition.compareValue ?? '').toLowerCase())
    case 'gt': return Number(text) > Number(condition.compareValue ?? NaN)
    case 'lt': return Number(text) < Number(condition.compareValue ?? NaN)
    case 'is_empty': return text.trim() === ''
    case 'is_not_empty': return text.trim() !== ''
  }
}

export function validateFormAnswers(
  template: FormTemplateVersion,
  answers: Record<string, unknown>,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  const add = (key: string, message: string) => {
    errors[key] = [...(errors[key] ?? []), message]
  }
  const conditionallyRequired = new Set<string>()
  for (const condition of template.conditions) {
    if (evaluateCondition(condition, answers)) conditionallyRequired.add(condition.targetFieldKey)
  }

  for (const field of template.fields) {
    const raw = answers[field.key]
    const text = answerToString(raw).trim()
    const isRequired = field.required || conditionallyRequired.has(field.key)
    if (text === '') {
      if (isRequired) add(field.key, `${field.label} wajib diisi.`)
      continue
    }
    if (field.minLength !== undefined && text.length < field.minLength) {
      add(field.key, `Minimal ${field.minLength} karakter.`)
    }
    if (field.maxLength !== undefined && text.length > field.maxLength) {
      add(field.key, `Maksimal ${field.maxLength} karakter.`)
    }
    if (field.type === 'number') {
      const numeric = Number(text)
      if (!Number.isFinite(numeric)) add(field.key, 'Harus berupa angka.')
      else {
        if (field.minValue !== undefined && numeric < field.minValue) add(field.key, `Minimal ${field.minValue}.`)
        if (field.maxValue !== undefined && numeric > field.maxValue) add(field.key, `Maksimal ${field.maxValue}.`)
      }
    }
    if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text)) {
      add(field.key, 'Format email belum benar.')
    }
    if ((field.type === 'dropdown' || field.type === 'radio') && field.options && field.options.length > 0) {
      if (!field.options.includes(text)) add(field.key, 'Pilihan tidak tersedia.')
    }
    if (field.type === 'file' || field.type === 'image') {
      add(field.key, 'Unggahan berkas belum tersedia; kirim tautan referensi pada kolom teks.')
    }
  }
  return errors
}

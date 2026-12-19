import { describe, expect, it } from 'vitest'
import {
  buildTemplateFromLegacyFields,
  normalizeFormFields,
  validateFormAnswers,
  type FormTemplateVersion,
} from './formTemplates'

const template: FormTemplateVersion = {
  key: 'uji',
  name: 'Uji',
  version: 1,
  status: 'published',
  fields: [
    { key: 'nama', label: 'Nama', type: 'text', required: true, minLength: 3, displayOrder: 0 },
    { key: 'jumlah', label: 'Jumlah', type: 'number', required: false, minValue: 1, maxValue: 10, displayOrder: 1 },
    { key: 'ukuran', label: 'Ukuran', type: 'dropdown', required: true, options: ['A5', 'A6'], displayOrder: 2 },
  ],
  conditions: [
    { sourceFieldKey: 'ukuran', operator: 'eq', compareValue: 'A5', targetFieldKey: 'jumlah', logic: 'and' },
  ],
}

describe('normalizeFormFields', () => {
  it('maps legacy select to dropdown and drops invalid/duplicate rows', () => {
    const fields = normalizeFormFields([
      { key: 'a', label: 'A', type: 'select', required: true, options: ['X'] },
      { key: 'a', label: 'Duplikat', type: 'text' },
      { key: 'b', label: 'B', type: 'tidak-ada' },
      'bukan objek',
    ])
    expect(fields).toHaveLength(1)
    expect(fields[0].type).toBe('dropdown')
  })
})

describe('buildTemplateFromLegacyFields', () => {
  it('wraps inquiry fields as draft v1 in order', () => {
    const built = buildTemplateFromLegacyFields('alur-custom', 'Custom', [
      { key: 'jenis_format', label: 'Jenis *,', type: 'text', required: true },
      { key: 'jumlah', label: 'Jumlah', type: 'number', required: false },
    ])
    expect(built.version).toBe(1)
    expect(built.fields.map((f) => f.key)).toEqual(['jenis_format', 'jumlah'])
  })
})

describe('validateFormAnswers', () => {
  it('accepts valid answers', () => {
    expect(validateFormAnswers(template, { nama: 'Akmal', ukuran: 'A6' })).toEqual({})
  })

  it('rejects missing required, invalid option, and out-of-range number', () => {
    const errors = validateFormAnswers(template, { nama: 'Al', ukuran: 'A4', jumlah: '99' })
    expect(errors.nama).toBeDefined()
    expect(errors.ukuran).toBeDefined()
    expect(errors.jumlah).toBeDefined()
  })

  it('makes target required when its condition matches', () => {
    const errors = validateFormAnswers(template, { nama: 'Akmal', ukuran: 'A5' })
    expect(errors.jumlah).toBeDefined()
  })
})

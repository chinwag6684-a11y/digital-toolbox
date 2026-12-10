import { describe, it, expect } from 'vitest'
import { validateEnvironment, isUsingMockApi } from './env'

describe('validateEnvironment', () => {
  it('menghasilkan struktur validasi yang konsisten', () => {
    const result = validateEnvironment()
    expect(Array.isArray(result.errors)).toBe(true)
    expect(Array.isArray(result.warnings)).toBe(true)
    expect(typeof result.isValid).toBe('boolean')
    expect(result.isValid).toBe(result.errors.length === 0)
  })

  it('menandai VITE_API_BASE_URL wajib di production, warning berisi MSW di development', () => {
    const result = validateEnvironment()
    if (!import.meta.env.VITE_API_BASE_URL) {
      if (import.meta.env.PROD) {
        expect(result.isValid).toBe(false)
        expect(result.errors.join(' ')).toContain('VITE_API_BASE_URL')
      } else {
        expect(result.errors.join(' ')).not.toContain('is required')
        expect(result.warnings.join(' ')).toContain('VITE_API_BASE_URL')
        expect(result.warnings.join(' ')).toContain('MSW')
      }
    }
  })

  it('isUsingMockApi konsisten dengan keberadaan VITE_API_BASE_URL', () => {
    if (!import.meta.env.VITE_API_BASE_URL) {
      expect(isUsingMockApi()).toBe(import.meta.env.DEV)
    } else {
      expect(isUsingMockApi()).toBe(false)
    }
  })
})

import { describe, it, expect } from 'vitest'
import { validateEnvironment } from './env'

describe('validateEnvironment', () => {
  it('menghasilkan struktur validasi yang konsisten', () => {
    const result = validateEnvironment()
    expect(Array.isArray(result.errors)).toBe(true)
    expect(Array.isArray(result.warnings)).toBe(true)
    expect(typeof result.isValid).toBe('boolean')
    expect(result.isValid).toBe(result.errors.length === 0)
  })

  it('menandai VITE_API_BASE_URL wajib di production', () => {
    const result = validateEnvironment()
    if (!import.meta.env.VITE_API_BASE_URL) {
      if (import.meta.env.PROD) {
        expect(result.isValid).toBe(false)
        expect(result.errors.join(' ')).toContain('VITE_API_BASE_URL')
      } else {
        expect(result.errors.join(' ')).not.toContain('is required')
      }
    }
  })
})

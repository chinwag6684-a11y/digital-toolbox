import { describe, it, expect } from 'vitest'
import { formatJakartaDateTime, JAKARTA_TIME_ZONE } from './datetime'

describe('formatJakartaDateTime (D-10)', () => {
  it('formats a UTC instant in Asia/Jakarta', () => {
    // 03:05 UTC = 10:05 WIB (UTC+7).
    const formatted = formatJakartaDateTime('2026-12-11T03:05:00.000Z')
    expect(JAKARTA_TIME_ZONE).toBe('Asia/Jakarta')
    expect(formatted).toContain('11 Des 2026')
    expect(formatted).toContain('10.05')
    expect(formatted).toContain('WIB')
  })

  it('returns a safe placeholder for invalid input', () => {
    expect(formatJakartaDateTime('bukan-tanggal')).toBe('-')
  })
})

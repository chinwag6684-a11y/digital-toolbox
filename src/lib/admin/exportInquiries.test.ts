import { describe, it, expect } from 'vitest'
import { buildInquiriesCsv, escapeCsvCell } from './exportInquiries'
import type { AdminInquiry } from './inquiries'

function makeInquiry(overrides: Partial<AdminInquiry> = {}): AdminInquiry {
  return {
    id: 'inq-1',
    reference_code: 'INQ-20261211-ABC123',
    product_id: null,
    plan_id: null,
    contact_name: 'Rina Kartika',
    business_name: 'Kopi Senja',
    email: 'rina@contoh.id',
    phone: '+62 812 3456 7890',
    message: 'Butuh audit digital, budget "fleksibel".',
    status: 'new',
    assigned_to: null,
    created_at: '2026-12-11T02:00:00.000Z',
    updated_at: '2026-12-11T02:00:00.000Z',
    ...overrides,
  }
}

describe('escapeCsvCell', () => {
  it('quotes cells containing comma, quote, or newline', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"')
    expect(escapeCsvCell('kata "halo"')).toBe('"kata ""halo"""')
    expect(escapeCsvCell('baris\nbaru')).toBe('"baris\nbaru"')
  })

  it('neutralizes spreadsheet formula injection', () => {
    expect(escapeCsvCell('=2+5')).toBe("'=2+5")
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(escapeCsvCell('biasa')).toBe('biasa')
  })
})

describe('buildInquiriesCsv', () => {
  it('builds header and rows with WIB time and status label', () => {
    const csv = buildInquiriesCsv([makeInquiry()], () => 'Umum (tanpa produk)')
    const [header, row] = csv.split('\r\n')
    expect(header).toContain('Kode Referensi')
    expect(header).toContain('Waktu (WIB)')
    expect(row).toContain('INQ-20261211-ABC123')
    expect(row).toContain('WIB')
    expect(row).toContain('Baru')
    expect(row).toContain('"Butuh audit digital, budget ""fleksibel""."')
  })

  it('returns only the header for an empty list', () => {
    const csv = buildInquiriesCsv([], () => '')
    expect(csv.split('\r\n')).toHaveLength(1)
  })
})

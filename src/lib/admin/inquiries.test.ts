import { describe, it, expect } from 'vitest'
import {
  INQUIRY_STATUSES,
  filterAdminInquiries,
  getInquiryStatusCounts,
  getInquiryStatusLabel,
  isInquiryStatus,
  type AdminInquiry,
} from './inquiries'

function makeInquiry(overrides: Partial<AdminInquiry> = {}): AdminInquiry {
  return {
    id: 'inq-1',
    reference_code: 'INQ-20261211-ABC123',
    product_id: null,
    plan_id: null,
    contact_name: 'Rina Kartika',
    business_name: 'Kopi Senja',
    email: 'rina@contoh.id',
    phone: null,
    message: 'Butuh audit digital untuk usaha kopi.',
    status: 'new',
    assigned_to: null,
    created_at: '2026-12-11T02:00:00.000Z',
    updated_at: '2026-12-11T02:00:00.000Z',
    ...overrides,
  }
}

describe('inquiry workflow helpers (IMP-09)', () => {
  it('recognizes exactly the six contract statuses', () => {
    expect([...INQUIRY_STATUSES]).toEqual([
      'new',
      'contacted',
      'qualified',
      'proposal_sent',
      'won',
      'lost',
    ])
    for (const status of INQUIRY_STATUSES) {
      expect(isInquiryStatus(status)).toBe(true)
    }
    expect(isInquiryStatus('prospek')).toBe(false)
    expect(isInquiryStatus(null)).toBe(false)
  })

  it('labels statuses in Indonesian and passes through unknown values', () => {
    expect(getInquiryStatusLabel('new')).toBe('Baru')
    expect(getInquiryStatusLabel('contacted')).toBe('Dihubungi')
    expect(getInquiryStatusLabel('proposal_sent')).toBe('Penawaran')
    expect(getInquiryStatusLabel('won')).toBe('Menang')
    expect(getInquiryStatusLabel('lost')).toBe('Gagal')
    expect(getInquiryStatusLabel('lainnya')).toBe('lainnya')
  })

  it('counts every status plus the total', () => {
    const counts = getInquiryStatusCounts([
      makeInquiry({ id: 'a', status: 'new' }),
      makeInquiry({ id: 'b', status: 'new' }),
      makeInquiry({ id: 'c', status: 'won' }),
    ])

    expect(counts.all).toBe(3)
    expect(counts.new).toBe(2)
    expect(counts.won).toBe(1)
    expect(counts.qualified).toBe(0)
  })

  it('filters by status and by reference, name, business, email, or message', () => {
    const list = [
      makeInquiry({ id: 'a', status: 'new' }),
      makeInquiry({
        id: 'b',
        status: 'won',
        reference_code: 'INQ-20261210-XYZ789',
        contact_name: 'Budi Santoso',
        business_name: 'Toko Bangunan Jaya',
        email: 'budi@tokobangunan.co.id',
        message: 'Butuh landing page responsif.',
      }),
    ]

    expect(filterAdminInquiries(list, { status: 'won' }).map((i) => i.id)).toEqual(['b'])
    expect(filterAdminInquiries(list, { search: 'kopi' }).map((i) => i.id)).toEqual(['a'])
    expect(filterAdminInquiries(list, { search: 'budi@' }).map((i) => i.id)).toEqual(['b'])
    expect(filterAdminInquiries(list, { search: 'xyz789' }).map((i) => i.id)).toEqual(['b'])
    expect(filterAdminInquiries(list, { search: 'toko bangunan' }).map((i) => i.id)).toEqual(['b'])
    expect(filterAdminInquiries(list, { status: 'lost' })).toEqual([])
  })
})

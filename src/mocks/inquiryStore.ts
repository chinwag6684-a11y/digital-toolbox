import { DEMO_ADMIN_USER } from '../lib/demoAdmin'
import type { AdminInquiry, InquiryEvent, InquiryStatus } from '../lib/admin/inquiries'

/**
 * Store inquiry DEMO (MSW) — hanya untuk development lokal dan test Node.
 * Meniru bentuk tabel `inquiries` + `inquiry_events` agar halaman admin
 * dapat diuji end-to-end tanpa project Supabase. Data hidup di memori
 * sesi ini dan tidak pernah masuk build produksi.
 */

export interface DemoInquiryInput {
  reference_code: string
  contact_name: string
  business_name: string | null
  email: string
  phone: string | null
  message: string
  product_id: string | null
}

export interface DemoInquiryUpdate {
  status?: InquiryStatus
  note?: string | null
  assigned_to?: string | null
}

function newId(prefix: string): string {
  const randomUUID = globalThis.crypto?.randomUUID
  if (typeof randomUUID === 'function') return `${prefix}-${randomUUID.call(globalThis.crypto)}`
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function isoAgo(days: number, hoursEarlier = 0): string {
  return new Date(
    Date.now() - days * 24 * 60 * 60 * 1000 - hoursEarlier * 60 * 60 * 1000,
  ).toISOString()
}

interface SeedHistory {
  old: InquiryStatus
  next: InquiryStatus
  note?: string
  daysAgo: number
}

interface SeedSpec {
  id: string
  daysAgo: number
  reference_code: string
  contact_name: string
  business_name: string | null
  email: string
  phone: string | null
  message: string
  product_id: string | null
  status: InquiryStatus
  assigned: boolean
  history: SeedHistory[]
}

const SEEDS: SeedSpec[] = [
  {
    id: 'demo-inquiry-1',
    daysAgo: 0,
    reference_code: 'INQ-20261211-DEMO01',
    contact_name: 'Rina Kartika',
    business_name: 'Kopi Senja',
    email: 'rina@kopisenja.id',
    phone: '+62 812-1111-2222',
    message:
      'Kami ingin audit digital dan strategi pemasaran 30 hari untuk kedai kopi yang baru buka. Mohon info alurnya.',
    product_id: 'analisis-1',
    status: 'new',
    assigned: false,
    history: [],
  },
  {
    id: 'demo-inquiry-2',
    daysAgo: 2,
    reference_code: 'INQ-20261209-DEMO02',
    contact_name: 'Budi Santoso',
    business_name: 'Toko Bangunan Jaya',
    email: 'budi@tokobangunanjaya.co.id',
    phone: '+62 813-3333-4444',
    message:
      'Butuh landing page responsif untuk promosi produk material bangunan. Bisa dibantu estimasi waktu pengerjaan?',
    product_id: 'website-1',
    status: 'contacted',
    assigned: true,
    history: [
      {
        old: 'new',
        next: 'contacted',
        note: 'Sudah dihubungi via WhatsApp, menunggu jadwal diskusi.',
        daysAgo: 1,
      },
    ],
  },
  {
    id: 'demo-inquiry-3',
    daysAgo: 4,
    reference_code: 'INQ-20261207-DEMO03',
    contact_name: 'Sari Dewi',
    business_name: 'Butik Dewi',
    email: 'sari@butikdewi.id',
    phone: null,
    message:
      'Saya ingin konsultasi paket konten media sosial dan desain identitas untuk butik. Mohon rekomendasi paketnya.',
    product_id: null,
    status: 'qualified',
    assigned: true,
    history: [
      { old: 'new', next: 'contacted', daysAgo: 3 },
      {
        old: 'contacted',
        next: 'qualified',
        note: 'Kebutuhan dan anggaran sesuai; lanjut penyusunan penawaran.',
        daysAgo: 2,
      },
    ],
  },
  {
    id: 'demo-inquiry-4',
    daysAgo: 8,
    reference_code: 'INQ-20261203-DEMO04',
    contact_name: 'Andi Pratama',
    business_name: 'Klinik Sehat Bersama',
    email: 'andi@kliniksehat.id',
    phone: '+62 811-5555-6666',
    message:
      'Kami butuh audit digital menyeluruh untuk klinik, termasuk optimasi Google Bisnis dan strategi konten.',
    product_id: 'analisis-2',
    status: 'won',
    assigned: true,
    history: [
      { old: 'new', next: 'contacted', daysAgo: 7 },
      { old: 'contacted', next: 'qualified', daysAgo: 6 },
      { old: 'qualified', next: 'proposal_sent', note: 'Penawaran dikirim via email.', daysAgo: 5 },
      { old: 'proposal_sent', next: 'won', note: 'Deal; pembayaran tahap awal diterima.', daysAgo: 4 },
    ],
  },
  {
    id: 'demo-inquiry-5',
    daysAgo: 12,
    reference_code: 'INQ-20261129-DEMO05',
    contact_name: 'Maya Lestari',
    business_name: null,
    email: 'maya.lestari@contoh.id',
    phone: null,
    message:
      'Tertarik custom GPT untuk bisnis, tetapi anggaran belum tersedia tahun ini. Mungkin tahun depan.',
    product_id: 'prompt-2',
    status: 'lost',
    assigned: true,
    history: [
      { old: 'new', next: 'contacted', daysAgo: 11 },
      {
        old: 'contacted',
        next: 'lost',
        note: 'Anggaran belum tersedia; follow up tahun depan.',
        daysAgo: 10,
      },
    ],
  },
]

function buildSeed(): { inquiries: AdminInquiry[]; events: InquiryEvent[] } {
  const inquiries: AdminInquiry[] = []
  const events: InquiryEvent[] = []

  for (const seed of SEEDS) {
    const createdAt = isoAgo(seed.daysAgo, 2)
    let updatedAt = createdAt

    events.push({
      id: `${seed.id}-e0`,
      inquiry_id: seed.id,
      actor_id: null,
      old_status: null,
      new_status: 'new',
      note: null,
      created_at: createdAt,
    })

    seed.history.forEach((history, index) => {
      const at = isoAgo(history.daysAgo, index + 1)
      if (at > updatedAt) updatedAt = at
      events.push({
        id: `${seed.id}-e${index + 1}`,
        inquiry_id: seed.id,
        actor_id: DEMO_ADMIN_USER.id,
        old_status: history.old,
        new_status: history.next,
        note: history.note ?? null,
        created_at: at,
      })
    })

    inquiries.push({
      id: seed.id,
      reference_code: seed.reference_code,
      product_id: seed.product_id,
      plan_id: null,
      contact_name: seed.contact_name,
      business_name: seed.business_name,
      email: seed.email,
      phone: seed.phone,
      message: seed.message,
      status: seed.status,
      assigned_to: seed.assigned ? DEMO_ADMIN_USER.id : null,
      created_at: createdAt,
      updated_at: updatedAt,
    })
  }

  return { inquiries, events }
}

const seed = buildSeed()
let inquiries: AdminInquiry[] = seed.inquiries.map((item) => ({ ...item }))
let events: InquiryEvent[] = seed.events.map((item) => ({ ...item }))

/** Mengembalikan store demo ke kondisi awal (dipakai antar-test). */
export function resetInquiryMockStore(): void {
  inquiries = seed.inquiries.map((item) => ({ ...item }))
  events = seed.events.map((item) => ({ ...item }))
}

export function listDemoInquiries(): AdminInquiry[] {
  return inquiries
    .map((item) => ({ ...item }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export function getDemoInquiryEvents(inquiryId: string): InquiryEvent[] {
  return events
    .filter((event) => event.inquiry_id === inquiryId)
    .map((event) => ({ ...event }))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
}

export function getDemoInquiry(inquiryId: string): AdminInquiry | null {
  const found = inquiries.find((item) => item.id === inquiryId)
  return found ? { ...found } : null
}

export function findDemoDuplicate(
  email: string,
  message: string,
  productId: string | null,
  withinMs: number,
): AdminInquiry | null {
  const now = Date.now()
  const found = inquiries.find(
    (item) =>
      item.email === email &&
      item.message === message &&
      item.product_id === productId &&
      now - Date.parse(item.created_at) < withinMs,
  )
  return found ? { ...found } : null
}

export function countDemoInquiriesSince(email: string, sinceMs: number): number {
  return inquiries.filter(
    (item) => item.email === email && Date.parse(item.created_at) >= sinceMs,
  ).length
}

/** Dipakai handler publik `POST /api/v1/inquiries` (mode demo). */
export function recordDemoInquiry(input: DemoInquiryInput): AdminInquiry {
  const now = new Date().toISOString()
  const inquiry: AdminInquiry = {
    id: newId('inquiry'),
    reference_code: input.reference_code,
    product_id: input.product_id,
    plan_id: null,
    contact_name: input.contact_name,
    business_name: input.business_name,
    email: input.email,
    phone: input.phone,
    message: input.message,
    status: 'new',
    assigned_to: null,
    created_at: now,
    updated_at: now,
  }

  inquiries.push(inquiry)
  events.push({
    id: newId('event'),
    inquiry_id: inquiry.id,
    actor_id: null,
    old_status: null,
    new_status: 'new',
    note: null,
    created_at: now,
  })

  return { ...inquiry }
}

/**
 * Menerapkan perubahan workflow seperti RPC `admin_update_inquiry`:
 * perubahan status/penugasan/catatan menghasilkan satu event audit.
 */
export function updateDemoInquiry(
  inquiryId: string,
  patch: DemoInquiryUpdate,
  actor: { id: string },
): AdminInquiry | null {
  const index = inquiries.findIndex((item) => item.id === inquiryId)
  if (index === -1) return null

  const current = inquiries[index]
  const nextStatus = patch.status ?? current.status
  const nextAssigned =
    'assigned_to' in patch ? (patch.assigned_to ?? null) : current.assigned_to
  const note = patch.note?.trim() || null
  const statusChanged = nextStatus !== current.status
  const assignmentChanged = nextAssigned !== current.assigned_to

  if (!statusChanged && !assignmentChanged && !note) return { ...current }

  const now = new Date().toISOString()
  const updated: AdminInquiry = {
    ...current,
    status: nextStatus,
    assigned_to: nextAssigned,
    updated_at: now,
  }
  inquiries[index] = updated

  const fallbackNote = assignmentChanged && !statusChanged ? 'Penugasan diperbarui' : null
  events.push({
    id: newId('event'),
    inquiry_id: inquiryId,
    actor_id: actor.id,
    old_status: current.status,
    new_status: nextStatus,
    note: note ?? fallbackNote,
    created_at: now,
  })

  return { ...updated }
}

import { PRODUCTS } from '../../src/data/products'
import { isInquiryStatus, type AdminInquiry, type InquiryEvent, type InquiryStatus } from '../../src/lib/admin/inquiries'
import type { AdminUser } from './auth'
import { ensureSchema, type InquiryEventRow, type InquiryRow } from './db'
import { apiError, isEmail, json, nowIso, randomId, readJson, simpleError, str } from './http'

const PHONE_RE = /^[+0-9][0-9\s\-()]{4,29}$/
const REFERENCE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function makeReferenceCode(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  const suffix = Array.from(bytes, (b) => REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length]).join('')
  return `INQ-${date}-${suffix}`
}

function toInquiry(row: InquiryRow): AdminInquiry {
  return {
    id: row.id,
    reference_code: row.reference_code,
    product_id: row.product_id,
    plan_id: row.plan_id,
    contact_name: row.contact_name,
    business_name: row.business_name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: isInquiryStatus(row.status) ? row.status : 'new',
    assigned_to: row.assigned_to,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

function toInquiryEvent(row: InquiryEventRow): InquiryEvent {
  return {
    id: row.id,
    inquiry_id: row.inquiry_id,
    actor_id: row.actor_id,
    old_status: row.old_status && isInquiryStatus(row.old_status) ? row.old_status : null,
    new_status: isInquiryStatus(row.new_status) ? row.new_status : 'new',
    note: row.note,
    created_at: row.created_at,
  }
}

/** POST /api/v1/inquiries — publik, honeypot, deduplikasi 5 menit, rate limit 5/jam per email. */
export async function handleCreateInquiry(env: Env, request: Request): Promise<Response> {
  await ensureSchema(env.DB)
  const body = (await readJson(request)) ?? {}

  if (typeof body.website === 'string' && body.website.trim() !== '') {
    // Honeypot: balas sukses palsu tanpa menyimpan apa pun.
    return json({ data: { reference_code: null, status: 'new' } })
  }

  const contactName = typeof body.contact_name === 'string' ? body.contact_name.trim() : ''
  const businessName =
    typeof body.business_name === 'string' && body.business_name.trim() !== ''
      ? body.business_name.trim()
      : null
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const phone = typeof body.phone === 'string' && body.phone.trim() !== '' ? body.phone.trim() : null
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  const productId =
    typeof body.product_id === 'string' && body.product_id.trim() !== '' ? body.product_id.trim() : null
  const planId =
    typeof body.plan_id === 'string' && body.plan_id.trim() !== '' ? body.plan_id.trim() : null

  const fields: Record<string, string[]> = {}
  const add = (field: string, msg: string) => {
    fields[field] = [...(fields[field] ?? []), msg]
  }

  if (!contactName) add('contact_name', 'Nama lengkap wajib diisi.')
  else if (contactName.length > 100) add('contact_name', 'Nama terlalu panjang (maksimal 100 karakter).')
  if (!email) add('email', 'Alamat email wajib diisi.')
  else if (email.length > 254 || !isEmail(email)) add('email', 'Format email belum benar. Contoh: nama@bisnis.id.')
  if (businessName && businessName.length > 150) add('business_name', 'Nama bisnis terlalu panjang (maksimal 150 karakter).')
  if (phone && !PHONE_RE.test(phone)) add('phone', 'Nomor HP/WhatsApp belum benar. Gunakan angka, spasi, tanda -, atau awalan +.')
  if (!message) add('message', 'Ceritakan kebutuhan Anda terlebih dahulu.')
  else if (message.length < 10) add('message', 'Ceritakan kebutuhan Anda minimal 10 karakter agar kami bisa membantu dengan tepat.')
  else if (message.length > 2000) add('message', 'Pesan terlalu panjang (maksimal 2000 karakter). Ringkas lagi ya.')
  if (productId && !PRODUCTS.some((p) => p.id === productId && p.isActive !== false)) {
    add('product_id', 'Produk tidak ditemukan atau tidak lagi tersedia.')
  }

  if (Object.keys(fields).length > 0) {
    const first = Object.values(fields)[0]?.[0]
    return apiError(400, 'VALIDATION_ERROR', first ?? 'Periksa kembali isian Anda, lalu kirim ulang.', { fields })
  }

  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
  const duplicate = await env.DB.prepare(
    `SELECT * FROM inquiries
     WHERE email = ? AND message = ? AND COALESCE(product_id, '') = ? AND created_at >= ?
     ORDER BY created_at DESC LIMIT 1`,
  )
    .bind(email, message, productId ?? '', fiveMinAgo)
    .first<InquiryRow>()
  if (duplicate) {
    return json({
      data: { reference_code: duplicate.reference_code, status: 'new', deduplicated: true },
    })
  }

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const recent = await env.DB.prepare(
    'SELECT COUNT(*) AS total FROM inquiries WHERE email = ? AND created_at >= ?',
  )
    .bind(email, oneHourAgo)
    .first<{ total: number }>()
  if (Number(recent?.total ?? 0) >= 5) {
    return apiError(429, 'RATE_LIMITED', 'Terlalu banyak percobaan pengiriman. Coba lagi sebentar lagi.')
  }

  const now = nowIso()
  const id = randomId('inq')
  let referenceCode = makeReferenceCode()
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const collision = await env.DB.prepare('SELECT id FROM inquiries WHERE reference_code = ?')
      .bind(referenceCode)
      .first<{ id: string }>()
    if (!collision) break
    referenceCode = makeReferenceCode()
  }

  await env.DB.prepare(
    `INSERT INTO inquiries (
      id, reference_code, product_id, plan_id, contact_name, business_name,
      email, phone, message, status, assigned_to, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', NULL, ?, ?)`,
  )
    .bind(id, referenceCode, productId, planId, contactName, businessName, email, phone, message, now, now)
    .run()

  return json({ data: { reference_code: referenceCode, status: 'new' } }, 201)
}

// ===== Admin =====

export async function handleAdminListInquiries(env: Env): Promise<Response> {
  await ensureSchema(env.DB)
  const result = await env.DB.prepare('SELECT * FROM inquiries ORDER BY created_at DESC').all<InquiryRow>()
  return json({ data: (result.results ?? []).map(toInquiry) })
}

export async function handleAdminInquiryEvents(env: Env, inquiryId: string): Promise<Response> {
  await ensureSchema(env.DB)
  const result = await env.DB.prepare(
    'SELECT * FROM inquiry_events WHERE inquiry_id = ? ORDER BY created_at DESC',
  )
    .bind(inquiryId)
    .all<InquiryEventRow>()
  return json({ data: (result.results ?? []).map(toInquiryEvent) })
}

export async function handleAdminUpdateInquiry(
  env: Env,
  inquiryId: string,
  request: Request,
  admin: AdminUser,
): Promise<Response> {
  await ensureSchema(env.DB)
  const existing = await env.DB.prepare('SELECT * FROM inquiries WHERE id = ?').bind(inquiryId).first<InquiryRow>()
  if (!existing) return simpleError(404, 'Permintaan tidak ditemukan.')

  const body = (await readJson(request)) ?? {}
  if (body.status !== undefined && !isInquiryStatus(body.status)) {
    return simpleError(400, 'Status permintaan tidak valid.')
  }
  if (body.note !== undefined && typeof body.note !== 'string') {
    return simpleError(400, 'Catatan harus berupa teks.')
  }
  if (typeof body.note === 'string' && body.note.trim().length > 2000) {
    return simpleError(400, 'Catatan terlalu panjang (maksimal 2000 karakter).')
  }
  const hasAssignedTo = Object.prototype.hasOwnProperty.call(body, 'assigned_to')
  if (hasAssignedTo && body.assigned_to !== null && typeof body.assigned_to !== 'string') {
    return simpleError(400, 'Penugasan tidak valid.')
  }

  const nextStatus = isInquiryStatus(body.status) ? (body.status as InquiryStatus) : (existing.status as InquiryStatus)
  const nextAssignedTo = hasAssignedTo ? ((body.assigned_to as string | null) ?? null) : existing.assigned_to
  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null
  const now = nowIso()

  const statements = [
    env.DB.prepare('UPDATE inquiries SET status = ?, assigned_to = ?, updated_at = ? WHERE id = ?').bind(
      nextStatus,
      nextAssignedTo,
      now,
      inquiryId,
    ),
  ]
  if (nextStatus !== existing.status || note) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO inquiry_events (id, inquiry_id, actor_id, old_status, new_status, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(randomId('invevt'), inquiryId, admin.id, existing.status, nextStatus, note, now),
    )
  }
  await env.DB.batch(statements)

  const updated = await env.DB.prepare('SELECT * FROM inquiries WHERE id = ?').bind(inquiryId).first<InquiryRow>()
  return json({ data: updated ? toInquiry(updated) : null })
}

export function readInquiryProductId(body: Record<string, unknown>): string | null {
  return str(body.product_id).trim() || null
}

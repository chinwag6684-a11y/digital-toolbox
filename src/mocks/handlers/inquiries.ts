import { http, HttpResponse } from 'msw'
import { PRODUCTS } from '../../data/products'
import {
  countDemoInquiriesSince,
  findDemoDuplicate,
  recordDemoInquiry,
} from '../inquiryStore'
import { validateFormAnswers } from '../../lib/forms/formTemplates'
import { getPublishedFormTemplate, templateKeyForProduct } from './formTemplates'

/**
 * Handler MSW demo untuk pembuatan inquiry — development lokal SAJA.
 * Meniru kontrak Edge Function create-inquiry (docs/API_CONTRACT.md §2.4):
 * validasi yang sama, honeypot, deduplikasi konten 5 menit, rate limit
 * 5 per jam per email, reference code buatan server. Data hanya di memori
 * sesi ini dan tidak pernah masuk build produksi.
 */

const API_BASE = '/api/v1'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^[+0-9][0-9\s\-()]{4,29}$/

const REFERENCE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function makeReferenceCode(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  const suffix = Array.from(bytes, (b) => REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length]).join('')
  return `INQ-${date}-${suffix}`
}

function validationError(fields: Record<string, string[]>) {
  return HttpResponse.json(
    {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Periksa kembali isian Anda, lalu kirim ulang.',
        fields,
      },
    },
    { status: 400 },
  )
}

export const inquiryHandlers = [
  http.post(`${API_BASE}/inquiries`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>

    if (typeof body.website === 'string' && body.website.trim() !== '') {
      return HttpResponse.json({ data: { reference_code: null, status: 'new' } })
    }

    const contactName = typeof body.contact_name === 'string' ? body.contact_name.trim() : ''
    const businessName =
      typeof body.business_name === 'string' && body.business_name.trim() !== ''
        ? body.business_name.trim()
        : null
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const phone =
      typeof body.phone === 'string' && body.phone.trim() !== '' ? body.phone.trim() : null
    const message = typeof body.message === 'string' ? body.message.trim() : ''
    const productId =
      typeof body.product_id === 'string' && body.product_id !== '' ? body.product_id : null

    const fields: Record<string, string[]> = {}
    const add = (field: string, msg: string) => {
      fields[field] = [...(fields[field] ?? []), msg]
    }

    if (!contactName) add('contact_name', 'Nama lengkap wajib diisi.')
    else if (contactName.length > 100) add('contact_name', 'Nama terlalu panjang (maksimal 100 karakter).')
    if (!email) add('email', 'Alamat email wajib diisi.')
    else if (email.length > 254 || !EMAIL_RE.test(email)) add('email', 'Format email belum benar. Contoh: nama@bisnis.id.')
    if (businessName && businessName.length > 150) add('business_name', 'Nama bisnis terlalu panjang (maksimal 150 karakter).')
    if (phone && !PHONE_RE.test(phone)) add('phone', 'Nomor HP/WhatsApp belum benar. Gunakan angka, spasi, tanda -, atau awalan +.')
    if (!message) add('message', 'Ceritakan kebutuhan Anda terlebih dahulu.')
    else if (message.length < 10) add('message', 'Ceritakan kebutuhan Anda minimal 10 karakter agar kami bisa membantu dengan tepat.')
    else if (message.length > 2000) add('message', 'Pesan terlalu panjang (maksimal 2000 karakter). Ringkas lagi ya.')

    if (productId && !PRODUCTS.some((p) => p.id === productId && p.isActive)) {
      add('product_id', 'Produk tidak ditemukan atau tidak lagi tersedia.')
    }

    const answers =
      typeof body.answers === 'object' && body.answers !== null && !Array.isArray(body.answers)
        ? (body.answers as Record<string, unknown>)
        : null
    if (answers && productId) {
      const product = PRODUCTS.find((p) => p.id === productId)
      const templateKey = product ? templateKeyForProduct(product) : null
      const template = templateKey ? getPublishedFormTemplate(templateKey) : null
      if (template) {
        const answerErrors = validateFormAnswers(template, answers)
        for (const [fieldKey, messages] of Object.entries(answerErrors)) {
          for (const message of messages) add(`answers.${fieldKey}`, message)
        }
      }
    }

    if (Object.keys(fields).length > 0) return validationError(fields)

    const now = Date.now()
    const duplicate = findDemoDuplicate(email, message, productId, 5 * 60 * 1000)
    if (duplicate) {
      return HttpResponse.json({
        data: { reference_code: duplicate.reference_code, status: 'new', deduplicated: true },
      })
    }

    const lastHour = countDemoInquiriesSince(email, now - 60 * 60 * 1000)
    if (lastHour >= 5) {
      return HttpResponse.json(
        { error: { code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan pengiriman. Coba lagi sebentar lagi.' } },
        { status: 429 },
      )
    }

    const referenceCode = makeReferenceCode()
    recordDemoInquiry({
      reference_code: referenceCode,
      contact_name: contactName,
      business_name: businessName,
      email,
      phone,
      message,
      product_id: productId,
    })
    return HttpResponse.json(
      { data: { reference_code: referenceCode, status: 'new' } },
      { status: 201 },
    )
  }),
]

import { http, HttpResponse } from 'msw'
import { DEMO_ADMIN_USER } from '../../lib/demoAdmin'
import { isInquiryStatus } from '../../lib/admin/inquiries'
import { isDemoAdminLoggedIn } from './admin'
import { getDemoInquiryEvents, listDemoInquiries, updateDemoInquiry } from '../inquiryStore'

/**
 * Handler MSW demo untuk workflow inquiry admin (IMP-09).
 * Meniru endpoint/RPC admin pada kontrak, tetapi data hanya di memori sesi
 * development. Semua aksi mensyaratkan sesi admin demo aktif.
 */

const API_BASE = '/api/v1'

function unauthorized() {
  return HttpResponse.json({ error: 'Sesi demo tidak aktif. Silakan login.' }, { status: 401 })
}

function badRequest(message: string) {
  return HttpResponse.json({ error: message }, { status: 400 })
}

export const adminInquiryHandlers = [
  http.get(`${API_BASE}/admin/inquiries`, () => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    return HttpResponse.json({ data: listDemoInquiries() })
  }),

  http.get(`${API_BASE}/admin/inquiries/:id/events`, ({ params }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()
    return HttpResponse.json({ data: getDemoInquiryEvents(String(params.id)) })
  }),

  http.patch(`${API_BASE}/admin/inquiries/:id`, async ({ params, request }) => {
    if (!isDemoAdminLoggedIn()) return unauthorized()

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>

    if (body.status !== undefined && !isInquiryStatus(body.status)) {
      return badRequest('Status permintaan tidak valid.')
    }
    if (body.note !== undefined && typeof body.note !== 'string') {
      return badRequest('Catatan harus berupa teks.')
    }
    if (typeof body.note === 'string' && body.note.trim().length > 2000) {
      return badRequest('Catatan terlalu panjang (maksimal 2000 karakter).')
    }
    const hasAssignedTo = Object.prototype.hasOwnProperty.call(body, 'assigned_to')
    if (
      hasAssignedTo &&
      body.assigned_to !== null &&
      typeof body.assigned_to !== 'string'
    ) {
      return badRequest('Penugasan tidak valid.')
    }

    const updated = updateDemoInquiry(
      String(params.id),
      {
        ...(isInquiryStatus(body.status) ? { status: body.status } : {}),
        ...(typeof body.note === 'string' ? { note: body.note } : {}),
        ...(hasAssignedTo ? { assigned_to: (body.assigned_to as string | null) ?? null } : {}),
      },
      { id: DEMO_ADMIN_USER.id },
    )

    if (!updated) {
      return HttpResponse.json({ error: 'Permintaan tidak ditemukan.' }, { status: 404 })
    }

    return HttpResponse.json({ data: updated })
  }),
]

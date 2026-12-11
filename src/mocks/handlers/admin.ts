import { http, HttpResponse } from 'msw'
import { PRODUCTS, type Product } from '../../data/products'
import { DEMO_ADMIN_CREDENTIALS, DEMO_ADMIN_USER } from '../../lib/demoAdmin'

/**
 * MSW handlers untuk Fase 4 (Admin Dasar) — MODE DEMO SAJA.
 *
 * Handler ini hanya berjalan di browser development (MSW worker) dan
 * test Node. Handler ini BUKAN backend nyata: tidak ada session cookie
 * HttpOnly/Secure/CSRF (A-04) dan tidak ada database. Kredensial demo
 * ditampilkan terang-terangan di halaman login.
 *
 * Saat backend eksternal tersedia, handler ini diganti panggilan API
 * real ke endpoint yang sama (lihat docs/OPENAPI_CONTRACT.yaml).
 */

const API_BASE = '/api/v1'

let demoAdminLoggedIn = false
let adminProductStore: Product[] = PRODUCTS.map((p) => ({ ...p }))

export function resetAdminMockStore(): void {
  demoAdminLoggedIn = false
  adminProductStore = PRODUCTS.map((p) => ({ ...p }))
}

/** Dipakai handler admin lain (mis. workflow inquiry) untuk cek sesi demo. */
export function isDemoAdminLoggedIn(): boolean {
  return demoAdminLoggedIn
}

function unauthorized() {
  return HttpResponse.json({ error: 'Sesi demo tidak aktif. Silakan login.' }, { status: 401 })
}

export const adminHandlers = [
  http.post(`${API_BASE}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as { email?: string; password?: string }
    const email = body.email?.trim().toLowerCase()
    const password = body.password ?? ''

    if (email === DEMO_ADMIN_CREDENTIALS.email && password === DEMO_ADMIN_CREDENTIALS.password) {
      demoAdminLoggedIn = true
      return HttpResponse.json({
        data: { user: DEMO_ADMIN_USER, session: 'demo-session-not-a-real-cookie' },
      })
    }

    return HttpResponse.json(
      { error: 'Email atau kata sandi salah. (Mode demo: gunakan kredensial demo di halaman login.)' },
      { status: 401 },
    )
  }),

  http.post(`${API_BASE}/auth/logout`, () => {
    demoAdminLoggedIn = false
    return HttpResponse.json({ data: null })
  }),

  http.get(`${API_BASE}/auth/me`, () => {
    if (!demoAdminLoggedIn) return unauthorized()
    return HttpResponse.json({ data: DEMO_ADMIN_USER })
  }),

  http.get(`${API_BASE}/admin/products`, () => {
    if (!demoAdminLoggedIn) return unauthorized()
    return HttpResponse.json({ data: adminProductStore })
  }),

  http.patch(`${API_BASE}/admin/products/:id`, async ({ params, request }) => {
    if (!demoAdminLoggedIn) return unauthorized()

    const body = (await request.json()) as { isActive?: boolean }
    if (typeof body.isActive !== 'boolean') {
      return HttpResponse.json({ error: 'Field isActive (boolean) wajib diisi.' }, { status: 400 })
    }

    const index = adminProductStore.findIndex((p) => p.id === params.id)
    if (index === -1) {
      return HttpResponse.json({ error: 'Produk tidak ditemukan.' }, { status: 404 })
    }

    adminProductStore[index] = { ...adminProductStore[index], isActive: body.isActive }
    return HttpResponse.json({ data: adminProductStore[index] })
  }),
]

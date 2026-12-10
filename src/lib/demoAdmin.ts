/**
 * Kredensial & user DEMO untuk Fase 4 Admin Dasar.
 * Hanya dipakai oleh MSW handler (development) dan ditampilkan
 * terang-terangan di halaman login demo. BUKAN kredensial nyata.
 */
export const DEMO_ADMIN_CREDENTIALS = {
  email: 'admin@demo.local',
  password: 'admin-demo',
} as const

export const DEMO_ADMIN_USER = {
  id: 'demo-admin-1',
  name: 'Admin Demo',
  email: DEMO_ADMIN_CREDENTIALS.email,
  role: 'admin' as const,
}

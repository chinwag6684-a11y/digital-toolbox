/**
 * Penyimpanan token akses admin (JWT) di sessionStorage.
 * Token disimpan setelah login berhasil dan dihapus saat logout.
 * Digunakan oleh adminAuth.ts (signIn/readMe/signOut) dan api/client.ts (fetchApi)
 * untuk menyertakan header Authorization: Bearer pada setiap request terautentikasi.
 */

const TOKEN_KEY = 'digitalbox-admin-token'

export function getAuthToken(): string | null {
  if (typeof sessionStorage === 'undefined') return null
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setAuthToken(token: string): void {
  if (typeof sessionStorage === 'undefined') return
  sessionStorage.setItem(TOKEN_KEY, token)
}

export function clearAuthToken(): void {
  if (typeof sessionStorage === 'undefined') return
  sessionStorage.removeItem(TOKEN_KEY)
}

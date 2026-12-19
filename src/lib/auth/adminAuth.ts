import type { DemoUser } from '../api/client'
import {
  clearAdminSession,
  ensureAdminSession,
  isAdminSessionExpired,
  startAdminSession,
} from './sessionExpiry'
import { getAuthToken, setAuthToken, clearAuthToken } from './authToken'
import { getApiBaseUrl } from '../env'
import { DEMO_ADMIN_CREDENTIALS, DEMO_ADMIN_USER } from '../demoAdmin'

export class AdminAuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AdminAuthError'
  }
}

async function apiRequest(endpoint: string, options?: RequestInit): Promise<Response> {
  const base = getApiBaseUrl() || '/api/v1'
  const token = getAuthToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (options?.headers) {
    const extra = options.headers as Record<string, string>
    for (const [key, value] of Object.entries(extra)) {
      headers[key] = value
    }
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  const response = await fetch(`${base}${endpoint}`, {
    headers,
    credentials: 'include',
    ...options,
  })
  return response
}

async function readCurrentAdminFromApi(): Promise<DemoUser | null> {
  const response = await apiRequest('/auth/me')
  if (!response.ok) return null
  const data = await response.json()
  return data.data as DemoUser
}

export async function signInAdmin(email: string, password: string): Promise<DemoUser> {
  const normalizedEmail = email.trim().toLowerCase()

  // Coba backend/API (MSW demo atau MySQL real)
  try {
    const response = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: normalizedEmail, password }),
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Email atau kata sandi salah' }))
      throw new AdminAuthError(error.error || 'Email atau kata sandi salah. Periksa kembali lalu coba lagi.')
    }

    const data = await response.json()
    const user = data.data?.user as DemoUser
    const session = data.data?.session as string | undefined
    if (!user || user.role !== 'admin') {
      throw new AdminAuthError('Akun ini tidak memiliki akses admin.')
    }
    if (!session) {
      throw new AdminAuthError('Server tidak mengembalikan sesi autentikasi.')
    }

    setAuthToken(session)
    startAdminSession()
    return user
  } catch (error) {
    // Jika jaringan tidak terjangkau (Failed to fetch) dan mode development,
    // fall back ke kredensial demo lokal agar admin tetap bisa login tanpa backend.
    if (import.meta.env.DEV && error instanceof TypeError && error.message === 'Failed to fetch') {
      if (
        normalizedEmail === DEMO_ADMIN_CREDENTIALS.email &&
        password === DEMO_ADMIN_CREDENTIALS.password
      ) {
        setAuthToken('demo-token')
        startAdminSession()
        return DEMO_ADMIN_USER
      }
      throw new AdminAuthError('Email atau kata sandi salah. (Mode demo: gunakan kredensial demo di halaman login.)')
    }
    throw error
  }
}

export async function readCurrentAdmin(): Promise<DemoUser | null> {
  if (isAdminSessionExpired()) {
    clearAdminSession()
    clearAuthToken()
    return null
  }
  ensureAdminSession()

  try {
    const user = await readCurrentAdminFromApi()
    if (!user) {
      clearAdminSession()
      clearAuthToken()
      return null
    }
    return user
  } catch (error) {
    // Fallback demo: bila sesi masih aktif tapi API tidak terjangkau (dev),
    // kembalikan user demo agar halaman admin tetap dapat diakses.
    if (import.meta.env.DEV && error instanceof TypeError && error.message === 'Failed to fetch') {
      return DEMO_ADMIN_USER
    }
    clearAdminSession()
    clearAuthToken()
    return null
  }
}

export async function signOutAdmin(): Promise<void> {
  clearAdminSession()
  clearAuthToken()
  try {
    await apiRequest('/auth/logout', { method: 'POST' })
  } catch {
    // abaikan kesalahan logout pada server
  }
}

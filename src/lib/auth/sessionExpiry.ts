/**
 * Masa berlaku sesi login admin: logout otomatis setelah 3 jam tanpa
 * aktivitas (idle), diperpanjang oleh aktivitas pengguna, dengan batas
 * absolut 12 jam sejak login. Penyimpanan memakai sessionStorage
 * (lingkup tab, terhapus saat tab ditutup) — bukan localStorage.
 */

export const SESSION_IDLE_MS = 3 * 60 * 60 * 1000
export const SESSION_MAX_MS = 12 * 60 * 60 * 1000

const SESSION_KEY = 'digitalbox-admin-session'

export interface AdminSessionRecord {
  loginAt: number
  expiresAt: number
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    return null
  }
}

export function readAdminSessionRecord(): AdminSessionRecord | null {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AdminSessionRecord>
    if (typeof parsed.loginAt !== 'number' || typeof parsed.expiresAt !== 'number') return null
    return { loginAt: parsed.loginAt, expiresAt: parsed.expiresAt }
  } catch {
    return null
  }
}

export function startAdminSession(now = Date.now()): AdminSessionRecord {
  const record: AdminSessionRecord = {
    loginAt: now,
    expiresAt: Math.min(now + SESSION_IDLE_MS, now + SESSION_MAX_MS),
  }
  writeRecord(record)
  return record
}

/** Perpanjang masa berlaku karena aktivitas (tidak melewati batas absolut). */
export function touchAdminSession(now = Date.now()): AdminSessionRecord | null {
  const current = readAdminSessionRecord()
  if (!current) return null
  if (now >= current.expiresAt) return null
  const record: AdminSessionRecord = {
    loginAt: current.loginAt,
    expiresAt: Math.min(now + SESSION_IDLE_MS, current.loginAt + SESSION_MAX_MS),
  }
  writeRecord(record)
  return record
}

export function isAdminSessionExpired(now = Date.now()): boolean {
  const record = readAdminSessionRecord()
  if (!record) return true
  return now >= record.expiresAt
}

export function ensureAdminSession(now = Date.now()): AdminSessionRecord {
  const current = readAdminSessionRecord()
  if (current && now < current.expiresAt) return current
  return startAdminSession(now)
}

export function clearAdminSession(): void {
  try {
    storage()?.removeItem(SESSION_KEY)
  } catch {
    // abaikan kegagalan penyimpanan sesi
  }
}

function writeRecord(record: AdminSessionRecord): void {
  try {
    storage()?.setItem(SESSION_KEY, JSON.stringify(record))
  } catch {
    // abaikan kegagalan penyimpanan sesi
  }
}

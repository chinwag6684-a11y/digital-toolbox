import { beforeEach, describe, expect, it } from 'vitest'
import {
  SESSION_IDLE_MS,
  SESSION_MAX_MS,
  clearAdminSession,
  isAdminSessionExpired,
  readAdminSessionRecord,
  startAdminSession,
  touchAdminSession,
} from './sessionExpiry'

beforeEach(() => {
  clearAdminSession()
})

describe('sessionExpiry', () => {
  it('sesi baru berlaku 3 jam sejak login', () => {
    const t0 = 1_700_000_000_000
    const record = startAdminSession(t0)
    expect(record.expiresAt - record.loginAt).toBe(SESSION_IDLE_MS)
    expect(isAdminSessionExpired(t0 + SESSION_IDLE_MS - 1)).toBe(false)
    expect(isAdminSessionExpired(t0 + SESSION_IDLE_MS)).toBe(true)
  })

  it('aktivitas memperpanjang masa berlaku idle', () => {
    const t0 = 1_700_000_000_000
    startAdminSession(t0)
    const touched = touchAdminSession(t0 + 2 * 60 * 60 * 1000)
    expect(touched?.expiresAt).toBe(t0 + 2 * 60 * 60 * 1000 + SESSION_IDLE_MS)
    expect(isAdminSessionExpired(t0 + 4 * 60 * 60 * 1000)).toBe(false)
  })

  it('tidak melewati batas absolut 12 jam sejak login', () => {
    const t0 = 1_700_000_000_000
    startAdminSession(t0)
    let now = t0
    // sentuh berkala agar tidak kedaluwarsa idle
    while (now < t0 + SESSION_MAX_MS - 1) {
      now += 2 * 60 * 60 * 1000
      touchAdminSession(now)
    }
    const record = readAdminSessionRecord()
    expect(record?.expiresAt).toBeLessThanOrEqual(t0 + SESSION_MAX_MS)
    expect(record?.expiresAt).toBe(t0 + SESSION_MAX_MS)
  })

  it('tanpa record dianggap kedaluwarsa', () => {
    expect(isAdminSessionExpired()).toBe(true)
    expect(touchAdminSession()).toBeNull()
  })
})

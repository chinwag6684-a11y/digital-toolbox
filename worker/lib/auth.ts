export const ADMIN_COOKIE = 'dbx_admin'
const SESSION_TTL_SECONDS = 8 * 60 * 60

export interface AdminUser {
  id: string
  name: string
  email: string
  role: 'admin'
}

interface SessionPayload extends AdminUser {
  exp: number
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(value: string): Uint8Array | null {
  try {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
    const binary = atob(padded)
    const out = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i]
  return diff === 0
}

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return new Uint8Array(digest)
}

async function sessionSecret(env: Env): Promise<string | null> {
  const secret = env.SESSION_SECRET || env.ADMIN_PASSWORD
  return secret && secret.length >= 8 ? secret : null
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const value = part.slice(idx + 1).trim()
    if (key) out[key] = decodeURIComponent(value)
  }
  return out
}

export function getCookie(request: Request, name: string): string | null {
  return parseCookies(request.headers.get('cookie'))[name] ?? null
}

export function isSecureRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto')
  if (proto) return proto.split(',')[0].trim() === 'https'
  return new URL(request.url).protocol === 'https:'
}

export function adminUser(env: Env): AdminUser {
  return {
    id: 'admin-1',
    name: 'Admin DigitalBox',
    email: (env.ADMIN_EMAIL || 'admin@demo.local').trim().toLowerCase(),
    role: 'admin',
  }
}

export async function verifyAdminPassword(env: Env, email: string, password: string): Promise<boolean> {
  const expectedPassword = env.ADMIN_PASSWORD
  if (!expectedPassword) return false
  const expectedEmail = adminUser(env).email
  const emailOk = email.trim().toLowerCase() === expectedEmail || email.trim().toLowerCase() === 'admin@demo.local'
  if (!emailOk) return false
  const [a, b] = await Promise.all([sha256(password), sha256(expectedPassword)])
  return constantTimeEqualBytes(a, b)
}

export async function createSessionToken(env: Env, user: AdminUser): Promise<string | null> {
  const secret = await sessionSecret(env)
  if (!secret) return null
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  }
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload))
  const payloadB64 = bytesToBase64Url(payloadBytes)
  const key = await hmacKey(secret)
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64)),
  )
  return `${payloadB64}.${bytesToBase64Url(signature)}`
}

export async function verifySessionToken(env: Env, token: string | null): Promise<AdminUser | null> {
  if (!token) return null
  const secret = await sessionSecret(env)
  if (!secret) return null
  const dot = token.indexOf('.')
  if (dot <= 0) return null
  const payloadB64 = token.slice(0, dot)
  const sigBytes = base64UrlToBytes(token.slice(dot + 1))
  if (!sigBytes) return null
  try {
    const key = await hmacKey(secret)
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes as unknown as BufferSource,
      new TextEncoder().encode(payloadB64),
    )
    if (!valid) return null
    const payloadBytes = base64UrlToBytes(payloadB64)
    if (!payloadBytes) return null
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as SessionPayload
    if (payload.role !== 'admin' || typeof payload.exp !== 'number') return null
    if (payload.exp * 1000 < Date.now()) return null
    return { id: payload.id, name: payload.name, email: payload.email, role: 'admin' }
  } catch {
    return null
  }
}

export async function getAdminFromRequest(env: Env, request: Request): Promise<AdminUser | null> {
  return verifySessionToken(env, getCookie(request, ADMIN_COOKIE))
}

export function buildSessionCookie(token: string, request: Request): string {
  const parts = [
    `${ADMIN_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ]
  if (isSecureRequest(request)) parts.push('Secure')
  return parts.join('; ')
}

export function buildLogoutCookie(request: Request): string {
  const parts = [
    `${ADMIN_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (isSecureRequest(request)) parts.push('Secure')
  return parts.join('; ')
}

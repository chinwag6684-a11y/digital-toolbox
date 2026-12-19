export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  })
}

export interface ApiErrorOptions {
  fields?: Record<string, string[]>
  headers?: Record<string, string>
}

/** Error dengan format `{ error: { code, message, fields? } }` (order/inquiry). */
export function apiError(
  status: number,
  code: string,
  message: string,
  options: ApiErrorOptions = {},
): Response {
  return json(
    {
      error: {
        code,
        message,
        ...(options.fields ? { fields: options.fields } : {}),
      },
    },
    status,
    options.headers,
  )
}

/** Error dengan format `{ error: string }` (auth & endpoint admin lama). */
export function simpleError(status: number, message: string, headers: Record<string, string> = {}): Response {
  return json({ error: message }, status, headers)
}

export function validationError(fields: Record<string, string[]>): Response {
  const first = Object.values(fields)[0]?.[0]
  return apiError(400, 'VALIDATION_ERROR', first ?? 'Periksa kembali isian Anda.', { fields })
}

export function notFound(message = 'Data tidak ditemukan.'): Response {
  return apiError(404, 'NOT_FOUND', message)
}

export function methodNotAllowed(): Response {
  return apiError(405, 'METHOD_NOT_ALLOWED', 'Metode tidak didukung.')
}

export function readJson<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  return request
    .json()
    .then((value) => (value && typeof value === 'object' ? (value as T) : null))
    .catch(() => null)
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
}

export function isWhatsapp(value: string): boolean {
  return /^[+0-9][0-9\s\-()]{7,29}$/.test(value)
}

export function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function randomId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function addDaysIso(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
}

export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string' || !value) return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

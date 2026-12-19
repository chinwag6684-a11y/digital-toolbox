interface EnvConfig {
  VITE_API_BASE_URL: string
  VITE_APP_NAME: string
  VITE_APP_VERSION: string
}

const OPTIONAL_VITE_VARS = ['VITE_APP_NAME', 'VITE_APP_VERSION'] as const

function getEnvVar(key: string): string | undefined {
  return import.meta.env[key]
}

function validateUrl(url: string): boolean {
  try {
    const parsed = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function isLocalHostUrl(url: string): boolean {
  try {
    const parsed = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '0.0.0.0'
  } catch {
    return false
  }
}

/**
 * Alamat API yang dipakai frontend.
 *
 * - Development: pakai `VITE_API_BASE_URL` bila diisi, selain itu same-origin `/api/v1`.
 * - Production: `VITE_API_BASE_URL` WAJIB diisi dan harus menunjuk ke host Express/MySQL.
 *   Jika tidak diisi atau invalid, build production akan gagal (tidak ada fallback diam-diam
 *   ke `/api/v1` yang akan diarahkan ke Cloudflare Worker yang menolak semua rute /api/v1).
 */
export function getApiBaseUrl(): string {
  const configured = getEnvVar('VITE_API_BASE_URL')?.trim()
  if (import.meta.env.DEV) {
    return configured && validateUrl(configured) ? configured.replace(/\/+$/, '') : '/api/v1'
  }
  // Production: VITE_API_BASE_URL wajib diisi, non-localhost, http/https
  if (!configured || !validateUrl(configured) || isLocalHostUrl(configured) || !configured.startsWith('http')) {
    throw new Error(
      'VITE_API_BASE_URL wajib diisi pada build production dan harus menunjuk ke host Express/MySQL ' +
      '(contoh: https://api.digitalbox.example). Tidak ada fallback ke /api/v1 karena Cloudflare Worker ' +
      'tidak lagi melayani rute /api/v1 (D1 dinonaktifkan).'
    )
  }
  return configured.replace(/\/+$/, '')
}

export function validateEnvironment(): {
  isValid: boolean
  errors: string[]
  warnings: string[]
  config: Partial<EnvConfig>
} {
  const errors: string[] = []
  const warnings: string[] = []
  const config: Partial<EnvConfig> = {}

  for (const key of OPTIONAL_VITE_VARS) {
    const value = getEnvVar(key)
    if (value) config[key as keyof EnvConfig] = value
  }

  const apiBase = getEnvVar('VITE_API_BASE_URL')?.trim()
  if (apiBase) {
    config.VITE_API_BASE_URL = apiBase
    if (!validateUrl(apiBase)) {
      errors.push(`VITE_API_BASE_URL tidak valid (${apiBase})`)
    }
    if (import.meta.env.PROD && isLocalHostUrl(apiBase)) {
      errors.push('VITE_API_BASE_URL menunjuk localhost pada build production; tidak diperbolehkan')
    }
  } else if (import.meta.env.PROD) {
    errors.push('VITE_API_BASE_URL wajib diisi pada build production (host Express/MySQL)')
  } else if (import.meta.env.DEV) {
    warnings.push('VITE_API_BASE_URL tidak diisi; memakai /api/v1 (hanya development)')
  }

  return { isValid: errors.length === 0, errors, warnings, config }
}

/** Log status environment hanya di development. Tidak pernah melempar error. */
export function logEnvironmentStatus(): void {
  if (!import.meta.env.DEV) return
  const { isValid, errors, warnings, config } = validateEnvironment()
  console.group('Environment Validation')
  console.log('Mode:', import.meta.env.MODE)
  console.log('Valid:', isValid ? 'OK' : 'Gagal')
  if (Object.keys(config).length > 0) console.table(config)
  if (warnings.length > 0) console.warn('Warnings:', warnings)
  if (errors.length > 0) console.error('Errors:', errors)
  console.groupEnd()
}

export const env = {
  validate: validateEnvironment,
  log: logEnvironmentStatus,
  getApiBaseUrl,
}

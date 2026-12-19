import dotenv from 'dotenv'

dotenv.config()

const MIN_JWT_SECRET_BYTES = 32

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim()
  if (!secret || Buffer.byteLength(secret, 'utf8') < MIN_JWT_SECRET_BYTES) {
    throw new Error(`JWT_SECRET wajib diatur dan minimal ${MIN_JWT_SECRET_BYTES} byte.`)
  }
  return secret
}

export function validateServerConfig() {
  getJwtSecret()

  if (process.env.NODE_ENV === 'production') {
    const required = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']
    const missing = required.filter((key) => !process.env[key]?.trim())
    if (missing.length > 0) {
      throw new Error(`Konfigurasi produksi belum lengkap: ${missing.join(', ')}.`)
    }

    if ((process.env.STORAGE_PROVIDER || '').toLowerCase() !== 'r2') {
      throw new Error('STORAGE_PROVIDER=r2 wajib digunakan di production.')
    }

    const requiredR2 = ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_ENDPOINT_URL', 'R2_BUCKET_NAME']
    const missingR2 = requiredR2.filter((key) => !process.env[key]?.trim())
    if (missingR2.length > 0) {
      throw new Error(`Konfigurasi R2 produksi belum lengkap: ${missingR2.join(', ')}.`)
    }
  }
}

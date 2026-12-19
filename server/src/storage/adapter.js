/**
 * Storage adapter untuk bukti transfer (payment proofs).
 *
 * Implementasi:
 * - `LocalDiskStorage`: development, simpan file di disk lokal.
 * - `R2Storage`: produksi, upload/download ke Cloudflare R2 (S3-compatible)
 *   menggunakan AWS Signature Version 4 dengan Access Key ID + Secret Access Key.
 *   Tidak perlu dependency AWS SDK; signing diimplementasi secara manual.
 *
 * Konfigurasi via environment variables:
 *   STORAGE_PROVIDER=local|r2       (default: local)
 *   R2_ENDPOINT_URL                 (https://<account-id>.r2.cloudflarestorage.com)
 *   R2_BUCKET_NAME                  (nama bucket R2, harus private)
 *   R2_ACCESS_KEY_ID                (S3-compatible access key ID)
 *   R2_SECRET_ACCESS_KEY            (S3-compatible secret access key)
 *   R2_REGION                       (default: auto)
 *   R2_PUBLIC_URL                   (base URL untuk mengakses file, opsional)
 *
 * File disimpan dengan kunci: payment-proofs/<orderId>/<fileName>
 */

import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'payment-proofs')
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

/* ------------------------------------------------------------------ */
/* AWS Signature Version 4 helper                                     */
/* ------------------------------------------------------------------ */

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest()
}

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex')
}

function getSignatureKey(key, dateStamp, region, service) {
  const kDate = hmac(`AWS4${key}`, dateStamp)
  const kRegion = hmac(kDate, region)
  const kService = hmac(kRegion, service)
  return hmac(kService, 'aws4_request')
}

function signV4(
  method,
  endpoint,
  region,
  accessKeyId,
  secretAccessKey,
  headers,
  body,
  queryString = '',
) {
  const url = new URL(endpoint)
  const host = url.hostname
  const urlPath = url.pathname
  const now = new Date()
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const dateStamp = amzDate.slice(0, 8)
  const service = 's3'

  const payloadHash = body ? sha256(body) : 'UNSIGNED-PAYLOAD'

  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date'

  const canonicalRequest = [
    method,
    urlPath,
    queryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n')

  const algorithm = 'AWS4-HMAC-SHA256'
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`
  const stringToSign = [
    algorithm,
    amzDate,
    credentialScope,
    sha256(canonicalRequest),
  ].join('\n')

  const signingKey = getSignatureKey(secretAccessKey, dateStamp, region, service)
  const signature = hmac(signingKey, stringToSign).toString('hex')

  return {
    Authorization: `${algorithm} Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    'X-Amz-Content-Sha256': payloadHash,
    'X-Amz-Date': amzDate,
  }
}

function generatePresignedUrl(
  method,
  endpoint,
  region,
  bucket,
  objectKey,
  accessKeyId,
  secretAccessKey,
  expirationSeconds = 3600,
) {
  const url = new URL(endpoint)
  const host = url.hostname
  const urlPath = `/${bucket}/${encodeURIComponent(objectKey)}`
  const now = new Date()
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const dateStamp = amzDate.slice(0, 8)
  const service = 's3'
  const algorithm = 'AWS4-HMAC-SHA256'
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`

  const canonicalHeaders = `host:${host}\n`
  const signedHeaders = 'host'

  const canonicalRequest = [
    method,
    urlPath,
    `X-Amz-Algorithm=${algorithm}&X-Amz-Credential=${encodeURIComponent(`${accessKeyId}/${credentialScope}`)}&X-Amz-Date=${amzDate}&X-Amz-Expires=${expirationSeconds}&X-Amz-SignedHeaders=${signedHeaders}`,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n')

  const stringToSign = [
    algorithm,
    amzDate,
    credentialScope,
    sha256(canonicalRequest),
  ].join('\n')

  const signingKey = getSignatureKey(secretAccessKey, dateStamp, region, service)
  const signature = hmac(signingKey, stringToSign).toString('hex')

  return `${url.origin}${urlPath}?X-Amz-Algorithm=${algorithm}&X-Amz-Credential=${encodeURIComponent(`${accessKeyId}/${credentialScope}`)}&X-Amz-Date=${amzDate}&X-Amz-Expires=${expirationSeconds}&X-Amz-SignedHeaders=${signedHeaders}&X-Amz-Signature=${signature}`
}

/* ------------------------------------------------------------------ */
/* Local disk (development only)                                      */
/* ------------------------------------------------------------------ */

export class LocalDiskStorage {
  async upload(orderId, file) {
    if (file.size > MAX_FILE_SIZE) {
      throw new Error('Ukuran file maksimal 5 MB.')
    }
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      throw new Error('Tipe file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.')
    }
    if (file.size === 0) {
      throw new Error('File kosong tidak dapat diterima.')
    }

    const dir = path.join(UPLOAD_DIR, orderId)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }

    const ext = path.extname(file.originalname)
    const fileName = `${uuidv4()}${ext}`
    const filePath = path.join(dir, fileName)

    fs.writeFileSync(filePath, file.buffer)

    return {
      fileName: file.originalname,
      contentType: file.mimetype,
      sizeBytes: file.size,
      storagePath: filePath,
      publicUrl: `file://${filePath}`,
    }
  }

  getUrl(storagePath) {
    return `file://${storagePath}`
  }

  async delete(storagePath) {
    if (fs.existsSync(storagePath)) {
      fs.unlinkSync(storagePath)
    }
  }
}

/* ------------------------------------------------------------------ */
/* Cloudflare R2 / S3-compatible (production)                         */
/* ------------------------------------------------------------------ */

export class R2Storage {
  constructor() {
    this.endpoint = process.env.R2_ENDPOINT_URL || ''
    this.bucket = process.env.R2_BUCKET_NAME || ''
    this.accessKeyId = process.env.R2_ACCESS_KEY_ID || ''
    this.secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || ''
    this.region = process.env.R2_REGION || 'auto'
    this.publicUrl = process.env.R2_PUBLIC_URL || undefined

    if (!this.endpoint || !this.bucket || !this.accessKeyId || !this.secretAccessKey) {
      throw new Error(
        'R2_STORAGE: R2_ENDPOINT_URL, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, dan R2_SECRET_ACCESS_KEY wajib diisi untuk production.',
      )
    }
  }

  objectKey(orderId, fileName) {
    const safeName = fileName.replace(/[\\/\0]/g, '_').slice(0, 200)
    return `payment-proofs/${orderId}/${safeName}`
  }

  async upload(orderId, file) {
    if (file.size > MAX_FILE_SIZE) {
      throw new Error('Ukuran file maksimal 5 MB.')
    }
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      throw new Error('Tipe file tidak didukung. Gunakan JPG, PNG, WEBP, atau PDF.')
    }
    if (file.size === 0) {
      throw new Error('File kosong tidak dapat diterima.')
    }

    const key = this.objectKey(orderId, file.originalname)
    const url = `${this.endpoint}/${this.bucket}/${encodeURIComponent(key)}`

    const sigHeaders = signV4(
      'PUT',
      url,
      this.region,
      this.accessKeyId,
      this.secretAccessKey,
      {},
      file.buffer,
    )

    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        ...sigHeaders,
        'Content-Type': file.mimetype,
        'Content-Length': String(file.size),
      },
      body: file.buffer,
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => '')
      throw new Error(`R2 upload gagal (HTTP ${response.status}): ${errorText}`)
    }

    return {
      fileName: file.originalname,
      contentType: file.mimetype,
      sizeBytes: file.size,
      storagePath: key,
      publicUrl: this.publicUrl ? `${this.publicUrl}/${encodeURIComponent(key)}` : undefined,
    }
  }

  getUrl(storagePath) {
    if (this.publicUrl) {
      return `${this.publicUrl}/${encodeURIComponent(storagePath)}`
    }
    return `${this.endpoint}/${this.bucket}/${encodeURIComponent(storagePath)}`
  }

  generatePresignedGetUrl(objectKey, expirationSeconds = 3600) {
    return generatePresignedUrl(
      'GET',
      this.endpoint,
      this.region,
      this.bucket,
      objectKey,
      this.accessKeyId,
      this.secretAccessKey,
      expirationSeconds,
    )
  }

  async delete(storagePath) {
    const url = `${this.endpoint}/${this.bucket}/${encodeURIComponent(storagePath)}`
    const sigHeaders = signV4(
      'DELETE',
      url,
      this.region,
      this.accessKeyId,
      this.secretAccessKey,
      {},
      null,
    )
    const response = await fetch(url, {
      method: 'DELETE',
      headers: sigHeaders,
    })
    if (!response.ok) {
      console.error(`R2 delete gagal (HTTP ${response.status}) untuk ${storagePath}`)
    }
  }
}

/* ------------------------------------------------------------------ */
/* Factory                                                            */
/* ------------------------------------------------------------------ */

export function createStorageAdapter() {
  const configuredProvider = process.env.STORAGE_PROVIDER?.toLowerCase()
  if (process.env.NODE_ENV === 'production' && configuredProvider !== 'r2') {
    throw new Error('STORAGE_PROVIDER=r2 wajib digunakan di production; disk lokal hanya untuk development.')
  }
  const provider = configuredProvider || 'local'
  if (provider === 'r2') {
    return new R2Storage()
  }
  return new LocalDiskStorage()
}

export { MAX_FILE_SIZE, ALLOWED_TYPES }

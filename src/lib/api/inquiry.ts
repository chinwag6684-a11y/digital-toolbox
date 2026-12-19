import { API_BASE, safeFetch } from './client'

export interface InquiryPayload {
  product_id?: string | null
  plan_id?: string | null
  contact_name: string
  business_name?: string | null
  email: string
  phone?: string | null
  message: string
  website?: string
}

export interface InquiryResult {
  reference_code: string | null
  status: string
  deduplicated?: boolean
}

export class InquiryApiError extends Error {
  code?: string
  status?: number
  fields?: Record<string, string[]>

  constructor(message: string, options?: { code?: string; status?: number; fields?: Record<string, string[]> }) {
    super(message)
    this.name = 'InquiryApiError'
    this.code = options?.code
    this.status = options?.status
    this.fields = options?.fields
  }
}

async function parseError(response: Response): Promise<InquiryApiError> {
  const body = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; fields?: Record<string, string[]> } }
    | null
  const apiError = body?.error
  return new InquiryApiError(apiError?.message ?? 'Permintaan belum bisa disimpan. Coba lagi sebentar lagi.', {
    code: apiError?.code,
    status: response.status,
    fields: apiError?.fields,
  })
}

/**
 * Mengirim inquiry publik.
 * - Bila Supabase dikonfigurasi: Edge Function `create-inquiry` (kontrak final).
 * - Selain itu (development lokal): endpoint demo MSW `POST /api/v1/inquiries`
 *   dengan kontrak respons yang sama ( lihat src/mocks/handlers/inquiries.ts ).
 */
export async function submitInquiry(payload: InquiryPayload): Promise<InquiryResult> {
  const response = await safeFetch(`${API_BASE}/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw await parseError(response)
  const body = (await response.json()) as { data: InquiryResult }
  return body.data
}

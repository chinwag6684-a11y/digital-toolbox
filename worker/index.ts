import { apiError, json } from './lib/http'

async function route(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const pathname = url.pathname.replace(/\/+$/, '') || '/'

  if (!pathname.startsWith('/api/')) {
    return json({ error: 'Not found' }, 404)
  }

  // API produksi disajikan oleh backend Express/MySQL, bukan Cloudflare Worker + D1.
  // Semua rute /api/v1/* sengaja ditolak di sini. Frontend harus menyetel
  // VITE_API_BASE_URL ke host Express/MySQL yang benar-benar dapat dijangkau.
  if (pathname.startsWith('/api/v1')) {
    return apiError(
      503,
      'BACKEND_NOT_CONFIGURED',
      'API route ini tidak disajikan oleh Cloudflare Worker. Backend produksi adalah Express/MySQL. Setel VITE_API_BASE_URL ke host Express/MySQL dan hindari penggunaan D1.',
    )
  }

  return json({ error: 'Endpoint API tidak ditemukan.' }, 404)
}

export default {
  async fetch(request: Request): Promise<Response> {
    try {
      return await route(request)
    } catch (error) {
      console.error('[digitalbox-api] unhandled error', error)
      return apiError(500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server. Coba lagi sebentar lagi.')
    }
  },
} satisfies ExportedHandler<Env>

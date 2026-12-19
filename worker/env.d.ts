// Binding Cloudflare untuk DigitalBox (D-29 digantikan D1 + Worker + Workers AI).
// `DB` wajib untuk order/inquiry/admin. `AI` opsional; tanpa binding AI,
// endpoint chat memakai jawaban deterministik dari katalog.
interface Env {
  DB: D1Database
  AI?: Ai
  ADMIN_PASSWORD?: string
  ADMIN_EMAIL?: string
  SESSION_SECRET?: string
  WHATSAPP_NUMBER?: string
}

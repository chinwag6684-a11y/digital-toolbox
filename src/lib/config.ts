/** Konfigurasi publik situs yang aman dibundel ke frontend (bukan secret). */
export const WHATSAPP_NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER || '6281234567890').replace(/\D/g, '')

export const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/+$/, '')

/** Tautan WhatsApp dengan pesan opsional yang sudah di-encode. */
export function whatsappLink(message?: string): string {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`
  return message ? `${base}?text=${encodeURIComponent(message)}` : base
}

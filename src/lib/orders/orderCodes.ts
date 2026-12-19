/**
 * Format nomor order DigitalBox (D-35):
 * `DBX-<KODE-KATEGORI>-<urut>` — urutan per kategori, mis. `DBX-EBK-0001`.
 *
 * Kode kategori adalah pemetaan tetap agar nomor order mudah dikenali tanpa
 * membuka database. Nomor urut dipakai server (RPC `next_order_code`) dan
 * ditiru store demo MSW; klien tidak pernah membuat nomor order sendiri.
 */
export const CATEGORY_ORDER_CODES: Record<string, string> = {
  ebook: 'EBK',
  'undangan-desain': 'UND',
  website: 'WEB',
  aplikasi: 'APP',
  'ai-tools-automation': 'AIA',
  'dokumen-legalitas': 'DOK',
  'identitas-mockup': 'DSN',
  'konten-medsos': 'KON',
  'presentasi-slide': 'PPT',
  'analisis-strategi': 'ANS',
  'kebutuhan-usaha': 'UMK',
}

export const ORDER_CODE_PATTERN = /^DBX-[A-Z]{2,4}-[0-9]{4,6}$/

/** Kode kategori untuk nomor order; kategori tak dikenal memakai `GEN`. */
export function getCategoryOrderCode(category: string | null | undefined): string {
  if (!category) return 'GEN'
  return CATEGORY_ORDER_CODES[category] ?? 'GEN'
}

/** Nomor order siap tampil. Nomor urut minimal 4 digit, mis. `DBX-EBK-0007`. */
export function formatOrderCode(category: string | null | undefined, sequence: number): string {
  const safe = Number.isFinite(sequence) && sequence > 0 ? Math.floor(sequence) : 1
  return `DBX-${getCategoryOrderCode(category)}-${String(safe).padStart(4, '0')}`
}

/** Ambil kode kategori dari nomor order; null bila format tidak dikenal. */
export function parseOrderCodeCategory(orderCode: string): string | null {
  const match = /^DBX-([A-Z]{2,4})-[0-9]{4,6}$/.exec(orderCode.trim().toUpperCase())
  if (!match) return null
  const entry = Object.entries(CATEGORY_ORDER_CODES).find(([, code]) => code === match[1])
  return entry?.[0] ?? null
}

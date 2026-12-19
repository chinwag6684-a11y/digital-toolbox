import {
  PRODUCTS,
  formatRupiah,
  getCategoryLabel,
  getProductPriceLabel,
  type ProductCategory,
} from '../../src/data/products'
import { buildCatalogSummary } from './catalog'
import { apiError, json, nowIso, readJson, validationError } from './http'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const MAX_MESSAGES = 8
const MAX_CONTENT_CHARS = 1200
const AI_MODEL = '@cf/meta/llama-3.1-8b-instruct'

function adminWhatsApp(env: Env): string {
  return (env.WHATSAPP_NUMBER || '6281234567890').replace(/\D/g, '') || '6281234567890'
}

function systemPrompt(env: Env): string {
  return [
    'Kamu adalah asisten virtual situs DigitalBox (layanan digital dan otomasi bisnis untuk UMKM di Indonesia).',
    'Jawab dengan bahasa Indonesia yang ramah, jelas, dan ringkas (maksimal sekitar 120 kata).',
    'Gunakan HANYA informasi dari ringkasan katalog dan aturan di bawah. Jangan mengarang harga, diskon, fitur, atau janji.',
    'Jika informasi tidak tersedia, katakan belum ada datanya dan arahkan ke admin.',
    '',
    'ATURAN PENTING:',
    '- Kamu tidak dapat melihat, membuat, mengubah, atau memverifikasi pesanan/pembayaran. Jangan pernah mengaku sudah melakukan itu.',
    '- Pelanggan tidak perlu membuat akun. Pesanan tamu dilacak memakai kode order + token akses di halaman "Lacak Pesanan".',
    '- Pembayaran manual penuh melalui DANA, OVO, atau QRIS. Pelanggan upload bukti di halaman pesanan; admin memeriksa manual (tidak instan). Ongkir dicetak terpisah jika berlaku.',
    '- Jangan menjanjikan email/WhatsApp otomatis. Simpan kode order dan token akses, dan cek halaman pesanan.',
    `- Untuk bantuan manusia, arahkan ke WhatsApp admin: https://wa.me/${adminWhatsApp(env)}`,
    `- Waktu sekarang: ${nowIso()}`,
    '',
    'RINGKASAN KATALOG:',
    buildCatalogSummary(),
  ].join('\n')
}

function parseMessages(body: Record<string, unknown>): ChatMessage[] | null {
  const raw = body.messages
  if (!Array.isArray(raw)) return null
  const cleaned: ChatMessage[] = []
  for (const item of raw.slice(-MAX_MESSAGES)) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const role = record.role === 'assistant' ? 'assistant' : record.role === 'user' ? 'user' : null
    const content = typeof record.content === 'string' ? record.content.trim().slice(0, MAX_CONTENT_CHARS) : ''
    if (!role || !content) continue
    cleaned.push({ role, content })
  }
  return cleaned.length > 0 ? cleaned : null
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s@./-]/g, ' ').replace(/\s+/g, ' ').trim()
}

function waLine(env: Env): string {
  return `WhatsApp admin: https://wa.me/${adminWhatsApp(env)}`
}

function findMentionedProducts(message: string) {
  const text = normalize(message)
  const tokens = text.split(' ').filter((token) => token.length >= 3)
  if (tokens.length === 0) return []
  return PRODUCTS.filter((product) => product.isActive !== false).filter((product) => {
    const name = normalize(product.name)
    const category = normalize(getCategoryLabel(product.category as ProductCategory))
    if (text.includes(name)) return true
    if (name.split(' ').some((word) => word.length >= 4 && text.includes(word))) return true
    if (category && text.includes(category)) return true
    return false
  })
}

function productLine(product: (typeof PRODUCTS)[number]): string {
  const price = product.price > 0 ? formatRupiah(product.price) : getProductPriceLabel(product)
  return `• ${product.name} (${getCategoryLabel(product.category as ProductCategory)}) — ${price}. ${product.shortDescription}`
}

/** Jawaban deterministik saat binding Workers AI belum aktif atau gagal. */
function fallbackReply(env: Env, message: string): string {
  const text = normalize(message)

  if (/(^|\s)(halo|hai|hi|hello|pagi|siang|sore|malam|assalamualaikum)(\s|$)/.test(text) && text.length < 40) {
    return `Halo! Saya asisten DigitalBox. Kamu bisa bertanya tentang produk, harga, cara pesan, pembayaran manual, atau cara melacak pesanan. Untuk bantuan langsung, ${waLine(env)}.`
  }

  if (/(lacak|tracking|status pesan|cek pesan|kode order|token)/.test(text)) {
    return `Untuk melacak pesanan, buka halaman "Lacak Pesanan" lalu masukkan kode order (contoh DBX-EBK-0001) dan token akses yang tampil setelah pesanan dibuat. Simpan token itu baik-baik karena token hanya diberikan sekali. Jika token hilang, hubungi admin: ${waLine(env)}.`
  }

  if (/(bayar|pembayaran|transfer|dana|ovo|qris|rekening|bukti|invoice)/.test(text)) {
    return `Pembayaran bersifat manual penuh melalui DANA, OVO, atau QRIS. Instruksi (nama, nomor/detail, dan langkah) tampil saat checkout dan di halaman pesanan. Setelah transfer, unggah bukti (JPG/PNG/WebP/PDF, maks. 5 MB) di halaman Lacak Pesanan. Admin memeriksa bukti secara manual; status berubah setelah diverifikasi. ${waLine(env)}`
  }

  if (/(cara pesan| Cara order|^order|pemesanan|pesan produk|beli|checkout|formulir)/.test(` ${text} `)) {
    return `Cara memesan: 1) buka halaman produk dan klik tombol pesan; 2) isi formulir kebutuhan, nama, email, dan WhatsApp; 3) pilih paket dan metode pembayaran (DANA/OVO/QRIS); 4) kirim pesanan dan simpan kode order + token akses; 5) lakukan pembayaran manual lalu unggah bukti di halaman pesanan. Tidak perlu membuat akun. ${waLine(env)}`
  }

  if (/(ongkir|pengiriman|kirim|alamat|cetak|ekspedisi|kurir)/.test(text)) {
    return `Untuk produk cetak atau pengiriman fisik, ongkir dihitung terpisah setelah admin memeriksa alamat/tujuan. Tagihan dan bukti pembayaran ongkir dikelola terpisah dari pembayaran produk di halaman pesanan. ${waLine(env)}`
  }

  if (/(ebook|e-book|unduh|download|file|akses)/.test(text)) {
    const ebooks = PRODUCTS.filter((p) => p.category === 'ebook' && p.isActive !== false).slice(0, 4)
    const lines = ebooks.map(productLine).join('\n')
    return `Produk ebook berupa file digital. Akses/tautan pengiriman diberikan setelah pembayaran diverifikasi admin. Daftar ebook:\n${lines || '• Lihat katalog ebook di situs.'}\n${waLine(env)}`
  }

  if (/(harga|biaya|tarif|berapa|murah|paket|konsultasi)/.test(text)) {
    const mentioned = findMentionedProducts(message).slice(0, 5)
    if (mentioned.length > 0) {
      return `Berikut harga dari katalog (harga final dihitung server saat checkout):\n${mentioned.map(productLine).join('\n')}\nUntuk kebutuhan khusus atau penawaran, hubungi admin: ${waLine(env)}.`
    }
    return `Harga tiap produk tercantum di halaman katalog/produk. Produk dengan label "Konsultasi" perlu diskusi kebutuhan dulu. Sebutkan nama produk atau kategori yang diminati agar saya bantu cek. ${waLine(env)}`
  }

  if (/(admin|whatsapp|wa|kontak|hubungi|manusia|cs|bantuan)/.test(text)) {
    return `Kamu bisa menghubungi admin DigitalBox langsung lewat WhatsApp: https://wa.me/${adminWhatsApp(env)}. Sebutkan kode order jika pertanyaannya tentang pesanan tertentu.`
  }

  if (/(kategori|layanan|jual|produk apa|ada apa|katalog)/.test(text)) {
    const groups = new Map<string, number>()
    for (const product of PRODUCTS) {
      if (product.isActive === false) continue
      const label = getCategoryLabel(product.category as ProductCategory)
      groups.set(label, (groups.get(label) ?? 0) + 1)
    }
    const list = Array.from(groups.entries())
      .map(([label, count]) => `• ${label} (${count} produk)`)
      .join('\n')
    const mentioned = findMentionedProducts(message).slice(0, 4)
    return `${mentioned.length > 0 ? `Produk yang cocok:\n${mentioned.map(productLine).join('\n')}\n\n` : ''}Kategori di DigitalBox:\n${list}\nSebutkan nama produknya kalau ingin tahu harga atau cara pesannya. ${waLine(env)}`
  }

  return `Saya belum menemukan jawaban pasti untuk pertanyaan itu dari katalog. Coba tanyakan nama produk, kategori, harga, cara pesan, pembayaran, atau lacak pesanan. Untuk kepastian dari admin, hubungi ${waLine(env)}.`
}

async function runWorkersAi(env: Env, messages: ChatMessage[]): Promise<string | null> {
  if (!env.AI) return null
  try {
    const ai = env.AI as unknown as {
      run: (model: string, input: Record<string, unknown>) => Promise<unknown>
    }
    const result = await ai.run(AI_MODEL, {
      messages: [{ role: 'system', content: systemPrompt(env) }, ...messages],
      max_tokens: 400,
      temperature: 0.3,
    })
    if (typeof result === 'string') return result.trim() || null
    if (result && typeof result === 'object') {
      const record = result as Record<string, unknown>
      const response = record.response
      if (typeof response === 'string') return response.trim() || null
      if (response && typeof response === 'object') {
        const maybe = (response as Record<string, unknown>).response
        if (typeof maybe === 'string') return maybe.trim() || null
      }
    }
    return null
  } catch {
    return null
  }
}

/** POST /api/v1/chat — tanya jawab publik; TIDAK pernah mengubah order/pembayaran. */
export async function handleChat(env: Env, request: Request): Promise<Response> {
  const body = (await readJson(request)) ?? {}
  const messages = parseMessages(body)
  if (!messages) {
    return validationError({ messages: ['Pesan chat tidak valid atau kosong.'] })
  }
  const last = messages[messages.length - 1]
  if (last.role !== 'user') {
    return validationError({ messages: ['Pesan terakhir harus berasal dari pengunjung.'] })
  }
  if (messages.length > MAX_MESSAGES) {
    return apiError(400, 'VALIDATION_ERROR', 'Riwayat chat terlalu panjang.')
  }

  const aiReply = await runWorkersAi(env, messages)
  if (aiReply) {
    return json({ data: { reply: aiReply, source: 'ai' } })
  }
  return json({ data: { reply: fallbackReply(env, last.content), source: 'fallback' } })
}

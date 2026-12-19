import { type ProductCategory } from '../data/products'

const CATEGORY_COLORS: Record<string, string> = {
  ebook: '#087F6A',
  undangan_desain: '#F47C48',
  website: '#087F6A',
  aplikasi: '#087F6A',
  ai_applications: '#FFB547',
  prompt_ai_tools: '#F47C48',
  konten_medsos: '#FFB547',
  presentasi_slide: '#087F6A',
  dokumen_legalitas: '#F47C48',
  identitas_mockup: '#087F6A',
  ai_automation: '#FFB547',
  analisis_strategi: '#087F6A',
  google_bisnis_maps: '#F47C48',
  umkm_support: '#087F6A',
}

const CATEGORY_ICONS: Record<string, string> = {
  ebook: '📖',
  undangan_desain: '💌',
  website: '🌐',
  aplikasi: '📱',
  ai_applications: '🤖',
  prompt_ai_tools: '✨',
  konten_medsos: '📱',
  presentasi_slide: '📊',
  dokumen_legalitas: '📄',
  identitas_mockup: '🎨',
  ai_automation: '⚡',
  analisis_strategi: '📈',
  google_bisnis_maps: '📍',
  umkm_support: '🏪',
}

export function productImagePlaceholder(category: ProductCategory): string {
  const color = CATEGORY_COLORS[category] ?? '#087F6A'
  const icon = CATEGORY_ICONS[category] ?? '📦'
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="${color}" rx="12"/>
      <text x="200" y="160" font-family="system-ui, -apple-system, sans-serif" font-size="72" fill="rgba(255,255,255,0.9)" text-anchor="middle" dominant-baseline="middle">${icon}</text>
      <text x="200" y="240" font-family="system-ui, -apple-system, sans-serif" font-size="16" fill="rgba(255,255,255,0.7)" text-anchor="middle">${category.replace(/_/g, ' ')}</text>
    </svg>
  `
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/** Mockup preview via Dicebear avatars — setiap produk mendapat visual unik per kategori. */
export function productMockupImage(category: ProductCategory, seed: string): string {
  const style = 'avataaars'
  const bgColor = CATEGORY_COLORS[category] ?? '#087F6A'
  return `https://api.dicebear.com/7.x/${style}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${bgColor}&radius=50%25&margin=20`
}

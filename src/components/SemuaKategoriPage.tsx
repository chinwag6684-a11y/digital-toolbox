import { Link } from 'react-router-dom'
import { useCatalogCategories } from '../lib/catalog/hooks'
import { getCategoryLabel } from '../data/products'
import './SemuaKategoriPage.css'

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  ebook: 'Ebook, template, dan panduan digital untuk belajar dan mengembangkan usaha.',
  undangan_desain: 'Undangan pernikahan, acara, dan desain grafis kustom.',
  website: 'Website profil, landing page, e-commerce, dan aplikasi web.',
  aplikasi: 'Aplikasi bisnis untuk retail, kuliner, layanan, dan kantor.',
  ai_applications: 'Aplikasi berbasis AI untuk produktivitas dan otomatisasi bisnis.',
  prompt_ai_tools: 'Prompt siap pakai dan pembuatan Custom GPT/AI agent.',
  konten_medsos: 'Kalender konten, desain feed, dan video untuk media sosial.',
  presentasi_slide: 'Pitch deck, company profile, dan presentasi bisnis.',
  dokumen_legalitas: 'Proposal, SOP, kontrak, dan dokumen administrasi perusahaan.',
  identitas_mockup: 'Logo, brand identity, kemasan, dan mockup produk.',
  ai_automation: 'Otomasi workflow, sinkronisasi data, dan bot notifikasi.',
  analisis_strategi: 'Analisis SWOT, riset pasar, dan strategi bisnis.',
  google_bisnis_maps: 'Optimasi Google Bisnis Profile dan kehadiran di Google Maps.',
  umkm_support: 'Dukungan branding, administrasi, dan legalitas untuk UMKM.',
}

export function SemuaKategoriPage() {
  const categoriesQuery = useCatalogCategories()
  const categories = categoriesQuery.data ?? []

  return (
    <section className="semua-kategori-page" aria-label="Halaman Semua Kategori">
      <div className="container">
        <nav className="semua-kategori-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="breadcrumb-link">Beranda</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">Semua Kategori</span>
        </nav>

        <h1 className="semua-kategori-title">Semua Kategori Produk</h1>
        <p className="semua-kategori-subtitle">
          Jelajahi semua kategori layanan dan produk digital yang tersedia.
          Pilih kategori untuk melihat produk dalamnya.
        </p>

        <div className="semua-kategori-grid" role="list" aria-label="Daftar kategori">
          {categories.map((cat) => (
            <article
              key={cat.id}
              className="semua-kategori-card"
              role="listitem"
            >
              <Link to={`/kategori/${cat.id}`} className="semua-kategori-card-link">
                <div className="semua-kategori-icon" aria-hidden="true">{cat.icon}</div>
                <div className="semua-kategori-content">
                  <h3 className="semua-kategori-name">{cat.name}</h3>
                  <p className="semua-kategori-desc">
                    {CATEGORY_DESCRIPTIONS[cat.id] ?? getCategoryLabel(cat.id as any)}
                  </p>
                  {cat.id !== 'all' && (
                    <span className="semua-kategori-count">Tersedia</span>
                  )}
                </div>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

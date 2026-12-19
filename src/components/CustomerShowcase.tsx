import { useState } from 'react'
import { ProductImage } from './ProductImage'
import './CustomerShowcase.css'

interface ShowcaseItem {
  id: string
  title: string
  category: string
  client: string
  image: string
  description: string
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 's1',
    title: 'Branding Warung Makan',
    category: 'Identitas & Mockup',
    client: 'Warung Bu Sari',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=WBS&backgroundColor=%23087F6A',
    description: 'Logo, kartu nama, dan signage.',
  },
  {
    id: 's2',
    title: 'Website Profil Perusahaan',
    category: 'Website & Aplikasi',
    client: 'CV Teknindo',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=CT&backgroundColor=%23FFB547',
    description: 'Website company profile 5 halaman.',
  },
  {
    id: 's3',
    title: 'Undangan Pernikahan Digital',
    category: 'Undangan & Desain',
    client: 'Andi & Rina',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AR&backgroundColor=%23F47C48',
    description: 'Undangan digital dengan RSVP.',
  },
  {
    id: 's4',
    title: 'Ebook Panduan UMKM',
    category: 'Ebook & Template',
    client: 'Koperasi Sejahtera',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=KS&backgroundColor=%23087F6A',
    description: 'Ebook panduan digital marketing.',
  },
  {
    id: 's5',
    title: 'Konten Media Sosial 30 Hari',
    category: 'Konten Media Sosial',
    client: 'Skincare Glow',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=SG&backgroundColor=%23FFB547',
    description: 'Kalender konten dan desain feed.',
  },
  {
    id: 's6',
    title: 'Google Bisnis Profile',
    category: 'Support Bisnis & UMKM',
    client: 'Bengkel Jaya',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=BJ&backgroundColor=%23F47C48',
    description: 'Optimasi kehadiran di Google Maps.',
  },
]

export function CustomerShowcase() {
  const [currentIndex, setCurrentIndex] = useState(0)
  const visibleCount = 3
  const maxIndex = Math.max(0, SHOWCASE_ITEMS.length - visibleCount)
  const visible = SHOWCASE_ITEMS.slice(currentIndex, currentIndex + visibleCount)

  return (
    <section className="customer-showcase" aria-label="Galeri Hasil Pekerjaan Pelanggan">
      <div className="container">
        <div className="showcase-header">
          <h2 className="showcase-title">Hasil Pekerjaan Kami</h2>
          <p className="showcase-subtitle">
            Beberapa hasil produksi dan desain untuk pelanggan.
          </p>
        </div>

        <div className="showcase-carousel" role="region" aria-label="Galeri hasil pekerjaan">
          <button
            type="button"
            className={`showcase-btn showcase-prev${currentIndex === 0 ? ' disabled' : ''}`}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
            aria-label="Sebelumnya"
          >
            <span aria-hidden="true">‹</span>
          </button>

          <div className="showcase-track">
            {visible.map((item) => (
              <article key={item.id} className="showcase-card" role="listitem">
                <div className="showcase-image">
                  <ProductImage
                    category={'all' as any}
                    image={item.image}
                    alt={item.title}
                    className="showcase-image-img"
                  />
                  <span className="showcase-category">{item.category}</span>
                </div>
                <div className="showcase-content">
                  <h3 className="showcase-title-item">{item.title}</h3>
                  <p className="showcase-client">Klien: {item.client}</p>
                  <p className="showcase-desc">{item.description}</p>
                </div>
              </article>
            ))}
          </div>

          <button
            type="button"
            className={`showcase-btn showcase-next${currentIndex >= maxIndex ? ' disabled' : ''}`}
            onClick={() => setCurrentIndex((i) => Math.min(maxIndex, i + 1))}
            disabled={currentIndex >= maxIndex}
            aria-label="Berikutnya"
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>
    </section>
  )
}

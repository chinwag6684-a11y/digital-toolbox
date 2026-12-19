import { useState } from 'react'
import './Testimonials.css'

interface Testimonial {
  id: string
  name: string
  business: string
  category: string
  rating: number
  status: 'Sangat Puas' | 'Puas'
  text: string
  date: string
}

const TESTIMONIALS: Testimonial[] = [
  {
    id: 't1',
    name: 'Andi Pratama',
    business: 'Toko Buku Andi - Website',
    category: 'Website',
    rating: 5,
    status: 'Sangat Puas',
    text: 'Website profil yang profesional dan cepat selesai.',
    date: '15 Des 2026',
  },
  {
    id: 't2',
    name: 'Siti Rahayu',
    business: 'Kafe Siti - Branding',
    category: 'Identitas & Mockup',
    rating: 5,
    status: 'Sangat Puas',
    text: 'Logo dan branding yang sangat bagus dan mudah dikenali.',
    date: '10 Des 2026',
  },
  {
    id: 't3',
    name: 'Budi Santoso',
    business: 'CV Budi Teknik - Dokumen',
    category: 'Dokumen & Legalitas',
    rating: 4,
    status: 'Puas',
    text: 'Proposal bisnis yang membantu presentasi investor.',
    date: '5 Des 2026',
  },
  {
    id: 't4',
    name: 'Lina Marlina',
    business: 'Lina Wedding - Undangan',
    category: 'Undangan & Desain',
    rating: 5,
    status: 'Sangat Puas',
    text: 'Undangan pernikahan digital yang indah dan elegan.',
    date: '28 Nov 2026',
  },
  {
    id: 't5',
    name: 'Rizal Firmansyah',
    business: 'Rizal Toko - Google Bisnis',
    category: 'Support Bisnis & UMKM',
    rating: 5,
    status: 'Sangat Puas',
    text: 'Toko mudah ditemukan di Google Maps setelah daftar.',
    date: '20 Nov 2026',
  },
  {
    id: 't6',
    name: 'Maya Sari',
    business: 'Maya Kosmetik - Konten',
    category: 'Konten Media Sosial',
    rating: 4,
    status: 'Puas',
    text: 'Konten media sosial yang konsisten dan menarik.',
    date: '12 Nov 2026',
  },
]

export function TestimonialsSection() {
  const [currentIndex, setCurrentIndex] = useState(0)
  const visibleCount = 3
  const maxIndex = Math.max(0, TESTIMONIALS.length - visibleCount)

  const visible = TESTIMONIALS.slice(currentIndex, currentIndex + visibleCount)

  const stars = (rating: number) =>
    Array.from({ length: 5 }, (_, i) => i < rating)

  return (
    <section className="testimonials-section" aria-label="Testimoni Pelanggan">
      <div className="container">
        <div className="testimonials-header">
          <h2 className="testimonials-title">Apa Kata Pelanggan Kami?</h2>
          <p className="testimonials-subtitle">
            Testimoni dari pelanggan DigitalBox.
          </p>
        </div>

        <div className="testimonials-carousel" role="region" aria-label="Slide testimoni">
          <button
            type="button"
            className={`carousel-btn carousel-prev${currentIndex === 0 ? ' disabled' : ''}`}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
            aria-label="Testimoni sebelumnya"
          >
            <span aria-hidden="true">‹</span>
          </button>

          <div className="testimonials-track">
            {visible.map((t) => (
              <article key={t.id} className="testimonial-card">
                <div className="testimonial-header">
                  <div className="testimonial-name">{t.name}</div>
                  <div className="testimonial-rating">
                    {stars(t.rating).map((_, i) => (
                      <span
                        key={i}
                        className="star filled"
                        aria-hidden="true"
                      >
                        ★
                      </span>
                    ))}
                    {stars(5 - t.rating).map((_, i) => (
                      <span
                        key={`empty-${i}`}
                        className="star empty"
                        aria-hidden="true"
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <span className="testimonial-status">{t.status}</span>
                </div>
                <p className="testimonial-text">"{t.text}"</p>
                <div className="testimonial-meta">
                  <span className="testimonial-business">{t.business}</span>
                  <span className="testimonial-category">{t.category}</span>
                  <span className="testimonial-date">{t.date}</span>
                </div>
              </article>
            ))}
          </div>

          <button
            type="button"
            className={`carousel-btn carousel-next${currentIndex >= maxIndex ? ' disabled' : ''}`}
            onClick={() => setCurrentIndex((i) => Math.min(maxIndex, i + 1))}
            disabled={currentIndex >= maxIndex}
            aria-label="Testimoni berikutnya"
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>
    </section>
  )
}

import { Link } from 'react-router-dom'
import './PaketPage.css'

const PAKETS = [
  {
    id: 'paket-branding-umkm',
    name: 'Paket Branding Usaha UMKM',
    category: 'Identitas & Mockup',
    image: '🎨',
    desc: 'Logo, warna, font, kartu nama, kop surat, dan panduan brand untuk usaha baru.',
    price: 'Mulai Rp750.000',
    plans: 3,
    estimate: '7–10 hari kerja',
    features: ['Logo & brand identity', 'Kartu nama', 'Kop surat', 'Panduan brand'],
  },
  {
    id: 'paket-website-starter',
    name: 'Paket Website Starter',
    category: 'Website & Aplikasi',
    image: '🌐',
    desc: 'Website profil perusahaan 5 halaman dengan form kontak, galeri, dan SEO dasar.',
    price: 'Mulai Rp1.500.000',
    plans: 3,
    estimate: '10–14 hari kerja',
    features: '5 halaman, Form kontak, SEO dasar, Responsif',
  },
  {
    id: 'paket-undangan-digital',
    name: 'Paket Undangan Digital',
    category: 'Undangan & Desain',
    image: '💌',
    desc: 'Undangan pernikahan/acara digital dengan desain kustom, RSVP, dan galeri foto.',
    price: 'Mulai Rp350.000',
    plans: 2,
    estimate: '3–5 hari kerja',
    features: 'Desain kustom, RSVP, Galeri, Musik latar',
  },
  {
    id: 'paket-konten-medsos',
    name: 'Paket Konten Media Sosial',
    category: 'Konten Media Sosial',
    image: '📱',
    desc: 'Kalender konten 30 hari, desain feed, dan caption untuk Instagram/TikTok.',
    price: 'Mulai Rp600.000',
    plans: 2,
    estimate: '5–7 hari kerja',
    features: '30 desain, Caption, Hashtag, Jadwal posting',
  },
  {
    id: 'paket-google-bisnis',
    name: 'Paket Google Bisnis & Maps',
    category: 'Support Bisnis & UMKM',
    image: '📍',
    desc: 'Pendaftaran dan optimasi Google Bisnis Profile agar usaha ditemukan di Google Maps.',
    price: 'Mulai Rp400.000',
    plans: 2,
    estimate: '3–5 hari kerja',
    features: 'Pendaftaran GBP, Optimasi, Foto, Ulasan',
  },
  {
    id: 'paket-dokumen-bisnis',
    name: 'Paket Dokumen & Administrasi',
    category: 'Dokumen & Legalitas',
    image: '📄',
    desc: 'Proposal bisnis, SOP, dan dokumen perusahaan yang siap pakai.',
    price: 'Mulai Rp500.000',
    plans: 2,
    estimate: '3–5 hari kerja',
    features: 'Proposal, SOP, Company Profile, Kontrak',
  },
]

export function PaketPage() {
  return (
    <section className="paket-page" aria-label="Halaman Paket">
      <div className="container">
        <nav className="paket-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="breadcrumb-link">Beranda</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">Paket</span>
        </nav>

        <h1 className="paket-title">Paket &amp; Bundling Produk</h1>
        <p className="paket-subtitle">
          Hemat lebih banyak dengan paket gabungan yang mencakup beberapa produk
          sekaligus dalam satu pesanan. Cocok untuk usaha yang butuh identitas
          lengkap dari nol.
        </p>

        <div className="paket-grid" role="list" aria-label="Daftar paket">
          {PAKETS.map((p) => (
            <article key={p.id} className="paket-card" role="listitem">
              <div className="paket-image">
                <span className="paket-emoji" aria-hidden="true">{p.image}</span>
                <span className="paket-tag">Paket</span>
              </div>
              <div className="paket-content">
                <span className="paket-category">{p.category}</span>
                <h3 className="paket-title">{p.name}</h3>
                <p className="paket-desc">{p.desc}</p>
                <ul className="paket-features">
                  {Array.isArray(p.features) ? p.features.map((f, i) => (
                    <li key={i} className="paket-feature">
                      <span className="paket-feature-check" aria-hidden="true">✓</span>
                      <span>{f}</span>
                    </li>
                  )) : null}
                </ul>
                <div className="paket-price-wrapper">
                  <span className="paket-price">{p.price}</span>
                </div>
                <div className="paket-meta">
                  <span className="paket-plans">{p.plans} paket opsi</span>
                  <span className="paket-estimate">{p.estimate}</span>
                </div>
              </div>
              <div className="paket-footer">
                <Link to="/katalog" className="btn-primary paket-cta">
                  Pilih Paket
                </Link>
              </div>
            </article>
          ))}
        </div>

        <div className="paket-note">
          <p>
            Harga paket sudah termasuk semua komponen di atas. Pembayaran dilakukan
            transfer manual lunas penuh setelah pesanan Anda diterima. Instruksi
            pembayaran akan dikirim ke email/WhatsApp Anda.
          </p>
        </div>
      </div>
    </section>
  )
}

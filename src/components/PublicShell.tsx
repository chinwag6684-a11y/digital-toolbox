import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { InquiryDialog } from './InquiryDialog'
import { InquiryForm } from './InquiryForm'

const CURRENT_YEAR = new Date().getFullYear()
const DEMO_ADMIN_ENABLED = import.meta.env.DEV

/** Navigasi publik DigitalBox — dipakai semua halaman pelanggan. */
export function Navbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const [contactOpen, setContactOpen] = useState(false)

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' })
    } else if (location.pathname !== '/') {
      navigate('/')
      setTimeout(() => {
        const el = document.getElementById(id)
        if (el) el.scrollIntoView({ behavior: 'smooth' })
      }, 100)
    }
  }

  return (
    <nav className="navbar" role="navigation" aria-label="Navigasi utama">
      <div className="container">
        <Link to="/" className="nav-brand" aria-label="DigitalBox - Beranda">
          <span className="brand-icon" aria-hidden="true">🧰</span>
          <span className="brand-name">DigitalBox</span>
        </Link>
        <div className="nav-links" role="menubar">
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('home'); }}>Beranda</a>
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('kategori'); }}>Kategori</a>
          <Link to="/katalog" className="nav-link" role="menuitem">Katalog</Link>
          <Link to="/lacak" className="nav-link" role="menuitem">Lacak Pesanan</Link>
        </div>
        <div className="nav-actions">
          <button
            type="button"
            className="btn-primary"
            aria-haspopup="dialog"
            onClick={() => setContactOpen(true)}
          >
            Hubungi Kami
          </button>
        </div>
        <InquiryDialog open={contactOpen} onClose={() => setContactOpen(false)} title="Hubungi Kami">
          <InquiryForm
            mode="general"
            title="Hubungi Kami"
            description="Punya pertanyaan umum atau butuh bantuan memilih? Kirim pesan di sini. Untuk produk tertentu, gunakan tombol Pesan Sekarang atau Minta Konsultasi pada kartu atau halaman produknya."
          />
        </InquiryDialog>
      </div>
    </nav>
  )
}

export function Footer() {
  return (
    <footer className="footer" role="contentinfo">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <span className="brand-icon" aria-hidden="true">🧰</span>
            <span className="brand-name">DigitalBox</span>
            <p className="footer-desc">
              Ebook, undangan, website, aplikasi, AI Applications, AI Automation, desain,
              dokumen, dan layanan pendukung usaha dalam satu tempat.
            </p>
          </div>
          <div className="footer-links">
            <h4 className="footer-heading">Layanan</h4>
            <ul>
              <li><Link to="/kategori/ebook">Ebook</Link></li>
              <li><Link to="/kategori/undangan-desain">Undangan</Link></li>
              <li><Link to="/kategori/website">Website</Link></li>
              <li><Link to="/kategori/aplikasi">Aplikasi Usaha &amp; Bisnis</Link></li>
              <li><Link to="/kategori/ai-tools-automation">AI Tools &amp; Automation</Link></li>
              <li><Link to="/kategori/dokumen-legalitas">Dokumen</Link></li>
              <li><Link to="/kategori/identitas-mockup">Desain &amp; Cetak Usaha UMKM</Link></li>
              <li><Link to="/kategori/konten-medsos">Konten &amp; Media</Link></li>
              <li><Link to="/kategori/presentasi-slide">Presentasi &amp; Proposal</Link></li>
              <li><Link to="/kategori/analisis-strategi">Dashboard Analisis</Link></li>
              <li><Link to="/kategori/kebutuhan-usaha">Kebutuhan Usaha &amp; UMKM</Link></li>
            </ul>
          </div>
          <div className="footer-links">
            <h4 className="footer-heading">Bantuan</h4>
            <ul>
              <li><Link to="/lacak">Lacak Pesanan</Link></li>
              <li><Link to="/#kontak">Hubungi Kami</Link></li>
              <li><Link to="/">Tentang Kami</Link></li>
              {DEMO_ADMIN_ENABLED && (
                <li><Link to="/admin/login">Admin (Demo)</Link></li>
              )}
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; {CURRENT_YEAR} DigitalBox. Hak cipta dilindungi undang-undang.</p>
        </div>
      </div>
    </footer>
  )
}

/** Shell halaman publik: navbar di atas, footer di bawah, konten di tengah. */
export function PublicLayout() {
  return (
    <>
      <Navbar />
      <main id="konten-utama">
        <Outlet />
      </main>
      <Footer />
    </>
  )
}

import { Link } from 'react-router-dom'
import './KontakPage.css'

export function KontakPage() {
  return (
    <section className="kontak-page" aria-label="Halaman Kontak">
      <div className="container">
        <nav className="kontak-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="breadcrumb-link">Beranda</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">Kontak</span>
        </nav>

        <h1 className="kontak-title">Kontak Kami</h1>
        <p className="kontak-subtitle">
          Ada pertanyaan, butuh bantuan memilih produk, atau ingin konsultasi?
          Tim kami siap membantu.
        </p>

        <div className="kontak-grid">
          <div className="kontak-card">
            <div className="kontak-icon" aria-hidden="true">💬</div>
            <h3>WhatsApp</h3>
            <p>Chat langsung dengan tim kami untuk konsultasi dan konfirmasi pesanan.</p>
            <a href="https://wa.me/6281234567890" className="btn-primary kontak-wa" target="_blank" rel="noreferrer">
              📱 Buka WhatsApp
            </a>
          </div>
          <div className="kontak-card">
            <div className="kontak-icon" aria-hidden="true">✉️</div>
            <h3>Email</h3>
            <p>Kirim email untuk pertanyaan detail, proposal, atau kerjasama bisnis.</p>
            <a href="mailto:hello@digitalbox.id" className="btn-outline kontak-email">
              ✉️ Kirim Email
            </a>
          </div>
          <div className="kontak-card">
            <div className="kontak-icon" aria-hidden="true">📍</div>
            <h3>Alamat</h3>
            <p>DigitalBox — Pusat Layanan Digital untuk UMKM &amp; Bisnis Indonesia.</p>
            <button className="btn-outline kontak-alamat">
              📍 Lihat Lokasi
            </button>
          </div>
        </div>

        <div className="kontak-jam">
          <h3>Jam Kerja</h3>
          <p>Senin – Jumat: 08.00 – 17.00 WIB</p>
          <p>Sabtu – Minggu: Tutup</p>
        </div>
      </div>
    </section>
  )
}

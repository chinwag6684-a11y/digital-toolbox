import { Link } from 'react-router-dom'
import './KebijakanPage.css'

export function KebijakanPage() {
  return (
    <section className="kebijakan-page" aria-label="Halaman Kebijakan">
      <div className="container">
        <nav className="kebijakan-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="breadcrumb-link">Beranda</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">Kebijakan</span>
        </nav>

        <h1 className="kebijakan-title">Kebijakan &amp; Ketentuan</h1>
        <p className="kebijakan-subtitle">
          Ketentuan yang berlaku untuk semua pesanan di DigitalBox.
        </p>

        <div className="kebijakan-grid">
          <article className="kebijakan-card">
            <h3>🔒 Kebijakan Privasi</h3>
            <p>
              Data pribadi yang Anda berikan (nama, email, WhatsApp, detail bisnis)
              hanya digunakan untuk memproses pesanan dan kontak terkait layanan.
              Kami tidak menjual data Anda kepada pihak ketiga.
            </p>
          </article>
          <article className="kebijakan-card">
            <h3>📋 Syarat &amp; Ketentuan</h3>
            <p>
              Semua pesanan merupakan perikatan antara Anda dan DigitalBox.
              Pembayaran dilakukan transfer manual lunas penuh sesuai instruksi
              yang dikirim setelah order dibuat.
            </p>
          </article>
          <article className="kebijakan-card">
            <h3>💰 Pengembalian Dana (Refund)</h3>
            <p>
              Dana dapat dikembalikan jika pesanan dibatalkan sebelum admin
              memverifikasi bukti pembayaran. Setelah pengerjaan dimulai, refund
              disesuaikan kebijakan masing-masing produk.
            </p>
          </article>
          <article className="kebijakan-card">
            <h3>📦 Pengiriman Hasil</h3>
            <p>
              Hasil digital dikirim melalui link unduhan atau email. Hasil fisik
              (jika ada) dikirim sesuai estimasi yang tercantum di detail produk.
            </p>
          </article>
          <article className="kebijakan-card">
            <h3>📝 Revisi</h3>
            <p>
              Jumlah revisi dan ketentuan revisi dijelaskan di detail masing-masing
              produk. Revisi di luar kebijakan akan dikenakan biaya tambahan.
            </p>
          </article>
        </div>

        <div className="kebijakan-note">
          <p>
            Pertanyaan lebih lanjut tentang kebijakan?{' '}
            <Link to="/#konsultasi" className="btn-primary">
              💬 Konsultasi dengan Tim
            </Link>
          </p>
        </div>
      </div>
    </section>
  )
}

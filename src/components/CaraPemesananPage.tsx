import { Link } from 'react-router-dom'
import './CaraPemesananPage.css'

const STEPS = [
  {
    num: 1,
    title: 'Pilih Produk di Katalog',
    desc: 'Buka halaman Katalog, cari atau filter produk yang sesuai kebutuhan usaha Anda, lalu klik "Pesan Sekarang".',
  },
  {
    num: 2,
    title: 'Isi Data & Detail Pesanan',
    desc: 'Isi nama, email, nomor WhatsApp, dan detail spesifik produk (jenis, paket, catatan khusus). Semua data hanya dipakai untuk pemrosesan pesanan.',
  },
  {
    num: 3,
    title: 'Konfirmasi & Buat Order',
    desc: 'Periksa ringkasan pesanan, lalu klik "Kirim Pesanan & Bayar". Order akan dibuat dan kode order ditampilkan.',
  },
  {
    num: 4,
    title: 'Transfer Pembayaran',
    desc: 'Instruksi pembayaran (DANA/OVO/QRIS/Transfer) akan dikirim ke email/WhatsApp Anda. Transfer lunas penuh sesuai instruksi.',
  },
  {
    num: 5,
    title: "Unggah Bukti & Terima Hasil",
    desc: 'Unggah bukti transfer di halaman Lacak Pesanan. Setelah diverifikasi admin, hasil/pengerjaan akan dikirim sesuai alur produk.',
  },
]

export function CaraPemesananPage() {
  return (
    <section className="cara-page" aria-label="Halaman Cara Pemesanan">
      <div className="container">
        <nav className="cara-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="breadcrumb-link">Beranda</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">Cara Pemesanan</span>
        </nav>

        <h1 className="cara-title">Cara Memesan di DigitalBox</h1>
        <p className="cara-subtitle">
          Panduan langkah demi langkah dari memilih produk hingga menerima hasil.
          Tanpa akun, tanpa keranjang, langsung pesan.
        </p>

        <ol className="cara-steps" role="list">
          {STEPS.map((step) => (
            <li key={step.num} className="cara-step" role="listitem">
              <div className="cara-step-number">{step.num}</div>
              <div className="cara-step-content">
                <h3 className="cara-step-title">{step.title}</h3>
                <p className="cara-step-desc">{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="cara-note">
          <h3>Tips untuk pemesanan yang lancar</h3>
          <ul className="cara-tips">
            <li>Siapkan data bisnis (nama, alamat, kontak) sebelum memulai pemesanan.</li>
            <li>Simpan kode order dan token akses yang dikirim setelah order dibuat.</li>
            <li>Pastikan bukti transfer jelas dan readable sebelum diunggah.</li>
            <li>Gunakan WhatsApp yang aktif agar tim kami dapat mengonfirmasi pesanan.</li>
          </ul>
        </div>

        <div className="cara-cta">
          <Link to="/katalog" className="btn-primary">Mulai Pesan Sekarang</Link>
          <Link to="/#konsultasi" className="btn-outline">Konsultasi Pertama</Link>
        </div>
      </div>
    </section>
  )
}

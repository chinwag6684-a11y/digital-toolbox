import { useState } from 'react'
import { Link } from 'react-router-dom'
import './FaqPage.css'

const FAQS = [
  {
    q: 'Bagaimana cara memesan produk di DigitalBox?',
    a: 'Pilih produk di katalog, klik "Pesan Sekarang", isi data pelanggan dan detail pesanan, lalu konfirmasi. Pembayaran dilakukan transfer manual setelah order dibuat.',
  },
  {
    q: 'Apakah perlu membuat akun untuk memesan?',
    a: 'Tidak. Anda bisa memesan tanpa membuat akun. Kami hanya butuh nama, email, dan nomor WhatsApp untuk konfirmasi dan pengiriman hasil.',
  },
  {
    q: 'Metode pembayaran apa yang tersedia?',
    a: 'Pembayaran dilakukan melalui transfer manual (DANA, OVO, QRIS, atau transfer bank). Instruksi detail akan dikirim ke email/WhatsApp Anda setelah pesanan dibuat.',
  },
  {
    q: 'Berapa lama proses pengerjaan pesanan?',
    a: 'Waktu bervariasi menurut produk, biasanya antara 3–14 hari kerja setelah data lengkap dan pembayaran dikonfirmasi admin.',
  },
  {
    q: 'Bagaimana cara melacak status pesanan?',
    a: 'Gunakan kode order dan token akses yang dikirim ke email/WhatsApp Anda di halaman Lacak Pesanan, atau buka tautan konfirmasi yang sudah diterima.',
  },
  {
    q: 'Apakah ada revisi pada hasil desain?',
    a: 'Tersedia untuk sebagian produk. Jumlah revisi dan ketentuannya dijelaskan di detail masing-masing produk.',
  },
  {
    q: 'Bisni saya belum punya domain/hosting. Bisa buat website?',
    a: 'Bisa. DigitalBox bisa membantu mengatur domain dan hosting sesuai kebutuhan Anda, atau menggunakan subdomain DigitalBox.',
  },
  {
    q: 'Apakah produk demo bisa dibeli?',
    a: 'Produk yang ditandai DEMO adalah contoh/contoh tampilan, bukan transaksi nyata. Silakan pilih produk lainnya dari katalog.',
  },
]

export function FaqPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <section className="faq-page" aria-label="Halaman FAQ">
      <div className="container">
        <nav className="faq-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="breadcrumb-link">Beranda</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">FAQ</span>
        </nav>

        <h1 className="faq-title">Pertanyaan Umum (FAQ)</h1>
        <p className="faq-subtitle">
          Temukan jawaban untuk pertanyaan yang sering diajukan pelanggan.
          Belum menemukan yang dicari? Buka formulir konsultasi.
        </p>

        <div className="faq-list" role="list">
          {FAQS.map((item, i) => {
            const isOpen = openIndex === i
            return (
              <article key={i} className="faq-item" role="listitem">
                <button
                  type="button"
                  className={`faq-question${isOpen ? ' active' : ''}`}
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${i}`}
                >
                  <span className="faq-q-icon" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                  {item.q}
                </button>
                <div
                  id={`faq-answer-${i}`}
                  className={`faq-answer${isOpen ? ' open' : ''}`}
                  hidden={!isOpen}
                >
                  <p>{item.a}</p>
                </div>
              </article>
            )
          })}
        </div>

        <div className="faq-cta">
          <p>Belum menemukan jawaban yang dicari?</p>
          <Link to="/#konsultasi" className="btn-primary">
            💬 Buka Formulir Konsultasi
          </Link>
        </div>
      </div>
    </section>
  )
}

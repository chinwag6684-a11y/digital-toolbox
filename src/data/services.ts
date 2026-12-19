import type { ProductCategory } from './products'

/**
 * Konten layanan per kategori, disusun dari 12 dokumen
 * `docs/LAYANAN DIGITALBOX/`. Dipakai untuk landing kategori dan
 * ringkasan layanan di beranda.
 *
 * Aturan:
 * - Tidak ada angka statistik/testimoni palsu.
 * - Harga mulai dihitung dari produk katalog yang aktif, bukan ditulis manual.
 * - Batas revisi mengikuti dokumen: desain/identitas/dokumen maks. 3x,
 *   presentasi maks. 2x, konten sesuai paket 1–2x, undangan maks. 3x.
 */
export interface ServiceProcessStep {
  title: string
  description: string
}

export interface ServiceInfo {
  slug: Exclude<ProductCategory, 'all'>
  name: string
  icon: string
  tagline: string
  description: string
  audience: string
  highlights: string[]
  process: ServiceProcessStep[]
  notes?: string[]
}

export const SERVICES: ServiceInfo[] = [
  {
    slug: 'ebook',
    name: 'Ebook',
    icon: '📘',
    tagline: 'Panduan praktis yang bisa langsung dipakai',
    description:
      'Ebook dan template siap pakai untuk pemilik usaha yang ingin belajar dan langsung menerapkan strategi digital tanpa menunggu jadwal konsultasi.',
    audience: 'Pemilik UMKM, freelancer, dan tim kecil yang butuh panduan mandiri.',
    highlights: [
      'File final dikirim setelah pembayaran diverifikasi admin',
      'Link unduh berlaku terbatas dan dapat dipantau',
      'Template pendamping dalam format yang bisa diedit',
    ],
    process: [
      { title: 'Pilih ebook', description: 'Baca ringkasan, isi paket, dan format file.' },
      { title: 'Isi data & bayar', description: 'Transfer penuh melalui DANA, OVO, atau QRIS lalu unggah bukti.' },
      { title: 'Verifikasi admin', description: 'Admin memeriksa nominal dan bukti pembayaran.' },
      { title: 'Terima akses', description: 'Link unduh dan panduan dikirim melalui WhatsApp dan email.' },
    ],
    notes: ['Produk file siap pakai tidak memiliki revisi konten; file rusak diganti sesuai ketentuan.'],
  },
  {
    slug: 'undangan-desain',
    name: 'Undangan & Desain',
    icon: '💌',
    tagline: 'Undangan digital dan cetak dengan preview sebelum final',
    description:
      'Desain undangan pernikahan, acara, dan kebutuhan desain lain dengan pilihan paket digital maupun cetak. Pelanggan melihat preview dan menyetujui hasil sebelum file final dikunci.',
    audience: 'Calon pengantin, panitia acara, sekolah, komunitas, dan penyelenggara acara.',
    highlights: [
      'Preview desain dapat dilihat tanpa mengunduh file',
      'Maksimal 3 kali revisi sesuai ketentuan paket',
      'Opsi undangan digital, cetak, dan pengiriman',
    ],
    process: [
      { title: 'Pilih desain & paket', description: 'Tentukan jenis undangan, jumlah, dan opsi cetak.' },
      { title: 'Isi data acara', description: 'Lengkapi informasi mempelai/acara dan materi pendukung.' },
      { title: 'Bayar & verifikasi', description: 'Pembayaran manual penuh, lalu admin memverifikasi bukti.' },
      { title: 'Preview & revisi', description: 'Setujui preview atau ajukan revisi sesuai batas paket.' },
      { title: 'Final', description: 'File final atau produksi cetak dijalankan setelah persetujuan.' },
    ],
    notes: ['Setelah revisi terakhir, hasil dikunci sebagai final sesuai dokumen layanan.'],
  },
  {
    slug: 'website',
    name: 'Website',
    icon: '🌐',
    tagline: 'Website usaha yang dibangun dari brief terstruktur',
    description:
      'Pembuatan website profil usaha, landing page, link-in-bio, dan website dengan kebutuhan reservasi sederhana. Brief disusun bertahap agar hasil sesuai tujuan bisnis.',
    audience: 'Usaha lokal, jasa profesional, toko, sekolah, dan komunitas yang butuh kehadiran digital.',
    highlights: [
      'Pilihan jenis website dan ruang lingkup yang jelas',
      'Domain/hosting dapat termasuk, opsional, atau disiapkan pelanggan',
      'Materi konten dan foto disiapkan pelanggan; tim menyusun strukturnya',
    ],
    process: [
      { title: 'Tentukan jenis website', description: 'Pilih one-page, profil usaha, link-in-bio, atau reservasi.' },
      { title: 'Isi brief & materi', description: 'Kirim logo, foto, teks, dan tujuan website.' },
      { title: 'Konfirmasi & bayar', description: 'Ringkasan lingkup dan estimasi disetujui sebelum pengerjaan.' },
      { title: 'Bangun & review', description: 'Website dibangun, diperiksa, lalu ditinjau pelanggan.' },
      { title: 'Publikasi', description: 'Website diterbitkan setelah pembayaran terverifikasi dan persetujuan.' },
    ],
    notes: ['Domain dan hosting mengikuti status yang tertulis pada produk; tidak ada klaim termasuk bila tidak tercantum.'],
  },
  {
    slug: 'aplikasi',
    name: 'DigitalBox Apps',
    icon: '📱',
    tagline: 'Aplikasi siap pakai untuk operasional usaha kecil',
    description:
      'Aplikasi siap pakai untuk kasir, stok, pesanan, invoice, absensi, dan kebutuhan operasional lain. Dibeli sebagai produk, dilengkapi dokumentasi, dengan opsi bantuan instalasi dan konfigurasi.',
    audience: 'Toko, kafe, restoran, salon, bengkel, klinik, kursus, dan kantor kecil.',
    highlights: [
      'Aplikasi siap pakai, bukan proyek kustom dari nol',
      'Dokumentasi dan tutorial penggunaan',
      'Layanan tambahan instalasi/konfigurasi tersedia terpisah',
    ],
    process: [
      { title: 'Pilih aplikasi', description: 'Baca fungsi, fitur, dan informasi teknis aplikasi.' },
      { title: 'Pilih layanan tambahan', description: 'Instalasi, konfigurasi, atau pendampingan bila diperlukan.' },
      { title: 'Bayar & verifikasi', description: 'Pembayaran manual penuh dengan bukti transfer.' },
      { title: 'Aktivasi & serah terima', description: 'Akses aplikasi dan dokumentasi diserahkan setelah terverifikasi.' },
    ],
    notes: ['Kebutuhan yang tidak tersedia di katalog masuk melalui Request Layanan dan penawaran terpisah.'],
  },
  {
    slug: 'ai-tools-automation',
    name: 'AI Tools & Automation',
    icon: '🤖',
    tagline: 'Micro-apps AI, otomatisasi alur kerja, dan prompt untuk pekerjaan harian',
    description:
      'Kumpulan micro-apps AI ringan, otomatisasi alur kerja (lead follow-up, konten, invoice, pengingat), dan prompt siap pakai untuk produktivitas, sekolah, usaha kecil, konten, dan dokumen. Dibayar per bulan atau per paket, dengan kuota penggunaan yang jelas.',
    audience: 'Tim kecil, guru, pemilik usaha, content creator, dan staf administrasi.',
    highlights: [
      'Micro-apps AI dalam berbagai kelompok kebutuhan',
      'Otomatisasi alur kerja yang dapat dioperasikan',
      'Prompt siap pakai dan Custom GPT/AI agent',
      'Paket Starter, Basic, Pro, dan Business',
      'Kuota penggunaan dan batas layanan ditampilkan sebelum membeli',
    ],
    process: [
      { title: 'Pilih alat AI', description: 'Tentukan micro-app, otomatisasi, atau prompt yang sesuai pekerjaan.' },
      { title: 'Pilih paket', description: 'Bandingkan kuota dan fitur paket bulanan/tahunan.' },
      { title: 'Bayar & verifikasi', description: 'Pembayaran manual; aktivasi lisensi dilakukan admin.' },
      { title: 'Gunakan aplikasi', description: 'Akses diberikan sesuai paket dan batas penggunaan.' },
    ],
    notes: ['Hasil AI tetap perlu diperiksa manusia; tidak ada jaminan akurasi tanpa verifikasi.'],
  },
  {
    slug: 'presentasi-slide',
    name: 'Presentasi & Proposal',
    icon: '📊',
    tagline: 'Slide yang rapi untuk pitch, laporan, dan pelatihan',
    description:
      'Desain presentasi dan slide untuk pitch deck, company profile, laporan visual, infografis, proposal, dan materi pelatihan. Fokus pada struktur pesan dan keterbacaan.',
    audience: 'Founder, tim marketing, konsultan, guru, trainer, dan tim internal perusahaan.',
    highlights: [
      'Struktur pesan disusun sebelum desain',
      'Format hasil disesuaikan kebutuhan (PPT/PDF)',
      'Maksimal 2 kali revisi per pesanan',
    ],
    process: [
      { title: 'Pilih jenis presentasi', description: 'Tentukan tujuan, jumlah slide, dan audiens.' },
      { title: 'Kirim materi', description: 'Unggah data, teks, foto, logo, dan referensi.' },
      { title: 'Bayar & verifikasi', description: 'Pembayaran penuh sebelum produksi.' },
      { title: 'Produksi & QC', description: 'Slide disusun, didesain, lalu diperiksa.' },
      { title: 'Terima hasil', description: 'File dikirim; revisi maksimal 2 kali sesuai ketentuan.' },
    ],
    notes: ['Revisi di luar batas menjadi pesanan tambahan.'],
  },
  {
    slug: 'konten-medsos',
    name: 'Konten & Media Sosial',
    icon: '📣',
    tagline: 'Kalender, caption, dan materi konten tanpa akses akun',
    description:
      'Paket kalender konten, desain feed, video/reels, copywriting, dan materi campaign. DigitalBox menyiapkan materi; pelanggan tetap memegang kendali akun dan jadwal posting.',
    audience: 'UMKM, klinik, restoran, butik, jasa lokal, dan creator yang butuh konsistensi konten.',
    highlights: [
      'Tidak meminta akses akun Instagram/TikTok/Facebook pelanggan',
      'Kalender konten dan caption siap dipakai',
      'Revisi mengikuti paket (1–2 kali)',
    ],
    process: [
      { title: 'Pilih paket konten', description: 'Tentukan platform, jumlah konten, dan periode.' },
      { title: 'Isi profil bisnis', description: 'Kirim informasi produk, target audiens, dan referensi.' },
      { title: 'Bayar & verifikasi', description: 'Pembayaran penuh sebelum produksi konten.' },
      { title: 'Produksi konten', description: 'Strategi, kalender, caption, dan desain disusun.' },
      { title: 'Serah terima', description: 'File dan panduan posting dikirim melalui link unduhan.' },
    ],
    notes: ['DigitalBox tidak menanggung risiko posting otomatis karena tidak meminta akses akun.'],
  },
  {
    slug: 'dokumen-legalitas',
    name: 'Dokumen & Legalitas Dasar',
    icon: '📋',
    tagline: 'Draf dokumen rapi untuk kebutuhan usaha',
    description:
      'Penyusunan draf proposal, SOP, company profile, business plan, surat resmi, dan dokumen administrasi. Hasil berupa draf kerja, bukan penerbitan dokumen resmi atau nasihat hukum.',
    audience: 'Pemilik usaha, tim administrasi, komunitas, dan perorangan.',
    highlights: [
      'Draf disusun dari informasi yang pelanggan berikan',
      'Maksimal 3 kali revisi',
      'Format hasil PDF dan/atau DOCX',
    ],
    process: [
      { title: 'Pilih jenis dokumen', description: 'Tentukan dokumen dan format hasil.' },
      { title: 'Isi kebutuhan & bahan', description: 'Unggah data pendukung yang relevan.' },
      { title: 'Bayar & verifikasi', description: 'Pembayaran penuh sebelum penyusunan.' },
      { title: 'Penyusunan & QC', description: 'Draf disusun lalu diperiksa konsistensinya.' },
      { title: 'Revisi & final', description: 'Revisi maksimal 3 kali; hasil akhir dikirim sebagai file.' },
    ],
    notes: [
      'Dokumen legalitas bersifat draf dan panduan; bukan jaminan penerbitan resmi.',
      'Untuk kebutuhan hukum khusus, pelanggan tetap perlu berkonsultasi dengan profesional berwenang.',
    ],
  },
  {
    slug: 'identitas-mockup',
    name: 'Desain & Cetak Usaha UMKM',
    icon: '🎨',
    tagline: 'Logo, identitas usaha, dan mockup yang konsisten',
    description:
      'Pembuatan logo, paket identitas usaha, kemasan, label, merchandise, dan mockup produk. Preview ditampilkan tanpa perlu mengunduh file produksi.',
    audience: 'UMKM, toko, kafe, sekolah, pesantren, komunitas, dan perusahaan kecil.',
    highlights: [
      'Preview desain sebelum final',
      'File vektor dan panduan penggunaan pada paket identitas',
      'Maksimal 3 kali revisi',
    ],
    process: [
      { title: 'Pilih paket desain', description: 'Logo satuan atau paket identitas lengkap.' },
      { title: 'Isi brief brand', description: 'Nama, bidang usaha, preferensi warna, dan referensi.' },
      { title: 'Bayar & verifikasi', description: 'Pembayaran penuh sebelum konsep dibuat.' },
      { title: 'Preview & revisi', description: 'Tinjau preview, setujui atau ajukan revisi maksimal 3 kali.' },
      { title: 'Final', description: 'File desain dan mockup dikirim setelah disetujui.' },
    ],
    notes: ['Pencetakan fisik dihitung terpisah dan mengikuti mitra percetakan yang tersedia.'],
  },
  {
    slug: 'analisis-strategi',
    name: 'Dashboard Analisis',
    icon: '📈',
    tagline: 'Keputusan bisnis berbasis data yang ada',
    description:
      'Audit digital, riset pasar, analisis unit ekonomi, dan penyusunan strategi 30 hari. Rekomendasi disusun dari data yang pelanggan sediakan dan temuan yang dapat diverifikasi.',
    audience: 'Pemilik usaha yang ingin memperbaiki pemasaran, harga, atau prioritas kanal.',
    highlights: [
      'Temuan dan rekomendasi dipisahkan jelas',
      'Tidak ada janji angka penjualan tanpa data pendukung',
      'Sesi konsultasi untuk membahas hasil',
    ],
    process: [
      { title: 'Konsultasi awal', description: 'Tentukan ruang lingkup dan data yang perlu disiapkan.' },
      { title: 'Kirim data', description: 'Akses laporan, kanal, dan metrik yang tersedia.' },
      { title: 'Bayar & verifikasi', description: 'Pembayaran penuh sebelum analisis.' },
      { title: 'Analisis', description: 'Data diolah, temuan disusun, rekomendasi diprioritaskan.' },
      { title: 'Presentasi hasil', description: 'Laporan dan sesi pembahasan.' },
    ],
    notes: ['Proyeksi selalu diberi asumsi; bukan jaminan hasil.'],
  },
  {
    slug: 'kebutuhan-usaha',
    name: 'Kebutuhan Usaha & UMKM',
    icon: '🏪',
    tagline: 'Kebutuhan usaha dari identitas sampai administrasi',
    description:
      'Layanan pendukung usaha: logo dan identitas, nota/kuitansi, kop surat, kartu nama, banner, QR menu, setup Google Business Profile, hingga pendampingan administrasi awal.',
    audience: 'Warung, toko, bengkel, salon, klinik, kontraktor, koperasi, dan kantor kecil.',
    highlights: [
      'Layanan satuan atau paket kebutuhan usaha',
      'Desain sekaligus cetak melalui mitra percetakan',
      'Pendampingan administrasi awal, bukan penerbitan izin resmi',
    ],
    process: [
      { title: 'Pilih layanan', description: 'Identitas, dokumen usaha, digital, cetak, atau pendampingan.' },
      { title: 'Isi data usaha', description: 'Nama, alamat, logo, dan informasi yang dibutuhkan.' },
      { title: 'Konfirmasi & bayar', description: 'Ruang lingkup dan harga disepakati sebelum dikerjakan.' },
      { title: 'Pengerjaan', description: 'Desain/setup dibuat lalu ditinjau pelanggan.' },
      { title: 'Serah terima', description: 'File dikirim atau produk cetak diproses pengiriman.' },
    ],
    notes: [
      'Bantuan NIB/OSS bersifat panduan; keputusan dan penerbitan tetap milik instansi berwenang.',
      'Produk cetak memerlukan alamat pengiriman dan ongkos kirim terpisah.',
    ],
  },
]

const SERVICE_BY_SLUG = new Map<string, ServiceInfo>(SERVICES.map((service) => [service.slug, service]))

export function getServiceInfo(slug: string | undefined): ServiceInfo | undefined {
  if (!slug) return undefined
  return SERVICE_BY_SLUG.get(slug)
}

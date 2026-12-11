export type ProductCategory =
  | 'all'
  | 'ebook'
  | 'undangan-desain'
  | 'website'
  | 'aplikasi'
  | 'presentasi-slide'
  | 'prompt-ai-tools'
  | 'konten-medsos'
  | 'dokumen-legalitas'
  | 'identitas-mockup'
  | 'ai-automation'
  | 'analisis-strategi'
  | 'google-bisnis-maps';

export type OrderFlowType =
  | 'instant-download'
  | 'custom-design'
  | 'website-app-automation'
  | 'analysis-consultation';

export type BillingType = 'one_time' | 'monthly' | 'yearly' | 'custom_quote';

export interface ProductPlan {
  id: string;
  name: string;
  billingType: BillingType;
  priceAmount: number | null;
  currencyCode: string;
  features: string[];
}

/** Cara akses file ebook setelah pembayaran terverifikasi admin. */
export type EbookAccessMethod =
  | 'unduhan-langsung'
  | 'tautan-google-drive'
  | 'email'
  | 'tautan-wetransfer';

/**
 * Detail khusus produk kategori Ebook saja. Disimpan sebagai satu objek
 * (kolom `ebook_details` jsonb pada products / field produk pada demo);
 * produk kategori lain selalu null/tidak diisi.
 */
export interface EbookDetails {
  /** Format file utama, mis. "PDF". Wajib untuk ebook. */
  fileFormat: string;
  /** Isi paket: apa saja yang diterima pembeli. */
  packageContents: string;
  /** Jumlah file dalam paket; null = tidak dinyatakan. */
  fileCount: number | null;
  /** Bahasa isi ebook; string kosong = tidak dinyatakan. */
  language: string;
  /** Versi/edis ebook; string kosong = tidak dinyatakan. */
  version: string;
  /** Cara pembeli menerima akses file. Wajib untuk ebook. */
  accessMethod: EbookAccessMethod;
  /** Batas jumlah unduhan; null = tanpa batas yang dinyatakan. */
  maxDownloads: number | null;
  /** Masa berlaku akses unduh (hari); null = tanpa batas waktu yang dinyatakan. */
  downloadExpiryDays: number | null;
}

export const EBOOK_ACCESS_LABELS: Record<EbookAccessMethod, string> = {
  'unduhan-langsung': 'Unduhan langsung setelah pembayaran terverifikasi',
  'tautan-google-drive': 'Tautan Google Drive privat setelah pembayaran terverifikasi',
  email: 'Lampiran email setelah pembayaran terverifikasi',
  'tautan-wetransfer': 'Tautan WeTransfer setelah pembayaran terverifikasi',
};

/** Bentuk hasil produk Undangan & Desain. `digital` = file digital/siap cetak, tanpa cetak/pengiriman fisik. */
export type UndanganFulfillmentType = 'digital' | 'cetak' | 'digital-dan-cetak';

export const UNDANGAN_FULFILLMENT_LABELS: Record<UndanganFulfillmentType, string> = {
  digital: 'Digital saja (file digital/siap cetak — tidak termasuk cetak atau pengiriman fisik)',
  cetak: 'Cetak saja (hasil fisik dikirim ke alamat pelanggan)',
  'digital-dan-cetak': 'Digital + cetak (file digital dan hasil fisik dikirim)',
};

/**
 * Konfigurasi khusus produk kategori Undangan & Desain. Disimpan sebagai
 * satu objek (kolom `undangan_desain_details` jsonb pada products / field
 * produk pada demo); produk kategori lain selalu null/tidak diisi.
 * File digital/siap cetak tidak mencakup pencetakan atau pengiriman fisik
 * kecuali fulfillmentType secara eksplisit menyatakan cetak.
 */
export interface UndanganDesainDetails {
  /** Jenis acara/desain yang dilayani, mis. "Pernikahan, khitanan, ulang tahun". Wajib. */
  eventTypes: string;
  /** Format hasil, mis. "Gambar JPG/PNG, halaman web, video MP4". */
  resultFormat: string;
  /** Digital, cetak fisik, atau keduanya. Wajib. */
  fulfillmentType: UndanganFulfillmentType;
  /** Pilihan/varian desain yang tersedia untuk dipilih pelanggan. */
  designVariants: string;
  /** Spesifikasi cetak bila ada (bahan/ukuran/finishing file siap cetak). */
  printSpecs: string;
  /** Ketentuan jumlah revisi, mis. "2 kali revisi desain mayor". */
  revisionLimit: string;
  /** Pratinjau akhir wajib disetujui pelanggan sebelum produksi/cetak. */
  requiresPreview: boolean;
  /** Estimasi pengerjaan, mis. "3–5 hari kerja". */
  estimatedDuration: string;
}

/** Jenis website yang ditawarkan. */
export type WebsiteType =
  | 'one-page'
  | 'profil-usaha'
  | 'link-in-bio'
  | 'reservasi-sederhana'
  | 'lainnya';

export const WEBSITE_TYPE_LABELS: Record<WebsiteType, string> = {
  'one-page': 'One-page / landing page',
  'profil-usaha': 'Profil usaha / company profile',
  'link-in-bio': 'Link-in-bio',
  'reservasi-sederhana': 'Reservasi sederhana',
  lainnya: 'Lainnya (diskusikan kebutuhan)',
};

/** Status domain/hosting pada paket. Tidak pernah menyimpan kredensial akses. */
export type WebsiteDomainHostingStatus = 'termasuk' | 'tidak-termasuk' | 'opsional';

export const WEBSITE_DOMAIN_HOSTING_LABELS: Record<WebsiteDomainHostingStatus, string> = {
  termasuk: 'Domain/hosting termasuk dalam paket',
  'tidak-termasuk': 'Domain/hosting tidak termasuk — pelanggan menyiapkan sendiri',
  opsional: 'Domain/hosting opsional — dapat ditambahkan sesuai kebutuhan',
};

/**
 * Konfigurasi khusus produk kategori Website. Disimpan sebagai satu objek
 * (kolom `website_details` jsonb pada products / field produk pada demo);
 * produk kategori lain selalu null/tidak diisi. Tidak ada field kata sandi,
 * token, atau API key dalam konfigurasi ini.
 */
export interface WebsiteDetails {
  /** Jenis website. Wajib. */
  websiteType: WebsiteType;
  /** Jumlah halaman bila berlaku; null = tidak dinyatakan sebagai angka tunggal. */
  pageCount: number | null;
  /** Fitur/ruang lingkup yang termasuk dalam paket. */
  packageScope: string;
  /** Materi yang perlu disediakan pelanggan (teks, gambar, logo, dll.). */
  customerMaterials: string;
  /** Status domain/hosting pada paket. Wajib. */
  domainHostingStatus: WebsiteDomainHostingStatus;
  /** Estimasi pengerjaan, mis. "7 hari kerja". */
  estimatedDuration: string;
  /** Ketentuan revisi, mis. "2x revisi per tahap". */
  revisionLimit: string;
}

export interface Product {
  id: string;
  /** Slug publik untuk route `/produk/:slug`. Data demo memakai slug turunan nama. */
  slug?: string;
  name: string;
  /** Slug kategori (union demo atau slug dari database). */
  category: ProductCategory;
  /** Nama kategori dari database, bila tersedia. */
  categoryName?: string;
  price: number;
  originalPrice?: number;
  /** Label harga siap tampil, mis. "Konsultasi harga" untuk custom_quote. */
  priceLabel?: string;
  image: string;
  shortDescription: string;
  longDescription: string;
  isDemo: boolean;
  isActive: boolean;
  /** Status database untuk tampilan admin; demo hanya aktif/nonaktif. */
  status?: 'draft' | 'published' | 'archived';
  /** true hanya untuk produk unggulan dari database. */
  featured?: boolean;
  orderFlow: OrderFlowType;
  targetAudience: string;
  deliverables: string[];
  estimatedDays: number;
  /** Teks estimasi pengganti bila produk database tidak punya durasi pasti. */
  estimatedText?: string;
  requirements: string[];
  revisionPolicy: string;
  deliveryMethod: string;
  tags: string[];
  plans?: ProductPlan[];
  /**
   * Override eksplisit apakah produk memerlukan konsultasi/penawaran.
   * Bila kosong, `isConsultationProduct()` menurunkannya dari alur
   * `analysis-consultation` atau paket `custom_quote`.
   */
  requiresConsultation?: boolean;
  /** Detail khusus ebook; hanya terisi pada produk kategori Ebook. */
  ebookDetails?: EbookDetails | null;
  /** Konfigurasi khusus undangan/desain; hanya terisi pada kategori Undangan & Desain. */
  undanganDesainDetails?: UndanganDesainDetails | null;
  /** Konfigurasi khusus website; hanya terisi pada kategori Website. */
  websiteDetails?: WebsiteDetails | null;
}

export const CATEGORIES: { id: ProductCategory; name: string; icon: string }[] = [
  { id: 'all', name: 'Semua', icon: '📦' },
  { id: 'ebook', name: 'Ebook', icon: '📘' },
  { id: 'undangan-desain', name: 'Undangan & Desain', icon: '💌' },
  { id: 'website', name: 'Website', icon: '🌐' },
  { id: 'aplikasi', name: 'Aplikasi', icon: '📱' },
  { id: 'presentasi-slide', name: 'Presentasi & Slide', icon: '📊' },
  { id: 'prompt-ai-tools', name: 'Prompt & AI Tools', icon: '🤖' },
  { id: 'konten-medsos', name: 'Konten & Medsos', icon: '📱' },
  { id: 'dokumen-legalitas', name: 'Dokumen & Legalitas Dasar', icon: '📋' },
  { id: 'identitas-mockup', name: 'Identitas & Mockup', icon: '🎨' },
  { id: 'ai-automation', name: 'AI Automation', icon: '⚡' },
  { id: 'analisis-strategi', name: 'Analisis & Strategi', icon: '📈' },
  { id: 'google-bisnis-maps', name: 'Google Bisnis & Maps', icon: '📍' },
];

export const PRODUCTS: Product[] = [
  {
    id: 'ebook-1',
    name: 'Panduan Digital Marketing UMKM',
    category: 'ebook',
    price: 79000,
    image: '📘',
    shortDescription: 'Panduan praktis membangun promosi digital untuk bisnis kecil.',
    longDescription: 'Ebook lengkap 80+ halaman yang membahas strategi digital marketing dari nol untuk UMKM. Mencakup media sosial, Google Maps, email marketing, iklan berbayar, dan pengukuran performa. Dilengkapi template siap pakai dan checklist mingguan.',
    isDemo: true,
    isActive: true,
    orderFlow: 'instant-download',
    targetAudience: 'Pemilik UMKM, founder startup, freelancer yang ingin memasarkan produk/jasa sendiri',
    deliverables: [
      'File PDF ebook (80+ halaman)',
      'Template content calendar (Excel/Google Sheets)',
      'Checklist mingguan digital marketing',
      'Daftar tools gratis & berbayar yang direkomendasikan',
    ],
    estimatedDays: 0,
    requirements: ['Tidak memerlukan persiapan khusus, siap unduh setelah pembayaran'],
    revisionPolicy: 'Produk file siap pakai: tidak ada revisi konten. Jika file rusak/korup, hubungi support dalam 7 hari untuk penggantian file.',
    deliveryMethod: 'Unduh instan via halaman konfirmasi pembayaran dan email. Link unduh berlaku 30 hari, maksimal 5 kali unduh.',
    tags: ['bestseller', 'pemula', 'langsung-pakai'],
  },
  {
    id: 'ebook-2',
    name: 'Template Keuangan Usaha Lengkap',
    category: 'ebook',
    price: 49000,
    originalPrice: 69000,
    image: '📊',
    shortDescription: 'Template siap pakai untuk mencatat pemasukan, pengeluaran, dan laporan keuangan bulanan.',
    longDescription: 'Kumpulan template keuangan berbasis Google Sheets & Excel untuk UMKM. Termasuk jurnal umum, buku besar, neraca saldo, laporan laba rugi, arus kas, dan dashboard visual otomatis. Cocok untuk pencatatan harian hingga persiapan laporan pajak.',
    isDemo: true,
    isActive: true,
    orderFlow: 'instant-download',
    targetAudience: 'Pemilik usaha kecil, pengelola keuangan UMKM, freelancer',
    deliverables: [
      'File Google Sheets (bisa disalin ke Drive sendiri)',
      'File Excel (.xlsx) offline',
      'Panduan penggunaan singkat (PDF)',
      'Rumus otomatis untuk ringkasan bulanan/tahunan',
    ],
    estimatedDays: 0,
    requirements: ['Akun Google (untuk versi Sheets) atau Microsoft Excel'],
    revisionPolicy: 'Produk file siap pakai: tidak ada revisi konten. File rusak diganti gratis dalam 7 hari.',
    deliveryMethod: 'Unduh instan via halaman konfirmasi pembayaran dan email. Akses Google Sheets via link "Salin ke Drive Saya".',
    tags: ['hemat', 'otomatis', 'pajak-siap'],
  },
  {
    id: 'undangan-1',
    name: 'Desain Undangan Digital Pernikahan',
    category: 'undangan-desain',
    price: 150000,
    image: '💌',
    shortDescription: 'Desain undangan digital elegan, mudah dibagikan via WhatsApp/Email, dengan RSVP online.',
    longDescription: 'Desain undangan pernikahan digital custom sesuai tema dan warna pilihan Anda. Termasuk halaman utama, detail acara, galeri foto, lokasi peta interaktif, dan formulir RSVP online yang terhubung ke Google Sheets. Cocok untuk pengiriman massal via WhatsApp/Email.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Calon pengantin, wedding planner, keluarga yang mengadakan acara pernikahan',
    deliverables: [
      'File desain undangan (HTML single page, responsive)',
      'Link undangan online (hosting 1 tahun gratis)',
      'Dashboard RSVP (Google Sheets terintegrasi)',
      'File gambar versi WhatsApp (rasio 1:1 & 9:16)',
      'Panduan pengiriman massal via WhatsApp',
    ],
    estimatedDays: 3,
    requirements: [
      'Data lengkap: nama mempelai, tanggal/waktu, alamat lengkap acara',
      'Foto pre-wedding/min 3 foto berkualitas baik (min. 1000px)',
      'Pilihan tema warna atau referensi desain',
      'Teks sambutan & doa (opsional)',
      'Nomor WhatsApp/Email untuk konfirmasi RSVP',
    ],
    revisionPolicy: 'Termasuk 2 kali revisi desain mayor (tata letak, warna, foto). Revisi teks minor tidak terbatas. Revisi tambahan: Rp 50.000/kali.',
    deliveryMethod: 'Link undangan online dikirim via Email/WhatsApp. File sumber (HTML/CSS) dikirim via Google Drive setelah final.',
    undanganDesainDetails: {
      eventTypes: 'Pernikahan',
      resultFormat: 'Halaman web undangan digital + gambar untuk WhatsApp',
      fulfillmentType: 'digital',
      designVariants: 'Tema elegan, rustic, modern minimalis',
      printSpecs: '',
      revisionLimit: '2 kali revisi desain mayor',
      requiresPreview: false,
      estimatedDuration: '3 hari kerja',
    },
    tags: ['custom', 'rsvp-online', 'hosting-gratis'],
  },
  {
    id: 'undangan-2',
    name: 'Desain Kartu Undangan Cetak Premium',
    category: 'undangan-desain',
    price: 250000,
    image: '🎨',
    shortDescription: 'Desain siap cetak dengan kertas premium, finishing UV/foil, revisi sesuai detail acara.',
    longDescription: 'Desain kartu undangan fisik siap cetak (format A6/5x7 inch) dengan bleed & safe area standar percetakan. Termasuk desain amplop, stiker penutup, dan kartu RSVP. File final: PDF high-res (300 DPI, CMYK) + file sumber AI/PSD.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Calon pengantin, acara resmi, corporate event, ulang tahun milestone',
    deliverables: [
      'File PDF siap cetak (300 DPI, CMYK, dengan bleed 3mm)',
      'File sumber Adobe Illustrator (.ai) / Photoshop (.psd)',
      'Desain amplop & stiker penutup',
      'Mockup visual undangan (untuk persetujuan sebelum cetak)',
      'Panduan cetak & daftar percetakan rekomendasi',
    ],
    estimatedDays: 4,
    requirements: [
      'Data lengkap acara (sama seperti undangan digital)',
      'Logo/Monogram vektor (.ai/.svg/.eps) jika ada',
      'Pilihan ukuran: A6 (105x148mm) atau 5x7 inch',
      'Preferensi kertas & finishing (opsional, kami bantu rekomendasi)',
    ],
    revisionPolicy: 'Termasuk 3 kali revisi desain. Revisi setelah file disetujui "siap cetak": biaya ulang desain 50%. File final dikirim setelah persetujuan tertulis via WhatsApp/Email.',
    deliveryMethod: 'File digital dikirim via Google Drive/WeTransfer. CATATAN: Hasil berupa file desain digital/siap cetak. TIDAK termasuk pencetakan, finishing, maupun pengiriman barang fisik.',
    undanganDesainDetails: {
      eventTypes: 'Pernikahan, acara resmi, ulang tahun',
      resultFormat: 'File siap cetak PDF + file sumber desain',
      fulfillmentType: 'digital',
      designVariants: 'Premium UV/foil, klasik elegan',
      printSpecs: 'A6 (105x148mm) atau 5x7 inch, PDF 300 DPI CMYK + bleed 3mm',
      revisionLimit: '3 kali revisi desain',
      requiresPreview: true,
      estimatedDuration: '4 hari kerja',
    },
    tags: ['siap-cetak', 'vektor', 'premium'],
  },
  {
    id: 'website-1',
    name: 'Landing Page UMKM Responsif',
    category: 'website',
    price: 1500000,
    image: '🌐',
    shortDescription: 'Halaman promosi satu halaman responsif untuk memperkenalkan bisnis, layanan, dan kontak.',
    longDescription: 'Landing page modern 1 halaman (single page) dengan section: Hero, Tentang Kami, Layanan/Produk, Testimoni, Galeri, FAQ, Kontak/WhatsApp float, dan Footer. Dibangun dengan React/Vite/Next.js, deploy ke Vercel/Netlify/Cloudflare Pages. Termasuk setup domain custom & SSL gratis.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'UMKM, jasa profesional, toko online kecil, personal branding',
    deliverables: [
      'Website live di domain Anda (subdomain gratis atau domain custom)',
      'Kode sumber lengkap (repository GitHub/GitLab private)',
      'CMS sederhana untuk edit teks/gambar (Netlify CMS / Decap CMS)',
      'Form kontak terhubung ke Email/WhatsApp/Google Sheets',
      'Analytics dasar (Google Analytics 4 / Plausible)',
      'Panduan pengelolaan & update konten',
    ],
    estimatedDays: 7,
    requirements: [
      'Konten lengkap: profil bisnis, daftar layanan/produk, foto/foto produk (min 5)',
      'Testimoni minimal 3 (nama, foto, isi)',
      'Akses domain (login registrar) atau beli domain baru via kami',
      'Logo vektor (.ai/.svg) & brand guideline warna/font',
      'Akun Google untuk Analytics & Search Console',
    ],
    revisionPolicy: 'Phase 1 (Wireframe/Struktur): 2x revisi. Phase 2 (Desain UI): 2x revisi. Phase 3 (Development): revisi konten tidak terbatas, revisi fungsional tambahan ditagih per jam (Rp 150.000/jam).',
    deliveryMethod: 'Website di-deploy ke hosting gratis (Vercel/Netlify/Cloudflare Pages). Akses repo & CMS dikirim via Email. Domain custom dikonfigurasi bersama via call/remote.',
    websiteDetails: {
      websiteType: 'one-page',
      pageCount: 1,
      packageScope: 'Hero, Tentang, Layanan/Produk, Testimoni, Galeri, FAQ, Kontak/WhatsApp, Footer',
      customerMaterials: 'Profil bisnis, daftar layanan/produk, foto produk, logo, testimoni',
      domainHostingStatus: 'termasuk',
      estimatedDuration: '7 hari kerja',
      revisionLimit: '2x revisi per tahap (wireframe, desain UI)',
    },
    tags: ['responsive', 'cms', 'seo-ready', 'deploy-gratis'],
  },
  {
    id: 'website-2',
    name: 'Website Company Profile Profesional',
    category: 'website',
    price: 3500000,
    image: '🧑‍💻',
    shortDescription: 'Website multi-halaman untuk layanan, portofolio, tim, blog, dan kontak bisnis.',
    longDescription: 'Website company profile lengkap 8-12 halaman: Beranda, Tentang Kami, Layanan (detail per layanan), Portofolio/Case Study, Tim, Blog/Artikel, Karir, Kontak. Termasuk CMS penuh (WordPress/Headless CMS), SEO on-page, keamanan (WAF, backup otomatis), dan pelatihan 1 jam untuk tim internal.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Perusahaan B2B, jasa konsultan, arsitek, kontraktor, lembaga pendidikan, NGO',
    deliverables: [
      'Website live multi-halaman dengan CMS',
      'Kode sumber / akses admin CMS',
      'SEO on-page lengkap (meta, schema, sitemap, robots.txt)',
      'Keamanan: SSL, WAF, backup harian, monitoring uptime',
      'Form lead terintegrasi Email/CRM (Hubspot/Brevo/Google Sheets)',
      'Pelatihan 1 jam (Zoom/Meet) + panduan video',
      'Dukungan teknis 30 hari pasca launch',
    ],
    estimatedDays: 14,
    requirements: [
      'Konten semua halaman (teks, foto, dokumen pendukung)',
      'Struktur organisasi & foto tim',
      'Portofolio/Case study: min 5 proyek dengan foto & deskripsi',
      'Akses domain & hosting (atau beli via kami)',
      'Logo vektor, brand guideline, foto kantor/fasilitas',
    ],
    revisionPolicy: 'Discovery & Sitemap: 1x revisi. Desain halaman kunci: 2x revisi. Development: revisi konten CMS tidak terbatas, perubahan struktur/halaman baru: Rp 500.000/halaman.',
    deliveryMethod: 'Deploy ke hosting cloud (Cloudflare/Vercel/Netlify) atau VPS klien. Handover via call + dokumentasi lengkap. Akses admin CMS & repo Git dikirim via Email.',
    websiteDetails: {
      websiteType: 'profil-usaha',
      pageCount: null,
      packageScope: '8–12 halaman: Beranda, Tentang, Layanan, Portofolio, Tim, Blog, Karir, Kontak + CMS + SEO on-page',
      customerMaterials: 'Konten semua halaman, struktur organisasi, portofolio/case study, logo & brand guideline',
      domainHostingStatus: 'opsional',
      estimatedDuration: '14 hari kerja',
      revisionLimit: '1x revisi discovery/sitemap, 2x revisi desain halaman kunci',
    },
    tags: ['cms-penuh', 'seo', 'multi-halaman', 'pelatihan'],
  },
  {
    id: 'aplikasi-1',
    name: 'Aplikasi Kasir Sederhana (POS)',
    category: 'aplikasi',
    price: 2500000,
    image: '🧾',
    shortDescription: 'Aplikasi dasar mencatat transaksi, ringkasan penjualan harian, dan laporan bulanan.',
    longDescription: 'Aplikasi POS offline-first untuk toko retail/warung/makanan. Fitur: kasir (scan barcode/manual), manajemen produk & stok, multi-pembayaran (tunai, QRIS, transfer), ringkasan harian/bulanan, laporan laba kotor, export Excel. Dibangun: Electron (Desktop) / PWA (Mobile/Tablet). Data lokal (SQLite/IndexedDB), sinkronisasi cloud opsional.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Toko retail, warung, kafe kecil, food truck, kios',
    deliverables: [
      'Aplikasi Desktop (Windows .exe / macOS .dmg) & PWA Mobile',
      'Kode sumber (private repo)',
      'Database lokal terenkripsi',
      'Panduan instalasi & penggunaan (PDF + Video)',
      'Dukungan setup awal via remote (AnyDesk/TeamViewer)',
      'Update gratis 6 bulan (perbaikan bug & kompatibilitas OS)',
    ],
    estimatedDays: 10,
    requirements: [
      'Daftar produk/jasa dengan harga & kategori',
      'Spesifikasi hardware: minimal RAM 4GB, storage 2GB',
      'Preferensi: Desktop only, Mobile only, atau Dual',
      'Kebutuhan multi-cabang/user (opsional)',
      'Integrasi printer thermal (merk/tipe) jika ada',
    ],
    revisionPolicy: 'Scope & DB Design: 1x revisi. UI/UX Prototype: 2x revisi. Development: revisi bug tidak terbatas. Fitur baru/tambahan: kuotasi terpisah (Rp 300.000/jam dev).',
    deliveryMethod: 'File installer & kode sumber dikirim via Google Drive/GitHub Private. Setup remote dijadwalkan setelah delivery. Lisensi: 1 beli = 1 lokasi/outlet (multi-outlet: hubungi kami).',
    tags: ['offline-first', 'pos', 'electron', 'pwa'],
  },
  {
    id: 'aplikasi-2',
    name: 'Aplikasi Stok & Pesanan Masuk',
    category: 'aplikasi',
    price: 3000000,
    image: '📦',
    shortDescription: 'Aplikasi memantau stok barang, pesanan masuk, dan notifikasi stok minimum.',
    longDescription: 'Aplikasi manajemen inventaris & order untuk distributor/grosir/manufaktur kecil. Fitur: master barang & supplier, penerimaan barang (GRN), pengeluaran/transfer stok, pesanan pelanggan (SO), alert stok minimum (WhatsApp/Email), laporan nilai stok (FIFO/Average), multi-gudang. Stack: React + Node.js/Go + PostgreSQL/MySQL. Deploy: VPS/Cloud (Docker).',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Distributor, grosir, manufaktur kecil, e-commerce fulfillment',
    deliverables: [
      'Aplikasi Web (responsive) + PWA Mobile',
      'API Backend + Database (PostgreSQL/MySQL)',
      'Docker Compose untuk deploy mudah',
      'Role-based access: Admin, Gudang, Sales, Owner',
      'Notifikasi WhatsApp (via Gateway/WA Business API)',
      'Dokumentasi API (Swagger) & ERD Database',
      'Pelatihan 2 jam + panduan admin',
    ],
    estimatedDays: 21,
    requirements: [
      'Daftar barang, kategori, satuan, supplier',
      'Struktur gudang & lokasi stok',
      'Flow proses: Beli -> Terima -> Jual -> Kirim',
      'Server/VPS (min 2 vCPU, 4GB RAM, 50GB SSD) atau cloud account',
      'Nomor WhatsApp Business untuk notifikasi (opsional)',
    ],
    revisionPolicy: 'Discovery & ERD: 1x revisi. Prototype UI: 2x revisi. Development sprint: revisi bug tidak terbatas. Perubahan scope/flow: change request formal (estimasi ulang).',
    deliveryMethod: 'Deploy ke server klien (remote SSH) atau cloud account klien. Repo Git private, akses admin, credentials terenkripsi dikirim via password manager/secure note. Handover call 1 jam.',
    tags: ['inventory', 'multi-gudang', 'whatsapp-notif', 'docker'],
  },
  {
    id: 'presentasi-1',
    name: 'Template Pitch Deck Investor',
    category: 'presentasi-slide',
    price: 199000,
    image: '📊',
    shortDescription: 'Template slide profesional 20+ halaman untuk fundraising, dilengkapi panduan isi per slide.',
    longDescription: 'Template PowerPoint/Google Slides/Canva untuk pitch deck startup. Struktur standar YC/Sequoia: Problem, Solution, Market, Business Model, Traction, Team, Financial, Ask. Termasuk: master slide, palet warna, ikon set, chart editable, placeholder gambar, dan panduan "isi apa di slide mana" (PDF 15 halaman).',
    isDemo: true,
    isActive: true,
    orderFlow: 'instant-download',
    targetAudience: 'Founder startup pre-seed/seed, pengusaha mencari pendanaan, mahasiswa lomba bisnis',
    deliverables: [
      'File PowerPoint (.pptx) - fully editable',
      'Link Google Slides (bisa copy ke Drive sendiri)',
      'Link Template Canva (bisa edit di browser)',
      'Panduan isi per slide (PDF)',
      'Ikon & ilustrasi vektor (SVG) bonus',
    ],
    estimatedDays: 0,
    requirements: ['Aplikasi PowerPoint / Akun Google / Akun Canva (gratis)'],
    revisionPolicy: 'Produk file siap pakai: tidak ada revisi desain. File rusak/korup diganti gratis 7 hari.',
    deliveryMethod: 'Unduh instan via halaman konfirmasi & email. Link Google Slides/Canva: klik "Gunakan Template" / "Salin ke Drive".',
    tags: ['investor-ready', 'editable', 'multi-format'],
  },
  {
    id: 'presentasi-2',
    name: 'Desain Presentasi Keynote Custom',
    category: 'presentasi-slide',
    price: 750000,
    image: '🎤',
    shortDescription: 'Desain slide custom untuk keynote, seminar, atau presentasi internal perusahaan.',
    longDescription: 'Desain presentasi custom dari nol sesuai brand guideline Anda. Termasuk: konsultasi struktur cerita (storyline), desain master slide & layout system, visualisasi data/infografis, animasi/transisi halus, speaker notes. Output: PowerPoint, Keynote, Google Slides, Canva, atau PDF. Revisi hingga puas (max 3 putaran mayor).',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'C-level, speaker konferensi, HR/internal comms, sales team, trainer',
    deliverables: [
      'File presentasi format pilihan (PPTX/KEY/GS/Canva/PDF)',
      'File sumber aset vektor (SVG/AI) yang dipakai',
      'Style guide slide (warna, font, grid, komponen)',
      'Versi cetak (handout) & versi layar (widescreen 16:9)',
      'Speaker notes di setiap slide',
    ],
    estimatedDays: 5,
    requirements: [
      'Outline/materi mentah (bisa bullet points, dokumen Word, catatan)',
      'Brand guideline: logo vektor, warna, font, foto key visual',
      'Jumlah slide estimasi & durasi presentasi',
      'Audiensi & tujuan presentasi (jual, edukasi, inspirasi, laporan)',
      'Preferensi gaya: minimalis, korporat, kreatif, data-heavy',
    ],
    revisionPolicy: 'Struktur cerita: 1x revisi. Desain sistem slide: 2x revisi. Implementasi konten penuh: 1x revisi mayor. Revisi teks/angka minor tidak terbatas.',
    deliveryMethod: 'File final dikirim via Google Drive/WeTransfer. Format tambahan (Canva/Keynote) disertakan gratis.',
    tags: ['custom', 'storytelling', 'infografis', 'multi-format'],
  },
  {
    id: 'prompt-1',
    name: 'Kumpulan Prompt Engineering Bisnis',
    category: 'prompt-ai-tools',
    price: 99000,
    image: '🤖',
    shortDescription: '100+ prompt siap pakai untuk marketing, operasional, keuangan, dan strategi bisnis.',
    longDescription: 'Koleksi prompt terkurasi untuk ChatGPT, Claude, Gemini, dll. Kategori: Copywriting (iklan, email, caption), Strategi (SWOT, canvas, OKR), Operasional (SOP, jobdesc, kontrak), Keuangan (analisis, budgeting), Produk (PRD, user story), HR (rekrutmen, onboarding). Format: JSON + CSV + Notion template. Termasuk panduan "Chain of Thought" & "Few-shot" untuk hasil lebih akurat.',
    isDemo: true,
    isActive: true,
    orderFlow: 'instant-download',
    targetAudience: 'Founder, manager, marketer, freelancer, konsultan, mahasiswa bisnis',
    deliverables: [
      'File JSON (terstruktur: kategori, prompt, variabel, model rec)',
      'File CSV (bisa dibuka Excel/Sheets, filter & sort mudah)',
      'Template Notion (duplikasi 1 klik ke workspace Anda)',
      'Panduan teknik prompting lanjutan (PDF)',
      'Update gratis 6 bulan (akses folder Drive terupdate)',
    ],
    estimatedDays: 0,
    requirements: ['Akses LLM (ChatGPT/Claude/Gemini - gratis atau berbayar)'],
    revisionPolicy: 'Produk file siap pakai: tidak ada revisi konten. File rusak diganti gratis 7 hari.',
    deliveryMethod: 'Unduh instan via halaman konfirmasi & email. Link Notion: klik "Duplicate to my workspace".',
    tags: ['siap-pakai', 'notion', 'update-gratis', 'chain-of-thought'],
  },
  {
    id: 'prompt-2',
    name: 'Custom GPT / AI Agent untuk Bisnis Anda',
    category: 'prompt-ai-tools',
    price: 1500000,
    image: '🤖',
    shortDescription: 'Pembuatan Custom GPT (ChatGPT) atau AI Agent (n8n/Make/Zapier) untuk otomatisasi tugas spesifik.',
    longDescription: 'Kami bangun Custom GPT di ChatGPT Plus/Team/Enterprise, atau AI Agent workflow di n8n/Make/Zapier yang terintegrasi dengan tools Anda (Google Sheets, Notion, Slack, Email, CRM, dll). Contoh use-case: Auto-reply lead WhatsApp, Generator konten brand voice, Analisis laporan keuangan bulanan, HR screening CV, Customer support bot. Termasuk: dokumentasi, testing, pelatihan 1 jam, maintenance 1 bulan.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Tim marketing, ops, HR, finance, founder yang ingin otomatisasi tanpa coding',
    deliverables: [
      'Custom GPT link (ChatGPT) ATAU Workflow n8n/Make/Zapier (JSON export + live link)',
      'Dokumentasi arsitektur & prompt engineering (PDF)',
      'Panduan penggunaan & troubleshooting',
      'Sesi pelatihan 1 jam (Zoom/Meet) + recording',
      'Maintenance & support 30 hari pasca delivery',
    ],
    estimatedDays: 7,
    requirements: [
      'Deskripsi tugas yang ingin diotomatisasi (sejelas mungkin)',
      'Contoh input & output yang diharapkan (min 5 case)',
      'Akses akun/platform terlibat (OpenAI, n8n, Make, Zapier, Google, dll)',
      'Data referensi: brand voice, template, SOP, FAQ, dll',
      'Kebutuhan integrasi: API mana yang harus dihubungkan',
    ],
    revisionPolicy: 'Discovery & Arsitektur: 1x revisi. Prototype/MVP: 2x revisi (testing bersama). Final: revisi minor 1x. Perubahan logika besar: change request (Rp 200.000/jam).',
    deliveryMethod: 'Custom GPT: link akses dikirim via Email. n8n/Make/Zapier: workflow diimport ke workspace klien (remote session) ATAU file JSON + panduan import. Repo/dokumen via Google Drive.',
    tags: ['no-code', 'automation', 'custom-gpt', 'n8n', 'integration'],
  },
  {
    id: 'konten-1',
    name: 'Paket Konten Medsos 30 Hari (1 Platform)',
    category: 'konten-medsos',
    price: 1200000,
    image: '📱',
    shortDescription: '30 post feed + 30 story + caption + hashtag untuk 1 platform (IG/TikTok/LI/TT).',
    longDescription: 'Produksi konten medsos bulk 1 bulan untuk 1 platform pilihan. Termasuk: riset topik & kompetitor, kalender konten, desain visual (Canva/Figma), copywriting caption SEO-friendly, hashtag research, jadwal posting optimal. Format: Gambar statis, Carousel, Reels/TikTok cover. Revisi: 1 putaran mayor per minggu. File sumber Canva/Figma diserahkan.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'UMKM, personal brand, toko online, jasa profesional, restoran/kafe',
    deliverables: [
      '30 desain post feed (Canva/Figma + PNG/JPG)',
      '30 desain story (Canva/Figma + PNG/JPG)',
      'Caption & hashtag tiap post (Google Docs/Sheets)',
      'Kalender konten bulanan (Notion/Sheets)',
      'File sumber Canva/Figma (editable)',
      'Rekomendasi jadwal posting & insight kompetitor',
    ],
    estimatedDays: 7,
    requirements: [
      'Brand guideline: logo, warna, font, tone of voice',
      'Produk/jasa yang dipromosikan (foto/video bahan baku)',
      'Target audiens & pesan kunci',
      'Akses akun medsos (untuk insight & posting) ATAU kami kirim file saja',
      'Preferensi gaya visual: minimalis, colorful, profesional, playful',
    ],
    revisionPolicy: 'Konsep & Kalender: 1x revisi. Produksi mingguan: 1x revisi mayor/minggu. Revisi teks/warna minor tidak terbatas. Perubahan konsep total di tengah: biaya ulang 50%.',
    deliveryMethod: 'File mingguan dikirim via Google Drive (folder terstruktur). File sumber Canva/Figma link akses edit. Laporan performa akhir bulan (opsional).',
    tags: ['bulk', 'editable-source', 'kalender', '1-platform'],
  },
  {
    id: 'dokumen-1',
    name: 'Template Surat Menyurat & Kontrak Dasar',
    category: 'dokumen-legalitas',
    price: 149000,
    image: '📋',
    shortDescription: 'Kumpulan template surat resmi, MOU, NDA, kontrak kerja, SPK, kwitansi, Surat Kuasa.',
    longDescription: 'Paket template dokumen hukum & administrasi bisnis siap pakai (format Word .docx & Google Docs). Termasuk: Surat resmi (pengantar, permohonan, pemberitahuan), MOU/Perjanjian Kerjasama, NDA, Kontrak Karyawan/Freelance, SPK/Purchase Order, Kwitansi/Invoice, Surat Kuasa, Akta Pendirian CV/PT (referensi), SKTU/DPL (panduan). Disertai panduan klausul wajib & tips negosiasi.',
    isDemo: true,
    isActive: true,
    orderFlow: 'instant-download',
    targetAudience: 'Pemilik usaha, HR, admin, freelancer, startup pre-legal counsel',
    deliverables: [
      '20+ file Word (.docx) fully editable',
      'Link Google Docs (copy 1 klik ke Drive)',
      'Panduan klausul wajib & checklist per dokumen (PDF)',
      'Checklist kelengkapan administrasi usaha baru',
      'Daftar notaris/legal aid terpercaya (referensi)',
    ],
    estimatedDays: 0,
    requirements: ['Microsoft Word / Google Docs'],
    revisionPolicy: 'Produk file siap pakai: tidak ada revisi konten. File rusak diganti gratis 7 hari. CATATAN: Template ini bukan nasihat hukum. Konsultasikan ke notaris/advokat untuk kebutuhan spesifik.',
    deliveryMethod: 'Unduh instan via halaman konfirmasi & email. Link Google Docs: "Salin ke Drive Saya".',
    tags: ['legal-dasar', 'editable', 'checklist', 'bukan-nasihat-hukum'],
  },
  {
    id: 'identitas-1',
    name: 'Paket Identitas Visual Brand (Logo + Guideline)',
    category: 'identitas-mockup',
    price: 1200000,
    image: '🎨',
    shortDescription: 'Desain logo utama, variasi, palet warna, tipografi, dan brand guideline 15+ halaman.',
    longDescription: 'Desain identitas visual lengkap dari nol. Proses: Brief → 3 konsep logo → 1 terpilih → refinemen → variasi (horizontal, vertical, icon, mono) → Brand Guideline (PDF 15+ halaman): logo usage, color palette (HEX/RGB/CMYK/Pantone), tipografi (heading/body, hierarki), imagery style, iconography, do\'s & don\'ts, aplikasi (kartu nama, letterhead, envelope, tote bag, seragam digital mockup). Output: AI, SVG, PNG, PDF, Figma.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Startup baru, rebranding UMKM, personal brand, produk baru, event/komunitas',
    deliverables: [
      'Logo master (AI, SVG, PNG transparent, PDF)',
      'Variasi logo: utama, horizontal, vertikal, ikon, monokrom',
      'Brand Guideline PDF (15+ halaman, lengkap spesifikasi teknis)',
      'File sumber Figma (editable, collaborative)',
      'Mockup digital: kartu nama, letterhead, envelope, merch, social media profile',
      'Paket aset siap pakai: favicon, profile pic IG/LI/TW, cover photo',
    ],
    estimatedDays: 10,
    requirements: [
      'Brief brand: nama, tagline, visi/misi, nilai, target audiens, kompetitor',
      'Referensi visual yang disukai (min 3, bisa Pinterest/Behance link)',
      'Preferensi warna & gaya (minimalis, bold, organic, tech, heritage, dll)',
      'Nama final & tagline (sudah dicek ketersediaan domain/sosmed)',
      'Kebutuhan aplikasi spesifik (kemasan, seragam, kendaraan, signage, dll)',
    ],
    revisionPolicy: '3 Konsep awal: pilih 1. Revisi konsep terpilih: 2x revisi mayor. Guideline: 1x revisi. Revisi minor (warna ketipisan, kerning) tidak terbatas. Perubahan konsep total setelah pilih: biaya ulang 50%.',
    deliveryMethod: 'Semua file dikirim via Google Drive (folder terstruktur per format). Figma link akses edit. CATATAN: Hasil berupa file desain digital/siap cetak. TIDAK termasuk pencetakan, produksi merch, signage, maupun pengiriman barang fisik.',
    tags: ['brand-guideline', 'figma', 'mockup-digital', 'siap-cetak'],
  },
  {
    id: 'identitas-2',
    name: 'Mockup Produk & Kemasan 3D Realistis',
    category: 'identitas-mockup',
    price: 350000,
    image: '📦',
    shortDescription: 'Render 3D fotorealistis untuk kemasan botol, box, sachet, tas, label - untuk presentasi & e-commerce.',
    longDescription: 'Mockup 3D kemasan produk menggunakan Blender/Cinema 4D + Octane/Redshift. Input: desain label/artwork 2D (AI/PSD/PDF) + referensi bentuk kemasan (dielebar kami) atau file 3D klien. Output: Render 4K (4096px) dari 5-8 sudut, video turntable 360° (10 detik, 4K), file PSD layered (shadow, reflection, color editable). Cocok untuk pitch deck, e-commerce, marketplace, iklan.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Brand F&B, kosmetik, suplemen, fashion, packaging designer, agency',
    deliverables: [
      'Render statis 5-8 sudut (PNG 4K, transparent background)',
      'Video turntable 360° (MP4 4K, 10 detik, loop seamless)',
      'File PSD layered (shadow, reflection, material, color editable)',
      'File 3D sumber (.blend / .c4d / .obj / .fbx) - opsional',
      'Variasi material: matte, glossy, metallic, soft-touch, foil',
    ],
    estimatedDays: 5,
    requirements: [
      'Artwork/desain label final (AI/PSD/PDF, layer terpisah: logo, teks, barcode)',
      'Referensi bentuk kemasan: foto produk asli / dieline / file 3D / link referensi',
      'Spesifikasi cetak (opsional): Pantone, foil, emboss, spot UV - untuk akurasi material',
      'Jumlah varian rasa/warna yang butuh mockup terpisah',
    ],
    revisionPolicy: 'Model 3D & lighting: 1x revisi (preview clay render). Material & texture: 1x revisi. Final render: revisi minor (warna, rotasi) tidak terbatas. Perubahan bentuk kemasan/artwork besar: biaya ulang.',
    deliveryMethod: 'File render & video dikirim via WeTransfer/Google Drive (ukuran besar). PSD & 3D file via Drive. CATATAN: Hasil berupa file digital (render gambar/video/3D). TIDAK termasuk pencetakan kemasan fisik, produksi mold, maupun pengiriman sampel fisik.',
    tags: ['3d', 'fotorealistis', 'video-turntable', 'psd-layered', 'ecommerce-ready'],
  },
  {
    id: 'ai-auto-1',
    name: 'Otomatisasi Lead Gen & Follow-up (n8n/Make)',
    category: 'ai-automation',
    price: 2000000,
    image: '⚡',
    shortDescription: 'Workflow otomatis: tangkap lead form/WA → enrich data → scoring → assign sales → follow-up email/WA.',
    longDescription: 'Implementasi workflow n8n (self-hosted/cloud) atau Make (Integromat) untuk otomatisasi lead management end-to-end. Integrasi: Webform (Typeform/Tally/Google Forms), WhatsApp Business API (Wati/Gupshup/Respond.io), CRM (HubSpot/Pipedrive/Brevo/Google Sheets), Email (Gmail/Outlook/SendGrid), AI (OpenAI/Claude untuk scoring & drafting reply). Termasuk: setup infra n8n (Docker/VPS), konfigurasi credential, testing, dokumentasi, pelatihan 1 jam, support 30 hari.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Tim sales B2B, marketing agency, property, edutech, B2B service, e-commerce high-ticket',
    deliverables: [
      'Workflow n8n (JSON export) ATAU Make scenario (link/export)',
      'Infrastruktur n8n: Docker Compose + setup VPS (jika self-hosted)',
      'Integrasi teruji: Form → WA → CRM → Email → AI Scoring → Assign → Follow-up',
      'Dashboard monitoring workflow (n8n executions / Make scenario logs)',
      'Dokumentasi arsitektur, credential map, troubleshooting guide',
      'Pelatihan 1 jam + recording + support 30 hari',
    ],
    estimatedDays: 10,
    requirements: [
      'Flow lead saat ini (digambar/deskripsi: sumber lead → proses manual sekarang)',
      'Akses akun: Form, WA Business API, CRM, Email, OpenAI/Anthropic API key',
      'Server/VPS untuk n8n self-hosted (min 2 vCPU, 4GB RAM) ATAU akun Make/n8n.cloud',
      'Kriteria lead scoring (apa yang buat lead "hot")',
      'Template follow-up email/WA (atau kami bantu drafting dengan AI)',
    ],
    revisionPolicy: 'Discovery & Arsitektur: 1x revisi. Build & Test: 2x revisi (UAT bersama). Production handover: revisi minor 1x. Perubahan flow/integrasi baru: change request (Rp 250.000/jam).',
    deliveryMethod: 'Workflow di-deploy ke infra klien (remote SSH) atau di-import ke akun Make/n8n.cloud klien. Repo Git private, credential di vault/1Password. Handover call 1 jam.',
    tags: ['n8n', 'make', 'lead-gen', 'ai-scoring', 'whatsapp-api', 'crm'],
  },
  {
    id: 'ai-auto-2',
    name: 'AI Content Pipeline: Ide → Draft → Review → Publish',
    category: 'ai-automation',
    price: 1800000,
    image: '⚡',
    shortDescription: 'Otomatisasi konten: riset topik → outline → draft AI → human review → jadwal posting ke medsos/CMS.',
    longDescription: 'Pipeline otomatisasi konten menggunakan n8n/Make + AI (OpenAI/Claude/Gemini). Flow: 1) Riset topik trending & keyword (Google Trends, AnswerThePublic, SERP API), 2) Generate outline & draft (dengan brand voice, framework copywriting), 3) Notifikasi review ke Notion/Slack/Email, 4) Setelah approve → generate visual (DALL-E/Midjourney/Canva API) → 5) Publish ke WordPress/Ghost/LinkedIn/IG/TikTok (via API). Termasuk: brand voice training, template prompt, content calendar auto-generate.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Content team, marketing agency, personal brand, media company, SEO agency',
    deliverables: [
      'Workflow n8n/Make lengkap (JSON export + live)',
      'Brand Voice Profile (dokumen + few-shot examples untuk AI)',
      'Template prompt per jenis konten (blog, LinkedIn, IG, newsletter)',
      'Content Calendar Generator (otomatis isi 1 bulan ke Notion/Sheets)',
      'Integrasi publish: WordPress, Ghost, LinkedIn, Meta (IG/FB), TikTok',
      'Pelatihan 1.5 jam + dokumentasi + support 30 hari',
    ],
    estimatedDays: 10,
    requirements: [
      'Brand guideline: tone, style, audience, pillar konten, contoh konten terbaik',
      'Akses API: OpenAI/Anthropic/Gemini, CMS (WP/Ghost), Medsos (LinkedIn, Meta, TikTok)',
      'Akun n8n.cloud / Make / n8n self-hosted VPS',
      'Daftar keyword/pillar & frekuensi posting target',
      'Proses review: siapa approve, via apa (Notion/Slack/Email/GSheet)',
    ],
    revisionPolicy: 'Discovery & Brand Voice: 1x revisi. Pipeline Build: 2x revisi (test end-to-end). Go-live: revisi minor 1x. Tambah channel publish/integrasi baru: change request.',
    deliveryMethod: 'Workflow di-deploy/import ke infra klien. Brand voice doc & prompt library via Google Drive. Repo Git private. Handover call 1 jam.',
    tags: ['content-ai', 'pipeline', 'auto-publish', 'brand-voice', 'calendar'],
  },
  {
    id: 'analisis-1',
    name: 'Audit Digital & Strategi 30 Hari',
    category: 'analisis-strategi',
    price: 2500000,
    image: '📈',
    shortDescription: 'Audit menyeluruh: website, SEO, medsos, iklan, kompetitor → laporan + roadmap 30 hari actionable.',
    longDescription: 'Audit komprehensif oleh konsultan senior (5+ thn exp). Cakupan: 1) Website: technical SEO, UX, conversion, speed, content gap. 2) SEO: keyword ranking, backlink, technical, local SEO. 3) Medsos: profil, konten, engagement, competitor benchmark. 4) Iklan: struktur akun, targeting, creative, ROAS, budget efficiency. 5) Kompetitor: 3-5 pemain, strategi, gap, opportunity. Output: Laporan PDF 25+ halaman + Executive Summary 1 halaman + Roadmap 30 hari (prioritas, effort, impact, owner, KPI) + Sesi presentasi 90 menit (Zoom/Meet) + Q&A 30 menit.',
    isDemo: true,
    isActive: true,
    orderFlow: 'analysis-consultation',
    targetAudience: 'Founder, CMO, Marketing Manager, Investor, Business Owner yang ingin clarity arah digital',
    deliverables: [
      'Laporan Audit PDF (25+ halaman, bukti screenshot, data, skor)',
      'Executive Summary 1 halaman (untuk board/investor)',
      'Roadmap 30 Hari: tabel aksi (prioritas, effort, impact, owner, KPI, tools)',
      'Competitor Benchmark Matrix (3-5 kompetitor, 20+ metrik)',
      'Sesi Presentasi 90 menit + Q&A 30 menit (Zoom/Meet, terekam)',
      'Recording sesi + slide presentasi (PDF)',
    ],
    estimatedDays: 7,
    requirements: [
      'Akses: Google Analytics 4, Search Console, Meta Ads Manager, TikTok Ads, LinkedIn Campaign Manager',
      'Akses CMS/Website (admin/viewer) untuk audit teknis & konten',
      'Daftar 3-5 kompetitor utama (domain & medsos)',
      'Tujuan bisnis 6-12 bulan (revenue, lead, brand awareness, funding, dll)',
      'Budget marketing bulanan saat ini & historis 3 bulan',
    ],
    revisionPolicy: 'Laporan draft: 1x revisi klarifikasi data/interpretasi (async via komentar PDF/Notion). Final: tidak ada revisi konten analisis. Sesi presentasi: bisa request penjelasan tambahan 1x (async).',
    deliveryMethod: 'Laporan & slide dikirim via Email/Google Drive sebelum sesi presentasi. Sesi live via Zoom/Meet (link kalender). Recording dikirim pasca sesi.',
    tags: ['audit-lengkap', 'roadmap', 'kompetitor', 'presentasi-live', 'konsultan-senior'],
  },
  {
    id: 'analisis-2',
    name: 'Analisis Unit Ekonomik & Pricing Strategy',
    category: 'analisis-strategi',
    price: 1800000,
    image: '💰',
    shortDescription: 'Hitung CAC, LTV, Payback Period, Margin Kontribusi → rekomendasi harga, paket, diskon, upsell.',
    longDescription: 'Analisis keuangan unit ekonomik untuk bisnis berlangganan (SaaS, membership, retainer) atau transaksional (e-commerce, jasa). Menggunakan data historis Anda: biaya akuisisi, churn, ARPU, COGS, OPEX. Output: Model Excel/Sheets interaktif + Laporan PDF + Rekomendasi: harga optimal, tier paket, strategi diskon, upsell/cross-sell, budget marketing maksimal, target CAC payback. Sesi diskusi 60 menit.',
    isDemo: true,
    isActive: true,
    orderFlow: 'analysis-consultation',
    targetAudience: 'Founder SaaS, e-commerce owner, jasa retainer, investor, CFO',
    deliverables: [
      'Model Unit Ekonomik Excel/Google Sheets (interaktif, bisa ganti asumsi)',
      'Laporan Analisis PDF (15+ halaman: CAC, LTV, Churn, Margin, Payback, Sensitivity)',
      'Rekomendasi Pricing: harga baru, tier, bundling, diskon, upsell path',
      'Dashboard KPI bulanan (template Notion/Sheets untuk tracking)',
      'Sesi Diskusi 60 menit (Zoom/Meet) + recording',
    ],
    estimatedDays: 5,
    requirements: [
      'Data historis 6-12 bulan: revenue, jumlah pelanggan, churn, marketing spend, COGS',
      'Struktur harga & paket saat ini',
      'Biaya akuisisi per channel (iklan, sales, referral, organic)',
      'Data churn: alasan, cohort, reactivation rate (jika ada)',
      'Target: margin yang diinginkan, payback period target, growth rate',
    ],
    revisionPolicy: 'Model & asumsi: 1x revisi (validasi data bersama). Final: tidak ada revisi angka. Sesi diskusi: klarifikasi tidak terbatas.',
    deliveryMethod: 'File Excel/Sheets (link edit/view) & PDF laporan via Email/Drive. Sesi Zoom/Meet dijadwalkan setelah draft dikirim.',
    tags: ['unit-economics', 'pricing', 'ltv-cac', 'excel-model', 'saas-ecommerce'],
  },
  {
    id: 'gbm-1',
    name: 'Setup & Optimasi Google Business Profile Lengkap',
    category: 'google-bisnis-maps',
    price: 750000,
    image: '📍',
    shortDescription: 'Claim/verify profil, optimasi NAP, kategori, foto, review, posting, Q&A, atribut - siap ranking lokal.',
    longDescription: 'Layanan end-to-end Google Business Profile (GBP). Jika belum punya: pembuatan & verifikasi (video/postcard/telepon). Jika sudah ada: audit & optimasi penuh. Termasuk: NAP konsisten, kategori primer/sekunder akurat, deskripsi SEO-local, 20+ foto berkualitas (produk, tim, lokasi, interior/eksterior), atribut lengkap (wifi, parkir, akses disabilitas, dll), manajemen review (template balasan, monitoring), posting rutin 1 bulan (event, offer, update), Q&A seeding (FAQ jawab sendiri), setup Google Maps embed di website. Laporan before/after + akses manajer.',
    isDemo: true,
    isActive: true,
    orderFlow: 'analysis-consultation',
    targetAudience: 'Toko fisik, restoran/kafe, klinik, bengkel, salon, jasa lokal, showroom, kantor cabang',
    deliverables: [
      'Profil GBP terverifikasi & optimal (akses manajer diberikan ke klien)',
      'Laporan Audit Before/After (PDF + screenshot)',
      '20+ Foto profesional (jika klien sediakan) ATAU panduan ambil foto sendiri',
      'Template balasan review (positif, negatif, netral) + SOP monitoring',
      'Kalender posting 1 bulan (4-8 posting: event, offer, foto, update)',
      'Q&A Seeding: 10-15 FAQ dijawab sendiri di profil',
      'Panduan maintenance bulanan (PDF)',
    ],
    estimatedDays: 5,
    requirements: [
      'Akses email/domain bisnis untuk verifikasi (admin akses)',
      'Data NAP: Nama resmi, Alamat lengkap (kode pos), Telepon, Website',
      'Jam operasional lengkap (termasuk hari libur/khusus)',
      'Foto: min 10 foto (eksterior, interior, produk, tim, parkir, signage) - kami bantu kurasi',
      'Daftar layanan/produk dengan harga (untuk menu/produk GBP)',
      'Izin manajemen: klien tambahkan email kami sebagai "Manager" di GBP',
    ],
    revisionPolicy: 'Setup & Verifikasi: tidak ada revisi (proses Google). Optimasi konten: 1x revisi (review draft sebelum publish). Posting bulanan: 1x revisi/minggu. Maintenance lanjutan: paket terpisah (Rp 300.000/bulan).',
    deliveryMethod: 'Akses manajer GBP ditambahkan ke akun klien. Laporan & panduan via Email/Drive. Posting dilakukan langsung ke profil GBP klien. Call handover 30 menit.',
    tags: ['gbp', 'local-seo', 'verifikasi', 'review-management', 'posting-bulanan'],
  },
  {
    id: 'gbm-2',
    name: 'Local SEO & Citations Building (GBP + Maps Ranking)',
    category: 'google-bisnis-maps',
    price: 1500000,
    image: '📍',
    shortDescription: 'Optimasi GBP lanjutan + citation building 50+ direktori + schema markup + tracking ranking lokal.',
    longDescription: 'Paket Local SEO komprehensif untuk ranking Maps 3-pack. Termasuk: 1) Optimasi GBP lanjutan (kategori, atribut, deskripsi, foto, review generation campaign). 2) Citation Building: submit ke 50+ direktori lokal/nasional (Yellow Pages, Tokopedia, Bukalapak, Traveloka, TripAdvisor, dll) dengan NAP konsisten. 3) Schema Markup LocalBusiness di website (JSON-LD). 4) Review Generation: QR code meja/struk, email/SMS sequence, insentif etis. 5) Rank Tracking: monitoring posisi Maps untuk 20 keyword lokal (bulanan 3 bulan). 6) Laporan bulanan + action items.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Bisnis lokal kompetitif: restoran, klinik, bengkel, property, sekolah, toko retail, jasa darurat',
    deliverables: [
      'GBP optimal + review generation system (QR, template, SOP)',
      'Citation Report: 50+ direktori (status: submitted/approved/live, URL, login)',
      'Schema Markup LocalBusiness (file JSON-LD + panduan pasang ke WP/HTML)',
      'Rank Tracking Dashboard (20 keyword, 3 bulan, update mingguan)',
      'Laporan Bulanan (PDF): ranking, review, citation, traffic GBP Insight, action items',
      'Konsultasi bulanan 30 menit (Zoom/Meet) x 3 bulan',
    ],
    estimatedDays: 14,
    requirements: [
      'GBP sudah terverifikasi & dioptimasi dasar (atau beli paket Setup GBP dulu)',
      'Website dengan akses edit HTML/head (untuk schema markup)',
      'Daftar 20 keyword target lokal (contoh: "bengkel motor dekat sini", "restoran padang jakarta selatan")',
      'Budget/tools untuk review generation (QR code print, email marketing, SMS gateway)',
      'Akses GBP Insights (Manager/Owner) untuk tracking performa',
    ],
    revisionPolicy: 'Setup awal (GBP, Citation, Schema): 1x revisi. Bulanan: laporan & action items diskusi 30 menit. Perubahan keyword target: 1x gratis di bulan 1. Tambah keyword: Rp 25.000/keyword/bulan.',
    deliveryMethod: 'Citation report & schema file via Drive. Rank tracking dashboard (link live). GBP optimization dilakukan langsung. Laporan bulanan via Email. Call bulanan dijadwalkan.',
    tags: ['local-seo', 'citation-50', 'schema', 'rank-tracking', '3-bulan', 'review-gen'],
  },
];

export function getProductsByCategory(category: ProductCategory): Product[] {
  if (category === 'all') return PRODUCTS.filter(p => p.isActive);
  return PRODUCTS.filter(p => p.isActive && p.category === category);
}

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find(p => p.id === id);
}

/** Slug publik produk: slug database bila ada, selain itu turunan nama demo. */
export function getProductSlug(product: Product): string {
  return product.slug && product.slug.trim() !== '' ? product.slug : slugify(product.name);
}

export function getProductBySlug(slug: string): Product | undefined {
  const normalized = slug.trim().toLowerCase();
  return PRODUCTS.find(p => p.isActive && getProductSlug(p) === normalized);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Label harga siap tampil; custom_quote tidak boleh muncul sebagai Rp0. */
export function getProductPriceLabel(product: Product): string {
  if (product.priceLabel) return product.priceLabel;
  return formatRupiah(product.price);
}

/**
 * Konsultasi selektif: hanya produk yang memang memerlukan diskusi/penawaran.
 * Urutan: flag eksplisit → alur analisis/konsultasi → paket custom_quote.
 * Produk standar (unduh instan, desain, implementasi berharga tetap) tidak
 * menampilkan form konsultasi.
 */
export function isConsultationProduct(product: Product): boolean {
  if (product.requiresConsultation !== undefined) return product.requiresConsultation;
  if (product.orderFlow === 'analysis-consultation') return true;
  return Boolean(product.plans?.some((plan) => plan.billingType === 'custom_quote'));
}

export function getCategoryLabel(category: string): string {
  return CATEGORIES.find(c => c.id === category)?.name ?? category;
}

export function getCategoryIcon(category: string): string {
  return CATEGORIES.find(c => c.id === category)?.icon ?? '📦';
}

export function getActiveCategories(): { id: ProductCategory; name: string; icon: string; count: number }[] {
  return CATEGORIES.filter(c => c.id !== 'all').map(cat => ({
    ...cat,
    count: PRODUCTS.filter(p => p.isActive && p.category === cat.id).length,
  })).filter(cat => cat.count > 0);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export function getOrderFlowLabel(flow: OrderFlowType): string {
  const labels: Record<OrderFlowType, string> = {
    'instant-download': 'Unduh Instan',
    'custom-design': 'Desain Kustom',
    'website-app-automation': 'Implementasi Digital',
    'analysis-consultation': 'Konsultasi & Analisis',
  };
  return labels[flow];
}

export function getOrderFlowDescription(flow: OrderFlowType): string {
  const descriptions: Record<OrderFlowType, string> = {
    'instant-download': 'File digital siap unduh segera setelah pembayaran dikonfirmasi. Tidak ada proses revisi atau pengerjaan tambahan.',
    'custom-design': 'Proses: Brief → Pratinjau Desain → Revisi (sesuai ketentuan) → File Final. Cocok untuk desain, identitas visual, konten, presentasi.',
    'website-app-automation': 'Proses: Kebutuhan Awal → Konfirmasi Ruang Lingkup → Pengerjaan (Development/Setup) → Serah Terima & Pelatihan. Cocok untuk website, aplikasi, otomatisasi, local SEO teknis.',
    'analysis-consultation': 'Proses: Data Awal → Sesi Pemeriksaan/Audit → Rekomendasi / Hasil Konfigurasi. Cocok untuk audit, analisis strategi, setup Google Business Profile.',
  };
  return descriptions[flow];
}

export function getOrderFlowSteps(flow: OrderFlowType): { step: number; title: string; description: string }[] {
  const steps: Record<OrderFlowType, { step: number; title: string; description: string }[]> = {
    'instant-download': [
      { step: 1, title: 'Pilih Produk', description: 'Pilih produk file siap pakai dan lakukan pembayaran.' },
      { step: 2, title: 'Konfirmasi Pembayaran', description: 'Sistem memverifikasi pembayaran (otomatis/manual).' },
      { step: 3, title: 'Unduh File', description: 'Akses link unduh di halaman konfirmasi & email. File siap dipakai.' },
    ],
    'custom-design': [
      { step: 1, title: 'Brief & Persiapan', description: 'Isi formulir brief / kirim data & bahan baku yang dibutuhkan.' },
      { step: 2, title: 'Pratinjau Desain', description: 'Kami kirim konsep/desain awal untuk review Anda.' },
      { step: 3, title: 'Revisi', description: 'Berikan masukan. Revisi sesuai ketentuan (lihat detail produk).' },
      { step: 4, title: 'File Final', description: 'Setelah disetujui, file final dikirim dalam format yang disepakati.' },
    ],
    'website-app-automation': [
      { step: 1, title: 'Kebutuhan Awal', description: 'Diskusi kebutuhan, scope, timeline, dan teknologi yang dipakai.' },
      { step: 2, title: 'Konfirmasi Ruang Lingkup', description: 'Proposal detail & perjanjian scope. Pembayaran DP/mulai.' },
      { step: 3, title: 'Pengerjaan', description: 'Development/Setup/Implementasi dengan update berkala.' },
      { step: 4, title: 'Serah Terima', description: 'Demo/UAT, pelatihan, handover akses & dokumentasi.' },
    ],
    'analysis-consultation': [
      { step: 1, title: 'Data Awal', description: 'Kirim data/akses yang dibutuhkan (analytics, akun, dokumen, dll).' },
      { step: 2, title: 'Sesi Pemeriksaan', description: 'Audit/Analisis mendalam oleh konsultan (bisa live/async).' },
      { step: 3, title: 'Hasil & Rekomendasi', description: 'Laporan lengkap + sesi presentasi/Q&A. File hasil konfigurasi (jika ada).' },
    ],
  };
  return steps[flow];
}
import { EXTRA_PRODUCTS } from './products-extra'

export type ProductCategory =
  | 'all'
  | 'ebook'
  | 'undangan-desain'
  | 'website'
  | 'aplikasi'
  | 'presentasi-slide'
  | 'konten-medsos'
  | 'dokumen-legalitas'
  | 'identitas-mockup'
  | 'analisis-strategi'
  | 'ai-tools-automation'
  | 'kebutuhan-usaha';

export type OrderFlowType =
  | 'instant-download'
  | 'custom-design'
  | 'website-app-automation'
  | 'analysis-consultation'
  | 'legalitas-pengurusan'
  | 'brand-identity-kuliner';

export type BillingType = 'one_time' | 'monthly' | 'yearly' | 'custom_quote'

export type ProductKind =
  | 'physical'
  | 'digital'
  | 'service'
  | 'professional'
  | 'subscription'
  | 'hybrid'

export const PRODUCT_KIND_LABELS: Record<ProductKind, string> = {
  physical: 'Produk fisik',
  digital: 'Produk digital',
  service: 'Jasa / layanan',
  professional: 'Profesional',
  subscription: 'Berlangganan',
  hybrid: 'Hybrid',
}

export type SalesModel =
  | 'fixed'
  | 'variable'
  | 'quantity'
  | 'package'
  | 'subscription'
  | 'pay-per-use'
  | 'request-quotation'
  | 'custom-project'

export const SALES_MODEL_LABELS: Record<SalesModel, string> = {
  fixed: 'Harga tetap',
  variable: 'Harga bervariasi',
  quantity: 'Per jumlah',
  package: 'Paket',
  subscription: 'Berlangganan',
  'pay-per-use': 'Bayar per pemakaian',
  'request-quotation': 'Minta penawaran',
  'custom-project': 'Proyek khusus',
}

export type FulfillmentType =
  | 'internal'
  | 'vendor'
  | 'auto-digital'
  | 'manual-digital'
  | 'shipping'
  | 'license'
  | 'hybrid'

export const FULFILLMENT_TYPE_LABELS: Record<FulfillmentType, string> = {
  internal: 'Dikerjakan internal',
  vendor: 'Vendor',
  'auto-digital': 'Otomatis digital',
  'manual-digital': 'Manual digital',
  shipping: 'Pengiriman',
  license: 'Lisensi',
  hybrid: 'Hybrid',
}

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
  /** Taksonomi eksplisit Phase 1 (D-31); produk demo lama boleh kosong (diturunkan dari orderFlow). */
  productKind?: ProductKind;
  salesModel?: SalesModel;
  fulfillmentType?: FulfillmentType;
  sku?: string | null;
  /** Kunci template produk + versi yang dikunci produk (Phase 1). */
  templateKey?: string | null;
  templateVersion?: number | null;
  /** Kunci template form + versi yang dipakai intake produk (D-32 dual-run). */
  formTemplateKey?: string | null;
  formTemplateVersion?: number | null;
  /** Rating rata-rata (1-5), dari review terverifikasi. */
  rating?: number | null;
  /** Jumlah review terverifikasi. */
  reviewCount?: number | null;
  /** Badge untuk menonjolkan produk: 'terlaris' | 'rekomendasi' | 'baru' | null. */
  badge?: 'terlaris' | 'rekomendasi' | 'baru' | null;
  /** Fitur utama yang ditampilkan di kartu (max 4). */
  features?: string[];
  /** Apakah produk populer (untuk section rekomendasi). */
  isPopular?: boolean;
  /** Daftar URL gambar galeri produk (opsional). Ditampilkan di ProductDetail bila ada. */
  gallery?: string[];
  /** Daftar URL gambar pratinjau/contoh produk (opsional, hanya halaman detail). Maksimal 5 untuk ebook. */
  previewImages?: string[];
}

export const CATEGORIES: { id: ProductCategory; name: string; icon: string }[] = [
  { id: 'all', name: 'Semua', icon: '📦' },
  { id: 'analisis-strategi', name: 'Dashboard Analisis', icon: '📈' },
  { id: 'aplikasi', name: 'Aplikasi Usaha & Bisnis', icon: '📱' },
  { id: 'ai-tools-automation', name: 'AI Tools & Automation', icon: '🤖' },
  { id: 'kebutuhan-usaha', name: 'Kebutuhan Usaha & UMKM', icon: '🏪' },
  { id: 'ebook', name: 'Ebook', icon: '📘' },
  { id: 'undangan-desain', name: 'Undangan', icon: '💌' },
  { id: 'website', name: 'Website', icon: '🌐' },
  { id: 'dokumen-legalitas', name: 'Dokumen', icon: '📋' },
  { id: 'identitas-mockup', name: 'Desain & Cetak Usaha UMKM', icon: '🎨' },
  { id: 'konten-medsos', name: 'Konten & Media', icon: '📣' },
  { id: 'presentasi-slide', name: 'Presentasi & Proposal', icon: '📊' },
];

/** Grup kategori utama untuk filter UI (mengurangi decision paralysis).
    Setiap grup berisi sub-kategori produk yang relevan. */
export const CATEGORY_GROUPS: { id: string; name: string; icon: string; categories: ProductCategory[] }[] = [
  { id: 'all', name: 'Semua', icon: '📦', categories: ['all'] as ProductCategory[] },
  { id: 'instan', name: 'Produk Instan', icon: '⚡', categories: ['ebook', 'dokumen-legalitas', 'presentasi-slide'] },
  { id: 'desain', name: 'Desain & Undangan', icon: '🎨', categories: ['undangan-desain', 'identitas-mockup'] },
  { id: 'website', name: 'Website & Aplikasi', icon: '🌐', categories: ['website', 'aplikasi'] },
  { id: 'ai', name: 'AI Tools & Automation', icon: '🤖', categories: ['ai-tools-automation', 'analisis-strategi', 'konten-medsos'] },
  { id: 'umkm', name: 'Kebutuhan Usaha & UMKM', icon: '🏪', categories: ['kebutuhan-usaha'] },
];

export function getGroupCategories(groupId: string): ProductCategory[] {
  const group = CATEGORY_GROUPS.find((g) => g.id === groupId);
  if (!group) return ['all'] as ProductCategory[];
  if (group.id === 'all') return ['all'] as ProductCategory[];
  return group.categories;
}

export const PRODUCTS: Product[] = [
  // Ebook - Panduan Digital Marketing UMKM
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
    rating: 4.9,
    reviewCount: 127,
    badge: 'terlaris',
    features: [
      'PDF 80+ halaman siap unduh',
      'Template content calendar Excel/Sheets',
      'Checklist mingguan digital marketing',
      'Daftar tools gratis & berbayar',
    ],
    isPopular: true,
  },
  // Ebook - Template Keuangan Usaha Lengkap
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
    rating: 4.8,
    reviewCount: 89,
    badge: 'rekomendasi',
    features: [
      'Google Sheets + Excel offline',
      'Dashboard visual otomatis',
      'Siap laporan pajak',
      'Panduan singkat termasuk',
    ],
    isPopular: true,
  },
  // Desain Undangan Digital
  {
    id: 'undangan-1',
    name: 'Desain Undangan Digital Custom',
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
    rating: 4.9,
    reviewCount: 203,
    badge: 'terlaris',
    features: [
      'Desain custom tema pernikahan',
      'RSVP online terintegrasi Google Sheets',
      'Hosting 1 tahun gratis',
      'Gambar versi WhatsApp & Instagram',
    ],
    isPopular: true,
  },
  // Desain Undangan Cetak
  {
    id: 'undangan-2',
    name: 'Desain Undangan Cetak Custom',
    category: 'undangan-desain',
    price: 250000,
    image: '🎨',
    shortDescription: 'Desain + cetak kartu undangan fisik (A6/5x7 inch), finishing UV/foil. Harga produk per pieces; ongkir dikonfirmasi admin terpisah. (Demo)',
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
    deliveryMethod: 'Kartu fisik dicetak vendor setelah proof final disetujui pelanggan dan ongkir (tagihan terpisah) disetujui/dibayar/diverifikasi, lalu dikirim dengan kurir + nomor resi. File sumber diserahkan sesuai paket.',
    undanganDesainDetails: {
      eventTypes: 'Pernikahan, acara resmi, ulang tahun',
      resultFormat: 'Kartu fisik siap cetak + file sumber desain',
      fulfillmentType: 'cetak',
      designVariants: 'Premium UV/foil, klasik elegan',
      printSpecs: 'A6 (105x148mm) atau 5x7 inch; bahan/finishing dipilih pelanggan dari konfigurasi admin',
      revisionLimit: '3 kali revisi desain',
      requiresPreview: true,
      estimatedDuration: '4 hari kerja',
    },
    tags: ['siap-cetak', 'vektor', 'premium'],
    rating: 4.8,
    reviewCount: 156,
    badge: 'rekomendasi',
    features: [
      'PDF siap cetak 300 DPI CMYK',
      'File sumber AI/PSD included',
      'Finishing UV/Foil premium',
      '3x revisi desain',
    ],
    isPopular: true,
  },
  // Share Undangan Digital
  {
    id: 'undangan-3',
    name: 'Share Undangan Digital',
    category: 'undangan-desain',
    price: 75000,
    image: '📤',
    shortDescription: 'Pengiriman undangan digital ke daftar tamu via WhatsApp, Email, dan media sosial. Termasuk manajemen RSVP.',
    longDescription: 'Layanan pengiriman undangan digital ke daftar tamu Anda melalui WhatsApp, Email, Instagram, dan Facebook. Termasuk halaman RSVP online, manajemen konfirmasi kehadiran, dan laporan harian kehadiran tamu. Cocok untuk undangan pernikahan, ulang tahun, dan acara sosial yang ingin dijangkau secara massal dan cepat.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Calon pengantin, penyelenggara acara sosial, event organizer',
    deliverables: [
      'Undangan digital dikirim ke daftar kontak tamu via WhatsApp',
      'Undangan digital dikirim via Email dengan template responsif',
      'Posting undangan di media sosial (Instagram, Facebook)',
      'Halaman RSVP online terintegrasi',
      'Laporan konfirmasi kehadiran harian',
    ],
    estimatedDays: 2,
    requirements: [
      'Daftar kontak tamu (nama, nomor WhatsApp, email)',
      'File undangan digital (JPG/PNG/HTML) yang sudah jadi',
      'Teks sambutan dan pesan pengantar',
      'Jadwal pengiriman yang diinginkan',
    ],
    revisionPolicy: 'Tidak termasuk revisi desain. Revisi konten teks pengiriman maksimal 2 kali.',
    deliveryMethod: 'Undangan digital dikirim ke nomor WhatsApp dan email tamu sesuai daftar yang diberikan pelanggan. Konfirmasi RSVP dikumpulkan dan dilaporkan ke pelanggan harian.',
    undanganDesainDetails: {
      eventTypes: 'Pernikahan, ulang tahun, acara sosial, acara korporat',
      resultFormat: 'Undangan digital terkirim via WhatsApp/Email/media sosial',
      fulfillmentType: 'digital-dan-cetak',
      designVariants: 'Template siap pakai sesuai tema acara',
      printSpecs: '',
      revisionLimit: 'Tidak ada revisi desain',
      requiresPreview: false,
      estimatedDuration: '2 hari kerja',
    },
    tags: ['share', 'whatsapp', 'email', 'rsvp-online'],
    rating: 4.7,
    reviewCount: 89,
    badge: null,
    features: [
      'Pengiriman massal via WhatsApp & Email',
      'Posting media sosial (Instagram, Facebook)',
      'Halaman RSVP online',
      'Laporan kehadiran harian',
    ],
    isPopular: false,
  },
  // Cetak Undangan
  {
    id: 'undangan-4',
    name: 'Cetak Undangan',
    category: 'undangan-desain',
    price: 120000,
    image: '🖨️',
    shortDescription: 'Layanan cetak undangan fisik (A6/5x7 inch) dengan finishing standar. Desain harus sudah disediakan pelanggan atau beli paket desain terpisah.',
    longDescription: 'Layanan cetak undangan fisik untuk acara pernikahan, ulang tahun, dan acara formal. Format A6/5x7 inch dengan kertas art carton 260gsm standar, finishing laminasi matte/glossy. Pelanggan menyediakan file desain siap cetak (PDF 300 DPI, CMYK) atau membeli paket desain undangan terpisah. Ongkir dihitung terpisah berdasarkan alamat pengiriman dan jumlah cetak.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Pemilik desain undangan yang sudah siap cetak, calon pengantin, event organizer',
    deliverables: [
      'Undangan fisik dicetak (A6/5x7 inch)',
      'Kertas art carton 260gsm standar',
      'Finishing laminasi matte atau glossy',
      'Cutting sesuai ukuran undangan',
      'Pengemasan siap dikirim',
    ],
    estimatedDays: 5,
    requirements: [
      'File desain siap cetak (PDF 300 DPI, CMYK, dengan bleed 3mm)',
      'Jumlah cetak yang diinginkan',
      'Alamat pengiriman lengkap',
      'Preferensi finishing (laminasi matte/glossy)',
    ],
    revisionPolicy: 'Tidak termasuk revisi desain. Cetak dilakukan sesuai file yang disediakan pelanggan. Kesalahan cetak akibat file pelanggan tidak dapat diklaim.',
    deliveryMethod: 'Undangan dicetak oleh vendor kami setelah file disetujui dan pembayaran dicetak lunas. Diundirkan dengan kurir ke alamat pelanggan dengan nomor resi.',
    undanganDesainDetails: {
      eventTypes: 'Pernikahan, ulang tahun, acara formal, acara korporat',
      resultFormat: 'Undangan fisik dicetak (A6/5x7 inch)',
      fulfillmentType: 'cetak',
      designVariants: 'Kertas art carton 260gsm, laminasi matte/glossy',
      printSpecs: 'A6 (105x148mm) atau 5x7 inch; kertas art carton 260gsm; finishing laminasi',
      revisionLimit: 'Tidak ada revisi desain',
      requiresPreview: true,
      estimatedDuration: '5 hari kerja',
    },
    tags: ['cetak', 'fisik', 'kartu-undangan', 'percetakan'],
    rating: 4.6,
    reviewCount: 67,
    badge: null,
    features: [
      'Kartu fisik A6/5x7 inch',
      'Kertas art carton 260gsm',
      'Finishing laminasi matte/glossy',
      'Pengiriman dengan kurir + nomor resi',
    ],
    isPopular: false,
  },
  // Website - Landing Page UMKM Responsif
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
    rating: 4.9,
    reviewCount: 67,
    badge: 'terlaris',
    features: [
      'Single page modern & responsif',
      'CMS sederhana (Netlify/Decap CMS)',
      'Form kontak → Email/WhatsApp/Sheets',
      'Domain custom + SSL gratis',
    ],
    isPopular: true,
  },
  // Website - Company Profile Profesional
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
      domainHostingStatus: 'termasuk',
      estimatedDuration: '14 hari kerja',
      revisionLimit: 'Discovery 1x, Desain 2x, Konten CMS unlimited',
    },
    tags: ['cms-penuh', 'seo', 'multi-halaman', 'pelatihan'],
    rating: 4.8,
    reviewCount: 43,
    badge: 'rekomendasi',
    features: [
      '8-12 halaman + CMS penuh',
      'SEO on-page + schema markup',
      'Keamanan SSL + WAF + backup harian',
      'Pelatihan 1 jam + dukungan 30 hari',
    ],
    isPopular: true,
  },
  // Aplikasi - POS Kasir Sederhana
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
    rating: 4.7,
    reviewCount: 34,
    badge: 'rekomendasi',
    features: [
      'Offline-first: jalan tanpa internet',
      'Multi-pembayaran: Tunai, QRIS, Transfer',
      'Laporan harian/bulanan export Excel',
      'Update gratis 6 bulan',
    ],
    isPopular: true,
  },
  // Aplikasi - Stok & Pesanan Masuk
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
    rating: 4.8,
    reviewCount: 28,
    badge: 'terlaris',
    features: [
      'Web responsive + PWA Mobile',
      'Multi-gudang & role-based access',
      'Notifikasi WhatsApp stok minimum',
      'Docker deploy + dokumentasi API',
    ],
    isPopular: true,
  },
  // Presentasi - Template Pitch Deck Investor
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
    rating: 4.9,
    reviewCount: 91,
    badge: 'terlaris',
    features: [
      '20+ slide struktur YC/Sequoia',
      'PowerPoint + Google Slides + Canva',
      'Chart editable + ikon SVG bonus',
      'Panduan isi per slide (PDF 15 hal)',
    ],
    isPopular: true,
  },
  // Presentasi - Desain Keynote Custom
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
      'File PowerPoint (.pptx) - master slide & layout system',
      'Link Google Slides / Keynote / Canva',
      'Infografis & visualisasi data custom',
      'Animasi & transisi halus + speaker notes',
      'Panduan penggunaan & brand guideline singkat',
    ],
    estimatedDays: 5,
    requirements: [
      'Outline/materi presentasi (draft boleh kasar)',
      'Brand guideline: logo, warna, font, foto',
      'Data untuk divisualisasikan (angka, grafik, tabel)',
      'Preferensi gaya: korporat, kreatif, minimalis, dll',
      'Durasi presentasi & jumlah slide estimasi',
    ],
    revisionPolicy: 'Struktur cerita: 1x revisi. Desain master/layout: 2x revisi. Konten slide: revisi tidak terbatas hingga puas (max 3 putaran mayor).',
    deliveryMethod: 'File final dikirim via Google Drive/Email. Format: PPTX + GSlides + Canva + PDF. Revisi via komentar di file/Drive.',
    tags: ['custom-storyline', 'infografis', 'multi-format', 'animasi'],
    rating: 4.8,
    reviewCount: 52,
    badge: 'rekomendasi',
    features: [
      'Storyline & struktur cerita custom',
      'Infografis & visualisasi data',
      'Animasi/transisi + speaker notes',
      'PPTX + GSlides + Canva + PDF',
    ],
    isPopular: true,
  },

  // ==================== DASHBOARD ANALISIS ====================
  {
    id: 'analisis-1',
    name: 'Audit Digital & Riset Pasar UMKM',
    category: 'analisis-strategi',
    price: 1200000,
    image: '📈',
    shortDescription: 'Analisis kompetitor, SWOT, dan rekomendasi strategi digital 30 hari untuk usaha kecil.',
    longDescription: 'Lengkapnya: audit kehadiran digital usaha (Google Maps, media sosial, website), riset kompetitor lokal, analisis SWOT, profiling audiens, dan rekomendasi strategi digital 30 hari yang dapat langsung diterapkan. Cocok untuk pemilik UMKM yang ingin meningkatkan visibilitas dan penjualan online.',
    isDemo: true,
    isActive: true,
    orderFlow: 'analysis-consultation',
    targetAudience: 'Pemilik UMKM, toko lokal, warung, kafe, bengkel, salon, klinik kecil',
    deliverables: [
      'Laporan audit digital (PDF, 15-20 halaman)',
      'Analisis kompetitor 3-5 pemain lokal',
      'Matriks SWOT usaha Anda',
      'Profiling audiens target',
      'Strategi digital 30 hari dengan rencana aksi',
      'Sesi konsultasi hasil 1x via WhatsApp/video call (60 menit)',
    ],
    estimatedDays: 7,
    requirements: [
      'Nama usaha, alamat, dan kontak',
      'Link media sosial dan Google Business Profile (jika ada)',
      'Daftar produk/layanan utama dan harga',
      'Target pelanggan (jika sudah diketahui)',
      '3 nama kompetitor utama (jika diketahui)',
    ],
    revisionPolicy: 'Strategi: 1x revisi. Laporan: dapat direvisi konten sesuai temuan audit.',
    deliveryMethod: 'Laporan dikirim via email dan Google Drive. Sesi konsultasi dijadwalkan setelah pelanggan menerima laporan.',
    tags: ['audit-digital', 'swot', 'kompetitor', 'strategi-30-hari', 'umkm'],
    rating: 4.7,
    reviewCount: 34,
    badge: null,
    features: [
      'Audit kehadiran digital lengkap',
      'Analisis SWOT & kompetitor',
      'Strategi digital 30 hari',
      'Sesi konsultasi 60 menit',
    ],
  },
  {
    id: 'analisis-2',
    name: 'Analisis Unit Ekonomi & Harga Produk',
    category: 'analisis-strategi',
    price: 850000,
    image: '💰',
    shortDescription: 'Hitung biaya produksi, margin keuntungan, dan titik impas untuk menetapkan harga jual yang tepat.',
    longDescription: 'Layanan analisis keuangan sederhana untuk UMKM: analisis biaya produksi (bahan, tenaga kerja, overhead), perhitungan margin keuntungan, titik impas (break-even), dan rekomendasi harga jual optimal. Dilengkapi spreadsheet perhitungan yang bisa Anda gunakan berulang.',
    isDemo: true,
    isActive: true,
    orderFlow: 'analysis-consultation',
    targetAudience: 'Produsen kecil, kuliner, craft, retail, jasa produksi',
    deliverables: [
      'Spreadsheet perhitungan biaya & margin (Excel/Google Sheets)',
      'Analisis titik impas (break-even analysis)',
      'Rekomendasi harga jual 3 skenario (hemat, standar, premium)',
      'Laporan analisis keuangan sederhana (PDF)',
      'Panduan pencatatan keuangan harian',
    ],
    estimatedDays: 5,
    requirements: [
      'Daftar bahan bahan/biaya produksi per unit',
      'Biaya tenaga kerja dan overhead',
      'Harga jual saat ini (jika sudah ada)',
      'Volume produksi/penjualan per bulan (estimasi)',
      'Biaya pemasaran dan operasional lain',
    ],
    revisionPolicy: 'Perhitungan: 2x revisi. Harga rekomendasi: dapat disesuaikan sesuai masukan pelanggan.',
    deliveryMethod: 'File spreadsheet dan laporan PDF dikirim via email dan Google Drive.',
    tags: ['unit-ekonomi', 'titik-impas', 'margin', 'harga-produk', 'keuangan'],
    rating: 4.6,
    reviewCount: 28,
    badge: null,
    features: [
      'Analisis biaya produksi lengkap',
      'Perhitungan titik impas',
      '3 skenario harga jual',
      'Spreadsheet reusable',
    ],
  },

  // ==================== APLIKASI USAHA & BISNIS ====================
  {
    id: 'app-1',
    name: 'Aplikasi Kasir & Penjualan Toko (POS Sederhana)',
    category: 'aplikasi',
    price: 2500000,
    image: '💳',
    shortDescription: 'Aplikasi kasir sederhana untuk catat penjualan, stok, dan laporan harian toko kecil.',
    longDescription: 'Aplikasi kasir web-based untuk UMKM retail: pencatatan transaksi penjualan, manajemen stok produk, laporan penjualan harian/bulanan, dan export laporan ke Excel. Akses dari laptop atau tablet. Tidak memerlukan hardware mahal.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Toko kelontong, warung, toko pakaian, toko elektronik kecil, toko obat',
    deliverables: [
      'Akses aplikasi kasir web-based (URL pribadi)',
      'Akun admin + akun kasir (2 user)',
      'Manajemen produk dan stok (max 500 SKU)',
      'Laporan penjualan harian & bulanan',
      'Export data ke Excel/CSV',
      'Panduan penggunaan & setup awal',
    ],
    estimatedDays: 10,
    requirements: [
      'Daftar produk awal (nama, harga, stok awal)',
      'Nama toko dan logo (opsional)',
      'Akun Google untuk akses aplikasi',
      'Perangkat laptop/tablet untuk kasir',
      'Koneksi internet stabil',
    ],
    revisionPolicy: 'Setup awal: 1x revisi konfigurasi. Fitur baru: ditanggung sebagai pesanan terpisah.',
    deliveryMethod: 'Akses aplikasi dikirim via email setelah setup selesai. Training penggunaan 1x via video call (60 menit).',
    tags: ['kasir', 'pos', 'penjualan', 'stok', 'laporan'],
    rating: 4.5,
    reviewCount: 19,
    badge: null,
    features: [
      'Catat transaksi penjualan cepat',
      'Manajemen stok otomatis',
      'Laporan harian & bulanan',
      'Export ke Excel',
      'Web-based (buka dari browser)',
    ],
  },
  {
    id: 'app-2',
    name: 'Aplikasi Booking & Jadwal Layanan',
    category: 'aplikasi',
    price: 1800000,
    image: '📅',
    shortDescription: 'Sistem booking online untuk usaha jasa: salon, klinik, bengkel, konsultan, dan pelatihan.',
    longDescription: 'Aplikasi booking untuk usaha jasa: pelanggan bisa janji temu online, lihat jadwal ketersediaan, dan menerima konfirmasi. Admin mengelola jadwal, layanan, dan pelanggan. Cocok untuk salon, klinik kecantikan, bengkel, konsultan bisnis, dan pengajar privat.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Salon kecantikan, klinik gigi/kesehatan, bengkel, konsultan, pengajar privat, studio yoga',
    deliverables: [
      'Halaman booking pelanggan (link pribadi)',
      'Dashboard admin untuk kelola jadwal & layanan',
      'Manajemen pelanggan dan riwayat janji temu',
      'Notifikasi janji temu via WhatsApp (template)',
      'Laporan janji temu harian/bulanan',
      'Integrasi Google Calendar (opsional)',
    ],
    estimatedDays: 12,
    requirements: [
      'Daftar layanan dan durasi masing-masing',
      'Jadwal buka dan jam operasional',
      'Harga layanan',
      'Daftar staf/pelaksana (jika ada)',
      'Nomor WhatsApp untuk notifikasi',
    ],
    revisionPolicy: 'Konfigurasi awal: 1x revisi. Fitur tambahan: pesanan terpisah.',
    deliveryMethod: 'Link booking dan dashboard admin dikirim via email. Setup jadwal awal dilakukan bersama admin.',
    tags: ['booking', 'janji-temu', 'jadwal', 'jasa', 'salon', 'klinik'],
    rating: 4.4,
    reviewCount: 15,
    badge: null,
    features: [
      'Booking online pelanggan',
      'Kelola jadwal admin',
      'Notifikasi WhatsApp',
      'Laporan janji temu',
      'Integrasi Google Calendar',
    ],
  },

  // ==================== AI TOOLS & AUTOMATION ====================
  {
    id: 'ai-1',
    name: 'AI Copywriting untuk Iklan & Media Sosial',
    category: 'ai-tools-automation',
    price: 350000,
    image: '🤖',
    shortDescription: 'Micro-app AI untuk generate caption, teks iklan, dan deskripsi produk dalam hitungan detik.',
    longDescription: 'Alat AI ringan untuk membuat teks pemasaran: caption Instagram/TikTok, teks iklan Facebook/Google, deskripsi produk toko online, dan email pemasaran. Pilih tone (profesional, santai, promosif), hasil siap pakai. Paket bulanan dengan kuota generate.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Pemilik toko online, content creator, tim pemasaran kecil, freelancer copywriter',
    deliverables: [
      'Akses micro-app AI copywriting (web-based)',
      'Kuota 100 generate teks per bulan',
      'Template caption, iklan, dan deskripsi produk',
      'Pilihan tone bahasa Indonesia',
      'Riwayat generate yang tersimpan',
    ],
    estimatedDays: 1,
    requirements: [
      'Akun Google untuk login aplikasi',
      'Deskripsi singkat produk/usaha Anda',
      'Target audiens (opsional)',
      'Platform tujuan (Instagram, TikTok, Facebook, dll)',
    ],
    revisionPolicy: 'Hasil AI generate: dapat dire-generate sekuota yang tersedia. Tidak ada revisi manual.',
    deliveryMethod: 'Akses aplikasi dikirim via email setelah pembayaran diverifikasi. Aktivasi dalam 1x24 jam.',
    tags: ['ai-copywriting', 'caption', 'iklan', 'deskripsi-produk', 'media-sosial'],
    rating: 4.3,
    reviewCount: 41,
    badge: null,
    features: [
      'Generate teks pemasaran instan',
      '100 kuota per bulan',
      'Tone bahasa Indonesia',
      'Template siap pakai',
      'Riwayat generate tersimpan',
    ],
  },
  {
    id: 'ai-2',
    name: 'Otomatisasi Invoice & Reminder Pembayaran',
    category: 'ai-tools-automation',
    price: 500000,
    image: '🧾',
    shortDescription: 'Otomatisasi pembuatan invoice dan pengingat pembayaran otomatis ke pelanggan via WhatsApp/Email.',
    longDescription: 'Sistem otomatis untuk UMKM: buat invoice otomatis dari data transaksi, kirim ke pelanggan via WhatsApp/Email, dan pengingat pembayaran otomatis sebelum/jatuh tempo. Terintegrasi dengan catatan keuangan sederhana. Kurangi keterlambatan pembayaran pelanggan.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Freelancer, kontraktor kecil, toko B2B, jasa konsultasi, produsen kecil',
    deliverables: [
      'Sistem pembuatan invoice otomatis',
      'Pengiriman invoice via WhatsApp & Email',
      'Pengingat pembayaran otomatis (H-1 dan D+1)',
      'Dashboard pelunasan & piutang',
      'Export laporan piutang ke Excel',
      'Template invoice sesuai branding usaha',
    ],
    estimatedDays: 7,
    requirements: [
      'Daftar pelanggan dan kontak (WhatsApp/Email)',
      'Data transaksi awal (jika sudah ada)',
      'Branding usaha: logo dan warna',
      'Nomor WhatsApp bisnis',
      'Email bisnis',
    ],
    revisionPolicy: 'Setup template: 1x revisi. Alur otomatisasi: dapat disesuaikan 1x setelah penggunaan awal.',
    deliveryMethod: 'Akses sistem dikirim via email. Setup awal (template dan kontak) dilakukan bersama tim kami via video call.',
    tags: ['invoice', 'pengingat-pembayaran', 'piutang', 'otomatisasi', 'whatsapp'],
    rating: 4.6,
    reviewCount: 23,
    badge: null,
    features: [
      'Buat invoice otomatis',
      'Kirim via WhatsApp & Email',
      'Pengingat otomatis jatuh tempo',
      'Dashboard piutang',
      'Export laporan Excel',
    ],
  },

  // ==================== KEBUTUHAN USAHA & UMKM ====================
  {
    id: 'umkm-1',
    name: 'LEGALITAS USAHA PERORANGAN / UMKM',
    category: 'kebutuhan-usaha',
    price: 750000,
    image: '📄',
    shortDescription: 'Pengurusan lengkap NIB, NPWP, dan izin usaha perorangan/UMKM hingga selesai (terima beres). Kami handle semua proses, Anda terima dokumen fisik.',
    longDescription: 'Layanan "terima beres" pengurusan legalitas usaha perorangan/UMKM: pendaftaran NIB melalui OSS, pendaftaran NPWP, serta izin usaha yang diperlukan. Kami menangani seluruh proses mulai dari persiapan dokumen, pengisian formulir, submit ke instansi, hingga pengambilan dan pengiriman dokumen fisik (hardcopy) ke alamat Anda. Anda hanya perlu menyediakan dokumen yang diminta, sisanya kami uruskan.',
    isDemo: true,
    isActive: true,
    orderFlow: 'legalitas-pengurusan',
    targetAudience: 'Pemilik warung, toko kecil, bengkel, salon, kontraktor kecil, koperasi, UMKM perorangan',
    deliverables: [
      'NIB (Nomor Induk Berusaha) resmi dari OSS - hardcopy & softcopy',
      'NPWP Usaha Perorangan - hardcopy & softcopy',
      'Izin usaha sesuai KBLI (jika diperlukan) - hardcopy & softcopy',
      'Salinan lengkap formulir & bukti submit ke instansi',
      'Pendampingan konsultasi 3x via WhatsApp/video call selama proses',
      'Pengiriman dokumen fisik (hardcopy) ke alamat Anda via JNE/J&T',
    ],
    estimatedDays: 14,
    requirements: [
      'KTP pemilik usaha (foto/scan jelas)',
      'Kartu Keluarga (KK) pemilik usaha',
      'Surat keterangan domisili usaha (SKDU) atau surat dari RT/RW',
      'Foto tempat usaha (depan toko dan dalam ruangan)',
      'NPWP pribadi pemilik (jika sudah ada, opsional)',
    ],
    revisionPolicy: 'Proses pengurusan: revisi data sesuai kebutuhan instansi. Penerbitan resmi: kewenangan pemerintah. Kami handle hingga terbit & kirim hardcopy.',
    deliveryMethod: 'Dokumen digital (PDF) dikirim via email & WhatsApp. Dokumen fisik (hardcopy asli) dikirim via kurir JNE/J&T ke alamat Anda. Tracking number disediakan.',
    tags: ['nib', 'npwp', 'oss', 'izin-usaha', 'pendaftaran', 'legalitas-perorangan', 'terima-beres'],
    rating: 4.4,
    reviewCount: 31,
    badge: null,
    features: [
      'Pengurusan NIB via OSS (terima beres)',
      'Pengurusan NPWP Usaha Perorangan',
      'Pengurusan Izin Usaha sesuai KBLI',
      'Konsultasi 3x WhatsApp/Video Call',
      'Kirim Hardcopy Dokumen Asli ke Alamat Anda',
    ],
  },
  {
    id: 'umkm-2',
    name: 'LEGALITAS USAHA PT (PERSEROAN TERBATAS)',
    category: 'kebutuhan-usaha',
    price: 2500000,
    image: '🏢',
    shortDescription: 'Pengurusan lengkap legalitas PT: akta pendirian, NIB, NPWP, SK AHU hingga selesai (terima beres). Kami handle notaris, OSS, DJP, AHU - Anda terima dokumen fisik.',
    longDescription: 'Layanan "terima beres" pengurusan legalitas Perseroan Terbatas (PT) lengkap: pembuatan akta pendirian via notaris mitra, pendaftaran NIB melalui OSS, pendaftaran NPWP Perusahaan, pencatatan AHU (Kemenkumham), serta izin usaha sesuai KBLI. Kami menangani seluruh proses end-to-end: koordinasi notaris, pengisian OSS, submit ke DJP & AHU, follow up hingga terbit, pengambilan dokumen asli, dan pengiriman hardcopy ke alamat Anda. Anda hanya perlu menyediakan data & KTP direksi/komisaris, sisanya kami uruskan.',
    isDemo: true,
    isActive: true,
    orderFlow: 'legalitas-pengurusan',
    targetAudience: 'Pendiri startup, pemilik UMKM yang ingin upgrade ke PT, investor, perusahaan kecil menengah',
    deliverables: [
      'Akta Pendirian PT (asli dari notaris) - hardcopy & softcopy',
      'SK Pengesahan AHU (Kemenkumham) - hardcopy & softcopy',
      'NIB Perusahaan (OSS) - hardcopy & softcopy',
      'NPWP Perusahaan (DJP) - hardcopy & softcopy',
      'Izin usaha sesuai KBLI (jika diperlukan) - hardcopy & softcopy',
      'Salinan lengkap formulir & bukti submit ke notaris/OSS/DJP/AHU',
      'Pendampingan konsultasi 4x via WhatsApp/video call selama proses',
      'Pengiriman dokumen fisik (hardcopy asli: akta, SK AHU, NIB, NPWP) via kurir ke alamat Anda',
    ],
    estimatedDays: 21,
    requirements: [
      'Nama PT yang diusulkan (minimal 3 alternatif nama)',
      'KTP semua Direksi & Komisaris (foto/scan jelas)',
      'NPWP semua Direksi & Komisaris',
      'Data alamat kantor PT (beserta bukti kepemilikan/sewa)',
      'Struktur kepemilikan saham (persentase per pemegang saham)',
      'Bidang usaha & KBLI yang diinginkan',
      'Modal disetor (bukti setoran modal minimal 25% dari modal disetor)',
    ],
    revisionPolicy: 'Data akta/perusahaan: revisi sebelum ditandatangani notaris. Proses OSS/DJP/AHU: kami handle revisi sesuai masukan instansi. Penerbitan resmi: kewenangan instansi. Kami handle hingga terbit & kirim hardcopy.',
    deliveryMethod: 'Dokumen digital (PDF scan) dikirim via email & WhatsApp segera terbit. Dokumen fisik asli (Akta, SK AHU, NIB, NPWP) dikirim via kurir JNE/J&T dengan asuransi ke alamat Anda. Tracking number disediakan.',
    tags: ['pt', 'legalitas-pt', 'akta-pendirian', 'nib-pt', 'npwp-pt', 'sk-ahu', 'terima-beres'],
    rating: 4.6,
    reviewCount: 42,
    badge: 'rekomendasi',
    features: [
      'Akta Pendirian via Notaris Mitra',
      'SK Pengesahan AHU (Kemenkumham)',
      'NIB Perusahaan via OSS',
      'NPWP Perusahaan via DJP',
      'Izin Usaha Sesuai KBLI',
      'Konsultasi 4x WhatsApp/Video Call',
      'Kirim Hardcopy Semua Dokumen Asli ke Alamat Anda',
    ],
  },
  {
    id: 'umkm-3',
    name: 'LEGALITAS USAHA CV USAHA',
    category: 'kebutuhan-usaha',
    price: 1800000,
    image: '📋',
    shortDescription: 'Pengurusan lengkap legalitas CV: akta pendirian, NIB, NPWP, pencatatan AHU hingga selesai (terima beres). Kami handle notaris, OSS, DJP, AHU - Anda terima dokumen fisik.',
    longDescription: 'Layanan "terima beres" pengurusan legalitas Commanditaire Vennootschap (CV) lengkap: pembuatan akta pendirian CV via notaris mitra, pendaftaran NIB melalui OSS, pendaftaran NPWP CV, pencatatan AHU (Kemenkumham), serta izin usaha sesuai KBLI. Kami menangani seluruh proses end-to-end: koordinasi notaris, pengisian OSS, submit ke DJP & AHU, follow up hingga terbit, pengambilan dokumen asli, dan pengiriman hardcopy ke alamat Anda. Anda hanya perlu menyediakan data & KTP sekutu aktif/pengurus, sisanya kami uruskan.',
    isDemo: true,
    isActive: true,
    orderFlow: 'legalitas-pengurusan',
    targetAudience: 'Pemilik CV, sekutu aktif, pengurus usaha, startup berbentuk CV, profesional (dokter, notaris, arsitek, konsultan)',
    deliverables: [
      'Akta Pendirian CV (asli dari notaris) - hardcopy & softcopy',
      'Bukti Pencatatan AHU (Kemenkumham) - hardcopy & softcopy',
      'NIB CV (OSS) - hardcopy & softcopy',
      'NPWP CV (DJP) - hardcopy & softcopy',
      'Izin usaha sesuai KBLI (jika diperlukan) - hardcopy & softcopy',
      'Surat Kuasa Khusus & Pernyataan Sekutu (jika diperlukan)',
      'Salinan lengkap formulir & bukti submit ke notaris/OSS/DJP/AHU',
      'Pendampingan konsultasi 3x via WhatsApp/video call selama proses',
      'Pengiriman dokumen fisik (hardcopy asli: akta, bukti AHU, NIB, NPWP) via kurir ke alamat Anda',
    ],
    estimatedDays: 18,
    requirements: [
      'Nama CV yang diusulkan (minimal 3 alternatif nama)',
      'KTP semua Sekutu Aktif & Pengurus (foto/scan jelas)',
      'NPWP semua Sekutu Aktif & Pengurus',
      'Data alamat kantor CV (beserta bukti kepemilikan/sewa)',
      'Struktur modal & pembagian keuntungan/rugi per sekutu',
      'Bidang usaha & KBLI yang diinginkan',
      'Data kontak (WhatsApp & Email) sekutu aktif/pengurus',
    ],
    revisionPolicy: 'Data akta/CV: revisi sebelum ditandatangani notaris. Proses OSS/DJP/AHU: kami handle revisi sesuai masukan instansi. Penerbitan resmi: kewenangan instansi. Kami handle hingga terbit & kirim hardcopy.',
    deliveryMethod: 'Dokumen digital (PDF scan) dikirim via email & WhatsApp segera terbit. Dokumen fisik asli (Akta, Bukti AHU, NIB, NPWP) dikirim via kurir JNE/J&T dengan asuransi ke alamat Anda. Tracking number disediakan.',
    tags: ['cv', 'legalitas-cv', 'akta-pendirian-cv', 'nib-cv', 'npwp-cv', 'pencatatan-ahu', 'sekutu-aktif', 'terima-beres'],
    rating: 4.5,
    reviewCount: 28,
    badge: null,
    features: [
      'Akta Pendirian CV via Notaris Mitra',
      'Pencatatan AHU (Kemenkumham)',
      'NIB CV via OSS',
      'NPWP CV via DJP',
      'Izin Usaha Sesuai KBLI',
      'Konsultasi 3x WhatsApp/Video Call',
      'Kirim Hardcopy Semua Dokumen Asli ke Alamat Anda',
    ],
  },

  // ==================== EBOOK (tambahan) ====================
  {
    id: 'ebook-3',
    name: 'Ebook Cara Membuka Warung/Kafe Kecil',
    category: 'ebook',
    price: 55000,
    image: '☕',
    shortDescription: 'Panduan lengkap membuka warung atau kafe kecil: izin, menu, harga, dan operasi harian.',
    longDescription: 'Ebook praktis untuk pemula yang ingin buka warung/kafe: dari survey lokasi, izin usaha, pembuatan menu, penentuan harga, sampai operasi harian dan manajemen stok. Dilengkapi template SOP dan daftar harga contoh.',
    isDemo: true,
    isActive: true,
    orderFlow: 'instant-download',
    targetAudience: 'Pengusaha kuliner pemula, penggemar kopi, pecinta masakan rumah',
    deliverables: [
      'File PDF ebook (60+ halaman)',
      'Template SOP operasi warung/kafe',
      'Daftar harga menu contoh',
      'Checklist persiapan pembukaan usaha',
      'Daftar supplier bahan baku',
    ],
    estimatedDays: 0,
    requirements: ['Tidak memerlukan persiapan khusus, siap unduh setelah pembayaran'],
    revisionPolicy: 'Produk file siap pakai: tidak ada revisi konten. File rusak diganti gratis dalam 7 hari.',
    deliveryMethod: 'Unduh instan via halaman konfirmasi pembayaran dan email. Link unduh berlaku 30 hari, maksimal 5 kali unduh.',
    tags: ['warung', 'kafe', 'kuliner', 'pembuka-usaha', 'sop'],
    rating: 4.7,
    reviewCount: 89,
    badge: null,
    features: [
      'PDF 60+ halaman siap unduh',
      'Template SOP operasi',
      'Daftar harga menu contoh',
      'Checklist pembukaan usaha',
      'Daftar supplier',
    ],
  },

  // ==================== WEBSITE (tambahan) ====================
  {
    id: 'website-3',
    name: 'Website Profil Perusahaan 3-5 Halaman',
    category: 'website',
    price: 1500000,
    image: '🏢',
    shortDescription: 'Website profil perusahaan profesional dengan halaman tentang, produk, layanan, dan kontak.',
    longDescription: 'Website profil perusahaan statis 3-5 halaman (Home, Tentang Kami, Produk/Layanan, Kontak, dan Blog opsional). Desain responsif, cepat dimuat, SEO dasar, dan kontak form. Cocok untuk UMKM yang ingin hadir online dengan profesional.',
    isDemo: true,
    isActive: true,
    orderFlow: 'website-app-automation',
    targetAudience: 'Perusahaan kecil, konsultan, agensi, kontraktor, toko besar',
    deliverables: [
      'Website 3-5 halaman (responsif)',
      'Desain sesuai branding usaha',
      'Halaman kontak dengan form & peta',
      'SEO dasar (meta tag, deskripsi)',
      'Hosting 1 tahun + domain .com/.id (pertama)',
      'Training mengelola konten sederhana',
    ],
    estimatedDays: 14,
    requirements: [
      'Nama perusahaan dan logo',
      'Konten tentang perusahaan (draft boleh kasar)',
      'Daftar produk/layanan dan deskripsi',
      'Foto perusahaan/produk (jika ada)',
      'Kontak: alamat, telepon, email, WhatsApp',
      'Preferensi warna dan gaya desain',
    ],
    revisionPolicy: 'Desain halaman utama: 2x revisi. Konten halaman lain: revisi tidak terbatas hingga puas (max 3 putaran mayor).',
    deliveryMethod: 'Website live dikirim via email dengan akses admin. Domain dan hosting diaktifkan setelah data pelengkap diterima.',
    tags: ['website-profil', 'corporate', 'responsif', 'seo', 'hosting'],
    rating: 4.6,
    reviewCount: 22,
    badge: null,
    features: [
      '3-5 halaman responsif',
      'Desain branding usaha',
      'SEO dasar',
      'Hosting 1 tahun + domain',
      'Training mengelola konten',
    ],
  },

  // ==================== DOKUMEN ====================
  {
    id: 'dokumen-1',
    name: 'SOP Operasional Toko/Warung',
    category: 'dokumen-legalitas',
    price: 450000,
    image: '📋',
    shortDescription: 'Draf SOP operasional toko atau warung: pembuka, penutup, stok, dan pelayanan pelanggan.',
    longDescription: 'Standard Operating Procedure (SOP) untuk operasi harian toko/warung: pembukaan toko, penutupan toko, manajemen stok, pelayanan pelanggan, penanganan keluhan, dan keamanan. Draf dapat diedit sesuai kebutuhan usaha Anda.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Pemilik toko, warung, kafe kecil, toko eceran',
    deliverables: [
      'Draf SOP operasional (DOCX/PDF, 8-12 halaman)',
      'Pembuka & penutupan toko checklist',
      'Manajemen stok & inventori',
      'Panduan pelayanan pelanggan',
      'Penanganan keluhan & pengembalian barang',
      '1x revisi konten',
    ],
    estimatedDays: 5,
    requirements: [
      'Jenis usaha dan ukuran toko',
      'Jam operasional dan jumlah karyawan',
      'Produk yang dijual',
      'Proses pelayanan pelanggan saat ini',
      'Aturan internal yang sudah ada (jika ada)',
    ],
    revisionPolicy: 'Konten SOP: 1x revisi. Penyesuaian proses: dapat ditambahkan sebagai pesanan baru.',
    deliveryMethod: 'File DOCX dan PDF dikirim via email dan Google Drive.',
    tags: ['sop', 'operasional', 'toko', 'warung', 'prosedur'],
    rating: 4.5,
    reviewCount: 18,
    badge: null,
    features: [
      'Draf SOP 8-12 halaman',
      'Checklist pembuka/penutup',
      'Manajemen stok',
      'Panduan pelayanan pelanggan',
      '1x revisi konten',
    ],
  },

  // ==================== DESAIN & CETAK USAHA UMKM ====================
  {
    id: 'design-1',
    name: 'Paket Logo & Identitas Usaha',
    category: 'identitas-mockup',
    price: 750000,
    image: '🎨',
    shortDescription: 'Desain logo usaha lengkap dengan brand guideline sederhana dan file siap cetak.',
    longDescription: 'Paket identitas usaha: 3 konsep logo, 1 logo final dalam berbagai variasi (warna, hitam-putih, vertikal, horizontal), warna & font primer, dan panduan penggunaan logo. Output: file vektor (AI/EPS/SVG), PNG transparan, dan PDF siap cetak.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Pemilik usaha baru, rebranding usaha, startup kecil, toko online',
    deliverables: [
      '3 konsep logo awal',
      '1 logo final + variasi (warna, B&W, vertikal, horizontal)',
      'Brand guideline: warna, font, aturan pakai',
      'File vektor: AI, EPS, SVG',
      'File PNG transparan berbagai ukuran',
      'File PDF siap cetak',
    ],
    estimatedDays: 7,
    requirements: [
      'Nama usaha dan tagline (jika ada)',
      'Bidang usaha dan target pelanggan',
      'Preferensi warna dan gaya (minimalis, modern, klasik, dll)',
      'Referensi logo yang disukai (jika ada)',
      'Simbol atau elemen yang ingin dimasukkan (opsional)',
    ],
    revisionPolicy: 'Konsep: 3 putaran revisi. Logo final: 2 putaran revisi minor.',
    deliveryMethod: 'File desain dikirim via Google Drive/Email. Format: AI, EPS, SVG, PNG, PDF.',
    tags: ['logo', 'identitas-usaha', 'branding', 'desain-logo', 'vektor'],
    rating: 4.7,
    reviewCount: 43,
    badge: null,
    features: [
      '3 konsep logo',
      'Logo final + variasi',
      'Brand guideline',
      'File vektor siap cetak',
      'PNG transparan',
    ],
  },
  {
    id: 'design-2',
    name: 'Kartu Nama & Kop Surat Perusahaan',
    category: 'identitas-mockup',
    price: 450000,
    image: '🃏',
    shortDescription: 'Desain kartu nama dan kop surat profesional sesuai branding usaha Anda.',
    longDescription: 'Desain kartu nama (depan-belakang) dan kop surat (letterhead) dengan desain konsisten sesuai logo dan warna usaha. Termasuk file siap cetak untuk percetakan lokal. Cocok untuk memperkokoh citra profesional usaha.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Perusahaan kecil, konsultan, freelancer, toko, bengkel',
    deliverables: [
      'Desain kartu nama (depan & belakang)',
      'Desain kop surat (letterhead)',
      'File siap cetak: PDF, AI, atau EPS',
      'File preview untuk direview sebelum cetak',
      'Panduan pencetakan (ukuran, kertas, finishing)',
      '1x revisi desain',
    ],
    estimatedDays: 5,
    requirements: [
      'Logo usaha (file vektor atau PNG berkualitas tinggi)',
      'Nama dan jabatan untuk kartu nama',
      'Alamat, telepon, email, website, media sosial',
      'Warna dan font usaha (jika sudah ada)',
      'Jumlah karyawan yang butuh kartu nama (opsional)',
    ],
    revisionPolicy: 'Desain: 1x revisi. Sesuai keterbatasan percetakan fisik.',
    deliveryMethod: 'File siap cetak dikirim via email dan Google Drive. Pencetakan fisik ditangani pelanggan.',
    tags: ['kartu-nama', 'kop-surat', 'identitas', 'cetak', 'desain'],
    rating: 4.4,
    reviewCount: 27,
    badge: null,
    features: [
      'Desain kartu nama depan-belakang',
      'Desain kop surat',
      'File siap cetak PDF/AI/EPS',
      'Preview sebelum cetak',
      'Panduan pencetakan',
    ],
  },

  // ==================== KONTEN & MEDIA ====================
  {
    id: 'konten-1',
    name: 'Kalender Konten Media Sosial Bulanan',
    category: 'konten-medsos',
    price: 600000,
    image: '📣',
    shortDescription: 'Kalender konten 30 hari untuk Instagram, TikTok, dan Facebook dengan caption dan jadwal posting.',
    longDescription: 'Paket kalender konten bulanan untuk UMKM: 30 ide konten (feed, story, reels), caption lengkap, hashtag yang relevan, dan jadwal posting yang disesuaikan audiens target. Dilengkapi panduan desain feed sederhana.',
    isDemo: true,
    isActive: true,
    orderFlow: 'custom-design',
    targetAudience: 'Pemilik toko online, warung, kafe, clinic, jasa lokal, creator',
    deliverables: [
      'Kalender konten 30 hari (spreadsheet)',
      '30 ide konten (feed, story, reels)',
      'Caption lengkap untuk setiap posting',
      'Hashtag rekomendasi per posting',
      'Jadwal posting optimal',
      'Panduan desain feed sederhana (Canva template)',
    ],
    estimatedDays: 7,
    requirements: [
      'Platform yang digunakan (Instagram, TikTok, Facebook, dll)',
      'Produk/layanan utama yang dipromosikan',
      'Target audiens (umur, lokasi, minat)',
      'Gaya bahasa yang diinginkan (formal, santai, dll)',
      'Jadwal posting yang diinginkan (3x, 5x, harian)',
    ],
    revisionPolicy: 'Kalender konten: 1x revisi. Caption: revisi tidak terbatas hingga puas (max 3 putaran).',
    deliveryMethod: 'File spreadsheet dan template Canva dikirim via email dan Google Drive.',
    tags: ['kalender-konten', 'media-sosial', 'caption', 'instagram', 'tiktok'],
    rating: 4.4,
    reviewCount: 35,
    badge: null,
    features: [
      '30 ide konten per bulan',
      'Caption lengkap',
      'Hashtag rekomendasi',
      'Jadwal posting optimal',
      'Template Canva',
    ],
  },
  // Spread extra products from products-extra.ts
  ...EXTRA_PRODUCTS,
]

// Helper functions (keep original implementations)
export function getCategoryLabel(category: ProductCategory): string {
  const found = CATEGORIES.find((c) => c.id === category)
  return found?.name ?? category
}

export function getProductPriceLabel(product: Product): string {
  if (product.priceLabel && product.priceLabel !== 'Konsultasi harga') return product.priceLabel
  if (product.plans && product.plans.length > 0) {
    const minPrice = Math.min(...product.plans.filter((p) => p.priceAmount !== null).map((p) => p.priceAmount ?? Infinity))
    if (minPrice !== Infinity && minPrice > 0) return `Mulai ${formatRupiah(minPrice)}`
  }
  if (product.price > 0) return formatRupiah(product.price)
  return 'Konsultasi harga'
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function getProductSlug(product: Product): string {
  if (product.slug) return product.slug
  return product.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function getProductsByCategory(category: ProductCategory): Product[] {
  if (category === 'all') return PRODUCTS
  return PRODUCTS.filter((p) => p.category === category)
}

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id)
}

export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((p) => getProductSlug(p) === slug)
}

export function getActiveCategories(): { id: ProductCategory; name: string; icon: string }[] {
  return CATEGORIES.filter((c) => c.id !== 'all')
}

export function getOrderFlowLabel(flow: OrderFlowType): string {
  const labels: Record<OrderFlowType, string> = {
    'instant-download': 'Unduh Instan',
    'custom-design': 'Desain Kustom',
    'website-app-automation': 'Implementasi Digital',
    'analysis-consultation': 'Konsultasi & Analisis',
    'legalitas-pengurusan': 'Pengurusan Legalitas',
    'brand-identity-kuliner': 'Brand Identity Kuliner',
  }
  return labels[flow] ?? flow
}

export function getOrderFlowDescription(flow: OrderFlowType): string {
  const descriptions: Record<OrderFlowType, string> = {
    'instant-download': 'Produk digital siap unduh setelah pembayaran terverifikasi',
    'custom-design': 'Brief → Pratinjau desain sesuai kebutuhan Anda',
    'website-app-automation': 'Kebutuhan Awal: pembuatan website, aplikasi, atau otomatisasi sesuai spesifikasi pelanggan.',
    'analysis-consultation': 'Data Awal: konsultasi dan analisis profesional untuk kebutuhan bisnis Anda.',
    'legalitas-pengurusan': 'Pengurusan legalitas usaha sampai terbit & dokumen hardcopy diterima',
    'brand-identity-kuliner': 'Brand identity lengkap untuk usaha kuliner: verifikasi, konsultasi, penawaran, produksi, QC, dan pengiriman',
  }
  return descriptions[flow] ?? ''
}

export function getOrderFlowSteps(flow: OrderFlowType): string[] {
  const steps: Record<OrderFlowType, string[]> = {
    'instant-download': ['Pilih produk', 'Bayar', 'Unduh instan'],
    'custom-design': ['Konsultasi', 'Desain', 'Revisi', 'Final'],
    'website-app-automation': ['Discovery', 'Desain', 'Development', 'Testing', 'Launch'],
    'analysis-consultation': ['Konsultasi', 'Analisis', 'Laporan', 'Presentasi'],
    'legalitas-pengurusan': ['Konsultasi & Persiapan Dokumen', 'Pengurusan ke Instansi', 'Pemeriksaan & Revisi Dokumen', 'Terbit & Kirim Dokumen Terima Beres'],
    'brand-identity-kuliner': ['Verifikasi dan konsultasi', 'Penawaran Harga + Layanan', 'Persetujuan dan pembayaran', 'Produksi dan pengerjaan', 'Quality Control', 'Penyerahan + Pengiriman Pemesanan'],
  }
  return steps[flow] ?? []
}

export function getCategoryIcon(slug: string): string {
  const found = CATEGORIES.find((c) => c.id === slug)
  return found?.icon ?? '📦'
}
export function isConsultationProduct(product: Product): boolean {
  if (product.requiresConsultation === true) return true
  if (product.orderFlow === 'analysis-consultation') return true
  if (product.plans?.some((p) => p.billingType === 'custom_quote')) return true
  if (product.salesModel === 'custom-project' || product.salesModel === 'request-quotation') return true
  return false
}